$ErrorActionPreference = 'Stop'

$Gateway = $env:GATEWAY_URL
if ([string]::IsNullOrWhiteSpace($Gateway)) {
    $Gateway = 'http://localhost:4000'
}

function Invoke-JsonPost {
    param(
        [string]$Uri,
        [object]$Body,
        [hashtable]$Headers
    )

    $json = $Body | ConvertTo-Json -Depth 10
    return Invoke-RestMethod -Method Post -Uri $Uri -ContentType 'application/json' -Body $json -Headers $Headers
}

Write-Host "Running e2e smoke test against $Gateway" -ForegroundColor Cyan

$buyerEmail = "buyer_smoke_$([Guid]::NewGuid().ToString('N').Substring(0, 8))@example.com"
$sellerStoreId = "store-smoke-$([Guid]::NewGuid().ToString('N').Substring(0, 6))"

Write-Host '1) Register buyer and seller' -ForegroundColor Yellow
Invoke-JsonPost -Uri "$Gateway/auth/register" -Body @{
    email = $buyerEmail
    password = 'Password123!'
    role = 'buyer'
}

Invoke-JsonPost -Uri "$Gateway/auth/register" -Body @{
    email = "seller_$sellerStoreId@example.com"
    password = 'Password123!'
    role = 'seller'
    storeId = $sellerStoreId
}

Write-Host '2) Buyer login and token fetch' -ForegroundColor Yellow
$login = Invoke-JsonPost -Uri "$Gateway/auth/login" -Body @{
    email = $buyerEmail
    password = 'Password123!'
    scope = 'orders:create orders:read'
}

if (-not $login.accessToken) {
    throw 'Login did not return accessToken.'
}

$headers = @{ Authorization = "Bearer $($login.accessToken)" }

Write-Host '3) Place a synthetic order' -ForegroundColor Yellow
$order = Invoke-JsonPost -Uri "$Gateway/orders" -Headers $headers -Body @{
    items = @(
        @{
            productId = 'smoke-product-1'
            sellerId = $sellerStoreId
            qty = 1
            price = 25
        }
    )
    shippingAddress = @{
        street = '123 Smoke St'
        city = 'Boston'
        zip = '02110'
        country = 'US'
    }
}

$orderId = $order.order._id
if (-not $orderId) {
    throw 'Order creation did not return order id.'
}

Write-Host '4) Fetch my orders and verify order exists' -ForegroundColor Yellow
$myOrders = Invoke-RestMethod -Method Get -Uri "$Gateway/orders/my-orders" -Headers $headers
$found = $myOrders | Where-Object { $_._id -eq $orderId }
if (-not $found) {
    throw "Order $orderId was not found in my-orders response."
}

Write-Host 'Smoke test completed successfully.' -ForegroundColor Green
Write-Host "OrderId: $orderId"
