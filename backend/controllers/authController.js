const User = require('../models/User');
const { generateToken, generateRefreshToken, verifyToken } = require('../utils/jwt');
const { isValidSandboxId, newSandboxId, runInSandbox, SANDBOX_TTL_HOURS } = require('../utils/demoSandbox');
const { ensureDemoStarterData } = require('../services/demoStarter');

const publicUser = (user) => ({
  id: user._id,
  username: user.username,
  role: user.role,
  displayName: user.displayName || user.username,
  isDemo: Boolean(user.isDemo),
});

// Issue tokens and store the refresh token. Demo users get a sandbox id inside both tokens.
const issueSession = async (user, requestedSandboxId) => {
  const extra = {};
  if (user.isDemo) {
    extra.sbx = isValidSandboxId(requestedSandboxId) ? requestedSandboxId : newSandboxId();
  }
  const token = generateToken(user._id, extra);
  const refreshToken = generateRefreshToken(user._id, extra);

  // The shared demo account is used by many visitors at once, so it does not keep a single
  // stored refresh token (that would sign other visitors out). Its refresh tokens are
  // stateless and bounded by JWT_REFRESH_EXPIRE.
  if (!user.isDemo) {
    user.refreshToken = refreshToken;
    user.refreshTokenExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    await user.save({ validateBeforeSave: false });
  }

  if (extra.sbx) {
    await runInSandbox(extra.sbx, () => ensureDemoStarterData());
  }

  return {
    token,
    refreshToken,
    user: publicUser(user),
    ...(extra.sbx ? { demo: { sandboxId: extra.sbx, expiresInHours: SANDBOX_TTL_HOURS } } : {}),
  };
};

// One-click entry to the portfolio demo. No password involved: the account is public and
// every request it makes is confined to the visitor's sandbox.
exports.demoLogin = async (req, res) => {
  try {
    const user = await User.findOne({ isDemo: true });
    if (!user) {
      return res.status(503).json({
        success: false,
        message: 'The demo account has not been set up yet. Run "npm run seed" on the server.',
      });
    }
    const session = await issueSession(user, req.body && req.body.sandboxId);
    res.status(200).json({ success: true, message: 'Welcome to the Elysian demo', ...session });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Could not start the demo session' });
  }
};

exports.me = async (req, res) => {
  res.json({ success: true, user: publicUser(req.user), sandboxId: req.sandboxId || null });
};

exports.login = async (req, res) => {
  const { username, password, sandboxId } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a username and password',
    });
  }

  try {
    // Find user by username and explicitly include the password for comparison
    const user = await User.findOne({ username }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check if account is locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
      const lockTimeRemaining = Math.ceil((user.lockUntil - Date.now()) / 1000 / 60);
      return res.status(423).json({
        success: false,
        message: `Account is locked. Please try again in ${lockTimeRemaining} minutes.`,
      });
    }

    // Check if password matches using the model's method
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      // The public demo account is never locked: anyone knows its username, so locking it
      // would let one visitor shut the demo for everybody.
      if (user.isDemo) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

      // Increment failed login attempts
      const updates = {
        $inc: { failedLoginAttempts: 1 },
      };

      // Lock account after 5 failed attempts
      if (user.failedLoginAttempts + 1 >= 5) {
        updates.$set = { lockUntil: Date.now() + 30 * 60 * 1000 }; // 30 minutes
      }

      await User.findByIdAndUpdate(user._id, updates);

      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Reset failed login attempts on successful login
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await User.findByIdAndUpdate(user._id, {
        $set: { failedLoginAttempts: 0, lockUntil: null },
      });
    }

    const session = await issueSession(user, sandboxId);
    res.status(200).json({ success: true, message: 'Login successful', ...session });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server error during login',
    });
  }
};

exports.refreshToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({
      success: false,
      message: 'Refresh token required',
    });
  }

  try {
    const decoded = verifyToken(refreshToken, 'refresh');
    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    const user = await User.findById(decoded.id).select('+refreshToken +refreshTokenExpiry');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    if (user.isDemo) {
      // Stateless for the shared demo account; keep the visitor's sandbox.
      if (!isValidSandboxId(decoded.sbx)) {
        return res.status(401).json({ success: false, message: 'Invalid refresh token' });
      }
      return res.status(200).json({
        success: true,
        token: generateToken(user._id, { sbx: decoded.sbx }),
        refreshToken: generateRefreshToken(user._id, { sbx: decoded.sbx }),
      });
    }

    if (user.refreshToken !== refreshToken || user.refreshTokenExpiry < new Date()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    const newToken = generateToken(user._id);
    const newRefreshToken = generateRefreshToken(user._id);

    user.refreshToken = newRefreshToken;
    user.refreshTokenExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      token: newToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid refresh token',
    });
  }
};

exports.logout = async (req, res) => {
  try {
    if (req.user.isDemo) {
      return res.status(200).json({ success: true, message: 'Logged out successfully' });
    }
    const user = await User.findById(req.user.id);
    user.refreshToken = undefined;
    user.refreshTokenExpiry = undefined;
    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error during logout',
    });
  }
};

exports.forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });

    if (!user) {
      // Don't reveal if user exists
      return res.status(200).json({
        success: true,
        message: 'If email exists, password reset link has been sent',
      });
    }

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    // TODO: Send email with reset token
    const resetUrl = `${req.protocol}://${req.get('host')}/reset-password/${resetToken}`;

    // For now, log the URL (remove in production)
    console.log('Reset URL:', resetUrl);

    res.status(200).json({
      success: true,
      message: 'Password reset email sent',
    });
  } catch (error) {
    const user = await User.findOne({ email });
    if (user) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
    }

    res.status(500).json({
      success: false,
      message: 'Email could not be sent',
    });
  }
};

exports.resetPassword = async (req, res) => {
  const crypto = require('crypto');
  const resetPasswordToken = crypto
    .createHash('sha256')
    .update(req.params.resettoken)
    .digest('hex');

  try {
    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    }).select('+password');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid token',
      });
    }

    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Password reset successful',
      token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};
