const router  = require('express').Router();
const ctrl    = require('../controllers/paymentController');
const protect = require('../middleware/authMiddleware');

router.post('/initiate', protect, ctrl.initiatePayment);
router.post('/verify',   protect, ctrl.verifyPayment);

module.exports = router;
