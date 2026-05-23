const router  = require('express').Router();
const ctrl    = require('../controllers/enquiryController');
const protect = require('../middleware/authMiddleware');
const admin   = require('../middleware/adminMiddleware');

router.post('/',                       ctrl.submitEnquiry);           // Public
router.get('/admin',   protect, admin, ctrl.getEnquiries);            // Admin
router.patch('/admin/:id/resolve', protect, admin, ctrl.resolveEnquiry); // Admin

module.exports = router;
