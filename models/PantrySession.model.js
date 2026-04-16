const db = require('../config/database');

const PantrySession = {
  async create({ id, parent_id, child_id, ingredient_names }) {
    const { rows } = await db.query(
      `INSERT INTO pantry_sessions (id, parent_id, child_id, ingredient_names)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, parent_id, child_id, ingredient_names]
    );
    return rows[0];
  },

  async findLatest(childId, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM pantry_sessions WHERE child_id = $1 AND parent_id = $2 ORDER BY created_at DESC LIMIT 1',
      [childId, parentId]
    );
    return rows[0] || null;
  },
};

module.exports = PantrySession;
