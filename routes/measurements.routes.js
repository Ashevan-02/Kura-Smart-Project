const router = require('express').Router({ mergeParams: true });
const MeasurementsController = require('../controllers/measurements.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { isolateChild } = require('../middleware/parentIsolation.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

router.use(authenticate, isolateChild);

router.get('/',                          MeasurementsController.list);
router.post('/', validate(schemas.createMeasurement), MeasurementsController.create);
router.get('/:measurementId',            MeasurementsController.get);
router.delete('/:measurementId',         MeasurementsController.delete);

module.exports = router;
