const router  = require('express').Router();
const ctrl    = require('../controllers/productController');
const protect = require('../middleware/authMiddleware');
const admin   = require('../middleware/adminMiddleware');

// ── Public ────────────────────────────────────────
router.get('/products',                       ctrl.getProducts);
router.get('/products/:id',                   ctrl.getProductById);
router.get('/categories',                     ctrl.getCategories);

// ── Admin only ────────────────────────────────────
router.post('/products',                      protect, admin, ctrl.createProduct);
router.put('/products/:id',                   protect, admin, ctrl.updateProduct);
router.patch('/products/:id/visibility',      protect, admin, ctrl.toggleVisibility);
router.delete('/products/:id',                protect, admin, ctrl.deleteProduct);
router.post('/categories',                    protect, admin, ctrl.createCategory);

module.exports = router;
