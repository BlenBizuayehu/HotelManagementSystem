const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('./config/db');

// Pre-flight check for essential environment variables
if (!process.env.MONGO_URI) {
    console.error('\n\n--- FATAL ERROR: MISSING CONFIGURATION ---');
    console.error('The MONGO_URI is not defined in your .env file.');
    console.error('The backend server cannot start without a database connection string.');
    console.error('\nTo fix this:');
    console.error('1. In the "/backend" directory, create a copy of ".env.example" and rename it to ".env"');
    console.error('2. Open the new ".env" file and set the MONGO_URI to your MongoDB connection string.');
    console.error('3. Restart the server with "npm start".\n');
    process.exit(1);
}

if (!process.env.API_KEY || process.env.API_KEY === 'YOUR_GEMINI_API_KEY_HERE') {
    console.warn('AI features disabled: API_KEY (Google Gemini) is not configured.');
}

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    console.error('FATAL ERROR: JWT_SECRET must be set in production.');
    process.exit(1);
}

const app = require('./app');

const start = async () => {
    await connectDB();

    // Optional: keep the demo's dates current. Free hosting restarts the server after idle
    // periods, so refreshing on start keeps "today's arrivals" accurate. It only upserts
    // sample records (demoSeed=true); see services/demoSeed.js.
    if (process.env.DEMO_REFRESH_ON_START === 'true') {
        try {
            const { seedDemoData, checkIndexes } = require('./services/demoSeed');
            const pending = (await checkIndexes()).filter(p => p.toDrop && p.toDrop.length);
            if (pending.length) {
                console.warn('Demo refresh skipped: indexes need rebuilding first. Run "npm run seed -- --sync-indexes" once.');
            } else {
                const report = await seedDemoData({ log: () => {}, createStaffAccounts: false });
                console.log(`Demo data refreshed (created ${report.created}, updated ${report.updated}, skipped ${report.skipped.length}).`);
            }
        } catch (err) {
            console.error('Demo refresh failed:', err.message);
        }
    }

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

start();
