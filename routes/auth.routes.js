const router = require('express').Router();
const AuthController = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

router.post('/register',        validate(schemas.register),       AuthController.register);
router.post('/verify-otp',      validate(schemas.verifyOtp),      AuthController.verifyOtp);
router.post('/login',           validate(schemas.login),          AuthController.login);
router.post('/forgot-password', validate(schemas.forgotPassword), AuthController.forgotPassword);
router.post('/reset-password',  validate(schemas.resetPassword),  AuthController.resetPassword);
router.post('/logout',          authenticate,                     AuthController.logout);

module.exports = router;
