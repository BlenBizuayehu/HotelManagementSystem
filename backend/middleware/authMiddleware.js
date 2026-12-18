const User = require('../models/User');
const { verifyToken } = require('../utils/jwt');

const DEMO_USERNAME = 'demo';

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route',
    });
  }

  try {
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
      });
    }

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
      });
    }

    req.user = user;

    // The public demo account can browse everything but cannot change data.
    if (user.username === DEMO_USERNAME && process.env.DEMO_READ_ONLY !== 'false') {
      const isRead = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      const isAllowedWrite = /\/(auth\/logout|gemini\/)/.test(req.originalUrl);
      if (!isRead && !isAllowedWrite) {
        return res.status(403).json({
          success: false,
          message: 'The demo account is read-only. Changes are disabled.',
        });
      }
    }

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route',
    });
  }
};

// Role-based access control
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role ${req.user.role} is not authorized to access this route`,
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
