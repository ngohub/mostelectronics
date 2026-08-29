const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const ExcelJS = require('exceljs');

const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: 'most_electronics_secret_key_2026_super_secure',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// File Upload Configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, 'public', 'uploads');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'prod-' + uniqueSuffix + ext);
  }
});
const upload = multer({ storage: storage });

// Helpers
function calculatePrice(cost, marginPercent) {
  const costNum = parseFloat(cost) || 0;
  const marginNum = parseFloat(marginPercent) || 0;
  const selling = costNum * (1 + marginNum / 100);
  return Math.round(selling * 100) / 100;
}

function calculateMargin(cost, sellingPrice) {
  const costNum = parseFloat(cost) || 0;
  const sellNum = parseFloat(sellingPrice) || 0;
  if (costNum <= 0) return 0;
  const margin = ((sellNum - costNum) / costNum) * 100;
  return Math.round(margin * 100) / 100;
}

// Authentication Middleware
function requireAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  return res.status(401).json({ error: 'غير مصرح لك بالوصول، يرجى تسجيل الدخول كأدمن' });
}

// ==========================================
// 1. AUTHENTICATION & SETTINGS APIS
// ==========================================

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
  }

  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.json({ success: true, message: 'تم تسجيل الدخول بنجاح', user: req.session.user });
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'تم تسجيل الخروج' });
});

app.get('/api/admin/me', (req, res) => {
  if (req.session && req.session.user) {
    res.json({ authenticated: true, user: req.session.user });
  } else {
    res.json({ authenticated: false });
  }
});

app.get('/api/settings', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  rows.forEach(r => { settings[r.key] = r.value; });
  res.json(settings);
});

app.put('/api/settings', requireAdmin, (req, res) => {
  const updates = req.body;
  const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const updateMany = db.transaction((data) => {
    for (const [key, value] of Object.entries(data)) {
      stmt.run(key, String(value));
    }
  });
  updateMany(updates);
  res.json({ success: true, message: 'تم حفظ الإعدادات بنجاح' });
});

// ==========================================
// 2. CATEGORIES APIS
// ==========================================

app.get('/api/categories', (req, res) => {
  const categories = db.prepare(`
    SELECT c.*, COUNT(p.id) as product_count 
    FROM categories c 
    LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
    GROUP BY c.id
  `).all();
  res.json(categories);
});

app.post('/api/categories', requireAdmin, (req, res) => {
  const { name, name_ar, slug, icon, description } = req.body;
  if (!name || !name_ar || !slug) {
    return res.status(400).json({ error: 'الاسم والرابط الدائم مطلوبان' });
  }
  try {
    const result = db.prepare(`
      INSERT INTO categories (name, name_ar, slug, icon, description) 
      VALUES (?, ?, ?, ?, ?)
    `).run(name, name_ar, slug, icon || 'fas fa-microchip', description || '');
    res.json({ success: true, id: result.lastInsertRowid, message: 'تم إضافة القسم بنجاح' });
  } catch (err) {
    res.status(400).json({ error: 'حدث خطأ، ربما الرابط الدائم مكرر: ' + err.message });
  }
});

// ==========================================
// 3. PRODUCTS & SMART PRICING APIS
// ==========================================

