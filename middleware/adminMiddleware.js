// middleware/adminMiddleware.js
// Must be used AFTER protect middleware — checks for admin role

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden — admin access required' });
  }
  next();
};

module.exports = adminOnly;
