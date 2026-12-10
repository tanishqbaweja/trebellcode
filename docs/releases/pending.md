# Notes for the next release

These lines go into the next release's notes file in this folder when it is cut, and this file is then emptied.

- **A smaller download.** The installer no longer carries its own copies of Codex and Claude Code, which the app did not use: it runs the Codex and Claude Code installed on your computer, as before. The installer is about 145 MB instead of about 288 MB, and the installed app takes about 600 MB less space.
- In Settings > Agents & models > Profiles, a command such as `claude auth login` reads on one line, as in the harness rows, instead of one word per line in a narrow box.
- **Web pages can no longer use Trebell Code's local server.** A page on another site, open in your browser while Trebell Code runs, is now refused when it tries to start an agent, open a terminal, change a setting or run a command through the server Trebell Code runs on your computer. So is a picture, a script or a link on such a page that points at that server: it could have Git run in a folder the page names, and Git runs a command that a folder someone else made (an unpacked download, say) can set. Trebell Code's own window and pages work as before.
