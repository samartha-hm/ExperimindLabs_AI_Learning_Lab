param([string]$Bundle = "dist/Experimind_Classroom_Release", [int]$Port = 8765)
$ErrorActionPreference = "Stop"
$dir = (Resolve-Path $Bundle).Path
$env:LAB_PROGRESS_DIR = Join-Path $env:TEMP ("experimind-verify-"+[guid]::NewGuid())
$uri = "http://127.0.0.1:$port"
if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port already has a listener" }
$timer = [Diagnostics.Stopwatch]::StartNew()
$proc = Start-Process -FilePath (Join-Path $dir "lab.exe") -WorkingDirectory $dir -ArgumentList "--port",$port -WindowStyle Hidden -PassThru
$client = [Net.WebClient]::new()
try {
    $proc.ProcessorAffinity = 1
    while ($true) {
        try {
            $status = $client.DownloadString("$uri/api/v1/status") | ConvertFrom-Json
            if ($status.licensed) { break }
        } catch {
            if ($timer.Elapsed.TotalSeconds -gt 45 -or $proc.HasExited) { throw }
        }
        Start-Sleep -Milliseconds 50
    }
    $startup = $timer.ElapsedMilliseconds
    $proc.Refresh()
    $idle = $proc.WorkingSet64
    node "$PSScriptRoot/check_classroom_browser.mjs" $uri
    if ($LASTEXITCODE) { throw "Browser verification failed" }
    $samples = @(foreach ($i in 1..50) {
        $timer.Restart()
        $null = $client.DownloadString("$uri/api/v1/status")
        $timer.Elapsed.TotalMilliseconds
    }) | Sort-Object
    $proc.Refresh()
    if ($proc.PeakWorkingSet64 -ge 100000000) { throw "Server peak reached 100 MB" }
    [pscustomobject]@{startup_ms=$startup; idle_MB=$idle/1e6; peak_MB=$proc.PeakWorkingSet64/1e6; median_status_ms=($samples[24]+$samples[25])/2; max_status_ms=$samples[49]} | ConvertTo-Json -Compress
} finally {
    $client.Dispose()
    if (!$proc.HasExited) { $proc.Kill(); $proc.WaitForExit() }
    $proc.Dispose()
}
