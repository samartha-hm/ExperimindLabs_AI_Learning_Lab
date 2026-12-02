"""Stable Windows hardware challenge. Never transmit raw serials."""
import hashlib
import json
import re
import subprocess


def digest(parts):
    values = []
    for key in ("board", "bios", "cpu", "disk"):
        value = str(parts.get(key) or "").strip().upper()
        if (not value or value in {"UNKNOWN", "DEFAULT STRING", "NONE", "TO BE FILLED BY O.E.M."}
                or re.fullmatch(r"[0F-]+", value)):
            raise ValueError(f"Unavailable hardware identifier: {key}")
        values.append((key, value))
    return hashlib.sha256(json.dumps(values, separators=(",", ":")).encode()).hexdigest()


def fingerprint():
    script = """
$ErrorActionPreference='Stop'
$disk=Get-Partition -DriveLetter ($env:SystemDrive.TrimEnd(':')) | Get-Disk
@{board=(Get-CimInstance Win32_ComputerSystemProduct).UUID;
bios=(Get-CimInstance Win32_BIOS).SerialNumber;
cpu=@(Get-CimInstance Win32_Processor | Sort-Object DeviceID)[0].ProcessorId;
disk=$disk.SerialNumber} | ConvertTo-Json -Compress
"""
    result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
                            capture_output=True, text=True, timeout=20, check=True)
    return digest(json.loads(result.stdout))


if __name__ == "__main__":
    print(fingerprint())

