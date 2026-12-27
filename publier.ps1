# Windows PowerShell et PowerShell 7
$ErrorActionPreference = 'Stop'
$python = Join-Path $HOME '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
if ($env:PYTHON_BIN) { $python = $env:PYTHON_BIN }
if (!(Test-Path -LiteralPath $python)) { $python = 'python' }
& $python -X utf8 (Join-Path $PSScriptRoot 'scripts\publish.py') @args
exit $LASTEXITCODE
