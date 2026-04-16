const router = require('express').Router();
const ChildrenController = require('../controllers/children.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

router.use(authenticate);

router.get('/',                       ChildrenController.list);
router.post('/',    validate(schemas.createChild), ChildrenController.create);
router.get('/:childId',               ChildrenController.get);
router.patch('/:childId', validate(schemas.updateChild), ChildrenController.update);
router.patch('/:childId/archive',     ChildrenController.archive);

module.exports = router;
