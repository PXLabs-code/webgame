# Build a portable Windows release from index.html. No server is required.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$gameFile = Join-Path $root 'index.html'
$guideFile = Join-Path $root 'README.md'
$zipFile = Join-Path $root '栗风农场-离线版.zip'
$game = [System.IO.File]::ReadAllBytes($gameFile)
$guide = [System.IO.File]::ReadAllText($guideFile)
$utf8 = [System.Text.Encoding]::UTF8
if ($utf8.GetString($game).Contains('window.testGame')) { throw '请先构建正式版。' }

# The short guide needs no external files or Markdown viewer.
$start = $guide.IndexOf('## 第一天')
$end = $guide.IndexOf('## 项目和素材')
if ($start -lt 0 -or $end -le $start) { throw '操作指南缺少章节。' }
$body = $guide.Substring($start, $end - $start)
$body = $body -replace '(?m)^\[灯船集会实景\].*$', ''
$body = $body -replace '(?m)^\| ---.*$', ''
$body = $body -replace '(?m)^\| (.+) \| (.+) \|\r?$', '$1　　$2'
$body = $body -replace '## |\*\*|`', ''
$guideText = "栗风农场`r`n`r`n先解压，再用 Chrome 或 Edge 打开《栗风农场.html》。无需安装，断网也能玩。`r`n`r`n" + $body.Trim()
$guideText = ($guideText -replace '\r?\n', "`r`n") + "`r`n"
$readme = $utf8.GetPreamble() + $utf8.GetBytes($guideText)
$contents = [ordered]@{ '栗风农场.html' = $game; '操作指南.txt' = $readme }

Add-Type -AssemblyName System.IO.Compression
$buffer = [System.IO.MemoryStream]::new()
try {
    $archive = [System.IO.Compression.ZipArchive]::new($buffer, 'Create', $true, $utf8)
    try {
        foreach ($name in $contents.Keys) {
            $entry = $archive.CreateEntry($name, 'Optimal')
            $stream = $entry.Open()
            try { $stream.Write($contents[$name], 0, $contents[$name].Length) }
            finally { $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    $buffer.Position = 0
    $check = [System.IO.Compression.ZipArchive]::new($buffer, 'Read', $true, $utf8)
    $hasher = [System.Security.Cryptography.SHA256]::Create()
    try {
        foreach ($name in $contents.Keys) {
            $entry = $check.GetEntry($name)
            $stream = $entry.Open()
            try {
                $fromZip = [Convert]::ToBase64String($hasher.ComputeHash($stream))
                $original = [Convert]::ToBase64String($hasher.ComputeHash([byte[]]$contents[$name]))
                if ($fromZip -ne $original) { throw "打包校验未通过 $name" }
            } finally { $stream.Dispose() }
        }
    } finally { $check.Dispose(); $hasher.Dispose() }
    [System.IO.File]::WriteAllBytes($zipFile, $buffer.ToArray())
    Get-Item -LiteralPath $zipFile | Select-Object Name, Length
} finally { $buffer.Dispose() }