// Get Products (Customer Storefront + Admin)
app.get('/api/products', (req, res) => {
  const { category, search, low_stock, active_only, sort } = req.query;
  const isAdmin = req.session && req.session.user && req.session.user.role === 'admin';

  let query = `
    SELECT p.*, c.name_ar as category_name_ar, c.name as category_name, c.slug as category_slug
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (active_only === 'true' || !isAdmin) {
    query += ' AND p.is_active = 1';
  }

  if (category) {
    query += ' AND (c.slug = ? OR c.id = ?)';
    params.push(category, category);
  }

  if (search) {
    query += ' AND (p.name LIKE ? OR p.name_ar LIKE ? OR p.sku LIKE ? OR p.description LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s, s, s);
  }

  if (low_stock === 'true') {
    const thresholdSetting = db.prepare("SELECT value FROM settings WHERE key = 'low_stock_threshold'").get();
    const threshold = parseInt(thresholdSetting ? thresholdSetting.value : '3', 10);
    query += ' AND p.stock_quantity <= ?';
    params.push(threshold);
  }

  if (sort === 'price_asc') {
    query += ' ORDER BY p.selling_price ASC';
  } else if (sort === 'price_desc') {
    query += ' ORDER BY p.selling_price DESC';
  } else if (sort === 'stock_asc') {
    query += ' ORDER BY p.stock_quantity ASC';
  } else {
    query += ' ORDER BY p.id DESC';
  }

  const products = db.prepare(query).all(...params);

  // If not admin, sanitize out cost_price and margin_percent for privacy
  if (!isAdmin) {
    const sanitized = products.map(p => {
      const { cost_price, margin_percent, ...publicFields } = p;
      return publicFields;
    });
    return res.json(sanitized);
  }

  res.json(products);
});

// Get Single Product
app.get('/api/products/:id', (req, res) => {
  const { id } = req.params;
  const isAdmin = req.session && req.session.user && req.session.user.role === 'admin';

  const product = db.prepare(`
    SELECT p.*, c.name_ar as category_name_ar, c.name as category_name, c.slug as category_slug
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.id = ? OR p.sku = ?
  `).get(id, id);

  if (!product) {
    return res.status(404).json({ error: 'المنتج غير موجود' });
  }

  if (!isAdmin) {
    delete product.cost_price;
    delete product.margin_percent;
  }

  res.json(product);
});

// Upload Product Image
app.post('/api/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'لم يتم اختيار ملف' });
  }
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ success: true, url: imageUrl });
});

// Create Product (with Smart Margin Calculation)
app.post('/api/products', requireAdmin, (req, res) => {
  let { sku, name, name_ar, category_id, cost_price, margin_percent, selling_price, stock_quantity, image_url, description } = req.body;

  if (!name_ar || !category_id || cost_price === undefined) {
    return res.status(400).json({ error: 'يرجى إدخال اسم القطعة والقسم وسعر التكلفة' });
  }

  cost_price = parseFloat(cost_price);
  stock_quantity = parseInt(stock_quantity, 10) || 0;

  // Smart Price Calculation:
  if (margin_percent !== undefined && margin_percent !== '') {
    margin_percent = parseFloat(margin_percent);
    selling_price = calculatePrice(cost_price, margin_percent);
  } else if (selling_price !== undefined && selling_price !== '') {
    selling_price = parseFloat(selling_price);
    margin_percent = calculateMargin(cost_price, selling_price);
  } else {
    // Default margin from settings
    const defaultMarginSetting = db.prepare("SELECT value FROM settings WHERE key = 'default_margin_percent'").get();
    margin_percent = parseFloat(defaultMarginSetting ? defaultMarginSetting.value : '20');
    selling_price = calculatePrice(cost_price, margin_percent);
  }

  if (!sku) {
    sku = 'ELEC-' + Date.now().toString().slice(-6);
  }

  try {
    const result = db.prepare(`
      INSERT INTO products (sku, name, name_ar, category_id, cost_price, margin_percent, selling_price, stock_quantity, image_url, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sku,
      name || name_ar,
      name_ar,
      category_id,
      cost_price,
      margin_percent,
      selling_price,
      stock_quantity,
      image_url || '/images/default-component.svg',
      description || ''
    );

    // Log to inventory
    db.prepare(`
      INSERT INTO inventory_logs (product_id, change_type, quantity_changed, cost_price, total_value, reason)
      VALUES (?, 'purchase_in', ?, ?, ?, 'إضافة منتج جديد للمخزن')
    `).run(result.lastInsertRowid, stock_quantity, cost_price, stock_quantity * cost_price);

    res.json({
      success: true,
      id: result.lastInsertRowid,
      product: {
        id: result.lastInsertRowid,
        sku,
        name_ar,
        cost_price,
        margin_percent,
        selling_price,
        stock_quantity
      },
      message: 'تم إضافة المنتج بنجاح مع احتساب هامش الربح'
    });
  } catch (err) {
    res.status(400).json({ error: 'خطأ أثناء الإضافة: ' + err.message });
  }
});

