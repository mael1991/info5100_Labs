const { computeSplitAmounts } = require('./utils');

describe('payment-service utils', () => {
    describe('computeSplitAmounts', () => {
        test('computes correct split amounts for single seller', () => {
            const items = [
                { productId: 'prod-1', sellerId: 'seller-1', qty: 2, price: 50 },
                { productId: 'prod-2', sellerId: 'seller-1', qty: 1, price: 25 }
            ];

            const splits = computeSplitAmounts(items);

            expect(splits).toHaveLength(1);
            expect(splits[0]).toMatchObject({
                sellerId: 'seller-1',
                amount: 125, // (2 * 50) + (1 * 25)
                released: false
            });
        });

        test('computes splits for multiple sellers', () => {
            const items = [
                { productId: 'prod-1', sellerId: 'seller-1', qty: 1, price: 100 },
                { productId: 'prod-2', sellerId: 'seller-2', qty: 2, price: 50 },
                { productId: 'prod-3', sellerId: 'seller-1', qty: 1, price: 30 }
            ];

            const splits = computeSplitAmounts(items);

            expect(splits).toHaveLength(2);
            const seller1Split = splits.find(s => s.sellerId === 'seller-1');
            const seller2Split = splits.find(s => s.sellerId === 'seller-2');

            expect(seller1Split.amount).toBe(130); // (1 * 100) + (1 * 30)
            expect(seller2Split.amount).toBe(100); // (2 * 50)
            expect(seller1Split.released).toBe(false);
            expect(seller2Split.released).toBe(false);
        });

        test('handles empty item list', () => {
            const splits = computeSplitAmounts([]);
            expect(splits).toEqual([]);
        });

        test('aggregates multiple purchases from same seller', () => {
            const items = [
                { productId: 'prod-1', sellerId: 'seller-X', qty: 5, price: 10 },
                { productId: 'prod-2', sellerId: 'seller-X', qty: 3, price: 20 }
            ];

            const splits = computeSplitAmounts(items);

            expect(splits).toHaveLength(1);
            expect(splits[0].amount).toBe(110); // (5 * 10) + (3 * 20)
        });

        test('produces correct structure for splits', () => {
            const items = [{ productId: 'p1', sellerId: 's1', qty: 1, price: 50 }];
            const splits = computeSplitAmounts(items);

            splits.forEach(split => {
                expect(split).toHaveProperty('sellerId');
                expect(split).toHaveProperty('amount');
                expect(split).toHaveProperty('released');
                expect(typeof split.amount).toBe('number');
                expect(typeof split.released).toBe('boolean');
            });
        });
    });
});
