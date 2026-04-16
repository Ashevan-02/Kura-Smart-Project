const db = require('../config/database');

const Measurement = {
  async create(data) {
    const {
      id, child_id, parent_id, measurement_date, age_months,
      height_cm, weight_kg, muac_cm,
      zscore_hfa, zscore_wfa, zscore_wfh,
      nutritional_status, growth_faltering, parent_notes, synced,
    } = data;
    const { rows } = await db.query(
      `INSERT INTO measurements
         (id, child_id, parent_id, measurement_date, age_months,
          height_cm, weight_kg, muac_cm,
          zscore_hfa, zscore_wfa, zscore_wfh,
          nutritional_status, growth_faltering, parent_notes, synced)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        id, child_id, parent_id, measurement_date, age_months,
        height_cm ?? null, weight_kg ?? null, muac_cm ?? null,
        zscore_hfa ?? null, zscore_wfa ?? null, zscore_wfh ?? null,
        nutritional_status, growth_faltering, parent_notes ?? null, synced ?? true,
      ]
    );
    return rows[0];
  },

  async findAll(childId, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM measurements WHERE child_id = $1 AND parent_id = $2 ORDER BY measurement_date DESC',
      [childId, parentId]
    );
    return rows;
  },

  async findById(id, childId, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM measurements WHERE id = $1 AND child_id = $2 AND parent_id = $3',
      [id, childId, parentId]
    );
    return rows[0] || null;
  },

  async findLatest(childId, parentId) {
    const { rows } = await db.query(
      'SELECT * FROM measurements WHERE child_id = $1 AND parent_id = $2 ORDER BY measurement_date DESC LIMIT 1',
      [childId, parentId]
    );
    return rows[0] || null;
  },

  async delete(id, childId, parentId) {
    const { rows } = await db.query(
      'DELETE FROM measurements WHERE id = $1 AND child_id = $2 AND parent_id = $3 RETURNING id',
      [id, childId, parentId]
    );
    return rows[0] || null;
  },
};

module.exports = Measurement;
