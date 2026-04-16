const { v4: uuidv4, validate: uuidValidate } = require('uuid');

function resolveId(clientId) {
  if (clientId && uuidValidate(clientId)) return clientId;
  return uuidv4();
}

async function isDuplicate(db, table, id) {
  const allowed = ['measurements', 'pantry_sessions', 'recommendations'];
  if (!allowed.includes(table)) throw new Error(`Table ${table} not allowed for sync check`);
  const { rows } = await db.query(`SELECT id FROM ${table} WHERE id = $1`, [id]);
  return rows.length > 0;
}

module.exports = { resolveId, isDuplicate };
