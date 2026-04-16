const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../models/User.model');
const { signToken } = require('../middleware/auth.middleware');
const db = require('../config/database');

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function auditLog(parentId, eventType, req) {
  await db.query(
    'INSERT INTO audit_logs (parent_id, event_type, ip_address, user_agent) VALUES ($1, $2, $3, $4)',
    [parentId, eventType, req.ip, req.headers['user-agent'] || null]
  ).catch(() => {}); // non-blocking
}

const AuthController = {
  async register(req, res, next) {
    try {
      const { full_name, email, phone_number, password, preferred_language } = req.body;
      const existing = await User.findByEmail(email);
      if (existing) return res.status(409).json({ error: 'Email already registered' });

      const parent = await User.create({ full_name, email, phone_number, password, preferred_language });
      const otp = generateOtp();
      await User.setOtp(parent.id, otp);

      // TODO: send OTP via email/SMS service
      console.log(`[DEV] OTP for ${email}: ${otp}`);

      await auditLog(parent.id, 'REGISTER', req);
      res.status(201).json({ message: 'Registration successful. Check your email for OTP.', id: parent.id });
    } catch (err) {
      next(err);
    }
  },

  async verifyOtp(req, res, next) {
    try {
      const { email, otp } = req.body;
      const parentId = await User.verifyOtp(email, otp);
      if (!parentId) return res.status(400).json({ error: 'Invalid or expired OTP' });

      const token = signToken(parentId);
      await auditLog(parentId, 'VERIFY_OTP', req);
      res.json({ token });
    } catch (err) {
      next(err);
    }
  },

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const parent = await User.findByEmail(email);
      if (!parent) return res.status(401).json({ error: 'Invalid credentials' });
      if (!parent.is_active) return res.status(403).json({ error: 'Account deactivated' });
      if (User.isLocked(parent)) return res.status(423).json({ error: 'Account locked. Try again later.' });

      const valid = await bcrypt.compare(password, parent.password_hash);
      if (!valid) {
        await User.recordLoginFailure(parent.id);
        await auditLog(parent.id, 'LOGIN_FAIL', req);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      if (!parent.is_verified) return res.status(403).json({ error: 'Email not verified' });

      await User.recordLoginSuccess(parent.id);
      const token = signToken(parent.id);
      await auditLog(parent.id, 'LOGIN_SUCCESS', req);
      res.json({ token });
    } catch (err) {
      next(err);
    }
  },

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      const parent = await User.findByEmail(email);
      // Always respond 200 to prevent email enumeration
      if (parent) {
        const token = crypto.randomBytes(32).toString('hex');
        await User.setResetToken(parent.id, token);
        // TODO: send reset link via email
        console.log(`[DEV] Reset token for ${email}: ${token}`);
      }
      res.json({ message: 'If that email exists, a reset link has been sent.' });
    } catch (err) {
      next(err);
    }
  },

  async resetPassword(req, res, next) {
    try {
      const { token, password } = req.body;
      const parent = await User.findByResetToken(token);
      if (!parent) return res.status(400).json({ error: 'Invalid or expired reset token' });

      await User.updatePassword(parent.id, password);
      await auditLog(parent.id, 'PASSWORD_RESET', req);
      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  },

  async logout(req, res) {
    // JWT is stateless; client discards token. Audit the event.
    auditLog(req.parentId, 'LOGOUT', req).catch(() => {});
    res.json({ message: 'Logged out' });
  },
};

module.exports = AuthController;
