const express = require('express');
const router = express.Router();
const { register, login, me } = require('../controllers/authController');
const { registerValidation, loginValidation } = require('../validators/authValidators');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

router.post('/register', registerValidation, validate, register);
router.post('/login', loginValidation, validate, login);
router.get('/me', authenticate, me);

module.exports = router;
