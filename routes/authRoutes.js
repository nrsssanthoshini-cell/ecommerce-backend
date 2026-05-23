const router   = require('express').Router();
const ctrl     = require('../controllers/authController');
const protect  = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');

router.post('/register', authLimiter, ctrl.register);
router.post('/login',    authLimiter, ctrl.login);
router.get('/me',        protect,     ctrl.getMe);
router.put('/me',        protect,     ctrl.updateMe);

module.exports = router;
