Add-Type -AssemblyName System.Drawing

$sizes = @(16, 48, 128)

foreach ($s in $sizes) {
    $bitmap = New-Object System.Drawing.Bitmap($s, $s)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(102, 126, 234))
    $graphics.FillRectangle($brush, 0, 0, $s, $s)
    
    $fontSize = [Math]::Max(6, [int]($s * 0.5))
    $font = New-Object System.Drawing.Font("Arial", $fontSize, [System.Drawing.FontStyle]::Bold)
    $textBrush = [System.Drawing.Brushes]::White
    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rectF = New-Object System.Drawing.RectangleF(0, 0, $s, $s)
    $graphics.DrawString("F", $font, $textBrush, $rectF, $format)
    
    $bitmap.Save("icon$s.png", [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose()
    $bitmap.Dispose()
    Write-Host "Created icon$s.png"
}
