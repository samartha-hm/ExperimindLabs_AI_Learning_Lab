@echo off
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $secret=Get-Content -LiteralPath (Join-Path '%~dp0' '../../.production-keys/admin-usb-initial.dpapi') | ConvertTo-SecureString; Write-Host 'Initial admin USB password:'; Write-Host ([Net.NetworkCredential]::new('', $secret).Password); Read-Host 'Press Enter to close' | Out-Null"
