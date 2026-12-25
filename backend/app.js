// The Express application, without starting a server or connecting to MongoDB.
// server.js starts it; tests import it directly.
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { apiLimiter } = require('./middleware/rateLimiter');
const { sandboxStatusMiddleware } = require('./utils/demoSandbox');

const app = express();

// Render (and most hosts) sit behind one proxy. Trusting it gives rate limiting the real
// visitor IP instead of the proxy's.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 1));
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));

// Allowed browser origins: CORS_ORIGINS (comma-separated exact origins) plus local development.
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'https://hotel-management-system-one-psi.vercel.app',
  ...(process.env.CORS_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean),
];

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (curl, server-to-server) are allowed.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    console.warn(`CORS blocked origin: ${origin}`);
    return callback(null, false);
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Demo-Sandbox'],
}));

// Stripe webhooks need the raw body.
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '50kb' }));

app.use('/api', (req, res, next) => {
  if (req.path === '/payments/webhook') return next();
  return apiLimiter(req, res, next);
});

app.use('/api', sandboxStatusMiddleware);
app.use('/api', require('./routes/api'));

app.get('/', (req, res) => res.json({ name: 'Elysian Hotel API', health: '/api/health' }));

app.use((req, res) => res.status(404).json({ message: 'Not found' }));

// Malformed JSON and other errors passed to next(err)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request body is not valid JSON.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'The request is too large.' });
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Something went wrong.' });
});

module.exports = app;
