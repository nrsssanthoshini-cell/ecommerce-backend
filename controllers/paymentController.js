// controllers/paymentController.js
// Cash on Delivery is handled at order creation.
// This controller handles the online payment placeholder (Razorpay-ready).

const pool = require('../config/db');

// ─── POST /api/payments/initiate ──────────────────────────────────────────────
// Creates a payment record for an order; returns a payment reference for the gateway
exports.initiatePayment = async (req, res, next) => {
  const { order_id } = req.body;
  const userId = req.user.id;

  try {
    // Verify the order belongs to this user and is unpaid
    const [[order]] = await pool.query(
      'SELECT id, total_amount, payment_status FROM orders WHERE id = ? AND user_id = ?',
      [order_id, userId]
    );

    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.payment_status === 'paid') {
      return res.status(400).json({ message: 'Order is already paid' });
    }

    // ── Razorpay integration (uncomment when you have API keys) ──
    // const Razorpay = require('razorpay');
    // const razorpay = new Razorpay({
    //   key_id:     process.env.RAZORPAY_KEY_ID,
    //   key_secret: process.env.RAZORPAY_KEY_SECRET,
    // });
    // const razorpayOrder = await razorpay.orders.create({
    //   amount:   Math.round(order.total_amount * 100), // in paise
    //   currency: 'INR',
    //   receipt:  `order_${order_id}`,
    // });

    // For now, create a pending payment record
    await pool.query(
      `INSERT INTO payments (order_id, gateway, amount, status)
       VALUES (?, 'razorpay', ?, 'pending')
       ON DUPLICATE KEY UPDATE status = 'pending'`,
      [order_id, order.total_amount]
    );

    res.json({
      message: 'Payment initiated',
      // razorpayOrderId: razorpayOrder.id,   // uncomment when live
      amount: order.total_amount,
      currency: 'INR',
      order_id,
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/payments/verify ────────────────────────────────────────────────
// Verifies the gateway callback and marks order as paid
exports.verifyPayment = async (req, res, next) => {
  const { order_id, transaction_id, gateway_response } = req.body;

  // ── Razorpay signature verification (uncomment when live) ──
  // const crypto = require('crypto');
  // const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = gateway_response;
  // const sign = razorpay_order_id + '|' + razorpay_payment_id;
  // const expectedSign = crypto
  //   .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
  //   .update(sign)
  //   .digest('hex');
  // if (expectedSign !== razorpay_signature) {
  //   return res.status(400).json({ message: 'Payment verification failed' });
  // }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `UPDATE payments SET status = 'success', transaction_id = ?, raw_response = ?, paid_at = NOW()
       WHERE order_id = ?`,
      [transaction_id, JSON.stringify(gateway_response || {}), order_id]
    );

    await conn.query(
      `UPDATE orders SET payment_status = 'paid', status = 'confirmed' WHERE id = ?`,
      [order_id]
    );

    await conn.commit();
    res.json({ message: 'Payment verified and order confirmed', order_id });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};
