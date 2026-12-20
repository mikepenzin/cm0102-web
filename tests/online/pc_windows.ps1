# Run on the Windows PC with an existing, authorized game installation.
# The game itself makes the connection. This script never takes the one-use arming.
[CmdletBinding()]
param(
    [string]$ProcessName = 'cm0102',
    [ValidateRange(10,600)][int]$WaitSeconds = 120
)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This check requires Windows.' }
if ($ProcessName -notmatch '^[A-Za-z0-9._ -]+$') { throw 'Expected a process name without wildcards.' }
$game = @(Get-Process -Name $ProcessName -ErrorAction SilentlyContinue)
if ($game.Count -ne 1) { throw 'Start exactly one game first. Use -ProcessName for a different executable name without .exe.' }
$info = Invoke-RestMethod -Uri 'https://online.cm0102.app/v1/pc' -TimeoutSec 10 -MaximumRedirection 0
$relay = [System.Net.IPAddress]::Parse($info.address)
if ($relay.AddressFamily -ne 'InterNetwork') { throw 'The relay must advertise IPv4.' }

function Get-GameConnection {
    if ($game[0].HasExited) { throw 'The game exited.' }
    Get-NetTCPConnection -State Established -RemotePort 6667 -RemoteAddress $relay.IPAddressToString -OwningProcess $game[0].Id -ErrorAction SilentlyContinue
}

if (Get-GameConnection) { throw 'Already connected. Start with a fresh test join.' }
Write-Host 'On this PC, arm the disposable invite once and join its advertised address in the game.'
$deadline = [DateTime]::UtcNow.AddSeconds($WaitSeconds)
do {
    $connection = Get-GameConnection | Select-Object -First 1
    if ($connection) { break }
    Start-Sleep -Milliseconds 250
} while ([DateTime]::UtcNow -lt $deadline)
if (-not $connection) { throw 'No established game connection observed before timeout.' }
Write-Host 'Game TCP connection observed. Check the first screen, then open another screen in the game.'
$answer = Read-Host 'Type YES only if both screens rendered correctly'
if ($answer -cne 'YES') { throw 'Rendering or interaction was not confirmed.' }
$same = Get-GameConnection | Where-Object { $_.LocalPort -eq $connection.LocalPort -and $_.CreationTime -eq $connection.CreationTime }
if (-not $same) { throw 'The original game connection did not survive the screen change.' }
Write-Host 'PASS - same game connection, both screens confirmed by the tester.'
