'use strict';

function isNonEmptyString(value, maxLen = 256) {
    return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isSafeNumber(value, min = 0, max = 1_000_000) {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function validateImages(images) {
    if (images === undefined) {
        return true;
    }

    if (!Array.isArray(images) || images.length > 20) {
        return false;
    }

    return images.every((img) => isNonEmptyString(img, 2048));
}

function sanitizeProductInput(input, partial = false) {
    const out = {};

    if (input.title !== undefined) {
        if (!isNonEmptyString(input.title, 140)) {
            return null;
        }
        out.title = input.title.trim();
    }

    if (input.description !== undefined) {
        if (typeof input.description !== 'string' || input.description.length > 2000) {
            return null;
        }
        out.description = input.description.trim();
    }

    if (input.category !== undefined) {
        if (!isNonEmptyString(input.category, 80)) {
            return null;
        }
        out.category = input.category.trim();
    }

    if (input.price !== undefined) {
        const price = Number(input.price);
        if (!isSafeNumber(price, 0, 1_000_000)) {
            return null;
        }
        out.price = price;
    }

    if (input.images !== undefined) {
        if (!validateImages(input.images)) {
            return null;
        }
        out.images = input.images;
    }

    if (input.status !== undefined) {
        if (!['active', 'paused'].includes(input.status)) {
            return null;
        }
        out.status = input.status;
    }

    if (input.attributes !== undefined) {
        if (typeof input.attributes !== 'object' || Array.isArray(input.attributes) || input.attributes === null) {
            return null;
        }
        out.attributes = input.attributes;
    }

    const initialQuantity = input.initialQuantity !== undefined ? Number(input.initialQuantity) : 0;
    const lowStockThreshold = input.lowStockThreshold !== undefined ? Number(input.lowStockThreshold) : 3;

    if (!Number.isInteger(initialQuantity) || initialQuantity < 0 || initialQuantity > 1_000_000) {
        return null;
    }

    if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 10_000) {
        return null;
    }

    if (!partial) {
        if (!out.title || !out.category || out.price === undefined) {
            return null;
        }
    }

    return {
        product: out,
        initialQuantity,
        lowStockThreshold
    };
}

module.exports = { isNonEmptyString, isSafeNumber, validateImages, sanitizeProductInput };
