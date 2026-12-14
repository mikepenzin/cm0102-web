# Pictures of the Windows installer of CM0102.app Link and of the app's first run, for the owner
# (.github/workflows/link-installer-shots.yml). It runs the installer with its window (not /S), clicks through it with
# UI Automation, and takes each picture with System.Drawing CopyFromScreen: the whole screen (<n>-<name>-screen.png)
# and the window alone at twice its size, pixel for pixel (<n>-<name>.png). notes.txt says what happened at each step.
#
#   powershell -File desktop/ci/installer-shots.ps1 -Installer <...-setup.exe> -Out <folder>
param([Parameter(Mandatory)] [string]$Installer, [Parameter(Mandatory)] [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing, System.Windows.Forms, UIAutomationClient, UIAutomationTypes
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class W {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@
[void][W]::SetProcessDPIAware()
New-Item -ItemType Directory -Force $Out | Out-Null
$notes = Join-Path $Out 'notes.txt'
function Note($t) { $line = "$(Get-Date -Format 'HH:mm:ss') $t"; Write-Host $line; Add-Content $notes $line }

$UIA = [Windows.Automation.AutomationElement]
$Tree = [Windows.Automation.TreeScope]
$script:n = 0

# True when a picture is all one colour (a black or blank screen).
function Is-Blank([Drawing.Bitmap]$b) {
  $first = $b.GetPixel(0, 0).ToArgb()
  for ($x = 0; $x -lt $b.Width; $x += [Math]::Max(1, [int]($b.Width / 40))) {
    for ($y = 0; $y -lt $b.Height; $y += [Math]::Max(1, [int]($b.Height / 40))) {
      if ($b.GetPixel($x, $y).ToArgb() -ne $first) { return $false }
    }
  }
  return $true
}

# The whole screen, and the element's window at twice its size (nearest neighbour: crisp text).
function Shot([string]$name, $el = $null) {
  $script:n++
  $base = Join-Path $Out ('{0:D2}-{1}' -f $script:n, $name)
  $vs = [Windows.Forms.SystemInformation]::VirtualScreen
  $screen = New-Object Drawing.Bitmap $vs.Width, $vs.Height
  $g = [Drawing.Graphics]::FromImage($screen)
  $g.CopyFromScreen($vs.Left, $vs.Top, 0, 0, $screen.Size)
  $g.Dispose()
  $screen.Save("$base-screen.png", [Drawing.Imaging.ImageFormat]::Png)
  $blank = Is-Blank $screen
  if ($el) {
    try {
      $r = $el.Current.BoundingRectangle
      $m = 10
      $x = [Math]::Max(0, [int]$r.X - $vs.Left - $m); $y = [Math]::Max(0, [int]$r.Y - $vs.Top - $m)
      $w = [Math]::Min($screen.Width - $x, [int]$r.Width + 2 * $m); $h = [Math]::Min($screen.Height - $y, [int]$r.Height + 2 * $m)
      $crop = $screen.Clone((New-Object Drawing.Rectangle $x, $y, $w, $h), $screen.PixelFormat)
      $big = New-Object Drawing.Bitmap ($w * 2), ($h * 2)
      $g = [Drawing.Graphics]::FromImage($big)
      $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
      $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
      $g.DrawImage($crop, 0, 0, $w * 2, $h * 2)
      $g.Dispose()
      $big.Save("$base.png", [Drawing.Imaging.ImageFormat]::Png)
      $crop.Dispose(); $big.Dispose()
    } catch { Note "  (no window picture for ${name}: $($_.Exception.Message))" }
  }
  $screen.Dispose()
  Note ("picture {0:D2} {1}{2}" -f $script:n, $name, $(if ($blank) { '  BLANK: the screen was one colour' } else { '' }))
}

function Wait-For([scriptblock]$what, [int]$seconds = 30) {
  $end = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $end) {
    $r = & $what
    if ($r) { return $r }
    Start-Sleep -Milliseconds 250
  }
  return $null
}

function Top-Windows { $UIA::RootElement.FindAll($Tree::Children, [Windows.Automation.Condition]::TrueCondition) }
function Window-Named([string]$like) { Top-Windows | Where-Object { $_.Current.Name -like $like } | Select-Object -First 1 }
function Buttons($win) {
  $c = New-Object Windows.Automation.PropertyCondition $UIA::ControlTypeProperty, ([Windows.Automation.ControlType]::Button)
  $win.FindAll($Tree::Descendants, $c)
}
function Button($win, [string]$like) { Buttons $win | Where-Object { $_.Current.Name -like $like -and $_.Current.IsEnabled } | Select-Object -First 1 }
function Click($el) {
  try { $el.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() }
  catch {
    $p = $el.GetClickablePoint()
    [Windows.Forms.Cursor]::Position = New-Object Drawing.Point ([int]$p.X), ([int]$p.Y)
    Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);' -Name M -Namespace U -ErrorAction SilentlyContinue
    [U.M]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [U.M]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
  }
}
# Any element (button, link, text) with this exact name, or null.
function Named($win, [string]$name) {
  $c = New-Object Windows.Automation.PropertyCondition $UIA::NameProperty, $name
  try { $win.FindFirst($Tree::Descendants, $c) } catch { $null }
}
function Front($win) { try { [void][W]::SetForegroundWindow([IntPtr]$win.Current.NativeWindowHandle); $win.SetFocus() } catch {} }
function Texts($win) {
  $c = New-Object Windows.Automation.PropertyCondition $UIA::ControlTypeProperty, ([Windows.Automation.ControlType]::Text)
  ($win.FindAll($Tree::Descendants, $c) | ForEach-Object { $_.Current.Name } | Where-Object { $_ }) -join ' | '
}

# The runner's own console window covers the desktop: minimised for the pictures.
foreach ($w in Top-Windows) {
  if ($w.Current.Name -like '*hosted-compute-agent*' -or $w.Current.Name -like '*GitHub\Host*') { [void][W]::ShowWindow([IntPtr]$w.Current.NativeWindowHandle, 6) }
}
# Set-DisplayResolution can leave System Properties open.
foreach ($w in Top-Windows) {
  if ($w.Current.Name -eq 'System Properties') {
    try { $w.GetCurrentPattern([Windows.Automation.WindowPattern]::Pattern).Close() } catch {}
  }
}
Start-Sleep 1
$vs = [Windows.Forms.SystemInformation]::VirtualScreen
Note "screen $($vs.Width)x$($vs.Height); session $([Diagnostics.Process]::GetCurrentProcess().SessionId); user $env:USERNAME"
Shot 'desktop-before'

# --- Open the installer as a download: with the internet zone mark that a browser gives (SmartScreen reads it) ---
$copy = Join-Path $env:RUNNER_TEMP ([IO.Path]::GetFileName($Installer))
Copy-Item $Installer $copy -Force
Set-Content -Path $copy -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3`r`nHostUrl=https://github.com/mikepenzin/cm0102-web/releases/"
$before = @(Top-Windows | ForEach-Object { $_.Current.Name })
Note "windows before: $($before -join ', ')"
# Through Explorer, as a double-click: a security prompt then waits for its click without holding this script.
Start-Process -FilePath explorer.exe -ArgumentList "`"$copy`""
Note "opened the installer through Explorer"

$setup = $null
$end = (Get-Date).AddSeconds(60)
$warned = $false
while (-not $setup -and (Get-Date) -lt $end) {
  Start-Sleep -Milliseconds 500
  foreach ($w in Top-Windows) {
    $name = $w.Current.Name
    if ($name -like '*Setup*' -and $name -like '*Link*') { $setup = $w; break }
    # SmartScreen's window has no title; its "More info" is a link.
    if (-not $warned -and ((Named $w 'More info') -or $name -like '*protected your PC*' -or $name -like '*Security Warning*')) {
      $warned = $true
      Note "warning window: '$name' texts: $(Texts $w)"
      Front $w; Start-Sleep 1; Shot 'smartscreen' $w
      $more = Named $w 'More info'
      if ($more) {
        Click $more
        $run = Wait-For { Named $w 'Run anyway' } 10
        Shot 'smartscreen-more-info' $w
        Note "after More info: $(Texts $w)"
      } else {
        $run = Button $w 'Run'
      }
      if ($run) { Click $run; Note "clicked $($run.Current.Name)" } else { Note 'no Run anyway button found' }
    }
  }
}
if (-not $warned) { Note 'no SmartScreen or security warning appeared on this runner (Windows Server; see notes in the workflow)' }
if (-not $setup) {
  Shot 'no-installer-window'
  Note "the installer window did not appear; windows now: $((Top-Windows | ForEach-Object { $_.Current.Name }) -join ', ')"
  exit 1
}
Note "installer window: '$($setup.Current.Name)'"

# --- The installer's pages ---
# The window is found again for each page: NSIS builds its page after the window first shows.
# (There can be two windows of that name; the one with buttons is the page.)
function Setup-Window {
  $all = @(Top-Windows | Where-Object { $_.Current.Name -like '*Link Setup*' })
  $withButtons = $all | Where-Object { @(Buttons $_).Count -gt 0 } | Select-Object -First 1
  if ($withButtons) { $withButtons } else { $all | Select-Object -First 1 }
}
for ($page = 1; $page -le 12; $page++) {
  Start-Sleep -Milliseconds 900
  $setup = Wait-For { $w = Setup-Window; if ($w -and @(Buttons $w).Count -gt 0) { $w } } 15
  if (-not $setup) { Note "page ${page}: the installer window or its buttons are gone"; Shot ('page-{0}-no-buttons' -f $page); break }
  Front $setup
  Start-Sleep -Milliseconds 300
  $names = (Buttons $setup | ForEach-Object { $_.Current.Name }) -join ', '
  Note "page ${page}: buttons [$names]; texts: $(Texts $setup)"
  $install = Button $setup 'Install'
  $next = Button $setup 'Next*'
  $finish = Button $setup 'Finish'
  if ($finish) {
    $c = New-Object Windows.Automation.PropertyCondition $UIA::ControlTypeProperty, ([Windows.Automation.ControlType]::CheckBox)
    $run = $setup.FindAll($Tree::Descendants, $c) | Select-Object -First 1
    if ($run) {
      $t = $run.GetCurrentPattern([Windows.Automation.TogglePattern]::Pattern)
      if ($t.Current.ToggleState -ne 'On') { $t.Toggle() }
      Note "finish page check box: '$($run.Current.Name)' = $($t.Current.ToggleState)"
    }
    Shot 'finish' $setup
    Click $finish
    break
  }
  if ($install) {
    Shot ('page-{0}-before-install' -f $page) $setup
    Click $install
    # The copy takes about a second: pictures as fast as they come, while the progress page shows.
    for ($i = 0; $i -lt 12; $i++) {
      $w = Setup-Window
      if (-not $w -or (Button $w 'Finish')) { break }
      Shot 'installing' $w
      Start-Sleep -Milliseconds 150
    }
    continue
  }
  if ($next) {
    Shot ('page-{0}' -f $page) $setup
    Click $next
    continue
  }
  Shot ('page-{0}-unknown' -f $page) $setup
  Start-Sleep 2
}

# --- The app's first run (the finish page's "Run CM0102.app Link") ---
$app = Wait-For { Window-Named 'CM01/02.app Link' } 60
if (-not $app) {
  Note "the app's window did not appear; windows now: $((Top-Windows | ForEach-Object { $_.Current.Name }) -join ', ')"
  Shot 'no-app-window'
} else {
  Front $app
  Start-Sleep 6                        # WebView2 draws the page
  Shot 'app-first-run' $app
  # A game code typed in: what the friend sees for a game that is not open (the real relay answers).
  try {
    [Windows.Forms.SendKeys]::SendWait('22222222{ENTER}')
    Start-Sleep 4
    Shot 'app-game-not-open' $app
  } catch { Note "typing a code failed: $($_.Exception.Message)" }
}

# --- The Start menu entry ---
try {
  [W]::keybd_event(0x5B, 0, 0, [UIntPtr]::Zero); [W]::keybd_event(0x5B, 0, 2, [UIntPtr]::Zero)
  Start-Sleep 3
  [Windows.Forms.SendKeys]::SendWait('CM0102.app Link')
  Start-Sleep 4
  Shot 'start-menu'
  [Windows.Forms.SendKeys]::SendWait('{ESC}')
} catch { Note "Start menu: $($_.Exception.Message)" }
try {
  $lnk = Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs" -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue | Where-Object { $_.Name -like '*Link*' }
  Note "Start menu shortcuts: $(($lnk | ForEach-Object { $_.FullName }) -join '; ')"
  $reg = Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' -ErrorAction SilentlyContinue |
    ForEach-Object { Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue } | Where-Object { $_.DisplayName -like '*Link*' }
  Note "installed for the user (HKCU): $($reg.DisplayName) $($reg.DisplayVersion) at $($reg.InstallLocation)"
  Note "cm0102link:// registered for the user: $(Test-Path 'HKCU:\Software\Classes\cm0102link')"
} catch { Note "checks of the install: $($_.Exception.Message)" }
Note 'done'
