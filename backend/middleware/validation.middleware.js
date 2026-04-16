const Joi = require('joi');

/**
 * Returns an Express middleware that validates req.body against a Joi schema.
 */
function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      const details = error.details.map(d => d.message);
      return res.status(422).json({ error: 'Validation failed', details });
    }
    req.body = value;
    next();
  };
}

// ── Schemas ──────────────────────────────────────────────────────────────────

const passwordSchema = Joi.string()
  .min(8)
  .pattern(/[A-Z]/, 'uppercase')
  .pattern(/[0-9]/, 'digit')
  .pattern(/[^A-Za-z0-9]/, 'special character')
  .required()
  .messages({
    'string.pattern.name': 'Password must contain at least one {#name}',
  });

const schemas = {
  register: Joi.object({
    full_name: Joi.string().max(150).required(),
    email: Joi.string().email().max(150).required(),
    phone_number: Joi.string().max(20).optional(),
    password: passwordSchema,
    preferred_language: Joi.string().valid('en', 'rw').default('en'),
  }),

  verifyOtp: Joi.object({
    email: Joi.string().email().required(),
    otp: Joi.string().length(6).required(),
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),

  forgotPassword: Joi.object({
    email: Joi.string().email().required(),
  }),

  resetPassword: Joi.object({
    token: Joi.string().required(),
    password: passwordSchema,
  }),

  updateProfile: Joi.object({
    full_name: Joi.string().max(150),
    phone_number: Joi.string().max(20),
    preferred_language: Joi.string().valid('en', 'rw'),
  }).min(1),

  changePassword: Joi.object({
    current_password: Joi.string().required(),
    new_password: passwordSchema,
  }),

  createChild: Joi.object({
    given_name: Joi.string().max(100).required(),
    date_of_birth: Joi.date().iso().max('now').required(),
    gender: Joi.string().valid('MALE', 'FEMALE').required(),
    birth_weight_kg: Joi.number().min(0.5).max(10).optional(),
    birth_notes: Joi.string().max(500).optional(),
  }),

  updateChild: Joi.object({
    given_name: Joi.string().max(100),
    birth_notes: Joi.string().max(500),
  }).min(1),

  createMeasurement: Joi.object({
    id: Joi.string().uuid().optional(), // client UUID for offline sync
    measurement_date: Joi.date().iso().max('now').required(),
    height_cm: Joi.number().min(30).max(200).optional(),
    weight_kg: Joi.number().min(0.5).max(100).optional(),
    muac_cm: Joi.number().min(5).max(40).optional(),
    parent_notes: Joi.string().max(500).optional(),
    synced: Joi.boolean().default(true),
  }),

  createPantrySession: Joi.object({
    id: Joi.string().uuid().optional(),
    ingredient_names: Joi.array().items(Joi.string().max(100)).min(1).max(30).required(),
  }),
};

module.exports = { validate, schemas };
