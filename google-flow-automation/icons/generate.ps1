Add-Type -AssemblyName System.Drawing

function Draw-GeminiIcon($size, $path) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    
    $scale = $size / 128.0
    $center = $size / 2
    $radius = ($size / 2) - (2 * $scale)
    
    # Background gradient (purple to pink)
    $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rect,
        [System.Drawing.Color]::FromArgb(139, 92, 246),  # Purple
        [System.Drawing.Color]::FromArgb(236, 72, 153),  # Pink
        45
    )
    
    # Draw circle background
    $g.FillEllipse($bgBrush, (2*$scale), (2*$scale), ($size - 4*$scale), ($size - 4*$scale))
    
    # Inner ring
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(50, 255, 255, 255), (2 * $scale))
    $g.DrawEllipse($ringPen, (10*$scale), (10*$scale), ($size - 20*$scale), ($size - 20*$scale))
    
    # Star/Sparkle shape
    $starBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(240, 255, 255, 255))
    
    $points = @(
        [System.Drawing.PointF]::new($center, $size * 0.19),           # top
        [System.Drawing.PointF]::new($size * 0.53, $size * 0.44),      # top-right
        [System.Drawing.PointF]::new($size * 0.78, $center),           # right
        [System.Drawing.PointF]::new($size * 0.53, $size * 0.56),      # bottom-right
        [System.Drawing.PointF]::new($center, $size * 0.81),           # bottom
        [System.Drawing.PointF]::new($size * 0.47, $size * 0.56),      # bottom-left
        [System.Drawing.PointF]::new($size * 0.22, $center),           # left
        [System.Drawing.PointF]::new($size * 0.47, $size * 0.44)       # top-left
    )
    
    $g.FillPolygon($starBrush, $points)
    
    # Small accent dots
    $dotBrush1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 255, 255, 255))
    $g.FillEllipse($dotBrush1, ($size * 0.64), ($size * 0.29), (6 * $scale), (6 * $scale))
    
    $dotBrush2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150, 255, 255, 255))
    $g.FillEllipse($dotBrush2, ($size * 0.31), ($size * 0.67), (5 * $scale), (5 * $scale))
    
    $dotBrush3 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(120, 255, 255, 255))
    $g.FillEllipse($dotBrush3, ($size * 0.68), ($size * 0.64), (4 * $scale), (4 * $scale))
    
    # Save
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    
    # Cleanup
    $g.Dispose()
    $bmp.Dispose()
    $bgBrush.Dispose()
    $ringPen.Dispose()
    $starBrush.Dispose()
    
    Write-Host "Created: $path"
}

# Generate icons
Draw-GeminiIcon 16 "..\icon16.png"
Draw-GeminiIcon 48 "..\icon48.png"
Draw-GeminiIcon 128 "..\icon128.png"

Write-Host "`nAll icons generated!"