// Update Product
app.put('/api/products/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  let { sku, name, name_ar, category_id, cost_price, margin_percent, selling_price, stock_quantity, image_url, description, is_active } = req.body;

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'المنتج غير موجود' });
  }

  cost_price = cost_price !== undefined ? parseFloat(cost_price) : existing.cost_price;

  if (margin_percent !== undefined && margin_percent !== '') {
    margin_percent = parseFloat(margin_percent);
    selling_price = calculatePrice(cost_price, margin_percent);
  } else if (selling_price !== undefined && selling_price !== '') {
    selling_price = parseFloat(selling_price);
    margin_percent = calculateMargin(cost_price, selling_price);
  } else {
    margin_percent = existing.margin_percent;
    selling_price = calculatePrice(cost_price, margin_percent);
  }

  stock_quantity = stock_quantity !== undefined ? parseInt(stock_quantity, 10) : existing.stock_quantity;
  is_active = is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active;

  try {
    db.prepare(`
      UPDATE products 
      SET sku = ?, name = ?, name_ar = ?, category_id = ?, cost_price = ?, margin_percent = ?, selling_price = ?, stock_quantity = ?, image_url = ?, description = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      sku || existing.sku,
      name || existing.name,
      name_ar || existing.name_ar,
      category_id || existing.category_id,
      cost_price,
      margin_percent,
      selling_price,
      stock_quantity,
      image_url || existing.image_url,
      description !== undefined ? description : existing.description,
      is_active,
      id
    );

    // If stock changed, log it
    if (stock_quantity !== existing.stock_quantity) {
      const diff = stock_quantity - existing.stock_quantity;
      db.prepare(`
        INSERT INTO inventory_logs (product_id, change_type, quantity_changed, cost_price, total_value, reason)
        VALUES (?, 'manual_adjustment', ?, ?, ?, 'تعديل يدوي للمخزون')
      `).run(id, diff, cost_price, diff * cost_price);
    }

    res.json({ success: true, message: 'تم تحديث بيانات المنتج وسعر البيع بنجاح' });
  } catch (err) {
    res.status(400).json({ error: 'خطأ أثناء التحديث: ' + err.message });
  }
});

// Delete Product
app.delete('/api/products/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ success: true, message: 'تم حذف المنتج بنجاح' });
  } catch (err) {
    res.status(400).json({ error: 'لا يمكن حذف المنتج لارتباطه بطلبات سابقة: ' + err.message });
  }
});

// ==========================================
// 4. SHIPPING ZONES & RATES APIS
// ==========================================

app.get('/api/shipping-zones', (req, res) => {
  const zones = db.prepare('SELECT * FROM shipping_zones WHERE is_active = 1 ORDER BY governorate_ar ASC').all();
  res.json(zones);
});

app.get('/api/shipping-zones/all', requireAdmin, (req, res) => {
  const zones = db.prepare('SELECT * FROM shipping_zones ORDER BY id ASC').all();
  res.json(zones);
});

app.put('/api/shipping-zones/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { shipping_cost, estimated_days, is_active } = req.body;

  db.prepare(`
    UPDATE shipping_zones 
    SET shipping_cost = ?, estimated_days = ?, is_active = ?
    WHERE id = ?
  `).run(parseFloat(shipping_cost), estimated_days, is_active ? 1 : 0, id);

  res.json({ success: true, message: 'تم تحديث سعر الشحن بنجاح' });
});

// ==========================================
// 5. ORDERS & CHECKOUT APIS
// ==========================================

// Create Order (Customer Checkout with Dynamic Shipping and Stock Deduction)
app.post('/api/orders', (req, res) => {
  const {
    customer_name,
    customer_phone,
    customer_email,
    address,
    governorate,
    items,
    notes,
    payment_method
  } = req.body;

  if (!customer_name || !customer_phone || !address || !governorate || !items || !items.length) {
    return res.status(400).json({ error: 'يرجى استكمال جميع بيانات العميل والطلب' });
  }

  // Get shipping rate for governorate
  const zone = db.prepare('SELECT * FROM shipping_zones WHERE governorate_ar = ? OR governorate = ?').get(governorate, governorate);
  const shipping_cost = zone ? zone.shipping_cost : 50;

  // Validate items and calculate totals & profits
  let items_total = 0;
  let total_cost = 0;
  const preparedItems = [];

  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.id);
    if (!product) {
      return res.status(400).json({ error: `المنتج رقم ${item.id} غير متوفر` });
    }
    if (product.stock_quantity < item.quantity) {
      return res.status(400).json({ 
        error: `عفواً، الكمية المطلوبة من "${product.name_ar}" غير متوفرة. المتبقي في المخزن فقط (${product.stock_quantity}) قطع.` 
      });
    }

    const subtotal_selling = product.selling_price * item.quantity;
    const subtotal_cost = product.cost_price * item.quantity;
    const profit = subtotal_selling - subtotal_cost;

    items_total += subtotal_selling;
    total_cost += subtotal_cost;

    preparedItems.push({
      product_id: product.id,
      product_name: product.name_ar,
      cost_price: product.cost_price,
      selling_price: product.selling_price,
      quantity: item.quantity,
      subtotal_cost,
      subtotal_selling,
      profit
    });
  }

  const total_amount = items_total + shipping_cost;
  const total_profit = items_total - total_cost;
  const order_number = 'ORD-' + Math.floor(100000 + Math.random() * 900000);

  // Execute Transaction: Insert Order + Items + Deduct Stock + Log Inventory
  const createOrderTx = db.transaction(() => {
    const orderRes = db.prepare(`
      INSERT INTO orders (
        order_number, customer_name, customer_phone, customer_email, 
        address, governorate, shipping_cost, items_total, total_amount, 
        total_cost, total_profit, payment_method, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      order_number, customer_name, customer_phone, customer_email || '',
      address, governorate, shipping_cost, items_total, total_amount,
      total_cost, total_profit, payment_method || 'cod', notes || ''
    );

    const order_id = orderRes.lastInsertRowid;

    const itemInsert = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, cost_price, 
        selling_price, quantity, subtotal_cost, subtotal_selling, profit
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const stockUpdate = db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?');
    const logInsert = db.prepare(`
      INSERT INTO inventory_logs (product_id, change_type, quantity_changed, cost_price, total_value, reason)
      VALUES (?, 'sale_out', ?, ?, ?, ?)
    `);

    for (const it of preparedItems) {
      itemInsert.run(
        order_id, it.product_id, it.product_name, it.cost_price,
        it.selling_price, it.quantity, it.subtotal_cost, it.subtotal_selling, it.profit
      );
      stockUpdate.run(it.quantity, it.product_id);
      logInsert.run(it.product_id, -it.quantity, it.cost_price, it.subtotal_cost, `طلب بيع رقم ${order_number}`);
    }

    return order_id;
  });

  const order_id = createOrderTx();

  res.json({
    success: true,
    order_number,
    order_id,
    customer_name,
    governorate,
    shipping_cost,
    items_total,
    total_amount,
    message: 'تم تسجيل طلبك بنجاح وسنتواصل معك لتأكيد الشحن'
  });
});

