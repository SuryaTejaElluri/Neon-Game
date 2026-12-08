# Makes the site icons from one source picture and writes assets/logo/icon-512.png, icon-192.png,
# icon-32.png and favicon.ico.
# Usage:  powershell -ExecutionPolicy Bypass -File tools\make-icon.ps1 -Src picture.png [-Fit] [-Pad 0.04] [-Zoom 1.0] [-DX 0] [-DY 0] [-Round]
#   -Fit   crop to the non-transparent part of a cut-out picture (keeps the transparent background)
#   -Pad   empty margin around the fitted picture (fraction of the icon size)
#   Zoom > 1 crops tighter; DX / DY shift the crop centre (fraction of the image height). Used without -Fit.
#   -Round clips to a rounded square, like a phone app icon.
param([Parameter(Mandatory)][string]$Src, [switch]$Fit, [double]$Pad = 0.04, [double]$Zoom = 1.0,
      [double]$DX = 0, [double]$DY = 0, [switch]$Round, [string]$Out = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
if (-not $Out) { $Out = Join-Path $root 'assets\logo' }
$img = New-Object System.Drawing.Bitmap((Resolve-Path $Src).Path)

if ($Fit) {
  # bounding box of pixels that are clearly visible (alpha > 40)
  $rect = New-Object System.Drawing.Rectangle(0, 0, $img.Width, $img.Height)
  $data = $img.LockBits($rect, 'ReadOnly', [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bytes = New-Object byte[] ($data.Stride * $img.Height)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  $img.UnlockBits($data)
  $minX = $img.Width; $minY = $img.Height; $maxX = -1; $maxY = -1
  for ($y = 0; $y -lt $img.Height; $y++) {
    $row = $y * $data.Stride
    for ($x = 0; $x -lt $img.Width; $x++) {
      if ($bytes[$row + $x * 4 + 3] -gt 40) {
        if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
        if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
      }
    }
  }
  $w = $maxX - $minX + 1; $h = $maxY - $minY + 1
  $side = [Math]::Max($w, $h) / (1 - 2 * $Pad)
  $cx = $minX + $w / 2; $cy = $minY + $h / 2
} else {
  $side = [Math]::Min($img.Width, $img.Height) / $Zoom
  $cx = $img.Width / 2 + $DX * $img.Height; $cy = $img.Height / 2 + $DY * $img.Height
}
$crop = New-Object System.Drawing.RectangleF(($cx - $side / 2), ($cy - $side / 2), $side, $side)

function Save-Icon([int]$size, [string]$file) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent)
  if ($Round) {
    $r = $size * 0.22; $d = $r * 2; $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddArc(0, 0, $d, $d, 180, 90); $p.AddArc($size - $d, 0, $d, $d, 270, 90)
    $p.AddArc($size - $d, $size - $d, $d, $d, 0, 90); $p.AddArc(0, $size - $d, $d, $d, 90, 90); $p.CloseFigure()
    $g.SetClip($p)
  }
  $g.DrawImage($img, (New-Object System.Drawing.RectangleF(0, 0, $size, $size)), $crop, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose(); $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  Write-Output "$file"
}
Save-Icon 512 (Join-Path $Out 'icon-512.png')
Save-Icon 192 (Join-Path $Out 'icon-192.png')
Save-Icon 32 (Join-Path $Out 'icon-32.png')
# favicon.ico: a single 32x32 PNG wrapped in an ICO header
$png = [System.IO.File]::ReadAllBytes((Join-Path $Out 'icon-32.png'))
$ms = New-Object System.IO.MemoryStream; $bw = New-Object System.IO.BinaryWriter($ms)
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]1)
$bw.Write([Byte]32); $bw.Write([Byte]32); $bw.Write([Byte]0); $bw.Write([Byte]0)
$bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$png.Length); $bw.Write([UInt32]22); $bw.Write($png)
[System.IO.File]::WriteAllBytes((Join-Path $root 'favicon.ico'), $ms.ToArray())
Write-Output (Join-Path $root 'favicon.ico')
$img.Dispose()
