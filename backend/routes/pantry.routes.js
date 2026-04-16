const router = require('express').Router({ mergeParams: true });
const PantryController = require('../controllers/pantry.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { isolateChild } = require('../middleware/parentIsolation.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

router.use(authenticate, isolateChild);

// GET  /children/:childId/pantry/last  — last pantry for pre-population (FR-042)
router.get('/last', PantryController.getLast);

// POST /children/:childId/pantry  — submit pantry + get AI recommendations
router.post('/', validate(schemas.createPantrySession), PantryController.createAndRecommend);

module.exports = router;