// Admin: Get all orders
app.get('/api/orders', requireAdmin, (req, res) => {
  const { status, limit } = req.query;
  let query = 'SELECT * FROM orders WHERE 1=1';
  const params = [];

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  query += ' ORDER BY id DESC';

  if (limit) {
    query += ' LIMIT ?';
    params.push(parseInt(limit, 10));
  }

  const orders = db.prepare(query).all(...params);

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const enriched = orders.map(o => ({
    ...o,
    items: getItems.all(o.id)
  }));

  res.json(enriched);
});

// Get Order by Order Number (Public / Customer Confirmation)
app.get('/api/orders/track/:orderNumber', (req, res) => {
  const { orderNumber } = req.params;
  const isAdmin = req.session && req.session.user && req.session.user.role === 'admin';

  const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
  if (!order) {
    return res.status(404).json({ error: 'الطلب غير موجود' });
  }

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);

  if (!isAdmin) {
    delete order.total_cost;
    delete order.total_profit;
    items.forEach(i => {
      delete i.cost_price;
      delete i.subtotal_cost;
      delete i.profit;
    });
  }

  res.json({ ...order, items });
});

// Admin: Update Order Status
app.patch('/api/orders/:id/status', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'حالة الطلب غير صالحة' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) {
    return res.status(404).json({ error: 'الطلب غير موجود' });
  }

  // If status is changed to cancelled, restore product stock
  if (status === 'cancelled' && order.status !== 'cancelled') {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
    const restoreStock = db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?');
    const logInsert = db.prepare(`
      INSERT INTO inventory_logs (product_id, change_type, quantity_changed, cost_price, total_value, reason)
      VALUES (?, 'purchase_in', ?, ?, ?, ?)
    `);

    items.forEach(it => {
      restoreStock.run(it.quantity, it.product_id);
      logInsert.run(it.product_id, it.quantity, it.cost_price, it.subtotal_cost, `إلغاء الطلب ${order.order_number}`);
    });
  }

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  res.json({ success: true, message: `تم تحديث حالة الطلب إلى "${status}"` });
});

