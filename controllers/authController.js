// controllers/authController.js — User Registration, Login, Profile

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const pool   = require('../config/db');
const { body, validationResult } = require('express-validator');

// ─── Helper: Generate JWT ─────────────────────────────────────────────────────
const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// ─── Helper: Validation error responder ──────────────────────────────────────
const handleValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(422).json({ errors: errors.array() });
    return true;
  }
  return false;
};

// ─── POST /api/auth/register ──────────────────────────────────────────────────
exports.register = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').optional({ nullable: true }).isEmail().normalizeEmail().withMessage('Invalid email'),
  body('mobile').optional({ nullable: true }).isMobilePhone().withMessage('Invalid mobile number'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),

  async (req, res, next) => {
    if (handleValidation(req, res)) return;

    const { name, email, mobile, password } = req.body;

    // At least one of email or mobile must be provided
    if (!email && !mobile) {
      return res.status(400).json({ message: 'Provide at least email or mobile number' });
    }

    try {
      // Check for existing user
      const [existing] = await pool.query(
        'SELECT id FROM users WHERE email = ? OR mobile = ?',
        [email || null, mobile || null]
      );
      if (existing.length > 0) {
        return res.status(409).json({ message: 'User with this email or mobile already exists' });
      }

      // Hash password — cost 12 is secure yet fast enough
      const hashedPassword = await bcrypt.hash(password, 12);

      const [result] = await pool.query(
        'INSERT INTO users (name, email, mobile, password) VALUES (?, ?, ?, ?)',
        [name, email || null, mobile || null, hashedPassword]
      );

      const token = generateToken(result.insertId, 'customer');
      res.status(201).json({
        message: 'Registration successful',
        token,
        user: { id: result.insertId, name, email, mobile, role: 'customer' },
      });
    } catch (err) {
      next(err);
    }
  },
];

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
exports.login = [
  body('password').notEmpty().withMessage('Password is required'),

  async (req, res, next) => {
    if (handleValidation(req, res)) return;

    const { email, mobile, password } = req.body;
    if (!email && !mobile) {
      return res.status(400).json({ message: 'Provide email or mobile number' });
    }

    try {
      const [rows] = await pool.query(
        'SELECT * FROM users WHERE email = ? OR mobile = ?',
        [email || null, mobile || null]
      );

      if (rows.length === 0) {
        // Generic message — don't reveal whether account exists
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const user = rows[0];

      if (!user.is_active) {
        return res.status(403).json({ message: 'Your account has been deactivated' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const token = generateToken(user.id, user.role);

      // Strip password before sending
      const { password: _, ...safeUser } = user;
      res.json({ token, user: safeUser });
    } catch (err) {
      next(err);
    }
  },
];

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
exports.getMe = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, mobile, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/auth/me ─────────────────────────────────────────────────────────
exports.updateMe = [
  body('name').optional().trim().notEmpty(),
  body('email').optional().isEmail().normalizeEmail(),
  body('mobile').optional().isMobilePhone(),

  async (req, res, next) => {
    if (handleValidation(req, res)) return;

    const { name, email, mobile } = req.body;
    try {
      await pool.query(
        'UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), mobile = COALESCE(?, mobile) WHERE id = ?',
        [name || null, email || null, mobile || null, req.user.id]
      );
      res.json({ message: 'Profile updated successfully' });
    } catch (err) {
      next(err);
    }
  },
];
