const router  = require('express').Router();
const ctrl    = require('../controllers/cartController');
const protect = require('../middleware/authMiddleware');

// All cart routes require authentication
router.use(protect);

router.get('/',          ctrl.getCart);
router.post('/',         ctrl.addToCart);
router.put('/:itemId',   ctrl.updateQuantity);
router.delete('/:itemId', ctrl.removeItem);
router.delete('/',       ctrl.clearCart);

module.exports = router;
