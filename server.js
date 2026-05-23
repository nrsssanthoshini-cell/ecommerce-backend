// server.js — Entry point for the E-Commerce API

const express     = require('express');
const cors        = require('cors');
const helmet      = require('helmet');
const compression = require('compression');
require('dotenv').config();

// Route imports
const authRoutes    = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes    = require('./routes/cartRoutes');
const orderRoutes   = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');

// Middleware imports
const errorHandler = require('./middleware/errorHandler');
const rateLimiter  = require('./middleware/rateLimiter');

const app = express();

// ─── Security & Performance Middleware ────────────────────────────────────────
app.use(helmet());          // Sets secure HTTP headers (XSS, clickjacking, etc.)
app.use(compression());     // Gzip all responses

// CORS — allow only your frontend origin
app.use(cors({
  origin:      process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
  methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}));

// Body parser — limit to 10kb to prevent oversized payloads
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Global rate limiter (100 req / 15 min per IP)
app.use(rateLimiter);

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth',      authRoutes);
app.use('/api',           productRoutes);   // /products, /categories
app.use('/api/cart',      cartRoutes);
app.use('/api',           orderRoutes);     // /orders, /admin/orders
app.use('/api/payments',  paymentRoutes);
app.use('/api/enquiries', enquiryRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'OK', timestamp: new Date() }));

// 404 handler
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// Global error handler (must be last)
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀  Server running on http://localhost:${PORT}`);
  console.log(`📦  Environment: ${process.env.NODE_ENV || 'development'}`);
});
