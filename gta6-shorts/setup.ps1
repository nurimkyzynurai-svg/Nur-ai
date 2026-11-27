# Установка всего нужного для shorts.py на Windows 11.
# Запуск: правой кнопкой по файлу -> "Выполнить с помощью PowerShell"
# или в PowerShell:  powershell -ExecutionPolicy Bypass -File setup.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" +
                [Environment]::GetEnvironmentVariable("Path", "User")
}

function Find-Python {
    foreach ($cmd in @("py -3", "python")) {
        try {
            $v = Invoke-Expression "$cmd --version" 2>$null
            if ($v -match "Python 3\.(\d+)" -and [int]$Matches[1] -ge 9) { return $cmd }
        } catch {}
    }
    return $null
}

Write-Host "== Проверка ==" -ForegroundColor Cyan

# --- Python
$py = Find-Python
if ($py) {
    Write-Host "[ok] Python: $(Invoke-Expression "$py --version")"
} else {
    Write-Host "[..] Python не найден. Ставлю Python 3.12 через winget..." -ForegroundColor Yellow
    winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
    Refresh-Path
    $py = Find-Python
    if (-not $py) { Write-Host "Python установлен, но не виден. Закрой окно и запусти setup.ps1 ещё раз."; exit 1 }
}

# --- ffmpeg
if (Get-Command ffmpeg -ErrorAction SilentlyContinue) {
    Write-Host "[ok] ffmpeg найден"
} else {
    Write-Host "[..] ffmpeg не найден. Ставлю ffmpeg (Gyan.FFmpeg) через winget..." -ForegroundColor Yellow
    winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
    Refresh-Path
    if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
        Write-Host "ffmpeg установлен, но не виден. Закрой окно и запусти setup.ps1 ещё раз."; exit 1
    }
}

# --- Python-пакеты
$missing = @()
foreach ($pkg in @("faster_whisper", "yt_dlp", "anthropic", "numpy")) {
    Invoke-Expression "$py -c `"import $pkg`"" 2>$null
    if ($LASTEXITCODE -ne 0) { $missing += $pkg }
}
if ($missing.Count -eq 0) {
    Write-Host "[ok] faster-whisper, yt-dlp, anthropic уже установлены"
} else {
    Write-Host "[..] Не хватает: $($missing -join ', '). Ставлю через pip из requirements.txt..." -ForegroundColor Yellow
    Invoke-Expression "$py -m pip install --upgrade pip"
    Invoke-Expression "$py -m pip install -r requirements.txt"
}

New-Item -ItemType Directory -Force -Path input, work, output | Out-Null
Write-Host ""
Write-Host "Готово. Положи видео в папку input и запусти run.bat (или: $py shorts.py)" -ForegroundColor Green
