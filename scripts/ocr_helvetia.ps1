param([Parameter(Mandatory=$true)][string]$id, [string]$Cache="$PSScriptRoot\..\sources\cache\helvetia")
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$null=[Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-WinOperation($op,[Type]$type) {
 $task=$asTask.MakeGenericMethod($type).Invoke($null,@($op))
 $task.GetAwaiter().GetResult()
}
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if(!$engine){throw 'No OCR language'}
$dir="$Cache\ocr"
New-Item -ItemType Directory -Force $dir | Out-Null
 foreach($file in Get-ChildItem -LiteralPath "$Cache\scans\$id" -Filter '*.jpg'){
  $target="$dir/$id-$($file.BaseName).json"
  if(Test-Path $target){continue}
  $sf=Wait-WinOperation ([Windows.Storage.StorageFile]::GetFileFromPathAsync($file.FullName)) ([Windows.Storage.StorageFile])
  $st=Wait-WinOperation ($sf.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec=Wait-WinOperation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($st)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap=Wait-WinOperation ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  try {
   $res=Wait-WinOperation ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
   $lines=foreach($line in $res.Lines){
     $words=foreach($word in $line.Words){
       $box=$word.BoundingRect
       ,@($word.Text,[int]$box.X,[int]$box.Y,[int]$box.Width,[int]$box.Height)
     }
     ,@($words)
   }
   [IO.File]::WriteAllText($target,(@{width=$bitmap.PixelWidth;height=$bitmap.PixelHeight;lines=@($lines)}|ConvertTo-Json -Compress -Depth 7))
  }finally{$bitmap.Dispose();$st.Dispose()}
 }
 Write-Output $id
