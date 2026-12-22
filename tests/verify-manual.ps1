param([int]$Port)
$ErrorActionPreference = 'Stop'
if (!$Port) {
    node "$PSScriptRoot/manual-server.js" powershell
    exit $LASTEXITCODE
}
$api = "http://127.0.0.1:$Port/api"
function Assert-Stock([int]$Expected) {
    $products = curl.exe -fsS "$api/products" | ConvertFrom-Json
    $p = $products | Where-Object { $_.id -eq 6 }
    Write-Output "stock=$($p.stock) sellable=$($p.sellable)"
    if ($LASTEXITCODE -or $p.stock -ne $Expected -or $p.sellable -ne $Expected) { throw 'Unexpected stock' }
}
function Invoke-OrderPost($Path, $Body, $Expected) {
    $response = $Body | curl.exe -sS -H 'Content-Type: application/json' --data-binary '@-' -w '\n%{http_code}' "$api/orders$Path"
    if ($LASTEXITCODE -or $response[-1] -ne "$Expected") { throw "Unexpected response $response" }
    return $response[0] | ConvertFrom-Json
}
$body = '{"items":[{"id":6,"qty":1}]}'
Assert-Stock 1
$sale = Invoke-OrderPost '' $body 201
Write-Output "Sale 201 order=$($sale.id)"
Assert-Stock 0
$null = Invoke-OrderPost '' $body 409
Write-Output 'Oversell 409'
$null = Invoke-OrderPost "/$($sale.id)/cancel" '{}' 200
Write-Output 'Cancel 200'
Assert-Stock 1
$null = Invoke-OrderPost "/$($sale.id)/cancel" '{}' 400
Write-Output 'Retry 400'
Assert-Stock 1
