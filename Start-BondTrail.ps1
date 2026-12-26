$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$python = Join-Path $PSScriptRoot 'backend/.venv/Scripts/python.exe'
if (!(Test-Path $python) -or !(Test-Path 'data/bondtrail.db')) { throw 'Run the README setup and pipeline steps first.' }
if (!(Test-Path 'apps/web/.next/BUILD_ID')) { throw 'Build the web app first with pnpm --dir apps/web build.' }
$api = Start-Process -FilePath $python -ArgumentList '-m','uvicorn','bondtrail.api:app','--host','127.0.0.1','--port','8765' -WindowStyle Hidden -PassThru
try {
    $ready = $false
    for ($i=0; $i -lt 30; $i++) {
        if ($api.HasExited) { throw 'The API exited. Check that port 8765 is available.' }
        try { $ready = (Invoke-RestMethod 'http://127.0.0.1:8765/api/v1/health' -TimeoutSec 1).status -eq 'ok' } catch {}
        if ($ready) { break }
        Start-Sleep -Milliseconds 500
    }
    if (!$ready) { throw 'Local API did not become ready.' }
    Set-Location apps/web
    & node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
} finally { if (!$api.HasExited) { $api.Kill(); $api.WaitForExit() } }
