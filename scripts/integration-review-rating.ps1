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

function Invoke-JsonPatch {
    param(
        [string]$Uri,
        [object]$Body,
        [hashtable]$Headers
    )

    $json = $Body | ConvertTo-Json -Depth 10
    return Invoke-RestMethod -Method Patch -Uri $Uri -ContentType 'application/json' -Body $json -Headers $Headers
}

function Wait-Until {
    param(
        [scriptblock]$Condition,
        [int]$TimeoutSeconds = 30,
        [int]$IntervalMs = 1000,
        [string]$FailureMessage = 'Timed out waiting for condition.'
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $result = & $Condition
        if ($result) {
            return $true
        }
        Start-Sleep -Milliseconds $IntervalMs
    }

    throw $FailureMessage
}

Write-Host "Running integration review-rating test against $Gateway" -ForegroundColor Cyan

$seed = [Guid]::NewGuid().ToString('N').Substring(0, 8)
$buyerEmail = "buyer_review_$seed@example.com"
$sellerStoreId = "store-review-$seed"
$sellerEmail = "seller_review_$seed@example.com"
$password = 'Password123!'

Write-Host '1) Register buyer and seller' -ForegroundColor Yellow
Invoke-JsonPost -Uri "$Gateway/auth/register" -Body @{
    email = $buyerEmail
    password = $password
    role = 'buyer'
} | Out-Null

Invoke-JsonPost -Uri "$Gateway/auth/register" -Body @{
    email = $sellerEmail
    password = $password
    role = 'seller'
    storeId = $sellerStoreId
} | Out-Null

Write-Host '2) Login participants' -ForegroundColor Yellow
$buyerLogin = Invoke-JsonPost -Uri "$Gateway/auth/login" -Body @{
    email = $buyerEmail
    password = $password
    scope = 'orders:create orders:read reviews:write'
}

$sellerLogin = Invoke-JsonPost -Uri "$Gateway/auth/login" -Body @{
    email = $sellerEmail
    password = $password
    scope = 'catalog:write shipping:write orders:fulfil'
}

$adminLogin = Invoke-JsonPost -Uri "$Gateway/auth/login" -Body @{
    email = 'admin@example.com'
    password = 'Password123!'
    scope = 'reviews:moderate'
}

if (-not $buyerLogin.accessToken) { throw 'Buyer login failed' }
if (-not $sellerLogin.accessToken) { throw 'Seller login failed' }
if (-not $adminLogin.accessToken) { throw 'Admin login failed' }

$buyerHeaders = @{ Authorization = "Bearer $($buyerLogin.accessToken)" }
$sellerHeaders = @{ Authorization = "Bearer $($sellerLogin.accessToken)" }
$adminHeaders = @{ Authorization = "Bearer $($adminLogin.accessToken)" }

Write-Host '3) Seller creates product' -ForegroundColor Yellow
$productResponse = Invoke-JsonPost -Uri "$Gateway/catalog" -Headers $sellerHeaders -Body @{
    title = "Review Test Product $seed"
    category = "Testing"
    price = 100
    initialQuantity = 50
    status = 'active'
}
$productId = $productResponse._id
if (-not $productId) { throw 'Product creation failed' }

Write-Host '4) Buyer places order' -ForegroundColor Yellow
$orderResponse = Invoke-JsonPost -Uri "$Gateway/orders" -Headers $buyerHeaders -Body @{
    items = @(
        @{
            productId = $productId
            sellerId = $sellerStoreId
            qty = 1
            price = 100
        }
    )
    shippingAddress = @{
        street = '123 Rating Rd'
        city = 'Seattle'
        zip = '98101'
        country = 'US'
    }
}
$orderId = $orderResponse.order._id
if (-not $orderId) { throw 'Order creation failed' }

Write-Host '5) Process order to delivered state' -ForegroundColor Yellow
# Wait for payment capture locally (escrow)
Wait-Until -TimeoutSeconds 20 -FailureMessage 'Payment was not escrowed' -Condition {
    try {
        $payment = Invoke-RestMethod -Method Get -Uri "$Gateway/payments/$orderId" -Headers $buyerHeaders
        return ($payment.status -eq 'held_in_escrow' -or $payment.status -eq 'released_to_seller')
    } catch {
        return $false
    }
}

Invoke-JsonPatch -Uri "$Gateway/orders/$orderId/status" -Headers $sellerHeaders -Body @{ status = 'processing' } | Out-Null

$trackingNumber = "TRK-REV-$seed"
Invoke-JsonPost -Uri "$Gateway/shipping/create" -Headers $sellerHeaders -Body @{
    orderId = $orderId
    carrier = 'FedEx'
    trackingNumber = $trackingNumber
    estimatedDelivery = (Get-Date).AddDays(1).ToString('o')
} | Out-Null

Invoke-JsonPost -Uri "$Gateway/shipping/webhook/carrier/$trackingNumber" -Body @{ status = 'delivered' } | Out-Null

Wait-Until -TimeoutSeconds 30 -FailureMessage 'Order never reached delivered status' -Condition {
    try {
        $order = Invoke-RestMethod -Method Get -Uri "$Gateway/orders/$orderId" -Headers $buyerHeaders
        return ($order.status -eq 'delivered')
    } catch {
        return $false
    }
}

Write-Host '6) Buyer posts a 5-star review' -ForegroundColor Yellow
$reviewResponse = Invoke-JsonPost -Uri "$Gateway/reviews" -Headers $buyerHeaders -Body @{
    productId = $productId
    orderId = $orderId
    rating = 5
    body = "Excellent test product!"
}
$reviewId = $reviewResponse.review._id
if (-not $reviewId) { throw 'Review submission failed' }
if ($reviewResponse.review.status -ne 'pending') { throw 'Review did not default to pending' }

Write-Host '7) Admin approves the review' -ForegroundColor Yellow
Invoke-RestMethod -Method Patch -Uri "$Gateway/reviews/$reviewId/approve" -Headers $adminHeaders | Out-Null

Write-Host '8) Wait for Catalog service to update product rating via RabbitMQ event' -ForegroundColor Yellow
Wait-Until -TimeoutSeconds 30 -FailureMessage 'Product rating was not updated' -Condition {
    try {
        $product = Invoke-RestMethod -Method Get -Uri "$Gateway/catalog/$productId"
        if ($product.ratingCount -eq 1 -and $product.avgRating -eq 5) {
            return $true
        }
        return $false
    } catch {
        return $false
    }
}

Write-Host 'Integration target: catalog rating successfully updated after review approval!' -ForegroundColor Green
Write-Host "Product: $productId | Review: $reviewId"
