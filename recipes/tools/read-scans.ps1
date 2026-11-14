# Windows' installed English OCR runs locally; no scan leaves the computer.
# Run with Windows PowerShell 5: powershell.exe -File recipes/tools/read-scans.ps1
param([string]$Project = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Foundation, ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod } | Select-Object -First 1
function Await($Operation, $ResultType) {
    $task = $asTask.MakeGenericMethod($ResultType).Invoke($null, @($Operation))
    try { $task.Wait() } catch { throw $task.Exception.Flatten().InnerExceptions[0] }
    $task.Result
}
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language 'en-US'))
$reviewImages = Join-Path (Split-Path $Project -Parent) '.recipe-work/ocr-images'
python (Join-Path $PSScriptRoot 'prepare-ocr.py')
if ($LASTEXITCODE -ne 0) { throw 'Could not prepare OCR input images.' }
$inventory = Get-Content -LiteralPath (Join-Path $Project 'data/scans.json') -Raw | ConvertFrom-Json
$scans = $inventory | ForEach-Object { @{ id = $_.id; path = Join-Path $reviewImages "$($_.id).jpg" } }
$output = Join-Path (Split-Path $Project -Parent) '.recipe-work/ocr.jsonl'
$done = @{}
if (Test-Path -LiteralPath $output) {
    Get-Content -LiteralPath $output | ForEach-Object { $row = $_ | ConvertFrom-Json; $done[$row.id] = $true }
}
$count = 0
foreach ($scan in $scans) {
    if ($done.ContainsKey($scan.id)) { continue }
    $path = $scan.path
    $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
    $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $lines = @($result.Lines | ForEach-Object {
        $first = $_.Words | Select-Object -First 1
        @{ text = $_.Text; y = $first.BoundingRect.Y; height = $first.BoundingRect.Height }
    })
    @{ id = $scan.id; text = $result.Text; lines = $lines } | ConvertTo-Json -Depth 6 -Compress | Add-Content -LiteralPath $output -Encoding UTF8
    $bitmap.Dispose()
    $stream.Dispose()
    $count++
    if ($count % 25 -eq 0) { Write-Output "Read $count scans" }
}
Write-Output 'OCR complete'