// ==========================================
// 6. LOW STOCK ALERTS & INVENTORY APIS
// ==========================================

// Get Low Stock Items (<= threshold)
app.get('/api/inventory/low-stock', requireAdmin, (req, res) => {
  const thresholdSetting = db.prepare("SELECT value FROM settings WHERE key = 'low_stock_threshold'").get();
  const threshold = parseInt(thresholdSetting ? thresholdSetting.value : '3', 10);

  const lowStockProducts = db.prepare(`
    SELECT p.*, c.name_ar as category_name_ar 
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.stock_quantity <= ? AND p.is_active = 1
    ORDER BY p.stock_quantity ASC
  `).all(threshold);

  res.json({
    threshold,
    count: lowStockProducts.length,
    items: lowStockProducts,
    generated_at: new Date().toISOString()
  });
});

// ==========================================
// 7. FINANCIAL LEDGER & ANALYTICS APIS
// ==========================================

app.get('/api/analytics/summary', requireAdmin, (req, res) => {
  const totalSales = db.prepare(`
    SELECT 
      COALESCE(SUM(items_total), 0) as total_revenue,
      COALESCE(SUM(total_cost), 0) as total_cost,
      COALESCE(SUM(total_profit), 0) as total_profit,
      COUNT(id) as total_orders
    FROM orders 
    WHERE status != 'cancelled'
  `).get();

  const pendingOrders = db.prepare("SELECT COUNT(id) as count FROM orders WHERE status = 'pending'").get().count;

  const thresholdSetting = db.prepare("SELECT value FROM settings WHERE key = 'low_stock_threshold'").get();
  const threshold = parseInt(thresholdSetting ? thresholdSetting.value : '3', 10);
  const lowStockCount = db.prepare('SELECT COUNT(id) as count FROM products WHERE stock_quantity <= ? AND is_active = 1').get(threshold).count;

  const totalProducts = db.prepare('SELECT COUNT(id) as count, COALESCE(SUM(stock_quantity * cost_price), 0) as inventory_cost_value, COALESCE(SUM(stock_quantity * selling_price), 0) as inventory_selling_value FROM products WHERE is_active = 1').get();

  // Recent 7 days sales
  const recentOrders = db.prepare(`
    SELECT DATE(created_at) as order_date, SUM(items_total) as daily_revenue, SUM(total_profit) as daily_profit, COUNT(id) as orders_count
    FROM orders
    WHERE status != 'cancelled' AND created_at >= datetime('now', '-7 days')
    GROUP BY DATE(created_at)
    ORDER BY order_date ASC
  `).all();

  res.json({
    revenue: totalSales.total_revenue,
    cost: totalSales.total_cost,
    profit: totalSales.total_profit,
    total_orders: totalSales.total_orders,
    pending_orders: pendingOrders,
    low_stock_count: lowStockCount,
    total_products: totalProducts.count,
    inventory_cost_value: totalProducts.inventory_cost_value,
    inventory_selling_value: totalProducts.inventory_selling_value,
    recent_sales_chart: recentOrders
  });
});

