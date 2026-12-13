# Ejecuta un script de Blender sin interfaz con la versión de la Microsoft Store y muestra su registro.
#   powershell -File tools/blender/ejecutar.ps1 tools/blender/cabezas.py client/public/modelos [vega|risco]
param([Parameter(Mandatory)][string]$Script, [Parameter(ValueFromRemainingArguments)][string[]]$Resto)
$alias = "$env:LOCALAPPDATA\Microsoft\WindowsApps\BlenderFoundation.Blender_ppwjx1n5r4v9t\blender-launcher.exe"
if (-not (Test-Path $alias)) { $alias = (Get-Command blender -ErrorAction Stop).Source }
$log = Join-Path $env:TEMP "dommo-blender.log"
$env:DOMMO_LOG = $log
$args2 = @('-b', '--factory-startup', '-P', (Resolve-Path $Script).Path, '--') + ($Resto | ForEach-Object { if (Test-Path $_) { (Resolve-Path $_).Path } else { $_ } })
$p = Start-Process -FilePath $alias -ArgumentList ($args2 | ForEach-Object { "`"$_`"" }) -PassThru -Wait -WindowStyle Hidden
Get-Content $log
exit $p.ExitCode
