const db = require('../config/database');
const bcrypt = require('bcrypt');
const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 12;
const LOCK_MINUTES = 15;
const MAX_ATTEMPTS = 5;

const User = {
  async create({ full_name, email, phone_number, password, preferred_language = 'en' }) {
    const password_hash = await bcrypt.hash(password, ROUNDS);
    const { rows } = await db.query(
      `INSERT INTO parents (full_name, email, phone_number, password_hash, preferred_language)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, full_name, email, preferred_language, is_verified, created_at`,
      [full_name, email, phone_number || null, password_hash, preferred_language]
    );
    return rows[0];
  },

  async findByEmail(email) {
    const { rows } = await db.query('SELECT * FROM parents WHERE email = $1', [email]);
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await db.query(
      'SELECT id, full_name, email, phone_number, preferred_language, is_verified, is_active, created_at, last_login_at FROM parents WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  },

  async setOtp(id, otp) {
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 min
    await db.query(
      'UPDATE parents SET otp_code = $1, otp_expires_at = $2 WHERE id = $3',
      [otp, expires, id]
    );
  },

  async verifyOtp(email, otp) {
    const { rows } = await db.query(
      `SELECT id FROM parents WHERE email = $1 AND otp_code = $2 AND otp_expires_at > NOW()`,
      [email, otp]
    );
    if (!rows.length) return null;
    await db.query(
      `UPDATE parents SET is_verified = true, otp_code = NULL, otp_expires_at = NULL WHERE id = $1`,
      [rows[0].id]
    );
    return rows[0].id;
  },

  async recordLoginSuccess(id) {
    await db.query(
      `UPDATE parents SET failed_login_count = 0, locked_until = NULL, last_login_at = NOW() WHERE id = $1`,
      [id]
    );
  },

  async recordLoginFailure(id) {
    const { rows } = await db.query(
      `UPDATE parents SET failed_login_count = failed_login_count + 1 WHERE id = $1 RETURNING failed_login_count`,
      [id]
    );
    const count = rows[0]?.failed_login_count || 0;
    if (count >= MAX_ATTEMPTS) {
      const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
      await db.query('UPDATE parents SET locked_until = $1 WHERE id = $2', [lockedUntil, id]);
    }
  },

  isLocked(parent) {
    return parent.locked_until && new Date(parent.locked_until) > new Date();
  },

  async setResetToken(id, token) {
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await db.query(
      'UPDATE parents SET reset_token = $1, reset_token_expires = $2 WHERE id = $3',
      [token, expires, id]
    );
  },

  async findByResetToken(token) {
    const { rows } = await db.query(
      'SELECT * FROM parents WHERE reset_token = $1 AND reset_token_expires > NOW()',
      [token]
    );
    return rows[0] || null;
  },

  async updatePassword(id, newPassword) {
    const password_hash = await bcrypt.hash(newPassword, ROUNDS);
    await db.query(
      'UPDATE parents SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2',
      [password_hash, id]
    );
  },

  async update(id, fields) {
    // Column map prevents any possibility of SQL injection via key names
    const columnMap = {
      full_name: 'full_name',
      phone_number: 'phone_number',
      preferred_language: 'preferred_language',
    };
    const updates = [];
    const values = [];
    let i = 1;
    for (const [key, col] of Object.entries(columnMap)) {
      if (fields[key] !== undefined) {
        updates.push(`${col} = $${i++}`);
        values.push(fields[key]);
      }
    }
    if (!updates.length) return null;
    values.push(id);
    const { rows } = await db.query(
      `UPDATE parents SET ${updates.join(', ')} WHERE id = $${i} RETURNING id, full_name, email, phone_number, preferred_language`,
      values
    );
    return rows[0];
  },

  async deactivate(id) {
    await db.query('UPDATE parents SET is_active = false WHERE id = $1', [id]);
  },
};

module.exports = User;
