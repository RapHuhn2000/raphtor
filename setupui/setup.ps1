# Oberflaeche fuer den Raphtor-Installer: dasselbe dunkle Fenster wie beim Update-Dialog (WebView2, in Windows enthalten).
# Gestartet vom Installer (installer.nsh, customInit). Die eigentliche Installation macht derselbe Installer im stillen Modus (/S).
# Klappt etwas nicht (z. B. kein WebView2), wird der klassische Installer geoeffnet (/classic).
param([string]$Setup, [string]$Guid = '', [string]$Version = '', [switch]$Auto, [string]$Dir = '')
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $env:TEMP 'raphtor-setupui.log'
function Log($m) { try { Add-Content -Path $log -Value ((Get-Date -Format 'HH:mm:ss') + ' ' + $m) } catch { } }
function Open-Classic { try { Start-Process -FilePath $Setup -ArgumentList '/classic' | Out-Null } catch { Log ('classic: ' + $_.Exception.Message) } }
Log ('Start: ' + $Setup + ' auto=' + $Auto)

try {
  $env:PATH = "$here;$env:PATH"
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  Add-Type -Path (Join-Path $here 'Microsoft.Web.WebView2.Core.dll')
  Add-Type -Path (Join-Path $here 'Microsoft.Web.WebView2.WinForms.dll')
  $wvVer = [Microsoft.Web.WebView2.Core.CoreWebView2Environment]::GetAvailableBrowserVersionString()
  if (-not $wvVer) { throw 'WebView2-Laufzeit fehlt' }
  Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class RaphWin {
  [DllImport("user32.dll")] public static extern bool ReleaseCapture();
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, int w, int l);
  [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int s);
}
'@
  Log ('WebView2 ' + $wvVer)
} catch { Log ('Fallback: ' + $_.Exception.Message); Open-Classic; exit 0 }

function Get-Existing {
  if (-not $Guid) { return $null }
  foreach ($root in 'HKCU', 'HKLM') {
    # electron-builder legt den Installationsordner unter Software\<APP_GUID> ab
    $k = $root + ':\Software\' + $Guid
    if (Test-Path $k) { $loc = (Get-ItemProperty $k).InstallLocation; if ($loc -and (Test-Path $loc)) { return $loc } }
  }
  return $null
}
$existing = Get-Existing
$script:mode = if ($existing) { 'update' } else { 'new' }
$script:dir = if ($existing) { $existing } elseif ($Dir) { $Dir } else { Join-Path $env:LOCALAPPDATA 'Programs\Raphtor' }
$script:proc = $null; $script:t0 = $null; $script:sized = $false
Log ('Modus ' + $script:mode + ' Ordner ' + $script:dir)

$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'; $form.StartPosition = 'CenterScreen'; $form.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#16161c')
$form.ClientSize = New-Object System.Drawing.Size(500, 560); $form.Text = 'Raphtor Installation'; $form.ShowInTaskbar = $true; $form.TopMost = $false
try { $form.Icon = New-Object System.Drawing.Icon((Join-Path $here 'icon.ico')) } catch { }

$wv = New-Object Microsoft.Web.WebView2.WinForms.WebView2
$wv.Dock = 'Fill'; $wv.DefaultBackgroundColor = [System.Drawing.Color]::FromArgb(255, 22, 22, 28)
$props = New-Object Microsoft.Web.WebView2.WinForms.CoreWebView2CreationProperties
$props.UserDataFolder = Join-Path $env:TEMP 'RaphtorSetupUI-wv2'
$wv.CreationProperties = $props
$form.Controls.Add($wv)

function Js($code) { try { $wv.CoreWebView2.ExecuteScriptAsync($code) | Out-Null } catch { } }
function Show-Error($msg) { Log ('Fehler: ' + $msg); Js ('setError(' + (ConvertTo-Json -InputObject ([string]$msg)) + ')') }
function Get-ExePath {
  $loc = $script:dir
  if ($script:mode -eq 'update') { $e = Get-Existing; if ($e) { $loc = $e } }
  $p = Join-Path $loc 'Raphtor.exe'
  if (Test-Path $p) { return $p } else { return $null }
}
function Start-Install {
  $script:t0 = Get-Date
  $a = '/S'
  # Update: --updated sagt dem Installer, dass er nur ersetzt. Dann bleiben Desktop-Verknuepfung (samt Position), Startmenue und Taskleisten-Kennung unberuehrt.
  if ($script:mode -eq 'update') { $a = '/S --updated' }
  if ($script:mode -eq 'new') { $a = '/S /currentuser /D=' + $script:dir }   # /D muss als Letztes stehen
  Log ('Installer: ' + $a)
  try { $script:proc = Start-Process -FilePath $Setup -ArgumentList $a -PassThru; [void]$script:proc.Handle } catch { Show-Error $_.Exception.Message; return }
  $timer.Start()
}

