$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot '..\.venv\Scripts\python.exe'
Set-Location (Join-Path $PSScriptRoot '..')
$vault = '.staging-keys'
New-Item -ItemType Directory -Path $vault -Force | Out-Null
$passfile = Join-Path $vault 'passphrase.dpapi'
if (!(Test-Path $passfile)) {
    $bytes = [byte[]]::new(36)
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    ConvertFrom-SecureString $secret | Set-Content $passfile
}
$secure = Get-Content $passfile | ConvertTo-SecureString
$env:LAB_STAGE_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
try {
    $runner = 'import getpass,os,runpy,sys; getpass.getpass=lambda *_:os.environ["LAB_STAGE_PASSWORD"]; sys.argv=sys.argv[1:]; runpy.run_path(sys.argv[0],run_name="__main__")'
    # Windows PowerShell passes embedded quotes inconsistently to native executables.
    $runner = $runner.Replace('"', "'")
    if (!(Test-Path "$vault\experimind_public.pem")) {
        & $python -c $runner provisioning_tool/generate_keys.py $vault
        if ($LASTEXITCODE) {throw 'Key generation failed'}
    }
    $cert = 'apps/api/certs/experimind_public.pem'
    New-Item -ItemType Directory -Path (Split-Path $cert) -Force | Out-Null
    if (!(Test-Path $cert)) {Copy-Item "$vault/experimind_public.pem" $cert}
    if ((Get-FileHash $cert).Hash -ne (Get-FileHash "$vault/experimind_public.pem").Hash) {throw 'Existing trust anchor differs'}
    $challenge = & $python lab.py --challenge
    if ($LASTEXITCODE) {throw 'Hardware challenge failed'}
    if (!(Test-Path 'license.lic')) {
        & $python -c $runner provisioning_tool/activate_machine.py $challenge --days 30 --key "$vault/private_key.pem" --out license.lic
        if ($LASTEXITCODE) {throw 'Activation failed'}
    }
    Write-Output 'Staging activation provisioned'
} finally {Remove-Item Env:\LAB_STAGE_PASSWORD}
