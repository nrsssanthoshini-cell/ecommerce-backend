// controllers/orderController.js — Order placement, history, admin management

const pool = require('../config/db');

// ─── POST /api/orders — Place order from cart (uses DB transaction) ───────────
exports.placeOrder = async (req, res, next) => {
  const { payment_method = 'cod', shipping_address, notes } = req.body;
  const userId = req.user.id;

  if (!shipping_address || !shipping_address.address) {
    return res.status(400).json({ message: 'Shipping address is required' });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Fetch all cart items with product details
    const [cartItems] = await conn.query(
      `SELECT c.product_id, c.quantity, p.price, p.stock, p.name, p.is_visible
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?
       FOR UPDATE`, // Lock rows to prevent race conditions
      [userId]
    );

    if (cartItems.length === 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    // 2. Validate stock for every item
    for (const item of cartItems) {
      if (!item.is_visible) {
        await conn.rollback();
        return res.status(400).json({ message: `"${item.name}" is no longer available` });
      }
      if (item.quantity > item.stock) {
        await conn.rollback();
        return res.status(400).json({
          message: `Insufficient stock for "${item.name}" — only ${item.stock} left`,
        });
      }
    }

    // 3. Calculate total amount
    const totalAmount = cartItems
      .reduce((sum, i) => sum + i.quantity * parseFloat(i.price), 0)
      .toFixed(2);

    // 4. Create the order record
    const [orderResult] = await conn.query(
      `INSERT INTO orders (user_id, total_amount, payment_method, shipping_address, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, totalAmount, payment_method, JSON.stringify(shipping_address), notes || null]
    );
    const orderId = orderResult.insertId;

    // 5. Insert order items + decrement stock atomically
    for (const item of cartItems) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.quantity, item.price]
      );

      await conn.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity, item.product_id]
      );

      // Auto-hide if stock reaches 0
      await conn.query(
        'UPDATE products SET is_visible = FALSE WHERE id = ? AND stock <= 0',
        [item.product_id]
      );
    }

    // 6. Clear the user's cart
    await conn.query('DELETE FROM cart WHERE user_id = ?', [userId]);

    await conn.commit();

    res.status(201).json({
      message: 'Order placed successfully',
      orderId,
      totalAmount,
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};

// ─── GET /api/orders — Customer's order history ───────────────────────────────
exports.getMyOrders = async (req, res, next) => {
  try {
    const [orders] = await pool.query(
      `SELECT
         o.id, o.total_amount, o.status, o.payment_method, o.payment_status,
         o.shipping_address, o.notes, o.created_at,
         JSON_ARRAYAGG(
           JSON_OBJECT(
             'product_id', oi.product_id,
             'name',       p.name,
             'image_url',  p.image_url,
             'quantity',   oi.quantity,
             'unit_price', oi.unit_price
           )
         ) AS items
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p     ON oi.product_id = p.id
       WHERE o.user_id = ?
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );
    res.json(orders);
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/orders/:id — Single order detail ───────────────────────────────
exports.getOrderById = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT o.*, JSON_ARRAYAGG(
         JSON_OBJECT('product_id', oi.product_id, 'name', p.name,
                     'quantity', oi.quantity, 'unit_price', oi.unit_price,
                     'image_url', p.image_url)
       ) AS items
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       WHERE o.id = ? AND o.user_id = ?
       GROUP BY o.id`,
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Order not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/admin/orders ─────────────────────────────────────── ADMIN ──────
exports.getAllOrders = async (req, res, next) => {
  const { status, page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let query = `
    SELECT o.id, o.total_amount, o.status, o.payment_method, o.payment_status,
           o.created_at, u.name AS customer_name, u.email, u.mobile
    FROM orders o
    JOIN users u ON o.user_id = u.id
  `;
  const params = [];

  if (status) { query += ' WHERE o.status = ?'; params.push(status); }
  query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  try {
    const [orders] = await pool.query(query, params);
    res.json(orders);
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/admin/orders/:id/status ──────────────────────── ADMIN ───────
exports.updateOrderStatus = async (req, res, next) => {
  const { status } = req.body;
  const VALID_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ message: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }

  try {
    const [result] = await pool.query(
      'UPDATE orders SET status = ? WHERE id = ?',
      [status, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Order not found' });
    res.json({ message: `Order status updated to "${status}"` });
  } catch (err) {
    next(err);
  }
};
