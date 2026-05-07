const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());
app.use((req, res, next) => {
    const rid = req.headers['x-request-id'] || '';
    if (rid) res.setHeader('x-request-id', rid);
    console.log(JSON.stringify({ ts: new Date().toISOString(), rid, method: req.method, path: req.path }));
    next();
});

const PORT = process.env.PORT || 4008;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/seller_db?authSource=admin';

mongoose.connect(MONGO_URI)
    .then(() => console.log('Seller Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const sellerProfileSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    storeId: { type: String, required: true, unique: true },
    storeName: { type: String, required: true },
    description: String,
    logoUrl: String,
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

const SellerProfile = mongoose.model('SellerProfile', sellerProfileSchema);

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'seller-service' });
});

app.post('/profile', async (req, res) => {
    try {
        const userId = req.headers['x-user-id'];
        const userRole = req.headers['x-user-role'];
        const storeId = req.headers['x-user-store-id'];

        if (!userId || userRole !== 'seller' || !storeId) {
            return res.status(403).json({ error: 'Forbidden: Sellers only' });
        }

        const { storeName, description, logoUrl } = req.body;
        if (!storeName) {
            return res.status(400).json({ error: 'storeName is required' });
        }

        const profile = await SellerProfile.findOneAndUpdate(
            { userId },
            {
                userId,
                storeId,
                storeName,
                description,
                logoUrl
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        res.json({ message: 'Profile saved', profile });
    } catch (error) {
        res.status(500).json({ error: 'Failed to save seller profile' });
    }
});

app.get('/profile/:storeId', async (req, res) => {
    try {
        const profile = await SellerProfile.findOne({ storeId: req.params.storeId });
        if (!profile) {
            return res.status(404).json({ error: 'Store not found' });
        }

        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch store profile' });
    }
});

app.get('/dashboard', async (req, res) => {
    const role = req.headers['x-user-role'];
    const storeId = req.headers['x-user-store-id'];
    if (role !== 'seller' || !storeId) {
        return res.status(403).json({ error: 'Forbidden' });
    }

    res.json({
        storeId,
        totalSalesCents: 0,
        activeOrders: 0,
        lowStockItems: 0
    });
});

app.listen(PORT, () => {
    console.log(`Seller Service listening on port ${PORT}`);
});
