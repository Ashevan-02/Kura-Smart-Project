const db = require('../config/database');

async function isolateChild(req, res, next) {
  const { childId } = req.params;
  try {
    const { rows } = await db.query(
      'SELECT * FROM children WHERE id = $1 AND parent_id = $2',
      [childId, req.parentId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Child not found' });
    req.child = rows[0];
    next();
  } catch (err) { next(err); }
}

module.exports = { isolateChild };
