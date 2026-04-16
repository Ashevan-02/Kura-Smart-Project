const db = require('../config/database');

const Notification = {
  async create({ parent_id, child_id, type, message_en, message_rw }) {
    const { rows } = await db.query(
      `INSERT INTO notifications (parent_id, child_id, type, message_en, message_rw)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [parent_id, child_id || null, type, message_en, message_rw || null]
    );
    return rows[0];
  },

  async findAll(parentId) {
    const { rows } = await db.query(
      'SELECT * FROM notifications WHERE parent_id = $1 ORDER BY sent_at DESC',
      [parentId]
    );
    return rows;
  },

  async markRead(id, parentId) {
    const { rows } = await db.query(
      'UPDATE notifications SET is_read = true WHERE id = $1 AND parent_id = $2 RETURNING *',
      [id, parentId]
    );
    return rows[0] || null;
  },

  async markAllRead(parentId) {
    await db.query(
      'UPDATE notifications SET is_read = true WHERE parent_id = $1 AND is_read = false',
      [parentId]
    );
  },
};

module.exports = Notification;
