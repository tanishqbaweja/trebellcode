param(
  [switch]$Publish,
  [string]$Tag = "",
  [switch]$SkipTests,
  # The packaged smoke runs hidden, so its desktop and SnapShot captures would read whatever the builder's screen shows: they run
  # only on a machine kept for building, with this switch.
  [switch]$CaptureScreen
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

# Optional local test credentials. Trebell users configure provider API keys in
# Settings; this .env is only developer/release-test scaffolding and is never
# required by the packaged application.
$RepoEnv = Join-Path $Root ".env"
if (Test-Path $RepoEnv) {
  foreach ($Line in Get-Content $RepoEnv) {
    if ($Line -match '^\s*(TREBELL_TEST_VYCE_API_KEY|VYCEAI_API_KEY|VYCE_API_KEY)\s*=\s*(.*)\s*$') {
      $Name = $Matches[1]
      $Value = $Matches[2].Trim()
      if (($Value.StartsWith('"') -and $Value.EndsWith('"')) -or ($Value.StartsWith("'") -and $Value.EndsWith("'"))) {
        $Value = $Value.Substring(1,$Value.Length-2)
      }
      if (-not [string]::IsNullOrWhiteSpace($Value)) { Set-Item -Path "Env:$Name" -Value $Value }
    }
  }
}

function Require-Command([string]$Name, [string]$Help) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name is required. $Help"
  }
}

function Invoke-Native([string]$File, [string[]]$Arguments) {
  if ($env:OS -eq "Windows_NT" -and ($File -eq "npm" -or $File -eq "npx")) {
    $File = "$File.cmd"
  }
  & $File @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$File failed with exit code $LASTEXITCODE."
  }
}

function Get-FreeTcpPort {
  $Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,0)
  $Listener.Start()
  try { return ([System.Net.IPEndPoint]$Listener.LocalEndpoint).Port }
  finally { $Listener.Stop() }
}

function Stop-GeneratedDesktopProcesses {
  $UnpackedRoot = Join-Path $Root "desktop-dist\win-unpacked"
  if (-not (Test-Path $UnpackedRoot)) { return }
  $ResolvedRoot = [System.IO.Path]::GetFullPath($UnpackedRoot).TrimEnd([char]'\') + "\"
  $Processes = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ExecutablePath -and $_.ExecutablePath.StartsWith($ResolvedRoot,[System.StringComparison]::OrdinalIgnoreCase)
  })
  if ($Processes.Count -eq 0) { return }
  Write-Host "Stopping $($Processes.Count) stale generated Trebell process(es)..." -ForegroundColor DarkGray
  foreach ($Process in ($Processes | Sort-Object ProcessId -Descending)) {
    Stop-Process -Id $Process.ProcessId -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Milliseconds 500
}

function Stop-DesktopProcessTree($Process) {
  if ($Process) {
    try {
      if (-not $Process.HasExited) {
        if ($env:OS -eq "Windows_NT") {
          # The CDP client can close Electron just before taskkill reaches a
          # child. Treat "already gone" as successful cleanup, not a release
          # failure, then fall back to the parent handle if anything remains.
          try { & taskkill.exe /PID $Process.Id /T /F *> $null } catch {}
        } else {
          Stop-Process -Id $Process.Id -Force -ErrorAction SilentlyContinue
        }
      }
    } catch {}
    try { $null = $Process.WaitForExit(5000) } catch {}
    try {
      if (-not $Process.HasExited) {
        Stop-Process -Id $Process.Id -Force -ErrorAction SilentlyContinue
        $null = $Process.WaitForExit(2000)
      }
    } catch {}
  }
  # Electron may release its single-instance lock and listener handles just
  # after the parent reports exit. Keep this teardown bounded but explicit.
  Start-Sleep -Milliseconds 750
}

function Remove-GeneratedPath([string]$Path) {
  if (-not $Path -or -not (Test-Path $Path)) { return }
  for ($Attempt = 1; $Attempt -le 12; $Attempt++) {
    try {
      Remove-Item $Path -Recurse -Force -ErrorAction Stop
      return
    } catch {
      if ($Attempt -eq 12) { throw }
      Start-Sleep -Milliseconds 500
    }
  }
}

