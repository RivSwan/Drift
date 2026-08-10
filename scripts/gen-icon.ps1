Add-Type -AssemblyName System.Drawing

$S = 1024
$bmp = New-Object System.Drawing.Bitmap($S, $S)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
$g.Clear([System.Drawing.Color]::Transparent)

$root = Split-Path -Parent $PSScriptRoot
$pfc = New-Object System.Drawing.Text.PrivateFontCollection
$pfc.AddFontFile((Join-Path $root "src\assets\fonts\DSEG7Classic-Bold.ttf"))
$fam = $pfc.Families[0]

$caseRect = New-Object System.Drawing.Rectangle(64, 140, 896, 744)
$radius = 90
$gp = New-Object System.Drawing.Drawing2D.GraphicsPath
$d = $radius * 2
$gp.AddArc($caseRect.X, $caseRect.Y, $d, $d, 180, 90)
$gp.AddArc($caseRect.Right - $d, $caseRect.Y, $d, $d, 270, 90)
$gp.AddArc($caseRect.Right - $d, $caseRect.Bottom - $d, $d, $d, 0, 90)
$gp.AddArc($caseRect.X, $caseRect.Bottom - $d, $d, $d, 90, 90)
$gp.CloseFigure()

$caseBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  $caseRect,
  [System.Drawing.ColorTranslator]::FromHtml("#f4f5f6"),
  [System.Drawing.ColorTranslator]::FromHtml("#8b8d91"),
  [System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
$g.FillPath($caseBrush, $gp)
$edgePen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#3a3c40"), 6)
$g.DrawPath($edgePen, $gp)

$btnBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#6a6c70"))
$g.FillRectangle($btnBrush, 40, 440, 28, 120)
$g.FillRectangle($btnBrush, 956, 440, 28, 120)

$lcdRect = New-Object System.Drawing.Rectangle(120, 220, 784, 584)
$lcdBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  $lcdRect,
  [System.Drawing.ColorTranslator]::FromHtml("#b8b193"),
  [System.Drawing.ColorTranslator]::FromHtml("#a9a285"),
  [System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
$g.FillRectangle($lcdBrush, $lcdRect)
$lcdPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#3a3c33"), 5)
$g.DrawRectangle($lcdPen, $lcdRect)

$labelFont = New-Object System.Drawing.Font("Arial", 26, [System.Drawing.FontStyle]::Bold)
$dimBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(90, 38,39,29))
$g.DrawString("ALARM  SIG", $labelFont, $dimBrush, 150, 248)
$brandFont = New-Object System.Drawing.Font("Arial", 28, [System.Drawing.FontStyle]::Bold)
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Far
$g.DrawString("DRIFT", $brandFont, $dimBrush, (New-Object System.Drawing.RectangleF(120,250,770,40)), $sf)

$segBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#1f2018"))
$timeFont = New-Object System.Drawing.Font($fam, 200, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$sf2 = New-Object System.Drawing.StringFormat
$sf2.Alignment = [System.Drawing.StringAlignment]::Center
$sf2.LineAlignment = [System.Drawing.StringAlignment]::Center
$timeRect = New-Object System.Drawing.RectangleF(120, 340, 784, 300)
$g.DrawString("12:47", $timeFont, $segBrush, $timeRect, $sf2)

$footFont = New-Object System.Drawing.Font("Arial", 22, [System.Drawing.FontStyle]::Bold)
$sf3 = New-Object System.Drawing.StringFormat
$sf3.Alignment = [System.Drawing.StringAlignment]::Center
$g.DrawString("LIGHT   MODE   START   RESET", $footFont, $dimBrush, (New-Object System.Drawing.RectangleF(120,740,784,40)), $sf3)

$out = Join-Path $root "app-icon.png"
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "saved $out"
