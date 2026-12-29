# Sync managed Antigravity customizations from this repo to %USERPROFILE%\.gemini
# Preserves exact UTF-8 (no BOM) bytes via Copy-Item and verifies SHA-256 parity.

$ErrorActionPreference = 'Stop'

$RepoRoot = $PSScriptRoot
$GeminiHome = Join-Path $env:USERPROFILE '.gemini'
$ConfigRoot = Join-Path $GeminiHome 'config'

$GlobalSkillsDir = Join-Path $ConfigRoot 'skills'
$GlobalRulesDir = Join-Path $ConfigRoot 'rules'
$GlobalAgentsDir = Join-Path $ConfigRoot 'agents'
$GlobalHooksDir = Join-Path $ConfigRoot 'hooks'

# 1. Remove OS junk files (.DS_Store) from repo skills and global skills
foreach ($dir in @((Join-Path $RepoRoot 'skills'), $GlobalSkillsDir)) {
    if (Test-Path $dir) {
        Get-ChildItem -Path $dir -Filter '.DS_Store' -Recurse -Force -ErrorAction SilentlyContinue |
            Remove-Item -Force
    }
}

$syncPairs = New-Object System.Collections.Generic.List[object]

# 2. Ensure target directories exist
foreach ($dir in @($GlobalSkillsDir, $GlobalRulesDir, $GlobalAgentsDir, $GlobalHooksDir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
}

# 3. Sync global always-on GEMINI.md
$geminiSrc = Join-Path $RepoRoot 'global\GEMINI.md'
$geminiDst = Join-Path $GeminiHome 'GEMINI.md'
if (Test-Path $geminiSrc) {
    Copy-Item -Path $geminiSrc -Destination $geminiDst -Force
    $syncPairs.Add([PSCustomObject]@{
        Item = 'global/GEMINI.md -> ~/.gemini/GEMINI.md'
        Source = $geminiSrc
        Destination = $geminiDst
    })
}

# 4. Sync modular rules (rules/*.md -> ~/.gemini/config/rules/*.md)
$repoRulesDir = Join-Path $RepoRoot 'rules'
if (Test-Path $repoRulesDir) {
    Get-ChildItem -Path $repoRulesDir -Filter '*.md' -File | ForEach-Object {
        $dstFile = Join-Path $GlobalRulesDir $_.Name
        Copy-Item -Path $_.FullName -Destination $dstFile -Force
        $syncPairs.Add([PSCustomObject]@{
            Item = "rules/$($_.Name)"
            Source = $_.FullName
            Destination = $dstFile
        })
    }
}

# 5. Sync custom subagents (agents/*.md -> ~/.gemini/config/agents/*.md)
$repoAgentsDir = Join-Path $RepoRoot 'agents'
if (Test-Path $repoAgentsDir) {
    Get-ChildItem -Path $repoAgentsDir -Filter '*.md' -File | ForEach-Object {
        $dstFile = Join-Path $GlobalAgentsDir $_.Name
        Copy-Item -Path $_.FullName -Destination $dstFile -Force
        $syncPairs.Add([PSCustomObject]@{
            Item = "agents/$($_.Name)"
            Source = $_.FullName
            Destination = $dstFile
        })
    }
}

# 6. Sync hooks (hooks/hooks.json -> ~/.gemini/config/hooks.json, hooks/*.mjs -> ~/.gemini/config/hooks/*.mjs)
$repoHooksDir = Join-Path $RepoRoot 'hooks'
if (Test-Path $repoHooksDir) {
    $hooksJsonSrc = Join-Path $repoHooksDir 'hooks.json'
    if (Test-Path $hooksJsonSrc) {
        $hooksJsonDst = Join-Path $ConfigRoot 'hooks.json'
        Copy-Item -Path $hooksJsonSrc -Destination $hooksJsonDst -Force
        $syncPairs.Add([PSCustomObject]@{
            Item = 'hooks.json'
            Source = $hooksJsonSrc
            Destination = $hooksJsonDst
        })
    }
    Get-ChildItem -Path $repoHooksDir -Filter '*.mjs' -File | ForEach-Object {
        $dstFile = Join-Path $GlobalHooksDir $_.Name
        Copy-Item -Path $_.FullName -Destination $dstFile -Force
        $syncPairs.Add([PSCustomObject]@{
            Item = "hooks/$($_.Name)"
            Source = $_.FullName
            Destination = $dstFile
        })
    }
}

# 7. Sync each skill folder managed by this repo without touching unrelated global skills
$repoSkillsDir = Join-Path $RepoRoot 'skills'
if (Test-Path $repoSkillsDir) {
    Get-ChildItem -Path $repoSkillsDir -Directory | ForEach-Object {
        $srcDir = $_.FullName
        $dstDir = Join-Path $GlobalSkillsDir $_.Name

        if (Test-Path $dstDir) {
            Get-ChildItem -Path $dstDir -File -Recurse -Force | ForEach-Object {
                $rel = $_.FullName.Substring($dstDir.Length).TrimStart('\', '/')
                $srcEquivalent = Join-Path $srcDir $rel
                if (-not (Test-Path $srcEquivalent)) {
                    Remove-Item -Path $_.FullName -Force
                }
            }
        } else {
            New-Item -ItemType Directory -Path $dstDir -Force | Out-Null
        }

        Get-ChildItem -Path $srcDir -File -Recurse | ForEach-Object {
            $rel = $_.FullName.Substring($srcDir.Length).TrimStart('\', '/')
            $dstFile = Join-Path $dstDir $rel
            $dstParent = Split-Path -Path $dstFile -Parent
            if (-not (Test-Path $dstParent)) {
                New-Item -ItemType Directory -Path $dstParent -Force | Out-Null
            }
            Copy-Item -Path $_.FullName -Destination $dstFile -Force
            $syncPairs.Add([PSCustomObject]@{
                Item = "skills/$($_.Directory.Parent.Name -replace 'skills', '')$($dstDir | Split-Path -Leaf)/$($rel -replace '\\', '/')"
                Source = $_.FullName
                Destination = $dstFile
            })
        }
    }
}

# 8. Verify SHA-256 parity
$mismatches = 0
$results = foreach ($pair in $syncPairs) {
    $srcHash = (Get-FileHash -Path $pair.Source -Algorithm SHA256).Hash
    $dstHash = (Get-FileHash -Path $pair.Destination -Algorithm SHA256).Hash
    $match = ($srcHash -eq $dstHash)
    if (-not $match) { $mismatches++ }
    $label = $pair.Source.Substring($RepoRoot.Length).TrimStart('\', '/') -replace '\\', '/'
    [PSCustomObject]@{
        Item = $label
        SHA256Match = $match
        HashPrefix = $dstHash.Substring(0, 12)
    }
}

$results | Format-Table -AutoSize

if ($mismatches -gt 0) {
    Write-Error "Sync verification failed: $mismatches file(s) do not match."
    exit 1
}

Write-Output "Synced and verified $($results.Count) file(s) successfully."
exit 0
