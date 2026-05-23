// controllers/productController.js — Products & Categories CRUD

const pool = require('../config/db');

// ─── Helper: build URL-safe slug ──────────────────────────────────────────────
const toSlug = (name) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') +
  '-' + Date.now();

// ─── GET /api/products ────────────────────────────────────────────────────────
// Public | Query params: search, category (slug), page, limit
exports.getProducts = async (req, res, next) => {
  const { search, category, page = 1, limit = 12 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let query = `
    SELECT p.id, p.name, p.price, p.stock, p.image_url, p.slug,
           c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.is_visible = TRUE
  `;
  const params = [];

  if (search) {
    // FULLTEXT search using MySQL MATCH...AGAINST
    query += ' AND MATCH(p.name, p.description) AGAINST(? IN BOOLEAN MODE)';
    params.push(`${search}*`);
  }

  if (category) {
    query += ' AND c.slug = ?';
    params.push(category);
  }

  query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  try {
    const [products] = await pool.query(query, params);

    // Total count for pagination
    let countQuery = 'SELECT COUNT(*) AS total FROM products p JOIN categories c ON p.category_id = c.id WHERE p.is_visible = TRUE';
    const countParams = [];
    if (search) { countQuery += ' AND MATCH(p.name, p.description) AGAINST(? IN BOOLEAN MODE)'; countParams.push(`${search}*`); }
    if (category) { countQuery += ' AND c.slug = ?'; countParams.push(category); }

    const [[{ total }]] = await pool.query(countQuery, countParams);

    res.json({ products, total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/products/:id ────────────────────────────────────────────────────
exports.getProductById = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p JOIN categories c ON p.category_id = c.id
       WHERE p.id = ? AND p.is_visible = TRUE`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/categories ──────────────────────────────────────────────────────
exports.getCategories = async (req, res, next) => {
  try {
    const [categories] = await pool.query(
      'SELECT * FROM categories WHERE is_active = TRUE ORDER BY name ASC'
    );
    res.json(categories);
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/products ───────────────────────────────────────── ADMIN ───────
exports.createProduct = async (req, res, next) => {
  const { category_id, name, description, price, stock, image_url } = req.body;

  if (!name || !price || !category_id) {
    return res.status(400).json({ message: 'name, price, and category_id are required' });
  }

  const slug = toSlug(name);

  try {
    const [result] = await pool.query(
      `INSERT INTO products (category_id, name, slug, description, price, stock, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [category_id, name, slug, description || '', parseFloat(price), parseInt(stock) || 0, image_url || null]
    );
    res.status(201).json({ message: 'Product created successfully', id: result.insertId, slug });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/products/:id ────────────────────────────────────── ADMIN ───────
exports.updateProduct = async (req, res, next) => {
  const { name, description, price, stock, image_url, category_id } = req.body;
  try {
    const [result] = await pool.query(
      `UPDATE products SET
        name        = COALESCE(?, name),
        description = COALESCE(?, description),
        price       = COALESCE(?, price),
        stock       = COALESCE(?, stock),
        image_url   = COALESCE(?, image_url),
        category_id = COALESCE(?, category_id)
       WHERE id = ?`,
      [name, description, price, stock, image_url, category_id, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product updated successfully' });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/products/:id/visibility ──────────────────────── ADMIN ───────
// Admin can show/hide out-of-stock products without deleting them
exports.toggleVisibility = async (req, res, next) => {
  const { is_visible } = req.body;
  if (typeof is_visible !== 'boolean') {
    return res.status(400).json({ message: 'is_visible must be true or false' });
  }
  try {
    await pool.query('UPDATE products SET is_visible = ? WHERE id = ?', [is_visible, req.params.id]);
    res.json({ message: `Product ${is_visible ? 'made visible' : 'hidden'} successfully` });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/products/:id ─────────────────────────────────── ADMIN ───────
exports.deleteProduct = async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/categories ─────────────────────────────────────── ADMIN ───────
exports.createCategory = async (req, res, next) => {
  const { name, image_url } = req.body;
  if (!name) return res.status(400).json({ message: 'Category name is required' });
  const slug = toSlug(name);
  try {
    const [result] = await pool.query(
      'INSERT INTO categories (name, slug, image_url) VALUES (?, ?, ?)',
      [name, slug, image_url || null]
    );
    res.status(201).json({ message: 'Category created', id: result.insertId, slug });
  } catch (err) {
    next(err);
  }
};