app.get('/api/analytics/ledger', requireAdmin, (req, res) => {
  const logs = db.prepare(`
    SELECT l.*, p.name_ar as product_name, p.sku
    FROM inventory_logs l
    JOIN products p ON l.product_id = p.id
    ORDER BY l.id DESC
    LIMIT 100
  `).all();

  res.json(logs);
});

// ==========================================
// 8. EXCEL EXPORT APIS (ExcelJS)
// ==========================================

// Export Products & Margin Report to Excel
app.get('/api/export/products', requireAdmin, async (req, res) => {
  try {
    const products = db.prepare(`
      SELECT p.*, c.name_ar as category_name_ar
      FROM products p
      JOIN categories c ON p.category_id = c.id
      ORDER BY p.id ASC
    `).all();

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Most Electronics Store';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('قائمة المنتجات والتسعير', {
      views: [{ rightToLeft: true }]
    });

    worksheet.columns = [
      { header: 'كود الصنف (SKU)', key: 'sku', width: 18 },
      { header: 'اسم القطعة بالعربي', key: 'name_ar', width: 35 },
      { header: 'القسم / التصنيف', key: 'category', width: 25 },
      { header: 'سعر التكلفة (ج.م)', key: 'cost_price', width: 18 },
      { header: 'هامش الربح (%)', key: 'margin_percent', width: 16 },
      { header: 'سعر البيع للجمهور (ج.م)', key: 'selling_price', width: 22 },
      { header: 'صافي الربح للقطعة (ج.م)', key: 'unit_profit', width: 22 },
      { header: 'الكمية في المخزن', key: 'stock_quantity', width: 18 },
      { header: 'إجمالي قيمة التكلفة (ج.م)', key: 'total_cost_val', width: 22 },
      { header: 'حالة المخزون', key: 'stock_status', width: 18 }
    ];

    // Header styling
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF930031' } // Brand Crimson Red
    };
    worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

    products.forEach(p => {
      const unitProfit = Math.round((p.selling_price - p.cost_price) * 100) / 100;
      const totalCostVal = Math.round((p.cost_price * p.stock_quantity) * 100) / 100;
      let stockStatus = 'متوفر';
      if (p.stock_quantity === 0) stockStatus = 'نفد من المخزن';
      else if (p.stock_quantity <= 3) stockStatus = '⚠️ أوشك على النفاد';

      const row = worksheet.addRow({
        sku: p.sku,
        name_ar: p.name_ar,
        category: p.category_name_ar,
        cost_price: p.cost_price,
        margin_percent: p.margin_percent + '%',
        selling_price: p.selling_price,
        unit_profit: unitProfit,
        stock_quantity: p.stock_quantity,
        total_cost_val: totalCostVal,
        stock_status: stockStatus
      });

      if (p.stock_quantity <= 3) {
        row.getCell('stock_status').fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFFE2E2' }
        };
        row.getCell('stock_status').font = { color: { argb: 'FF990000' }, bold: true };
      }
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=products_and_pricing_' + Date.now() + '.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ error: 'فشل تصدير ملف الإكسل: ' + err.message });
  }
});

