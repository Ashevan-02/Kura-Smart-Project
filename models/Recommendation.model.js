const db = require('../config/database');

const Recommendation = {
  async create({ parent_id, child_id, measurement_id, pantry_session_id, ai_response_json }) {
    const { rows } = await db.query(
      `INSERT INTO recommendations (parent_id, child_id, measurement_id, pantry_session_id, ai_response_json)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [parent_id, child_id, measurement_id || null, pantry_session_id || null, ai_response_json]
    );
    return rows[0];
  },

  async findAll(childId, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM recommendations WHERE child_id = $1 AND parent_id = $2 ORDER BY created_at DESC',
      [childId, parentId]
    );
    return rows;
  },

  async findById(id, childId, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM recommendations WHERE id = $1 AND child_id = $2 AND parent_id = $3',
      [id, childId, parentId]
    );
    return rows[0] || null;
  },

  async toggleSave(id, childId, parentId) {
    const { rows } = await db.query(
      `UPDATE recommendations SET is_saved = NOT is_saved
       WHERE id = $1 AND child_id = $2 AND parent_id = $3 RETURNING *`,
      [id, childId, parentId]
    );
    return rows[0] || null;
  },
};

module.exports = Recommendation;
