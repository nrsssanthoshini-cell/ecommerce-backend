// controllers/enquiryController.js — Contact form & admin view

const pool = require('../config/db');
const { body, validationResult } = require('express-validator');

// ─── POST /api/enquiries — Public: submit contact form ───────────────────────
exports.submitEnquiry = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('message').trim().isLength({ min: 10 }).withMessage('Message must be at least 10 characters'),
  body('email').optional().isEmail().normalizeEmail(),
  body('mobile').optional().isMobilePhone(),

  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

    const { name, email, mobile, message } = req.body;

    try {
      await pool.query(
        'INSERT INTO enquiries (name, email, mobile, message) VALUES (?, ?, ?, ?)',
        [name, email || null, mobile || null, message]
      );
      res.status(201).json({ message: 'Your message has been sent. We will get back to you soon!' });
    } catch (err) {
      next(err);
    }
  },
];

// ─── GET /api/admin/enquiries ─────────────────────────────────── ADMIN ───────
exports.getEnquiries = async (req, res, next) => {
  const { resolved, page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let query = 'SELECT * FROM enquiries';
  const params = [];

  if (resolved !== undefined) {
    query += ' WHERE is_resolved = ?';
    params.push(resolved === 'true' ? 1 : 0);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  try {
    const [enquiries] = await pool.query(query, params);
    res.json(enquiries);
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/admin/enquiries/:id/resolve ─────────────────── ADMIN ───────
exports.resolveEnquiry = async (req, res, next) => {
  try {
    await pool.query('UPDATE enquiries SET is_resolved = TRUE WHERE id = ?', [req.params.id]);
    res.json({ message: 'Enquiry marked as resolved' });
  } catch (err) {
    next(err);
  }
};
