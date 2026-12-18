$files = @(
  'javascript/theme.js',
  'javascript/supabase-client.js',
  'javascript/images.js',
  'javascript/database.js',
  'javascript/catalog.js',
  'javascript/prices.js',
  'javascript/features.js',
  'javascript/benchmark.js',
  'javascript/supabase-sync.js',
  'javascript/auth-modal.js',
  'javascript/notifications.js',
  'javascript/messaging.js',
  'javascript/reviews.js',
  'javascript/profile.js',
  'javascript/terms.js',
  'javascript/wishlist.js',
  'javascript/image-viewer.js',
  'javascript/inventory.js',
  'javascript/packages.js',
  'javascript/app.js'
)

$combined = ""
foreach ($file in $files) {
  $fullPath = Join-Path $PSScriptRoot $file
  if (Test-Path $fullPath) {
    $content = [System.IO.File]::ReadAllText($fullPath, [System.Text.Encoding]::UTF8)
    $combined += "`n" + $content + "`n;`n"
  } else {
    Write-Warning "File not found: $fullPath"
  }
}

$outputPath = Join-Path $PSScriptRoot "javascript/system.js"
[System.IO.File]::WriteAllText($outputPath, $combined, [System.Text.Encoding]::UTF8)
Write-Host "Successfully generated: javascript/system.js ($($combined.Length) bytes)"

# Bundle CSS into a single stylesheet for maximum Mobile PageSpeed score
$cssFiles = @(
  'css/main.css',
  'css/store-extra.css',
  'css/landing.css',
  'css/features.css',
  'css/new-features.css',
  'css/inventory.css',
  'css/animations.css',
  'css/enhancements.css',
  'css/footer.css',
  'css/ui-luxury.css'
)

$combinedCss = ""
foreach ($file in $cssFiles) {
  $fullPath = Join-Path $PSScriptRoot $file
  if (Test-Path $fullPath) {
    $content = [System.IO.File]::ReadAllText($fullPath, [System.Text.Encoding]::UTF8)
    $combinedCss += "`n/* === " + $file + " === */`n" + $content + "`n"
  } else {
    Write-Warning "CSS file not found: $fullPath"
  }
}

$cssOutputPath = Join-Path $PSScriptRoot "css/bundle.css"
[System.IO.File]::WriteAllText($cssOutputPath, $combinedCss, [System.Text.Encoding]::UTF8)
Write-Host "Successfully generated: css/bundle.css ($($combinedCss.Length) bytes)"
