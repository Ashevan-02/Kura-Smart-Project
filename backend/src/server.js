require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const { pool, query: dbQuery } = require('../config/database');
const User = require('../models/User.model');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');
const NotificationsController = require('../controllers/notifications.controller');

const app = express();

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '1mb' }));

// Global rate limiter: 100 req/15min per IP
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
}));

// Stricter limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many auth attempts, please try again later.' },
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/v1/auth',         authLimiter, require('../routes/auth.routes'));
app.use('/api/v1/children',     require('../routes/children.routes'));
app.use('/api/v1/notifications',require('../routes/notifications.routes'));

// Nested child routes
app.use('/api/v1/children/:childId/measurements',    require('../routes/measurements.routes'));
app.use('/api/v1/children/:childId/pantry',          require('../routes/pantry.routes'));
app.use('/api/v1/children/:childId/recommendations', require('../routes/recommendations.routes'));
app.use('/api/v1/children/:childId/growth-summary',  require('../routes/growth.routes'));

// Parent profile routes

app.get('/api/v1/parents/me', authenticate, async (req, res, next) => {
  try {
    const parent = await User.findById(req.parentId);
    if (!parent) return res.status(404).json({ error: 'Parent not found' });
    res.json({ data: parent });
  } catch (err) { next(err); }
});

app.patch('/api/v1/parents/me', authenticate, validate(schemas.updateProfile), async (req, res, next) => {
  try {
    const updated = await User.update(req.parentId, req.body);
    res.json({ data: updated });
  } catch (err) { next(err); }
});

app.patch('/api/v1/parents/me/password', authenticate, validate(schemas.changePassword), async (req, res, next) => {
  try {
    const { rows } = await dbQuery('SELECT password_hash FROM parents WHERE id = $1', [req.parentId]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const valid = await bcrypt.compare(req.body.current_password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });
    await User.updatePassword(req.parentId, req.body.new_password);
    res.json({ message: 'Password updated' });
  } catch (err) { next(err); }
});

app.delete('/api/v1/parents/me', authenticate, async (req, res, next) => {
  try {
    await User.deactivate(req.parentId);
    res.json({ message: 'Account deactivated' });
  } catch (err) { next(err); }
});

// Notification preferences
app.get('/api/v1/parents/me/notification-preferences',   authenticate, NotificationsController.getPreferences);
app.patch('/api/v1/parents/me/notification-preferences', authenticate, NotificationsController.updatePreferences);

// Ingredient autocomplete — 200+ Rwandan household ingredients (FR-043)
const INGREDIENTS = [
  // Grains & staples
  'rice', 'maize', 'maize flour', 'sorghum', 'sorghum flour', 'millet', 'millet flour',
  'wheat flour', 'bread', 'pasta', 'ugali', 'posho', 'umuceli', 'ibigori',
  // Legumes
  'beans', 'kidney beans', 'black beans', 'soybeans', 'lentils', 'chickpeas',
  'green peas', 'cowpeas', 'ibishyimbo', 'isoya', 'amashaza',
  // Root vegetables & tubers
  'sweet potato', 'cassava', 'irish potato', 'yam', 'taro', 'arrow root',
  'ibijumba', 'umunyinya', 'ibirayi', 'amateke',
  // Vegetables
  'spinach', 'kale', 'cabbage', 'carrot', 'tomato', 'onion', 'garlic',
  'pumpkin', 'pumpkin leaves', 'amaranth leaves', 'sweet potato leaves',
  'cassava leaves', 'isombe', 'leek', 'celery', 'beetroot', 'cucumber',
  'courgette', 'eggplant', 'green pepper', 'red pepper', 'chilli',
  'mushroom', 'broccoli', 'cauliflower', 'lettuce', 'spring onion',
  'ibitoke bya shyamba', 'umushanana', 'igikoma',
  // Fruits
  'banana', 'plantain', 'avocado', 'mango', 'papaya', 'orange', 'lemon',
  'lime', 'pineapple', 'passion fruit', 'guava', 'watermelon', 'jackfruit',
  'tamarind', 'soursop', 'apple', 'pear', 'strawberry', 'indimu',
  'amatunda', 'umutobe', 'umunanasi',
  // Animal proteins
  'egg', 'chicken', 'beef', 'goat meat', 'pork', 'rabbit', 'fish',
  'tilapia', 'catfish', 'sardines', 'dried fish', 'liver', 'kidney',
  'amagi', 'inkoko', 'inka', 'inyama',
  // Dairy
  'milk', 'fresh milk', 'sour milk', 'yogurt', 'cheese', 'butter',
  'amata', 'ikivuguto', 'amavuta',
  // Fats & oils
  'cooking oil', 'palm oil', 'sunflower oil', 'groundnut oil', 'coconut oil',
  'margarine', 'ghee',
  // Nuts & seeds
  'groundnuts', 'peanuts', 'peanut butter', 'sesame seeds', 'sunflower seeds',
  'pumpkin seeds', 'cashew nuts', 'macadamia nuts', 'isombe ya ingano',
  // Condiments & flavours
  'salt', 'sugar', 'honey', 'ginger', 'turmeric', 'cinnamon', 'pepper',
  'bay leaves', 'curry powder', 'stock cube', 'tomato paste', 'soy sauce',
  // Beverages & other
  'water', 'coconut milk', 'soy milk', 'oats', 'cornstarch', 'baking powder',
  'yeast', 'vinegar',
];

app.get('/api/v1/ingredients/autocomplete', authenticate, (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  if (!q) return res.json({ data: [] });
  const results = INGREDIENTS.filter(i => i.includes(q)).slice(0, 10);
  res.json({ data: results });
});

// ── Health checks ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.get('/health/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'not ready', db: 'disconnected' });
  }
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error(err.stack);
  const status = err.status || 500;
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;
  res.status(status).json({ error: message });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`KuraSmart API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});

module.exports = app;
