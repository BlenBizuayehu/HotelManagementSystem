const jwt = require('jsonwebtoken');

const DEV_FALLBACK_SECRET = 'dev-only-secret-change-me';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';
const JWT_REFRESH_EXPIRE = process.env.JWT_REFRESH_EXPIRE || '30d';

// server.js refuses to start in production without JWT_SECRET; the fallback only exists
// so local development and tests work without configuration.
const secret = () => process.env.JWT_SECRET || DEV_FALLBACK_SECRET;

// Access tokens carry type "access"; refresh tokens carry type "refresh" so one can never
// be used in place of the other. Demo tokens also carry the visitor's sandbox id (sbx).
const generateToken = (id, extra = {}) =>
  jwt.sign({ id, type: 'access', ...extra }, secret(), { expiresIn: JWT_EXPIRE });

const generateRefreshToken = (id, extra = {}) =>
  jwt.sign({ id, type: 'refresh', ...extra }, secret(), { expiresIn: JWT_REFRESH_EXPIRE });

const verifyToken = (token, expectedType = 'access') => {
  try {
    const decoded = jwt.verify(token, secret());
    if (decoded.type !== expectedType) return null;
    return decoded;
  } catch (error) {
    return null;
  }
};

module.exports = {
  generateToken,
  generateRefreshToken,
  verifyToken,
};
