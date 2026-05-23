// controllers/cartController.js — Cart CRUD with auto total calculation

const pool = require('../config/db');

// ─── GET /api/cart ────────────────────────────────────────────────────────────
// Returns cart items with line totals and grand total
exports.getCart = async (req, res, next) => {
  try {
    const [items] = await pool.query(
      `SELECT
         c.id, c.quantity,
         p.id          AS product_id,
         p.name,
         p.price,
         p.image_url,
         p.stock,
         p.is_visible,
         (c.quantity * p.price) AS line_total
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?
       ORDER BY c.added_at DESC`,
      [req.user.id]
    );

    // Auto-calculate grand total on the server
    const total = items
      .reduce((sum, item) => sum + parseFloat(item.line_total), 0)
      .toFixed(2);

    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    res.json({ items, total, itemCount });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/cart ───────────────────────────────────────────────────────────
// Add product to cart, or increase qty if already present
exports.addToCart = async (req, res, next) => {
  const { product_id, quantity = 1 } = req.body;

  if (!product_id) return res.status(400).json({ message: 'product_id is required' });
  if (quantity < 1) return res.status(400).json({ message: 'quantity must be at least 1' });

  try {
    // Verify product is visible and has sufficient stock
    const [[product]] = await pool.query(
      'SELECT id, stock, is_visible FROM products WHERE id = ?',
      [product_id]
    );

    if (!product || !product.is_visible) {
      return res.status(404).json({ message: 'Product not found or unavailable' });
    }
    if (product.stock < quantity) {
      return res.status(400).json({ message: `Only ${product.stock} units available` });
    }

    // ON DUPLICATE KEY — increments qty instead of creating duplicate row
    await pool.query(
      `INSERT INTO cart (user_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [req.user.id, product_id, quantity]
    );

    res.status(201).json({ message: 'Product added to cart' });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/cart/:itemId ────────────────────────────────────────────────────
// Set exact quantity for a cart item
exports.updateQuantity = async (req, res, next) => {
  const { quantity } = req.body;
  const { itemId }   = req.params;

  if (!quantity || quantity < 1) {
    return res.status(400).json({ message: 'quantity must be at least 1' });
  }

  try {
    // Verify stock won't be exceeded
    const [[cartItem]] = await pool.query(
      'SELECT c.id, p.stock FROM cart c JOIN products p ON c.product_id = p.id WHERE c.id = ? AND c.user_id = ?',
      [itemId, req.user.id]
    );

    if (!cartItem) return res.status(404).json({ message: 'Cart item not found' });
    if (quantity > cartItem.stock) {
      return res.status(400).json({ message: `Only ${cartItem.stock} units available` });
    }

    await pool.query(
      'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
      [quantity, itemId, req.user.id]
    );

    res.json({ message: 'Quantity updated' });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/cart/:itemId ─────────────────────────────────────────────────
exports.removeItem = async (req, res, next) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM cart WHERE id = ? AND user_id = ?',
      [req.params.itemId, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Cart item not found' });
    res.json({ message: 'Item removed from cart' });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/cart ─────────────────────────────────────────────────────────
exports.clearCart = async (req, res, next) => {
  try {
    await pool.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Cart cleared' });
  } catch (err) {
    next(err);
  }
};
