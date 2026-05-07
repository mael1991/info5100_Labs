const { normalizeEmail, isValidEmail, isStrongPassword, isSafeToken, parseRequestedScopes, ROLE_SCOPES } = require('./utils');

describe('auth-service utils', () => {
    describe('normalizeEmail', () => {
        test('converts email to lowercase', () => {
            expect(normalizeEmail('TEST@EXAMPLE.COM')).toBe('test@example.com');
        });

        test('trims whitespace', () => {
            expect(normalizeEmail('  test@example.com  ')).toBe('test@example.com');
        });

        test('handles empty and null inputs', () => {
            expect(normalizeEmail(null)).toBe('');
            expect(normalizeEmail(undefined)).toBe('');
        });
    });

    describe('isValidEmail', () => {
        test('validates correct email format', () => {
            expect(isValidEmail('user@example.com')).toBe(true);
            expect(isValidEmail('test.user+tag@sub.example.com')).toBe(true);
        });

        test('rejects invalid email formats', () => {
            expect(isValidEmail('notanemail')).toBe(false);
            expect(isValidEmail('user@')).toBe(false);
            expect(isValidEmail('@example.com')).toBe(false);
            expect(isValidEmail('user @example.com')).toBe(false);
        });

        test('rejects empty and non-string inputs', () => {
            expect(isValidEmail('')).toBe(false);
            expect(isValidEmail(null)).toBe(false);
        });
    });

    describe('isStrongPassword', () => {
        test('accepts valid strong passwords', () => {
            expect(isStrongPassword('StrongPass123!')).toBe(true);
            expect(isStrongPassword('ValidP@ssw0rd2024')).toBe(true);
        });

        test('rejects passwords less than 10 characters', () => {
            expect(isStrongPassword('Short1!')).toBe(false);
        });

        test('rejects passwords more than 128 characters', () => {
            const long = 'A'.repeat(130) + 'a1!';
            expect(isStrongPassword(long)).toBe(false);
        });

        test('rejects passwords missing uppercase', () => {
            expect(isStrongPassword('lowercase123!')).toBe(false);
        });

        test('rejects passwords missing lowercase', () => {
            expect(isStrongPassword('UPPERCASE123!')).toBe(false);
        });

        test('rejects passwords missing digit', () => {
            expect(isStrongPassword('NoDig1t!')).toBe(false);
            expect(isStrongPassword('NoDigit')).toBe(false);
        });

        test('rejects passwords missing symbol', () => {
            expect(isStrongPassword('NoSymbol123')).toBe(false);
        });

        test('rejects non-string input', () => {
            expect(isStrongPassword(123)).toBe(false);
            expect(isStrongPassword(null)).toBe(false);
        });
    });

    describe('isSafeToken', () => {
        test('accepts valid token strings', () => {
            expect(isSafeToken('x'.repeat(20))).toBe(true);
            expect(isSafeToken('x'.repeat(4096))).toBe(true);
        });

        test('rejects tokens shorter than 20 chars', () => {
            expect(isSafeToken('x'.repeat(19))).toBe(false);
        });

        test('rejects tokens longer than 4096 chars', () => {
            expect(isSafeToken('x'.repeat(4097))).toBe(false);
        });

        test('rejects non-string input', () => {
            expect(isSafeToken(123)).toBe(false);
            expect(isSafeToken(null)).toBe(false);
        });
    });

    describe('parseRequestedScopes', () => {
        test('returns default role scopes when scopeText is empty', () => {
            expect(parseRequestedScopes('', 'buyer')).toEqual(ROLE_SCOPES.buyer);
            expect(parseRequestedScopes(null, 'seller')).toEqual(ROLE_SCOPES.seller);
        });

        test('filters and returns valid scopes for role', () => {
            const scopes = parseRequestedScopes('catalog:read orders:create', 'buyer');
            expect(scopes).toEqual(['catalog:read', 'orders:create']);
        });

        test('returns null if any requested scope is not in role scopes', () => {
            expect(parseRequestedScopes('catalog:read forbidden:scope', 'buyer')).toBeNull();
            expect(parseRequestedScopes('admin:*', 'buyer')).toBeNull();
        });

        test('handles space-separated scope lists', () => {
            const scopes = parseRequestedScopes('orders:create orders:read', 'buyer');
            expect(scopes).toContain('orders:create');
            expect(scopes).toContain('orders:read');
        });

        test('returns admin scopes correctly', () => {
            const adminScopes = parseRequestedScopes('orders:* sellers:*', 'admin');
            expect(adminScopes).toContain('orders:*');
            expect(adminScopes).toContain('sellers:*');
        });
    });
});
