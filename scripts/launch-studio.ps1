[CmdletBinding()]
param(
  [ValidateSet("live", "manage")]
  [string]$Target = "live",
  [switch]$NoOpen,
  [switch]$ForceRebuild
)

# Double-click entry points call this script through powershell.exe -WindowStyle Hidden.
# Keep this file ASCII-only so Windows PowerShell 5.1 reads it reliably.
$ErrorActionPreference = "Stop"
$script:RuntimeDir = Join-Path (Split-Path -Parent $PSScriptRoot) ".runtime"
$script:LauncherLog = Join-Path $script:RuntimeDir "launcher.log"
$script:ProjectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
$script:Node = $null

function Write-LauncherLog {
  param([string]$Message)
  if (-not (Test-Path -LiteralPath $script:RuntimeDir)) {
    New-Item -ItemType Directory -Path $script:RuntimeDir -Force | Out-Null
  }
  $line = "{0} [{1}] {2}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $Target, $Message
  Add-Content -LiteralPath $script:LauncherLog -Value $line -Encoding UTF8
}

function Show-LauncherError {
  param([string]$Message)
  try { Write-LauncherLog ("ERROR: " + $Message) } catch {}
  try {
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show(
      $Message,
      "Live Studio",
      [System.Windows.Forms.MessageBoxButtons]::OK,
      [System.Windows.Forms.MessageBoxIcon]::Error
    ) | Out-Null
  } catch {
    [Console]::Error.WriteLine($Message)
  }
}

function Find-Node {
  # Volta's PATH entry is a small shim that starts extra cmd/node children.
  # Ask it for the real executable so the recorded PID owns the listening server.
  $voltaCommand = Get-Command volta.exe -ErrorAction SilentlyContinue
  if ($voltaCommand) {
    try {
      $resolved = @(& $voltaCommand.Source which node 2>$null) | Select-Object -First 1
      if ($LASTEXITCODE -eq 0 -and $resolved -and (Test-Path -LiteralPath ([string]$resolved))) {
        return ([string]$resolved).Trim()
      }
    } catch {}
  }
  $command = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($command -and (Test-Path -LiteralPath $command.Source)) { return $command.Source }
  $fallbacks = @(
    (Join-Path $env:ProgramFiles "Volta\node.exe"),
    (Join-Path $env:LOCALAPPDATA "Volta\node.exe"),
    (Join-Path $env:ProgramFiles "nodejs\node.exe")
  )
  foreach ($candidate in $fallbacks) {
    if ($candidate -and (Test-Path -LiteralPath $candidate)) { return $candidate }
  }
  throw "Cannot find Node.js. Install Node.js or add it to PATH, then try again."
}

function Test-StudioServer {
  param([int]$Port)
  try {
    $data = Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/api/content" -f $Port) -TimeoutSec 2
    return ($null -ne $data.slides -and $null -ne $data.interval)
  } catch {
    return $false
  }
}

function Test-OwnProcess {
  param($ProcessId)
  try {
    $process = Get-CimInstance Win32_Process -Filter ("ProcessId = {0}" -f [int]$ProcessId) -ErrorAction Stop
    if (-not $process -or -not $process.CommandLine) { return $false }
    $needle = $script:ProjectRoot.ToLowerInvariant()
    $commandLine = $process.CommandLine.ToLowerInvariant()
    return ($commandLine.Contains($needle) -and $commandLine.Contains("start"))
  } catch {
    return $false
  }
}

function Stop-StudioProcess {
  param($State)
  if (-not $State -or -not $State.pid) { return }
  $process = Get-Process -Id ([int]$State.pid) -ErrorAction SilentlyContinue
  if (-not $process) { return }
  # Only stop the process recorded by this launcher, and only after checking its command line.
  if (Test-OwnProcess -ProcessId $State.pid) {
    Write-LauncherLog ("Stopping the launcher's previous server: PID " + $State.pid)
    # /T also closes Volta's cmd/node children, leaving no hidden process behind.
    & taskkill.exe /PID ([int]$State.pid) /T /F 2>$null | Out-Null
    Start-Sleep -Milliseconds 450
  }
}

function Get-NeedsBuild {
  param([string]$BuildIdFile)
  if ($ForceRebuild -or -not (Test-Path -LiteralPath $BuildIdFile)) { return $true }
  $builtAt = (Get-Item -LiteralPath $BuildIdFile).LastWriteTimeUtc
  $roots = @("app", "components", "lib", "hooks")
  $files = @()
  foreach ($root in $roots) {
    $path = Join-Path $script:ProjectRoot $root
    if (Test-Path -LiteralPath $path) {
      $files += Get-ChildItem -LiteralPath $path -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Extension -in @(".ts", ".tsx", ".js", ".jsx", ".css") }
    }
  }
  foreach ($name in @("package.json", "next.config.mjs", "postcss.config.mjs", "tsconfig.json")) {
    $path = Join-Path $script:ProjectRoot $name
    if (Test-Path -LiteralPath $path) { $files += Get-Item -LiteralPath $path }
  }
  foreach ($file in $files) {
    if ($file.LastWriteTimeUtc -gt $builtAt) { return $true }
  }
  return $false
}

