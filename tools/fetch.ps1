$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$raw = Join-Path $root 'data/raw'
[void][IO.Directory]::CreateDirectory($raw)
$sources = Get-Content (Join-Path $root 'data/sources.json') -Raw | ConvertFrom-Json -AsHashtable
foreach ($name in $sources.Keys) {
    $path = Join-Path $raw $name
    if (Test-Path $path) { continue }
    $temp = "$path.$([guid]::NewGuid()).tmp"
    try {
        Invoke-WebRequest -Uri $sources[$name] -OutFile $temp -TimeoutSec 90
        $stream = [IO.File]::OpenRead($temp)
        try { $header = [byte[]]::new(5); [void]$stream.Read($header, 0, 5) } finally { $stream.Dispose() }
        if ($name.EndsWith('.pdf') -and [Text.Encoding]::ASCII.GetString($header) -ne '%PDF-') { throw "Expected PDF for $name" }
        if ($name.EndsWith('.gz') -and ($header[0] -ne 31 -or $header[1] -ne 139)) { throw "Expected gzip for $name" }
        [IO.File]::Move($temp, $path)
        Get-FileHash $path | Select-Object Hash,Path
    } catch { Write-Warning "$name - $_" }
    finally { if (Test-Path $temp) { Remove-Item -LiteralPath $temp } }
}
if (@($sources.Keys | Where-Object { !(Test-Path (Join-Path $raw $_)) }).Count) { exit 1 }
