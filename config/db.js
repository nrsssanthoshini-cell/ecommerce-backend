// config/db.js — MySQL connection pool
// Using mysql2/promise for async/await support throughout the app

const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:             process.env.DB_HOST || 'localhost',
  port:             parseInt(process.env.DB_PORT) || 3306,
  user:             process.env.DB_USER || 'root',
  password:         process.env.DB_PASS || '',
  database:         process.env.DB_NAME || 'ecommerce_db',
  waitForConnections: true,
  connectionLimit:  10,       // Max concurrent connections
  queueLimit:       0,        // Unlimited queue
  timezone:         '+00:00', // Store timestamps in UTC
});

// Verify connection on startup
pool.getConnection()
  .then((conn) => {
    console.log('✅  MySQL connected successfully');
    conn.release();
  })
  .catch((err) => {
    console.error('❌  MySQL connection failed:', err.message);
    process.exit(1);
  });

module.exports = pool;
