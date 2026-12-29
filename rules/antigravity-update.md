---
trigger: model_decision
description: "Procedure and script to update Antigravity IDE on Windows (D: drive installation, C: LocalAppData NTFS junction, InnoSetup registry alignment, detached execution via D:/programming/install_antigravity_update.bat). Load whenever updating Antigravity, an upcoming update is available, or an update loop occurs."
---

# Antigravity IDE Update Rule & Procedure

## Overview & Cause of Update Issues

Antigravity consists of two main parts:
1. **Antigravity CLI / Backend (`agy`)**: Located in `~/.gemini/bin/agy.exe`. Automatically checks for updates and self-updates on launch.
2. **Antigravity IDE (VS Code based desktop shell)**: Installed on this machine at:
   `D:\programming\Antigravity IDE\Antigravity IDE\`

### Why Auto-Update Loops & `CreateProcess failed; code 2` Errors Occurred
- `AntigravitySetup-stable-*.exe` compiles with `DefaultDirName={userpf}\Antigravity IDE` (`%LOCALAPPDATA%\Programs\Antigravity IDE`) and ignores `Inno Setup: App Path` in the registry when launched without `/DIR=`.
- When Antigravity IDE's background auto-updater launches `AntigravitySetup-stable-*.exe /verysilent /log /update="..."`, it writes staged files into `%LOCALAPPDATA%\Programs\Antigravity IDE\_` and resets the Uninstall registry key and Start Menu shortcut to `C:\Users\<User>\AppData\Local\Programs\Antigravity IDE`.
- Previously, because `%LOCALAPPDATA%\Programs\Antigravity IDE` was a real directory on `C:` containing only partial update files (no `Antigravity IDE.exe`), closing the IDE caused `tools\inno_updater.exe` to fail (`Code path doesn't seem to exist`) and Inno Setup's post-update launch to throw `Unable to execute file: ... CreateProcess failed; code 2`, while leaving the `D:\` installation un-updated in an infinite loop.

### Permanent Fix (NTFS Directory Junction)
- `%LOCALAPPDATA%\Programs\Antigravity IDE` must remain an **NTFS Directory Junction** (`mklink /J`) pointing to `D:\programming\Antigravity IDE\Antigravity IDE`.
- With the junction in place, any background auto-update targeting `%LOCALAPPDATA%\Programs\Antigravity IDE` writes directly to `D:\programming\Antigravity IDE\Antigravity IDE` (0 bytes stored on `C:`), `tools\inno_updater.exe` resolves `Antigravity IDE.exe` and swaps files cleanly, and no `CreateProcess failed; code 2` error occurs.
- **Warning:** Never run PowerShell `Remove-Item -Recurse` against `%LOCALAPPDATA%\Programs\Antigravity IDE` when it is a junction, as PowerShell 5.1 traverses junctions and deletes files inside `D:\programming\Antigravity IDE\Antigravity IDE`. Always check `Attributes -band [IO.FileAttributes]::ReparsePoint` first and use `[IO.Directory]::Delete($path, $false)` or `cmd /c rmdir` to remove a junction safely.

---

## The Rule for Updating Antigravity IDE

Whenever a new Antigravity update is available or needs to be applied manually:

### Step 1: Ensure NTFS Junction & Registry Alignment
Ensure `%LOCALAPPDATA%\Programs\Antigravity IDE` is an NTFS junction to `D:\programming\Antigravity IDE\Antigravity IDE`, and align the InnoSetup uninstall key (`InstallLocation`, `Inno Setup: App Path`, `DisplayIcon`, `UninstallString`, `QuietUninstallString`) to `D:\programming\Antigravity IDE\Antigravity IDE`.

### Step 2: Stop Stalled Setups & Close Running IDE Instances
Terminate any stalled background `AntigravitySetup*` or `inno_updater*` processes, clean stale `*.flag` files in `%TEMP%\antigravity-stable-user-x64`, and close `Antigravity IDE.exe` cleanly (without `/T` so an externally launched updater process is never terminated mid-install).

> **Agent Execution Note:** When triggered by an AI agent inside Antigravity IDE, the updater script **must** be launched completely detached from the IDE's process tree and job object (for example via Windows Task Scheduler `schtasks /Create ...` + `schtasks /Run`) with a short startup delay (`--delay`) so the agent can finish reporting and the update survives the IDE closing.

### Step 3: Run the Installer with Explicit Destination
Execute the installer with the `/DIR` parameter pointing directly to the `D:\` installation directory:
```cmd
"<InstallerPath>.exe" /DIR="D:\programming\Antigravity IDE\Antigravity IDE" /VERYSILENT /SUPPRESSMSGBOXES /NORESTART
```

### Step 4: Relaunch Antigravity IDE
```powershell
Start-Process "D:\programming\Antigravity IDE\Antigravity IDE\Antigravity IDE.exe"
```

---

## 1-Click Update Script
Run `D:\programming\install_antigravity_update.bat` (or `D:\programming\install_antigravity_update.bat --delay` via `schtasks` when invoked by an agent inside the IDE) to execute this entire sequence automatically.
