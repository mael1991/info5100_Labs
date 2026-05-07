'use strict';

function computeSplitAmounts(items) {
    const bySeller = {};
    for (const item of items) {
        bySeller[item.sellerId] = (bySeller[item.sellerId] || 0) + (item.price * item.qty);
    }

    return Object.entries(bySeller).map(([sellerId, amount]) => ({
        sellerId,
        amount,
        released: false
    }));
}

module.exports = { computeSplitAmounts };
