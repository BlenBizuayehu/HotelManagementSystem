const User = require('../models/User');
const { verifyToken } = require('../utils/jwt');
const { runInSandbox, isValidSandboxId } = require('../utils/demoSandbox');

const bearerToken = (req) => {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

// Resolve the user for a request. Demo users always run inside their sandbox, so every
// database read and write they trigger is scoped by the sandbox plugin on the models.
const authenticate = async (req) => {
  const token = bearerToken(req);
  if (!token) return { error: 'Not authorized to access this route' };
  const decoded = verifyToken(token, 'access');
  if (!decoded) return { error: 'Invalid or expired token' };
  const user = await User.findById(decoded.id);
  if (!user) return { error: 'User not found' };
  if (user.isDemo && !isValidSandboxId(decoded.sbx)) return { error: 'Invalid demo session. Please sign in again.' };
  return { user, sandboxId: user.isDemo ? decoded.sbx : null };
};

// Signed-in requests always run in the user's own context: demo users in their sandbox,
// real staff outside any sandbox (leaving one the public middleware may have opened).
const continueAs = (req, next, user, sandboxId) => {
  req.user = user;
  req.isDemo = Boolean(user && user.isDemo);
  if (sandboxId) {
    req.sandboxId = sandboxId;
    return runInSandbox(sandboxId, () => next());
  }
  delete req.sandboxId;
  return runInSandbox(null, () => next());
};

const protect = async (req, res, next) => {
  try {
    const result = await authenticate(req);
    if (result.error) {
      return res.status(401).json({ success: false, message: result.error });
    }
    return continueAs(req, next, result.user, result.sandboxId);
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }
};

// For public routes that show more to signed-in staff (for example the room list).
const optionalAuth = async (req, res, next) => {
  if (!bearerToken(req)) return next();
  try {
    const result = await authenticate(req);
    if (result.error) return next();
    return continueAs(req, next, result.user, result.sandboxId);
  } catch (error) {
    return next();
  }
};

// Role-based access control
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Your role (${req.user ? req.user.role : 'guest'}) cannot perform this action.`,
      });
    }
    next();
  };
};

module.exports = { protect, optionalAuth, authorize };