function Find-FreePort {
  foreach ($port in 3003..3020) {
    $listener = $null
    try {
      $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $port)
      $listener.Start()
      $listener.Stop()
      return $port
    } catch {
      if ($listener) { try { $listener.Stop() } catch {} }
    }
  }
  throw "No free local port was found between 3003 and 3020."
}

function Read-TextTail {
  param([string]$Path, [int]$MaxLength = 900)
  if (-not (Test-Path -LiteralPath $Path)) { return "" }
  $text = (Get-Content -LiteralPath $Path -Raw -ErrorAction SilentlyContinue)
  if (-not $text) { return "" }
  if ($text.Length -gt $MaxLength) { $text = $text.Substring($text.Length - $MaxLength) }
  return $text.Trim()
}

try {
  Write-LauncherLog ("Launcher opened for " + $Target)
  $script:Node = Find-Node
  $nextCli = Join-Path $script:ProjectRoot "node_modules\next\dist\bin\next"
  if (-not (Test-Path -LiteralPath $nextCli)) {
    throw "Next.js is not installed. In live_stream_frontend, run pnpm install once, then use the shortcut again."
  }

  # Set this in this process only; both build and start children inherit it.
  # next.config.mjs then writes/reads .next-studio instead of sharing .next with next dev.
  $env:LIVE_STUDIO_PROD = "1"
  $buildIdFile = Join-Path $script:ProjectRoot ".next-studio\BUILD_ID"
  $stateFile = Join-Path $script:RuntimeDir "server.json"
  $state = $null
  if (Test-Path -LiteralPath $stateFile) {
    try { $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json } catch {}
  }

  $needsBuild = Get-NeedsBuild -BuildIdFile $buildIdFile
  if ($needsBuild -and $state) {
    Stop-StudioProcess -State $state
    $state = $null
  }

  if ($needsBuild) {
    Write-LauncherLog "Building the production files..."
    $buildOut = Join-Path $script:RuntimeDir "build.out.log"
    $buildErr = Join-Path $script:RuntimeDir "build.err.log"
    $buildArgs = '"{0}" build' -f $nextCli
    $build = Start-Process -FilePath $script:Node -ArgumentList $buildArgs -WorkingDirectory $script:ProjectRoot -RedirectStandardOutput $buildOut -RedirectStandardError $buildErr -WindowStyle Hidden -PassThru -Wait
    if ($build.ExitCode -ne 0) {
      $detail = Read-TextTail -Path $buildErr
      if (-not $detail) { $detail = Read-TextTail -Path $buildOut }
      throw ("Production build failed (exit " + $build.ExitCode + "). Details: " + $script:RuntimeDir + "\build.err.log`n" + $detail)
    }
    Write-LauncherLog "Production build finished."
  }

  $buildId = (Get-Content -LiteralPath $buildIdFile -Raw).Trim()
  $reuse = $false
  if ($state -and $state.pid -and $state.port) {
    $alive = Get-Process -Id ([int]$state.pid) -ErrorAction SilentlyContinue
    if ($alive -and $state.buildId -eq $buildId -and (Test-StudioServer -Port ([int]$state.port))) {
      $reuse = $true
    } else {
      Stop-StudioProcess -State $state
    }
  }

  if ($reuse) {
    $port = [int]$state.port
    Write-LauncherLog ("Reusing the running server on port " + $port)
  } else {
    $port = Find-FreePort
    Write-LauncherLog ("Starting the production server on 127.0.0.1:" + $port)
    $serverOut = Join-Path $script:RuntimeDir "server.out.log"
    $serverErr = Join-Path $script:RuntimeDir "server.err.log"
    $serverArgs = '"{0}" start -H 127.0.0.1 -p {1}' -f $nextCli, $port
    $server = Start-Process -FilePath $script:Node -ArgumentList $serverArgs -WorkingDirectory $script:ProjectRoot -RedirectStandardOutput $serverOut -RedirectStandardError $serverErr -WindowStyle Hidden -PassThru
    $deadline = (Get-Date).AddSeconds(35)
    $ready = $false
    while ((Get-Date) -lt $deadline) {
      if ($server.HasExited) { break }
      if (Test-StudioServer -Port $port) { $ready = $true; break }
      Start-Sleep -Milliseconds 300
    }
    if (-not $ready) {
      if (-not $server.HasExited) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
      $detail = Read-TextTail -Path $serverErr
      if (-not $detail) { $detail = Read-TextTail -Path $serverOut }
      throw ("The local server did not become ready. Details: " + $script:RuntimeDir + "\server.err.log`n" + $detail)
    }
    $newState = [ordered]@{
      pid = $server.Id
      port = $port
      buildId = $buildId
      startedAt = (Get-Date).ToString("o")
      target = $Target
    }
    $stateJson = $newState | ConvertTo-Json
    [System.IO.File]::WriteAllText($stateFile, $stateJson, (New-Object System.Text.UTF8Encoding($false)))
    Write-LauncherLog ("Server ready (PID " + $server.Id + ").")
  }

  if (-not $NoOpen) {
    $route = if ($Target -eq "manage") { "/announcements" } else { "/live_stream_ui" }
    Start-Process ("http://127.0.0.1:{0}{1}" -f $port, $route) | Out-Null
    Write-LauncherLog ("Opened " + $route)
  }
  exit 0
} catch {
  Show-LauncherError $_.Exception.Message
  exit 1
}