$timer = New-Object System.Windows.Forms.Timer; $timer.Interval = 200
$timer.add_Tick({
  if ($script:proc -and $script:proc.HasExited) {
    $timer.Stop()
    $code = $script:proc.ExitCode
    Log ('Installer beendet, Code ' + $code)
    if ($code -eq 0 -and (Get-ExePath)) { Js 'setDone()' }
    elseif ($code -eq 0) { Show-Error 'Die Installation ist fertig, aber Raphtor.exe wurde nicht gefunden.' }
    else { Show-Error ('Der Installer meldete den Fehlercode ' + $code + '.') }
  } elseif ($script:t0) {
    $t = ((Get-Date) - $script:t0).TotalSeconds
    $p = 0.92 * (1 - [Math]::Exp(-$t / 9))
    Js ('setProgress(' + $p.ToString([System.Globalization.CultureInfo]::InvariantCulture) + ')')
  }
})

$wv.add_CoreWebView2InitializationCompleted({
  param($s, $e)
  Log ('Init fertig: ' + $e.IsSuccess)
  if (-not $e.IsSuccess) { Log ('WebView2-Start fehlgeschlagen: ' + $e.InitializationException.Message); Open-Classic; $form.Close(); return }
  $s.CoreWebView2.Settings.AreDefaultContextMenusEnabled = $false
  $s.CoreWebView2.Settings.AreDevToolsEnabled = $false
  $s.CoreWebView2.Settings.IsZoomControlEnabled = $false
  $s.CoreWebView2.Settings.IsStatusBarEnabled = $false
  $s.CoreWebView2.add_WebMessageReceived({
    param($sender, $args2)
    $m = $args2.TryGetWebMessageAsString()
    $cmd, $arg = $m -split '\|', 2
    switch ($cmd) {
      'drag'    { [void][RaphWin]::ReleaseCapture(); [void][RaphWin]::SendMessage($form.Handle, 0xA1, 2, 0) }
      'close'   { if ($script:proc -and -not $script:proc.HasExited) { return }; $form.Close() }
      'size'    { $h = [int]$arg; if ($h -lt 240) { $h = 240 }; if ($h -gt 760) { $h = 760 }
                  $form.ClientSize = New-Object System.Drawing.Size(500, $h)
                  if (-not $script:sized) { $script:sized = $true; $form.StartPosition = 'Manual'; $form.Location = New-Object System.Drawing.Point(([int](([System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Width - $form.Width) / 2)), ([int](([System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Height - $form.Height) / 2))) } }
      'install' { Start-Install }
      'browse'  { $fb = New-Object System.Windows.Forms.FolderBrowserDialog; $fb.Description = 'Ordner fuer Raphtor waehlen'; $fb.SelectedPath = Split-Path -Parent $script:dir
                  if ($fb.ShowDialog($form) -eq 'OK') { $script:dir = Join-Path $fb.SelectedPath 'Raphtor'; Js ('setPath(' + (ConvertTo-Json -InputObject $script:dir) + ')') } }
      'classic' { Open-Classic; $form.Close() }
      'finish'  { if ($arg -eq '1') { $exe = Get-ExePath; if ($exe) { try { Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) | Out-Null } catch { Log ('Start: ' + $_.Exception.Message) } } }; $form.Close() }
    }
  })
  $q = 'mode=' + $script:mode + '&ver=' + [Uri]::EscapeDataString($Version) + '&path=' + [Uri]::EscapeDataString($script:dir) + $(if ($Auto) { '&auto=1' } else { '' })
  $url = 'file:///' + ((Join-Path $here 'setup.html') -replace '\\', '/') + '?' + $q
  Log ('Navigate ' + $url)
  $s.CoreWebView2.Navigate($url)
})

$form.add_Shown({
  try {
    $v = 2; [void][RaphWin]::DwmSetWindowAttribute($form.Handle, 33, [ref]$v, 4)               # runde Ecken (Windows 11)
    $c = 0x362A2A; [void][RaphWin]::DwmSetWindowAttribute($form.Handle, 34, [ref]$c, 4)        # feiner Rand
  } catch { }
  $form.Activate()
  try { [void]$wv.EnsureCoreWebView2Async($null) } catch { Log ('Ensure: ' + $_.Exception.Message) }
})
$form.add_FormClosed({ try { $timer.Stop(); $wv.Dispose() } catch { } })

try { [void]$form.ShowDialog() } catch { Log ('Absturz: ' + $_.Exception.Message); Open-Classic }
Log 'Ende'
