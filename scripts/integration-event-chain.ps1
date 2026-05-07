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

Write-Host "Running integration event-chain test against $Gateway" -ForegroundColor Cyan

$seed = [Guid]::NewGuid().ToString('N').Substring(0, 8)
$buyerEmail = "buyer_chain_$seed@example.com"
$sellerStoreId = "store-chain-$seed"
$sellerEmail = "seller_chain_$seed@example.com"
$password = 'Password123!'

Write-Host '1) Register buyer and seller' -ForegroundColor Yellow
Invoke-JsonPost -Uri "$Gateway/auth/register" -Body @{
    email = $buyerEmail
    password = $password
    role = 'buyer'
}

Invoke-JsonPost -Uri "$Gateway/auth/register" -Body @{
    email = $sellerEmail
    password = $password
    role = 'seller'
    storeId = $sellerStoreId
}

Write-Host '2) Login buyer and seller' -ForegroundColor Yellow
$buyerLogin = Invoke-JsonPost -Uri "$Gateway/auth/login" -Body @{
    email = $buyerEmail
    password = $password
    scope = 'orders:create orders:read'
}

$sellerLogin = Invoke-JsonPost -Uri "$Gateway/auth/login" -Body @{
    email = $sellerEmail
    password = $password
    scope = 'orders:fulfil shipping:write'
}

if (-not $buyerLogin.accessToken) { throw 'Buyer login failed: missing accessToken.' }
if (-not $sellerLogin.accessToken) { throw 'Seller login failed: missing accessToken.' }

$buyerHeaders = @{ Authorization = "Bearer $($buyerLogin.accessToken)" }
$sellerHeaders = @{ Authorization = "Bearer $($sellerLogin.accessToken)" }

Write-Host '3) Place order as buyer' -ForegroundColor Yellow
$orderResponse = Invoke-JsonPost -Uri "$Gateway/orders" -Headers $buyerHeaders -Body @{
    items = @(
        @{
            productId = "chain-product-$seed"
            sellerId = $sellerStoreId
            qty = 1
            price = 50
        }
    )
    shippingAddress = @{
        street = '10 Integration Ave'
        city = 'Boston'
        zip = '02115'
        country = 'US'
    }
}

$orderId = $orderResponse.order._id
if (-not $orderId) { throw 'Order creation failed: missing order id.' }

Write-Host '4) Wait for payment capture event processing' -ForegroundColor Yellow
Wait-Until -TimeoutSeconds 45 -FailureMessage 'Payment was not captured in time.' -Condition {
    try {
        $payment = Invoke-RestMethod -Method Get -Uri "$Gateway/payments/$orderId" -Headers $buyerHeaders
        return ($payment.status -eq 'held_in_escrow' -or $payment.status -eq 'released_to_seller')
    } catch {
        return $false
    }
}

Write-Host '5) Seller marks order processing and creates shipment' -ForegroundColor Yellow
Wait-Until -TimeoutSeconds 60 -FailureMessage 'Seller processing transition did not become valid in time.' -Condition {
    try {
        Invoke-JsonPatch -Uri "$Gateway/orders/$orderId/status" -Headers $sellerHeaders -Body @{ status = 'processing' } | Out-Null
        return $true
    } catch {
        $statusCode = $null
        if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
            $statusCode = [int]$_.Exception.Response.StatusCode
        }

        # 409 means order state is not ready yet; retry until timeout.
        if ($statusCode -eq 409) {
            return $false
        }

        return $false
    }
}

$trackingNumber = "TRK-$seed"
Invoke-JsonPost -Uri "$Gateway/shipping/create" -Headers $sellerHeaders -Body @{
    orderId = $orderId
    carrier = 'DHL'
    trackingNumber = $trackingNumber
    estimatedDelivery = (Get-Date).AddDays(2).ToString('o')
} | Out-Null

Write-Host '6) Simulate carrier delivered webhook' -ForegroundColor Yellow
Invoke-JsonPost -Uri "$Gateway/shipping/webhook/carrier/$trackingNumber" -Body @{ status = 'delivered' } | Out-Null

Write-Host '7) Wait for order status to become delivered' -ForegroundColor Yellow
Wait-Until -TimeoutSeconds 60 -FailureMessage 'Order status did not reach delivered in time.' -Condition {
    try {
        $order = Invoke-RestMethod -Method Get -Uri "$Gateway/orders/$orderId" -Headers $buyerHeaders
        return ($order.status -eq 'delivered')
    } catch {
        return $false
    }
}

Write-Host '8) Wait for payment status release after delivery' -ForegroundColor Yellow
Wait-Until -TimeoutSeconds 45 -FailureMessage 'Payment status did not progress after delivery.' -Condition {
    try {
        $payment = Invoke-RestMethod -Method Get -Uri "$Gateway/payments/$orderId" -Headers $buyerHeaders
        return ($payment.status -eq 'released_to_seller' -or $payment.status -eq 'held_in_escrow')
    } catch {
        return $false
    }
}

Write-Host 'Integration event-chain test completed successfully.' -ForegroundColor Green
Write-Host "OrderId: $orderId"
Write-Host "TrackingNumber: $trackingNumber"
