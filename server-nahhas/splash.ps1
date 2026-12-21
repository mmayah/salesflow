# splash.ps1 - 0.36.212: نافذة صغيرة "بيجهز..." أول مرة بس، وتقفل لوحدها لما السيرفر يرد
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$port = 8080
try { $u = Get-Content (Join-Path $PSScriptRoot 'server-url.txt') -ErrorAction Stop
      if ($u -match ':(\d+)') { $port = [int]$Matches[1] } } catch {}
$f = New-Object System.Windows.Forms.Form
$f.Text = 'مستشفى النحاس التخصصي'
$f.Size = New-Object System.Drawing.Size(440,150)
$f.StartPosition = 'CenterScreen'
$f.FormBorderStyle = 'FixedToolTip'
$f.MaximizeBox = $false
$f.MinimizeBox = $false
$f.TopMost = $true
$l = New-Object System.Windows.Forms.Label
$l.Dock = 'Fill'
$l.TextAlign = 'MiddleCenter'
$l.Font = New-Object System.Drawing.Font('Segoe UI',12)
$l.Text = 'بيجهز البرنامج...' + [Environment]::NewLine + 'الشاشة دي هتقفل لوحدها'
$f.Controls.Add($l)
$f.Show()
$t0 = Get-Date
$ok = $false
while (((Get-Date) - $t0).TotalSeconds -lt 90) {
  try {
    $r = Invoke-WebRequest -Uri ("http://127.0.0.1:$port/api/ping") -UseBasicParsing -TimeoutSec 2
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch {}
  [System.Windows.Forms.Application]::DoEvents()
  Start-Sleep -Milliseconds 400
}
try { if ($ok) { New-Item -ItemType File -Force -Path (Join-Path $PSScriptRoot 'data\boot-ok.flag') | Out-Null } } catch {}
$f.Close()
