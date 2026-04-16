const db = require('../config/database');

const Child = {
  async create(parentId, { given_name, date_of_birth, gender, birth_weight_kg, birth_notes }) {
    const { rows } = await db.query(
      `INSERT INTO children (parent_id, given_name, date_of_birth, gender, birth_weight_kg, birth_notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [parentId, given_name, date_of_birth, gender, birth_weight_kg || null, birth_notes || null]
    );
    return rows[0];
  },

  async findAll(parentId) {
    const { rows } = await db.query(
      'SELECT * FROM children WHERE parent_id = $1 AND is_archived = false ORDER BY created_at DESC',
      [parentId]
    );
    return rows;
  },

  async findById(id, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM children WHERE id = $1 AND parent_id = $2',
      [id, parentId]
    );
    return rows[0] || null;
  },

  async update(id, parentId, fields) {
    // Column map prevents any possibility of SQL injection via key names
    const columnMap = { given_name: 'given_name', birth_notes: 'birth_notes' };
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
    values.push(id, parentId);
    const { rows } = await db.query(
      `UPDATE children SET ${updates.join(', ')} WHERE id = $${i} AND parent_id = $${i + 1} RETURNING *`,
      values
    );
    return rows[0] || null;
  },

  async archive(id, parentId) {
    const { rows } = await db.query(
      'UPDATE children SET is_archived = true WHERE id = $1 AND parent_id = $2 RETURNING id',
      [id, parentId]
    );
    return rows[0] || null;
  },
};

module.exports = Child;
