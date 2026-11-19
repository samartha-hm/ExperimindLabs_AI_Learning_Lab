$ErrorActionPreference = 'Stop'
$bundle = (Resolve-Path (Join-Path $PSScriptRoot '../dist/Experimind_Classroom_Release')).Path
$url = 'http://127.0.0.1:8765'
function Test-Classroom {
    try {
        $status = Invoke-RestMethod "$url/api/v1/status" -TimeoutSec 2
        return $status.product -eq 'Experimind AI Learning Lab' -and $status.licensed -eq $true
    } catch {
        if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 451) {
            throw 'The classroom license needs activation on this PC.'
        }
        return $false
    }
}
if (!(Test-Classroom)) {
    $server = Start-Process (Join-Path $bundle 'lab.exe') -WorkingDirectory $bundle -WindowStyle Hidden -PassThru
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    while (!(Test-Classroom)) {
        if ($server.HasExited) { throw 'The classroom server exited. Check whether another program is using port 8765.' }
        if ([DateTime]::UtcNow -ge $deadline) { throw 'The classroom did not finish starting within 60 seconds.' }
        Start-Sleep -Milliseconds 250
    }
}
$page = Invoke-WebRequest "$url/" -UseBasicParsing -TimeoutSec 5
if ($page.StatusCode -ne 200 -or $page.Content -notmatch '(?i)<html') { throw 'The classroom homepage did not load.' }
Start-Process "$url/"
Write-Output "Licensed classroom open at $url/"
