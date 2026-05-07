'use strict';

const ROLE_SCOPES = {
    buyer: ['catalog:read', 'orders:create', 'orders:read', 'reviews:write', 'messages:read', 'messages:write'],
    seller: ['catalog:write', 'inventory:write', 'orders:fulfil', 'shipping:write', 'analytics:read'],
    admin: ['orders:*', 'sellers:*', 'payments:*', 'reviews:moderate', 'analytics:*']
};

function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(password) {
    if (typeof password !== 'string') {
        return false;
    }

    if (password.length < 10 || password.length > 128) {
        return false;
    }

    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSymbol = /[^A-Za-z0-9]/.test(password);
    return hasUpper && hasLower && hasNumber && hasSymbol;
}

function isSafeToken(token) {
    return typeof token === 'string' && token.length >= 20 && token.length <= 4096;
}

function parseRequestedScopes(scopeText, role) {
    if (!scopeText || !scopeText.trim()) {
        return ROLE_SCOPES[role] || [];
    }

    const requested = scopeText.split(' ').filter(Boolean);
    const allowed = ROLE_SCOPES[role] || [];
    const invalid = requested.filter((scope) => !allowed.includes(scope));

    if (invalid.length > 0) {
        return null;
    }

    return requested;
}

module.exports = { ROLE_SCOPES, normalizeEmail, isValidEmail, isStrongPassword, isSafeToken, parseRequestedScopes };
