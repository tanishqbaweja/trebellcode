// Windows Script Host can ask the local WMI provider directly, without starting PowerShell and its CIM module.
// GetFileTime returns a decimal string. A script number would lose the last digits of a process's identity.
var service = GetObject("winmgmts:root\\cimv2");
var clock = new ActiveXObject("WbemScripting.SWbemDateTime");
var items = new Enumerator(service.ExecQuery("SELECT ProcessId, ParentProcessId, CreationDate FROM Win32_Process", "WQL", 48));
var lines = [];
for (; !items.atEnd(); items.moveNext()) {
  var row = items.item(), created = "0";
  if (row.CreationDate) {
    clock.Value = row.CreationDate;
    created = clock.GetFileTime(false);
  }
  lines.push(row.ProcessId + " " + row.ParentProcessId + " " + created);
}
WScript.StdOut.Write(lines.join("\n") + "\n" + lines.length + "\n");
