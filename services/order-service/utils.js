'use strict';

const MAX_TEXT_LEN = 256;

function isNonEmptyString(value, maxLen = MAX_TEXT_LEN) {
    return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isSafeNumber(value, min = 0, max = 1_000_000) {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function validateOrderItem(item) {
    return item
        && isNonEmptyString(item.productId, 128)
        && isNonEmptyString(item.sellerId, 128)
        && Number.isInteger(item.qty)
        && item.qty > 0
        && item.qty <= 1000
        && isSafeNumber(item.price, 0, 1_000_000);
}

function validateShippingAddress(address) {
    if (!address || typeof address !== 'object') {
        return false;
    }

    return isNonEmptyString(address.street, 128)
        && isNonEmptyString(address.city, 64)
        && isNonEmptyString(address.zip, 32)
        && isNonEmptyString(address.country, 64);
}

function computeOrderStatus(order) {
    if (order.perSeller.every((s) => s.status === 'delivered')) {
        return 'delivered';
    }

    if (order.perSeller.every((s) => ['shipped', 'delivered'].includes(s.status))) {
        return 'shipped';
    }

    if (order.perSeller.some((s) => s.status === 'processing')) {
        return 'processing';
    }

    if (order.perSeller.every((s) => ['paid', 'processing', 'shipped', 'delivered'].includes(s.status))) {
        return 'paid';
    }

    return 'pending';
}

module.exports = { MAX_TEXT_LEN, isNonEmptyString, isSafeNumber, validateOrderItem, validateShippingAddress, computeOrderStatus };
