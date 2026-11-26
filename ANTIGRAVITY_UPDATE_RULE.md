# Antigravity IDE Update Rule & Procedure

## Overview & Cause of Update Issues

Antigravity consists of two main parts:
1. **Antigravity CLI / Backend (`agy`)**: Located in `~/.gemini/bin/agy.exe`. Automatically checks for updates and self-updates on launch.
2. **Antigravity IDE (VS Code based desktop shell)**: Installed on this machine at:
   `D:\programming\Antigravity IDE\Antigravity IDE\`

### Why Auto-Update Loops Occur
- When Antigravity IDE is moved or installed on a custom drive (`D:\`), the default Windows InnoSetup registry keys may still point to `C:\Users\<User>\AppData\Local\Programs\Antigravity IDE`.
- The background updater downloads the new installer into `%TEMP%` and extracts the staged files into `C:\...\_`.
- Because the active instance is running from `D:\`, the update never applies to the active `D:\` installation, causing the "Update Available" prompt to appear repeatedly while the IDE remains on the older version.

---

## The Rule for Updating Antigravity IDE

Whenever a new Antigravity update is available:

### Step 1: Ensure Registry Path Matches Real Installation
The registry path must point to the actual folder on `D:\`:
```powershell
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{AA73B3E3-C6C8-45C8-B1DC-4AE56C751432}_is1" -Name "InstallLocation" -Value "D:\programming\Antigravity IDE\Antigravity IDE\"
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{AA73B3E3-C6C8-45C8-B1DC-4AE56C751432}_is1" -Name "Inno Setup: App Path" -Value "D:\programming\Antigravity IDE\Antigravity IDE"
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{AA73B3E3-C6C8-45C8-B1DC-4AE56C751432}_is1" -Name "DisplayIcon" -Value "D:\programming\Antigravity IDE\Antigravity IDE\Antigravity IDE.exe"
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{AA73B3E3-C6C8-45C8-B1DC-4AE56C751432}_is1" -Name "UninstallString" -Value '"D:\programming\Antigravity IDE\Antigravity IDE\unins000.exe"'
```

### Step 2: Stop Stalled Setups & Close Running IDE Instances
Terminate any stalled background `AntigravitySetup` processes, then close `Antigravity IDE.exe` cleanly (without `/T` so an externally launched updater process is never terminated mid-install):
```powershell
Get-Process | Where-Object { $_.ProcessName -like 'AntigravitySetup*' } | Stop-Process -Force -ErrorAction SilentlyContinue
Stop-Process -Name "Antigravity IDE" -Force -ErrorAction SilentlyContinue
```

> **Agent Execution Note:** When triggered by an AI agent inside Antigravity IDE, the updater script **must** be launched completely detached from the IDE's process tree and job object (for example via Windows Task Scheduler `schtasks` or `explorer.exe`) with a short startup delay (`--delay`) so the agent can finish reporting and the update survives the IDE closing.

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
Run `D:\programming\install_antigravity_update.bat` to execute this entire sequence automatically.

