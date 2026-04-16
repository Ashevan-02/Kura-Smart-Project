const router = require('express').Router({ mergeParams: true });
const GrowthController = require('../controllers/growth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { isolateChild } = require('../middleware/parentIsolation.middleware');

router.use(authenticate, isolateChild);

// GET /children/:childId/growth-summary
router.get('/', GrowthController.getSummary);

module.exports = router;
