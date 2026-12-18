$file = 'javascript/admin.js'
$text = [System.IO.File]::ReadAllText($file, [System.Text.Encoding]::UTF8)

$lines = $text.Split("`n")
for ($i = 0; $i -lt $lines.Length; $i++) {
    $line = $lines[$i]
    if ($line -match 'toLocaleDateString' -or $line -match 'formatDate' -or $line -match 'orderDateStr') {
        Write-Host "Line $($i+1): $($line.Trim())"
    }
}

