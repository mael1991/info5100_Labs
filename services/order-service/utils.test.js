const { isNonEmptyString, isSafeNumber, validateOrderItem, validateShippingAddress, computeOrderStatus } = require('./utils');

describe('order-service utils', () => {
    describe('isNonEmptyString', () => {
        test('accepts non-empty strings within length limit', () => {
            expect(isNonEmptyString('test')).toBe(true);
            expect(isNonEmptyString('x'.repeat(256))).toBe(true);
        });

        test('rejects empty and whitespace-only strings', () => {
            expect(isNonEmptyString('')).toBe(false);
            expect(isNonEmptyString('   ')).toBe(false);
        });

        test('rejects strings exceeding maxLen', () => {
            expect(isNonEmptyString('x'.repeat(257))).toBe(false);
        });

        test('accepts custom maxLen', () => {
            expect(isNonEmptyString('x'.repeat(10), 10)).toBe(true);
            expect(isNonEmptyString('x'.repeat(11), 10)).toBe(false);
        });

        test('rejects non-string input', () => {
            expect(isNonEmptyString(123)).toBe(false);
            expect(isNonEmptyString(null)).toBe(false);
        });
    });

    describe('isSafeNumber', () => {
        test('accepts numbers within range', () => {
            expect(isSafeNumber(100)).toBe(true);
            expect(isSafeNumber(0)).toBe(true);
            expect(isSafeNumber(1_000_000)).toBe(true);
        });

        test('rejects numbers below minimum', () => {
            expect(isSafeNumber(-1)).toBe(false);
        });

        test('rejects numbers above maximum', () => {
            expect(isSafeNumber(1_000_001)).toBe(false);
        });

        test('rejects non-finite numbers', () => {
            expect(isSafeNumber(Infinity)).toBe(false);
            expect(isSafeNumber(NaN)).toBe(false);
        });

        test('respects custom min/max', () => {
            expect(isSafeNumber(50, 0, 100)).toBe(true);
            expect(isSafeNumber(101, 0, 100)).toBe(false);
        });
    });

    describe('validateOrderItem', () => {
        const validItem = {
            productId: 'prod-123',
            sellerId: 'seller-456',
            qty: 5,
            price: 100
        };

        test('accepts valid order items', () => {
            expect(validateOrderItem(validItem)).toBe(true);
        });

        test('rejects items with missing fields', () => {
            expect(validateOrderItem({ productId: 'prod-123', sellerId: 'seller-456' })).toBe(false);
            expect(!validateOrderItem(null)).toBe(true);
        });

        test('rejects invalid productId', () => {
            expect(validateOrderItem({ ...validItem, productId: '' })).toBe(false);
            expect(validateOrderItem({ ...validItem, productId: 'x'.repeat(129) })).toBe(false);
        });

        test('rejects invalid qty', () => {
            expect(validateOrderItem({ ...validItem, qty: 0 })).toBe(false);
            expect(validateOrderItem({ ...validItem, qty: -1 })).toBe(false);
            expect(validateOrderItem({ ...validItem, qty: 1001 })).toBe(false);
            expect(validateOrderItem({ ...validItem, qty: 1.5 })).toBe(false);
        });

        test('rejects invalid price', () => {
            expect(validateOrderItem({ ...validItem, price: -0.01 })).toBe(false);
            expect(validateOrderItem({ ...validItem, price: 1_000_001 })).toBe(false);
        });
    });

    describe('validateShippingAddress', () => {
        const validAddress = {
            street: '123 Main St',
            city: 'Boston',
            zip: '02110',
            country: 'US'
        };

        test('accepts valid shipping addresses', () => {
            expect(validateShippingAddress(validAddress)).toBe(true);
        });

        test('rejects null or non-object input', () => {
            expect(validateShippingAddress(null)).toBe(false);
            expect(validateShippingAddress('not an object')).toBe(false);
        });

        test('rejects addresses with missing fields', () => {
            expect(validateShippingAddress({ street: '123 Main St', city: 'Boston' })).toBe(false);
        });

        test('rejects addresses with empty fields', () => {
            expect(validateShippingAddress({ ...validAddress, street: '' })).toBe(false);
        });

        test('rejects addresses with oversized fields', () => {
            expect(validateShippingAddress({ ...validAddress, street: 'x'.repeat(129) })).toBe(false);
        });
    });

    describe('computeOrderStatus', () => {
        test('returns delivered when all sellers delivered', () => {
            const order = {
                perSeller: [
                    { sellerId: 'seller-1', status: 'delivered' },
                    { sellerId: 'seller-2', status: 'delivered' }
                ]
            };
            expect(computeOrderStatus(order)).toBe('delivered');
        });

        test('returns shipped when all sellers shipped or delivered', () => {
            const order = {
                perSeller: [
                    { sellerId: 'seller-1', status: 'shipped' },
                    { sellerId: 'seller-2', status: 'delivered' }
                ]
            };
            expect(computeOrderStatus(order)).toBe('shipped');
        });

        test('returns processing when any seller is processing', () => {
            const order = {
                perSeller: [
                    { sellerId: 'seller-1', status: 'processing' },
                    { sellerId: 'seller-2', status: 'paid' }
                ]
            };
            expect(computeOrderStatus(order)).toBe('processing');
        });

        test('returns paid when all sellers are paid or further', () => {
            const order = {
                perSeller: [
                    { sellerId: 'seller-1', status: 'paid' },
                    { sellerId: 'seller-2', status: 'shipped' }
                ]
            };
            expect(computeOrderStatus(order)).toBe('paid');
        });

        test('returns pending by default', () => {
            const order = {
                perSeller: [
                    { sellerId: 'seller-1', status: 'pending' }
                ]
            };
            expect(computeOrderStatus(order)).toBe('pending');
        });
    });
});
