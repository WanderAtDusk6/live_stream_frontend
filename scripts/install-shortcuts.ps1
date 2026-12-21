# Recreate the two desktop shortcuts after moving the project or changing the desktop folder.
$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
$launcher = Join-Path $PSScriptRoot "launch-studio.ps1"
$powershell = Join-Path $env:WINDIR "System32\WindowsPowerShell\v1.0\powershell.exe"
$desktop = [Environment]::GetFolderPath("Desktop")
$shell = New-Object -ComObject WScript.Shell
$entries = @(
  @{
    Name = "直播工作室-进入直播间.lnk"
    Target = "live"
    Description = "启动直播工作室并打开直播间（需要时会自动启动本机服务）"
  },
  @{
    Name = "直播工作室-管理公告.lnk"
    Target = "manage"
    Description = "打开独立公告播控台，编辑并发布直播间公告"
  }
)
foreach ($entry in $entries) {
  $path = Join-Path $desktop $entry.Name
  $shortcut = $shell.CreateShortcut($path)
  $shortcut.TargetPath = $powershell
  $shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`" -Target $($entry.Target)"
  $shortcut.WorkingDirectory = $projectRoot
  $shortcut.Description = $entry.Description
  $shortcut.IconLocation = "$env:WINDIR\System32\shell32.dll,137"
  $shortcut.WindowStyle = 7
  $shortcut.Save()
  Write-Output "Created: $path"
}
