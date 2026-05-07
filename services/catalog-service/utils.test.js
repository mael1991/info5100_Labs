const { isNonEmptyString, isSafeNumber, validateImages, sanitizeProductInput } = require('./utils');

describe('catalog-service utils', () => {
    describe('isNonEmptyString', () => {
        test('accepts non-empty strings within limit', () => {
            expect(isNonEmptyString('product name')).toBe(true);
        });

        test('rejects empty and whitespace-only strings', () => {
            expect(isNonEmptyString('')).toBe(false);
            expect(isNonEmptyString('   ')).toBe(false);
        });

        test('respects custom maxLen', () => {
            expect(isNonEmptyString('x'.repeat(10), 10)).toBe(true);
            expect(isNonEmptyString('x'.repeat(11), 10)).toBe(false);
        });
    });

    describe('isSafeNumber', () => {
        test('validates safe numbers within bounds', () => {
            expect(isSafeNumber(50)).toBe(true);
            expect(isSafeNumber(0)).toBe(true);
            expect(isSafeNumber(1_000_000)).toBe(true);
        });

        test('rejects out-of-bounds numbers', () => {
            expect(isSafeNumber(-1)).toBe(false);
            expect(isSafeNumber(1_000_001)).toBe(false);
        });
    });

    describe('validateImages', () => {
        test('returns true for undefined (optional field)', () => {
            expect(validateImages(undefined)).toBe(true);
        });

        test('accepts valid image URL arrays', () => {
            expect(validateImages(['https://example.com/img1.jpg', 'https://example.com/img2.jpg'])).toBe(true);
        });

        test('rejects non-array input', () => {
            expect(validateImages('not an array')).toBe(false);
        });

        test('rejects arrays with more than 20 images', () => {
            const images = Array.from({ length: 21 }, (_, i) => `https://example.com/img${i}.jpg`);
            expect(validateImages(images)).toBe(false);
        });

        test('rejects arrays with invalid image URLs', () => {
            expect(validateImages(['', 'https://example.com/img.jpg'])).toBe(false);
            expect(validateImages(['https://example.com/img.jpg', 'x'.repeat(2049)])).toBe(false);
        });

        test('accepts up to 20 valid images', () => {
            const images = Array.from({ length: 20 }, (_, i) => `https://example.com/img${i}.jpg`);
            expect(validateImages(images)).toBe(true);
        });
    });

    describe('sanitizeProductInput', () => {
        test('sanitizes valid product input for create', () => {
            const input = {
                title: 'Test Product',
                description: 'A test product',
                category: 'Electronics',
                price: 99.99,
                images: ['https://example.com/img.jpg'],
                initialQuantity: 100,
                lowStockThreshold: 5
            };

            const result = sanitizeProductInput(input, false);

            expect(result).not.toBeNull();
            expect(result.product.title).toBe('Test Product');
            expect(result.product.price).toBe(99.99);
            expect(result.initialQuantity).toBe(100);
            expect(result.lowStockThreshold).toBe(5);
        });

        test('rejects create input missing required fields', () => {
            const incomplete = {
                title: 'Test',
                description: 'Test description'
                // Missing category and price
            };

            expect(sanitizeProductInput(incomplete, false)).toBeNull();
        });

        test('trims whitespace from string fields', () => {
            const input = {
                title: '  Product Title  ',
                description: '  Description  ',
                category: '  Electronics  ',
                price: 50
            };

            const result = sanitizeProductInput(input, false);

            expect(result.product.title).toBe('Product Title');
            expect(result.product.description).toBe('Description');
            expect(result.product.category).toBe('Electronics');
        });

        test('validates title length constraints', () => {
            const tooLong = {
                title: 'x'.repeat(141),
                category: 'Test',
                price: 50
            };

            const tooShort = {
                title: '',
                category: 'Test',
                price: 50
            };

            expect(sanitizeProductInput(tooLong, false)).toBeNull();
            expect(sanitizeProductInput(tooShort, false)).toBeNull();
        });

        test('validates price constraints', () => {
            expect(sanitizeProductInput({ title: 'T', category: 'C', price: -1 }, false)).toBeNull();
            expect(sanitizeProductInput({ title: 'T', category: 'C', price: 1_000_001 }, false)).toBeNull();
        });

        test('validates status enum', () => {
            const validStatus = { title: 'T', category: 'C', price: 50, status: 'active' };
            const invalidStatus = { title: 'T', category: 'C', price: 50, status: 'archived' };

            expect(sanitizeProductInput(validStatus, true)).not.toBeNull();
            expect(sanitizeProductInput(invalidStatus, true)).toBeNull();
        });

        test('handles partial updates correctly', () => {
            const partial = { price: 75 };
            const result = sanitizeProductInput(partial, true);

            expect(result).not.toBeNull();
            expect(result.product.price).toBe(75);
            expect(result.product.title).toBeUndefined();
        });

        test('rejects non-object attributes', () => {
            const invalid = {
                title: 'T',
                category: 'C',
                price: 50,
                attributes: ['array', 'not', 'object']
            };

            expect(sanitizeProductInput(invalid, false)).toBeNull();
        });

        test('accepts object attributes', () => {
            const valid = {
                title: 'T',
                category: 'C',
                price: 50,
                attributes: { color: 'red', size: 'large' }
            };

            const result = sanitizeProductInput(valid, false);

            expect(result).not.toBeNull();
            expect(result.product.attributes).toEqual({ color: 'red', size: 'large' });
        });

        test('validates initialQuantity constraints', () => {
            const invalid = {
                title: 'T',
                category: 'C',
                price: 50,
                initialQuantity: -10
            };

            expect(sanitizeProductInput(invalid, false)).toBeNull();
        });

        test('validates lowStockThreshold constraints', () => {
            const invalid = {
                title: 'T',
                category: 'C',
                price: 50,
                lowStockThreshold: 10001
            };

            expect(sanitizeProductInput(invalid, false)).toBeNull();
        });
    });
});
