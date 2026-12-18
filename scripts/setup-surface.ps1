<#
.SYNOPSIS
  Sets up Smart Home Command on a Windows PC (e.g. the Surface): installs the
  latest release, clears the "downloaded from the internet" mark that makes
  SmartScreen warn, lets desktop apps use the camera and microphone, and
  starts the app when you sign in.

.DESCRIPTION
  Run as your normal user (not as administrator); everything is per-user.
  From the folder holding this script:

    powershell -ExecutionPolicy Bypass -File .\setup-surface.ps1

  Safe to run again. Auto-updates install to the same place, so the startup
  entry keeps working after updates.

.PARAMETER SkipInstall
  Don't download or install; just configure the copy that's already installed.

.PARAMETER NoStartup
  Don't open the app at sign-in (removes the startup entry if there is one).

.PARAMETER NoLaunch
  Don't start the app at the end.
#>
[CmdletBinding()]
param(
  [switch]$SkipInstall,
  [switch]$NoStartup,
  [switch]$NoLaunch
)

$ErrorActionPreference = 'Stop'
$AppName = 'Smart Home Command'
$Repo = 'AaronKamp/shcm'
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'

function Step([string]$Text) { Write-Host "`n==> $Text" -ForegroundColor Cyan }

# Installed copies, from the Uninstall entries the NSIS and MSI installers write.
function Get-Installs {
  $roots = @(
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
  )
  Get-ItemProperty -Path $roots -ErrorAction SilentlyContinue |
    Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -like "$AppName*" }
}

# Path of the installed app's .exe (per-user NSIS install preferred).
function Find-AppExe {
  foreach ($i in @(Get-Installs)) {
    $icon = if ($i.PSObject.Properties['DisplayIcon']) { $i.DisplayIcon } else { $null }
    if ($icon) {
      $path = ($icon -split ',')[0].Trim('"', ' ')
      if ($path -like '*.exe' -and (Test-Path -LiteralPath $path)) { return $path }
    }
    $dir = if ($i.PSObject.Properties['InstallLocation']) { $i.InstallLocation } else { $null }
    if ($dir -and (Test-Path -LiteralPath $dir)) {
      $exe = Get-ChildItem -LiteralPath $dir -Filter *.exe |
        Where-Object { $_.Name -notlike 'uninstall*' } | Select-Object -First 1
      if ($exe) { return $exe.FullName }
    }
  }
  $fallback = Join-Path $env:LOCALAPPDATA $AppName
  if (Test-Path -LiteralPath $fallback) {
    $exe = Get-ChildItem -LiteralPath $fallback -Filter *.exe |
      Where-Object { $_.Name -notlike 'uninstall*' } | Select-Object -First 1
    if ($exe) { return $exe.FullName }
  }
  return $null
}

# ---------------------------------------------------------------------------
if (-not $SkipInstall) {
  Step 'Downloading the latest release from GitHub'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ 'User-Agent' = 'shcm-setup' }
  $asset = $release.assets | Where-Object { $_.name -like '*_x64-setup.exe' } | Select-Object -First 1
  if (-not $asset) { throw "Release $($release.tag_name) has no *_x64-setup.exe installer." }
  $installer = Join-Path $env:TEMP $asset.name
  Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $installer -UseBasicParsing
  Write-Host "Got $($asset.name) ($($release.tag_name))."

  # Without the internet mark, SmartScreen doesn't stop the unsigned installer.
  Unblock-File -LiteralPath $installer

  $running = Get-Process | Where-Object { $_.Path -and $_.Path -eq (Find-AppExe) }
  if ($running) {
    Write-Host 'Closing the running app so it can be updated...'
    $running | Stop-Process -Force
    Start-Sleep -Seconds 2
  }

  Step 'Installing (silent, for this user only; no admin needed)'
  $p = Start-Process -FilePath $installer -ArgumentList '/S' -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Installer exited with code $($p.ExitCode)." }
  Remove-Item -LiteralPath $installer -ErrorAction SilentlyContinue
}

# ---------------------------------------------------------------------------
Step 'Finding the installed app'
$exe = Find-AppExe
if (-not $exe) { throw "$AppName isn't installed. Run this script without -SkipInstall." }
Write-Host "Found: $exe"

$installs = @(Get-Installs)
if ($installs.Count -gt 1) {
  Write-Warning ("$($installs.Count) copies are installed (" + (($installs | ForEach-Object { $_.DisplayName }) -join '; ') +
    '). Uninstall the old .msi one in Settings > Apps so only the auto-updating copy remains.')
}

Step 'Marking the app as trusted (clearing the downloaded-from-internet mark)'
Get-ChildItem -LiteralPath (Split-Path -Parent $exe) -Recurse -File | Unblock-File
Write-Host 'Done.'

# ---------------------------------------------------------------------------
Step 'Allowing desktop apps to use the camera and microphone'
# Camera: wakes the screensaver on movement. Microphone: voice and wake word.
foreach ($cap in 'webcam', 'microphone') {
  $base = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\$cap"
  foreach ($key in $base, "$base\NonPackaged") {
    if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
    Set-ItemProperty -Path $key -Name Value -Value 'Allow'
  }
  $machine = "HKLM:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\$cap"
  $machineValue = (Get-ItemProperty -Path $machine -Name Value -ErrorAction SilentlyContinue).Value
  if ($machineValue -eq 'Deny') {
    Write-Warning "$cap access is turned off for the whole PC. Turn it on in Settings > Privacy & security > $(if ($cap -eq 'webcam') { 'Camera' } else { 'Microphone' }) (needs an administrator)."
  }
}
Write-Host 'Done.'

# ---------------------------------------------------------------------------
if ($NoStartup) {
  Step 'Removing the startup entry'
  Remove-ItemProperty -Path $RunKey -Name $AppName -ErrorAction SilentlyContinue
} else {
  Step 'Opening the app when you sign in'
  Set-ItemProperty -Path $RunKey -Name $AppName -Value "`"$exe`""
  # Clear a "disabled" flag left by Task Manager's Startup tab, if any.
  $approved = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
  Remove-ItemProperty -Path $approved -Name $AppName -ErrorAction SilentlyContinue
}
Write-Host 'Done.'

# ---------------------------------------------------------------------------
if (-not $NoLaunch -and -not (Get-Process | Where-Object { $_.Path -eq $exe })) {
  Step "Starting $AppName"
  Start-Process -FilePath $exe
}

Write-Host "`nAll set." -ForegroundColor Green