function Reset-ReleaseOutput {
  Stop-GeneratedDesktopProcesses
  Remove-GeneratedPath (Join-Path $Root "desktop-dist")
}

function New-IsolatedPackagingOutput([string]$Prefix) {
  # Use a unique staging directory with enough free space. The earlier
  # materialization race came from shared/downloaded Electron output; isolated
  # staging plus the installed Electron dist has been reliable on H:\temp, while
  # forcing LocalAppData can fail with ENOSPC on smaller system drives.
  $MinimumFreeBytes = 8GB
  $Candidates = @(
    [IO.Path]::GetTempPath(),
    (Join-Path ([Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) "Temp")
  ) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique
  $Base = $null
  foreach ($Candidate in $Candidates) {
    try {
      New-Item -ItemType Directory -Path $Candidate -Force | Out-Null
      $RootPath = [IO.Path]::GetPathRoot([IO.Path]::GetFullPath($Candidate))
      $FreeBytes = ([IO.DriveInfo]::new($RootPath)).AvailableFreeSpace
      if ($FreeBytes -ge $MinimumFreeBytes) { $Base = $Candidate; break }
    } catch {}
  }
  if (-not $Base) {
    $Details = ($Candidates | ForEach-Object {
      try {
        $RootPath = [IO.Path]::GetPathRoot([IO.Path]::GetFullPath($_))
        $FreeBytes = ([IO.DriveInfo]::new($RootPath)).AvailableFreeSpace
        "$_=$([math]::Round($FreeBytes/1GB,2))GB"
      } catch { "$_=unavailable" }
    }) -join ", "
    throw "Windows packaging needs at least 8 GB free in an isolated temp root. Candidates: $Details"
  }
  New-Item -ItemType Directory -Path $Base -Force | Out-Null
  $Output = Join-Path $Base ($Prefix + [Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $Output -Force | Out-Null
  return $Output
}

function Invoke-UnpackedWindowsBuild([string]$ElectronDist) {
  Reset-ReleaseOutput
  # Keep the unpacked smoke build in a unique temp directory so it is isolated
  # from workspace cleanup and concurrent builders. Using the already installed
  # Electron distribution avoids archive extraction, while the single bounded
  # retry covers the observed Windows race where a completed builder invocation
  # can transiently miss its just-materialized executable.
  for ($Attempt = 1; $Attempt -le 2; $Attempt++) {
    $Output = New-IsolatedPackagingOutput "trebell-release-unpacked-"
    $UnpackedExe = Join-Path $Output "win-unpacked\Trebell Code.exe"
    try {
      Invoke-Native "npx" @(
        "electron-builder","--dir","--win","--x64","--publish","never",
        "--config.electronDist=$ElectronDist",
        "--config.directories.output=$Output"
      ) | Out-Host
      if (-not (Test-Path $UnpackedExe)) { throw "Unpacked desktop build was not produced: $UnpackedExe" }
      return [pscustomobject]@{ Output = $Output; Exe = $UnpackedExe }
    } catch {
      Remove-GeneratedPath $Output
      if ($Attempt -ge 2) { throw }
      Write-Warning "Unpacked Windows packaging attempt $Attempt failed; retrying once in a fresh isolated directory."
      Start-Sleep -Seconds 1
    }
  }
}

function Invoke-WindowsInstallerBuild([string]$ElectronDist) {
  for ($Attempt = 1; $Attempt -le 2; $Attempt++) {
    $Output = New-IsolatedPackagingOutput "trebell-release-installer-"
    try {
      Invoke-Native "npx" @(
        "electron-builder","--win","nsis","--x64","--publish","never",
        "--config.electronDist=$ElectronDist",
        "--config.directories.output=$Output"
      ) | Out-Host
      return [pscustomobject]@{ Output = $Output }
    } catch {
      Remove-GeneratedPath $Output
      if ($Attempt -ge 2) { throw }
      Write-Warning "Windows installer packaging attempt $Attempt failed; retrying once in a fresh isolated directory."
      Start-Sleep -Seconds 1
    }
  }
}

Require-Command "node" "Install Node.js 22.12 or newer."
Require-Command "npm" "Install Node.js 22.12 or newer."

# Electron 45 and the @electron/get 5 that npx --no install-electron runs declare engines >= 22.12.0 (@electron/get is an ES module
# only), so the whole version is checked, not the major alone.
$NodeVersion = (node -p "process.versions.node").Trim()
$NodeParts = $NodeVersion.Split(".")
$NodeMajor = [int]$NodeParts[0]
$NodeMinor = [int]$NodeParts[1]
if ($NodeMajor -lt 22 -or ($NodeMajor -eq 22 -and $NodeMinor -lt 12)) {
  throw "Building Trebell Code requires Node.js 22.12 or newer. Found $(node --version)."
}

$Package = Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json
$Version = [string]$Package.version
if ([string]::IsNullOrWhiteSpace($Tag)) { $Tag = "v$Version" }
$ElectronDist = Join-Path $Root "node_modules\electron\dist"
$ElectronExe = Join-Path $ElectronDist "electron.exe"

Write-Host "== Trebell Code Windows release ==" -ForegroundColor Cyan
Write-Host "Version: $Version"
Write-Host "Tag:     $Tag"

Write-Host "`n[1/8] Installing dependencies..." -ForegroundColor Cyan
Invoke-Native "npm" @("install","--no-audit","--no-fund","--include=optional")
# Electron downloads its binary when first used since 42, no longer during npm install: packaging uses node_modules\electron\dist.
Invoke-Native "npx" @("--no","install-electron")
if (-not (Test-Path $ElectronExe)) { throw "Installed Electron distribution is unavailable after dependency installation: $ElectronExe" }

if (-not $SkipTests) {
  Write-Host "`n[2/8] Running unit/integration tests..." -ForegroundColor Cyan
  Invoke-Native "npm" @("test")
} else {
  Write-Host "`n[2/8] Tests skipped by request." -ForegroundColor Yellow
}

Write-Host "`n[3/8] Preparing canonical app icon..." -ForegroundColor Cyan
Invoke-Native "npm" @("run","prepare:icon")

Write-Host "`n[4/8] Building UI..." -ForegroundColor Cyan
Invoke-Native "npm" @("run","ui:build")
# The package carries the new UI's build too (package.json build.files), which the server serves at /next/.
Invoke-Native "npm" @("run","ui-next:build")

Write-Host "`n[5/8] Building unpacked Windows app for native smoke tests..." -ForegroundColor Cyan
$UnpackedBuild = Invoke-UnpackedWindowsBuild $ElectronDist
$UnpackedExe = $UnpackedBuild.Exe

Write-Host "`n[6/8] Running Windows desktop + Codex smoke tests..." -ForegroundColor Cyan
$GuiPort = Get-FreeTcpPort
$AppPort = Get-FreeTcpPort
$CdpPort = Get-FreeTcpPort
$FixturePort = Get-FreeTcpPort
$OldGuiPort = $env:TREBELL_GUI_PORT
$OldAppPort = $env:TREBELL_APP_SERVER_PORT
$OldCdpUrl = $env:TREBELL_CDP_URL
$OldFixturePort = $env:TREBELL_BROWSER_FIXTURE_PORT
$OldTestHidden = $env:TREBELL_TEST_HIDDEN
$OldTrebellHome = $env:TREBELL_HOME
$OldVisualDir = $env:TREBELL_RELEASE_VISUAL_DIR
$OldScreenCapture = $env:TREBELL_RELEASE_SCREEN_CAPTURE
$VisualDir =Join-Path $Root ("release-artifacts\" + $Tag + "\visual")
if (Test-Path $VisualDir) { Remove-Item $VisualDir -Recurse -Force }
New-Item -ItemType Directory -Path $VisualDir -Force | Out-Null
$SmokeHome = Join-Path ([IO.Path]::GetTempPath()) ("trebell-release-smoke-" + [Guid]::NewGuid().ToString("N"))
$DesktopProcess = $null
try {
  # Packaged validation must not inherit whichever harness/provider the
  # developer happened to select in their normal Trebell profile. Start from a
  # fresh deterministic home so the Codex path, the Codex CLI installed on this
  # machine, is what this release smoke actually validates.
  New-Item -ItemType Directory -Path $SmokeHome -Force | Out-Null
  $SeedState = @{
    version = 2
    settings = @{
      onboardingComplete = $true
      agentRuntime = "codex"
      agentRuntimeInstanceId = "codex-default"
      modelProvider = "openai"
    }
  } | ConvertTo-Json -Depth 5
  [IO.File]::WriteAllText((Join-Path $SmokeHome "ui-state.json"),$SeedState,[Text.UTF8Encoding]::new($false))
  $env:TREBELL_HOME = $SmokeHome
  $env:TREBELL_GUI_PORT = [string]$GuiPort
  $env:TREBELL_APP_SERVER_PORT = [string]$AppPort
  $env:TREBELL_CDP_URL = "http://127.0.0.1:$CdpPort"
  $env:TREBELL_BROWSER_FIXTURE_PORT = [string]$FixturePort
  $env:TREBELL_TEST_HIDDEN = "1"
  $env:TREBELL_RELEASE_VISUAL_DIR = $VisualDir
  $env:TREBELL_RELEASE_SCREEN_CAPTURE = if ($CaptureScreen) { "on" } else { "off" }

  if (-not ($env:TREBELL_TEST_VYCE_API_KEY -or $env:VYCEAI_API_KEY -or $env:VYCE_API_KEY)) {
    Write-Host "No Vyce key is set locally; desktop smoke will test native features and the installed Codex CLI, while Vyce compatibility remains covered by Railway." -ForegroundColor DarkGray
  }

  $DesktopProcess = Start-Process -FilePath $UnpackedExe -ArgumentList "--remote-debugging-port=$CdpPort" -PassThru

  $RuntimeReady = $false
  for ($Attempt = 0; $Attempt -lt 120; $Attempt++) {
    if ($DesktopProcess.HasExited) { throw "Unpacked Trebell Code exited before the smoke test could connect." }
    try {
      $Boot = Invoke-RestMethod -Uri "http://127.0.0.1:$GuiPort/api/bootstrap" -TimeoutSec 1
      if ($Boot.agentRuntime -eq "codex" -and $Boot.appServerReady -eq $true) {
        $RuntimeReady = $true
        break
      }
    } catch {}
    Start-Sleep -Milliseconds 250
  }
  if (-not $RuntimeReady) { throw "The Codex app-server did not become ready for the Windows smoke test, which runs the Codex CLI installed on this machine." }

  Invoke-Native "node" @("tests/installed-relay-check.mjs","http://127.0.0.1:$GuiPort")
  Invoke-Native "node" @("tests/installed-desktop-check.mjs")
  if ($env:TREBELL_TEST_VYCE_API_KEY -or $env:VYCEAI_API_KEY -or $env:VYCE_API_KEY) {
    # The desktop smoke connects over CDP and closes that remote browser when it
    # disconnects. Relaunch a fresh packaged app so model-driven validation gets
    # an independent runtime/browser session instead of inheriting a dead one.
    Stop-DesktopProcessTree $DesktopProcess
    Stop-GeneratedDesktopProcesses
    # The second packaged smoke gets fresh listeners so a late-closing socket
    # from the first instance cannot masquerade as a runtime-start failure. A
    # Windows single-instance lock can outlive the first process by a fraction
    # of a second, so allow one completely fresh relaunch before failing closed.
    $AgentRuntimeReady = $false
    for ($LaunchAttempt = 1; $LaunchAttempt -le 2 -and -not $AgentRuntimeReady; $LaunchAttempt++) {
      $GuiPort = Get-FreeTcpPort
      $AppPort = Get-FreeTcpPort
      $CdpPort = Get-FreeTcpPort
      $FixturePort = Get-FreeTcpPort
      $env:TREBELL_GUI_PORT = [string]$GuiPort
      $env:TREBELL_APP_SERVER_PORT = [string]$AppPort
      $env:TREBELL_CDP_URL = "http://127.0.0.1:$CdpPort"
      $env:TREBELL_BROWSER_FIXTURE_PORT = [string]$FixturePort
      $DesktopProcess = Start-Process -FilePath $UnpackedExe -ArgumentList "--remote-debugging-port=$CdpPort" -PassThru
      for ($Attempt = 0; $Attempt -lt 120; $Attempt++) {
        if ($DesktopProcess.HasExited) { break }
        try {
          $Boot = Invoke-RestMethod -Uri "http://127.0.0.1:$GuiPort/api/bootstrap" -TimeoutSec 1
          if ($Boot.appServerReady -eq $true) {
            $AgentRuntimeReady = $true
            break
          }
        } catch {}
        Start-Sleep -Milliseconds 250
      }
      if (-not $AgentRuntimeReady) {
        Stop-DesktopProcessTree $DesktopProcess
        Stop-GeneratedDesktopProcesses
        if ($LaunchAttempt -lt 2) {
          Write-Warning "Fresh packaged Trebell launch attempt $LaunchAttempt did not become ready; retrying once with new ports."
          Start-Sleep -Seconds 1
        }
      }
    }
    if (-not $AgentRuntimeReady) { throw "Fresh packaged Trebell runtime did not become ready for model-driven validation after two launch attempts." }
    Write-Host "Running packaged model-driven harness validation..." -ForegroundColor Cyan
    Invoke-Native "node" @("tests/installed-agent-check.mjs","http://127.0.0.1:$GuiPort")
  }
} finally {
  Stop-DesktopProcessTree $DesktopProcess
  Stop-GeneratedDesktopProcesses
  $env:TREBELL_GUI_PORT = $OldGuiPort
  $env:TREBELL_APP_SERVER_PORT = $OldAppPort
  $env:TREBELL_CDP_URL = $OldCdpUrl
  $env:TREBELL_BROWSER_FIXTURE_PORT = $OldFixturePort
  $env:TREBELL_TEST_HIDDEN = $OldTestHidden
  $env:TREBELL_HOME = $OldTrebellHome
  $env:TREBELL_RELEASE_VISUAL_DIR = $OldVisualDir
  $env:TREBELL_RELEASE_SCREEN_CAPTURE = $OldScreenCapture
  if (Test-Path $SmokeHome) {
    Remove-Item $SmokeHome -Recurse -Force -ErrorAction SilentlyContinue
  }
  Remove-GeneratedPath $UnpackedBuild.Output
}

Write-Host "`n[7/8] Building Windows x64 NSIS installer..." -ForegroundColor Cyan
Reset-ReleaseOutput
$InstallerBuild = Invoke-WindowsInstallerBuild $ElectronDist

$InstallerName = "Trebell-Code-Setup-$Version.exe"
$BuiltInstaller = Join-Path $InstallerBuild.Output $InstallerName
if (-not (Test-Path $BuiltInstaller)) { throw "Build completed without producing $BuiltInstaller" }
$AppUpdateYml = Join-Path $InstallerBuild.Output "win-unpacked\resources\app-update.yml"
if (-not (Test-Path $AppUpdateYml)) { throw "NSIS build is missing resources\app-update.yml required by electron-updater." }
$BuiltLatestYml = Join-Path $InstallerBuild.Output "latest.yml"
if (-not (Test-Path $BuiltLatestYml)) { throw "Build completed without producing latest.yml required by the in-app updater." }
$BuiltBlockmap = "$BuiltInstaller.blockmap"

$ReleaseOutput = Join-Path $Root "desktop-dist"
New-Item -ItemType Directory -Path $ReleaseOutput -Force | Out-Null
$Installer = Join-Path $ReleaseOutput $InstallerName
$LatestYml = Join-Path $ReleaseOutput "latest.yml"
$Blockmap = "$Installer.blockmap"
Copy-Item -LiteralPath $BuiltInstaller -Destination $Installer -Force
Copy-Item -LiteralPath $BuiltLatestYml -Destination $LatestYml -Force
if (Test-Path $BuiltBlockmap) { Copy-Item -LiteralPath $BuiltBlockmap -Destination $Blockmap -Force }
Remove-GeneratedPath $InstallerBuild.Output

$Hash = (Get-FileHash -Algorithm SHA256 $Installer).Hash.ToLowerInvariant()
$Size = (Get-Item $Installer).Length
$Meta = [ordered]@{
  name = $InstallerName
  version = $Version
  bytes = $Size
  sha256 = $Hash
  commit = ""
  builtAt = (Get-Date).ToUniversalTime().ToString("o")
}
if (Get-Command git -ErrorAction SilentlyContinue) {
  try { $Meta.commit = (git rev-parse HEAD).Trim() } catch {}
}
$MetaPath = Join-Path $Root "desktop-dist\release.json"
$Meta | ConvertTo-Json | Set-Content -Encoding UTF8 $MetaPath

$ArchiveDir = Join-Path $Root ("release-artifacts\" + $Tag)
New-Item -ItemType Directory -Path $ArchiveDir -Force | Out-Null
Copy-Item -LiteralPath $Installer -Destination (Join-Path $ArchiveDir $InstallerName) -Force
Copy-Item -LiteralPath $MetaPath -Destination (Join-Path $ArchiveDir "release.json") -Force
Copy-Item -LiteralPath $LatestYml -Destination (Join-Path $ArchiveDir "latest.yml") -Force
if (Test-Path $Blockmap) { Copy-Item -LiteralPath $Blockmap -Destination (Join-Path $ArchiveDir ([IO.Path]::GetFileName($Blockmap))) -Force }

Write-Host "`nInstaller ready:" -ForegroundColor Green
Write-Host "  $Installer"
Write-Host "Archived: $ArchiveDir"
Write-Host "SHA256: $Hash"
Write-Host "Bytes:  $Size"

if ($Publish) {
  Write-Host "`n[8/8] Publishing GitHub release..." -ForegroundColor Cyan
  Require-Command "gh" "Install GitHub CLI, then run 'gh auth login'."
  & gh auth status | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "GitHub CLI is not authenticated. Run gh auth login." }
  # The installer goes to the repository the in-app updater reads (package.json build.publish); the source commit it was built
  # from gets the release's tag in its own repository.
  $Publication = $Package.build.publish[0]
  $ReleaseRepo = "$($Publication.owner)/$($Publication.repo)"
  Push-Location $Root
  try {
    $PreviousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    & git rev-parse -q --verify "refs/tags/$Tag" *> $null
    $TagExitCode = $LASTEXITCODE
    $ErrorActionPreference = $PreviousErrorActionPreference
    if ($TagExitCode -ne 0) { Invoke-Native "git" @("tag","-a",$Tag,"-m","Trebell Code $Version",$Meta.commit) }
    Invoke-Native "git" @("push","origin",$Tag)
    $Existing = $false
    $PreviousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    & gh release view $Tag --repo $ReleaseRepo *> $null
    $ReleaseViewExitCode = $LASTEXITCODE
    $ErrorActionPreference = $PreviousErrorActionPreference
    if ($ReleaseViewExitCode -eq 0) { $Existing = $true }
    $Notes = Join-Path $Root "docs\releases\v$Version.md"
    if (-not (Test-Path $Notes)) { $Notes = Join-Path $Root "RELEASE_NOTES_v$Version.md" }
    if ($Existing) {
      Write-Host "Release $Tag already exists; replacing installer asset."
      $UploadArgs = @("release","upload",$Tag,$Installer,$MetaPath,$LatestYml)
      if (Test-Path $Blockmap) { $UploadArgs += $Blockmap }
      $UploadArgs += @("--repo",$ReleaseRepo,"--clobber")
      Invoke-Native "gh" $UploadArgs
    } else {
      $Assets = @($Installer,$MetaPath,$LatestYml)
      if (Test-Path $Blockmap) { $Assets += $Blockmap }
      $Args = @("release","create",$Tag) + $Assets + @("--repo",$ReleaseRepo,"--title","Trebell Code $Version","--target","main")
      if (Test-Path $Notes) { $Args += @("--notes-file",$Notes) } else { $Args += @("--generate-notes") }
      Invoke-Native "gh" $Args
    }
  } finally { Pop-Location }
  Write-Host "Published $Tag." -ForegroundColor Green
} else {
  Write-Host "`n[8/8] Publish skipped." -ForegroundColor DarkGray
  Write-Host "To build and publish in one command:"
  Write-Host "  .\make-exe.cmd publish"
}