// Export Low Stock Alert Report to Excel
app.get('/api/export/low-stock', requireAdmin, async (req, res) => {
  try {
    const thresholdSetting = db.prepare("SELECT value FROM settings WHERE key = 'low_stock_threshold'").get();
    const threshold = parseInt(thresholdSetting ? thresholdSetting.value : '3', 10);

    const lowStock = db.prepare(`
      SELECT p.*, c.name_ar as category_name_ar
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.stock_quantity <= ? AND p.is_active = 1
      ORDER BY p.stock_quantity ASC
    `).all(threshold);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Most Electronics Store';
    const worksheet = workbook.addWorksheet('تقرير النواقص اليومي', { views: [{ rightToLeft: true }] });

    worksheet.columns = [
      { header: 'كود الصنف (SKU)', key: 'sku', width: 18 },
      { header: 'اسم القطعة', key: 'name_ar', width: 35 },
      { header: 'القسم', key: 'category', width: 22 },
      { header: 'الرصيد المتبقي', key: 'stock_quantity', width: 18 },
      { header: 'سعر التكلفة للقطعة (ج.م)', key: 'cost_price', width: 22 },
      { header: 'الكمية المقترحة لإعادة الطلب', key: 'reorder_qty', width: 25 },
      { header: 'التكلفة التقديرية للشراء (ج.م)', key: 'estimated_cost', width: 25 }
    ];

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFC53030' }
    };
    worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

    lowStock.forEach(p => {
      const suggestedReorder = 20;
      worksheet.addRow({
        sku: p.sku,
        name_ar: p.name_ar,
        category: p.category_name_ar,
        stock_quantity: p.stock_quantity,
        cost_price: p.cost_price,
        reorder_qty: suggestedReorder,
        estimated_cost: p.cost_price * suggestedReorder
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=daily_low_stock_report_' + Date.now() + '.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ error: 'فشل تصدير تقرير النواقص: ' + err.message });
  }
});

// Export Financial Ledger & Sales to Excel
app.get('/api/export/financial-ledger', requireAdmin, async (req, res) => {
  try {
    const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('سجل المبيعات والأرباح', { views: [{ rightToLeft: true }] });

    worksheet.columns = [
      { header: 'رقم الطلب', key: 'order_number', width: 16 },
      { header: 'تاريخ الطلب', key: 'created_at', width: 20 },
      { header: 'اسم العميل', key: 'customer_name', width: 22 },
      { header: 'رقم الهاتف', key: 'customer_phone', width: 18 },
      { header: 'المحافظة', key: 'governorate', width: 18 },
      { header: 'إجمالي المواد (ج.م)', key: 'items_total', width: 18 },
      { header: 'مصاريف الشحن (ج.م)', key: 'shipping_cost', width: 18 },
      { header: 'إجمالي الفاتورة (ج.م)', key: 'total_amount', width: 20 },
      { header: 'إجمالي التكلفة (ج.م)', key: 'total_cost', width: 18 },
      { header: 'صافي الربح الفعلي (ج.م)', key: 'total_profit', width: 22 },
      { header: 'حالة الطلب', key: 'status', width: 16 }
    ];

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' } // Slate Dark
    };
    worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

    orders.forEach(o => {
      worksheet.addRow({
        order_number: o.order_number,
        created_at: o.created_at,
        customer_name: o.customer_name,
        customer_phone: o.customer_phone,
        governorate: o.governorate,
        items_total: o.items_total,
        shipping_cost: o.shipping_cost,
        total_amount: o.total_amount,
        total_cost: o.total_cost,
        total_profit: o.total_profit,
        status: o.status
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=financial_sales_ledger_' + Date.now() + '.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ error: 'فشل تصدير سجل الأرباح: ' + err.message });
  }
});

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 Most Electronics Store & ERP Server Running on: http://localhost:${PORT}`);
  console.log(`🛒 Storefront: http://localhost:${PORT}`);
  console.log(`⚙️ Admin Dashboard: http://localhost:${PORT}/admin.html`);
  console.log(`====================================================`);
});
