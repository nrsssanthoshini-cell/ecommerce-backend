const router  = require('express').Router();
const ctrl    = require('../controllers/orderController');
const protect = require('../middleware/authMiddleware');
const admin   = require('../middleware/adminMiddleware');

// ── Customer ──────────────────────────────────────
router.post('/orders',                          protect,       ctrl.placeOrder);
router.get('/orders',                           protect,       ctrl.getMyOrders);
router.get('/orders/:id',                       protect,       ctrl.getOrderById);

// ── Admin ─────────────────────────────────────────
router.get('/admin/orders',                     protect, admin, ctrl.getAllOrders);
router.patch('/admin/orders/:id/status',        protect, admin, ctrl.updateOrderStatus);

module.exports = router;
