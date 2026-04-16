const router = require('express').Router({ mergeParams: true });
const RecommendationsController = require('../controllers/recommendations.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { isolateChild } = require('../middleware/parentIsolation.middleware');

router.use(authenticate, isolateChild);

router.get('/',                         RecommendationsController.list);
router.get('/:recommendationId',        RecommendationsController.get);
router.patch('/:recommendationId/save', RecommendationsController.toggleSave);

module.exports = router;
