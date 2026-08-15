const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// -------------------------------------------------------------
// Authentication Endpoints (Username/Password & Quick PIN)
// -------------------------------------------------------------
app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password, pin } = req.body;
    const user = db.authenticateUser(username, password, pin);
    if (user) {
      const safeUser = {
        user_id: user.user_id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        specialty: user.specialty,
        phone: user.phone
      };
      res.json({ success: true, user: safeUser, message: `ยินดีต้อนรับ ${user.full_name}` });
    } else {
      res.status(401).json({ success: false, message: 'ชื่อผู้ใช้งาน, รหัสผ่าน หรือรหัส PIN ไม่ถูกต้อง' });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/verify-pin', (req, res) => {
  try {
    const { pin } = req.body;
    const managerPin = db.getSetting('manager_pin') || '1234';
    if (String(pin) === String(managerPin)) {
      res.json({ success: true, message: 'ยืนยันรหัส PIN ผู้จัดการถูกต้อง' });
    } else {
      res.status(401).json({ success: false, message: 'รหัส PIN ผู้จัดการไม่ถูกต้อง' });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Settings Endpoints (Store, Tax, Hardware, Roles, Font Size, Logo)
// -------------------------------------------------------------
app.get('/api/settings', (req, res) => {
  try {
    const settings = db.getSettings();
    res.json({ success: true, settings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/settings', (req, res) => {
  try {
    const updated = db.updateSettings(req.body);
    res.json({ success: true, settings: updated, message: 'บันทึกการตั้งค่าระบบเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Users & Staff Management Endpoints
// -------------------------------------------------------------
app.get('/api/users', (req, res) => {
  try {
    const users = db.getUsers().map(u => ({
      user_id: u.user_id,
      username: u.username,
      full_name: u.full_name,
      role: u.role,
      specialty: u.specialty,
      phone: u.phone,
      active: u.active !== false
    }));
    res.json({ success: true, users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/technicians', (req, res) => {
  try {
    const techs = db.getTechnicians().map(u => ({
      user_id: u.user_id,
      full_name: u.full_name,
      specialty: u.specialty,
      phone: u.phone,
      role: u.role
    }));
    res.json({ success: true, technicians: techs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/users', (req, res) => {
  try {
    const user = db.createUser(req.body);
    res.status(201).json({ success: true, user: { ...user, password_hash: '***' }, message: 'เพิ่มผู้ใช้งานสำเร็จ' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/users/:id', (req, res) => {
  try {
    const updated = db.updateUser(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบผู้ใช้' });
    res.json({ success: true, user: { ...updated, password_hash: '***' }, message: 'อัปเดตข้อมูลผู้ใช้สำเร็จ' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/users/:id', (req, res) => {
  try {
    const ok = db.deleteUser(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบผู้ใช้' });
    res.json({ success: true, message: 'ลบผู้ใช้เรียบร้อย' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------------
// Products & Inventory Endpoints
// -------------------------------------------------------------
app.get('/api/products', (req, res) => {
  try {
    let products = db.getProducts();
    const { category, search, low_stock } = req.query;

    if (category && category !== 'all') {
      products = products.filter(p => p.category === category);
    }
    if (low_stock === 'true') {
      products = products.filter(p => p.stock_quantity <= p.min_stock_alert);
    }
    if (search) {
      const q = search.toLowerCase().trim();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, count: products.length, products });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/products/:id', (req, res) => {
  try {
    const product = db.getProductById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'ไม่พบสินค้า' });
    res.json({ success: true, product });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/products', (req, res) => {
  try {
    const product = db.createProduct(req.body);
    res.status(201).json({ success: true, product, message: 'เพิ่มสินค้าและอะไหล่เรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/products/:id', (req, res) => {
  try {
    const updated = db.updateProduct(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบสินค้า' });
    res.json({ success: true, product: updated, message: 'อัปเดตข้อมูลสินค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/products/:id/adjust-stock', (req, res) => {
  try {
    const { amount, reason } = req.body;
    const updated = db.adjustStock(req.params.id, amount, reason);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบสินค้า' });
    res.json({ success: true, product: updated, message: 'ปรับปรุงสต๊อกสินค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/products/:id', (req, res) => {
  try {
    const ok = db.deleteProduct(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบสินค้า' });
    res.json({ success: true, message: 'ลบสินค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Job Orders (Repair & Workshop Management) Endpoints
// -------------------------------------------------------------
app.get('/api/job-orders', (req, res) => {
  try {
    let jobs = db.getJobOrders();
    const { status, type, search } = req.query;

    if (status && status !== 'all') {
      jobs = jobs.filter(j => j.status === status);
    }
    if (type && type !== 'all') {
      jobs = jobs.filter(j => j.job_type === type);
    }
    if (search) {
      const q = search.toLowerCase().trim();
      jobs = jobs.filter(j =>
        j.job_no.toLowerCase().includes(q) ||
        (j.customer_name && j.customer_name.toLowerCase().includes(q)) ||
        (j.device_info && JSON.stringify(j.device_info).toLowerCase().includes(q))
      );
    }

    res.json({ success: true, count: jobs.length, jobs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/job-orders/:id', (req, res) => {
  try {
    const job = db.getJobOrderById(req.params.id);
    if (!job) return res.status(404).json({ success: false, message: 'ไม่พบใบรับงานซ่อม' });
    res.json({ success: true, job });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/job-orders', (req, res) => {
  try {
    const job = db.createJobOrder(req.body);
    res.status(201).json({ success: true, job, message: 'เปิดใบรับงานซ่อมเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/job-orders/:id', (req, res) => {
  try {
    const updated = db.updateJobOrder(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบใบรับงานซ่อม' });
    res.json({ success: true, job: updated, message: 'อัปเดตสถานะงานซ่อมเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/job-orders/:id/labor', (req, res) => {
  try {
    const updated = db.addLaborToJob(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบใบรับงานซ่อม' });
    res.json({ success: true, job: updated, message: 'บันทึกค่าแรงช่างเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/job-orders/:id/parts', (req, res) => {
  try {
    const item = db.addPartToJob(req.params.id, req.body);
    if (!item) return res.status(404).json({ success: false, message: 'ไม่พบใบรับงานซ่อม' });
    res.status(201).json({ success: true, item, message: 'เบิกอะไหล่และตัดสต๊อกเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/job-orders/parts/:itemId', (req, res) => {
  try {
    const ok = db.removePartFromJob(req.params.itemId);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบรายการอะไหล่' });
    res.json({ success: true, message: 'ยกเลิกรายการเบิกและคืนสต๊อกเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/job-orders/:id', (req, res) => {
  try {
    const ok = db.deleteJobOrder(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบใบรับงานซ่อม' });
    res.json({ success: true, message: 'ลบใบรับงานซ่อมเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Orders (Checkout & Invoicing) Endpoints
// -------------------------------------------------------------
app.get('/api/orders', (req, res) => {
  try {
    let orders = db.getOrders();
    const { status, search, sale_type } = req.query;

    if (status && status !== 'all') {
      orders = orders.filter(o => o.status === status);
    }
    if (sale_type && sale_type !== 'all') {
      orders = orders.filter(o => o.sale_type === sale_type);
    }
    if (search) {
      const q = search.toLowerCase().trim();
      orders = orders.filter(o =>
        o.receipt_no.toLowerCase().includes(q) ||
        (o.customer_name && o.customer_name.toLowerCase().includes(q))
      );
    }

    res.json({ success: true, count: orders.length, orders: orders.reverse() });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/orders/:id', (req, res) => {
  try {
    const order = db.getOrderById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'ไม่พบบิลขาย' });
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/orders', (req, res) => {
  try {
    const order = db.createOrder(req.body);
    res.status(201).json({ success: true, order, message: 'บันทึกการขายและออกใบเสร็จเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Admin Order Edit
app.put('/api/orders/:id', (req, res) => {
  try {
    const updated = db.adminUpdateOrder(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบบิลขาย' });
    res.json({ success: true, order: updated, message: 'แก้ไขข้อมูลบิลสำเร็จ (สิทธิ์ Admin)' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/orders/:id/void', (req, res) => {
  try {
    const { manager_pin, reason } = req.body;
    const voided = db.voidOrder(req.params.id, manager_pin, reason);
    res.json({ success: true, order: voided, message: 'ยกเลิกบิลขายและคืนสต๊อกสินค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// -------------------------------------------------------------
// Customers & CRM Endpoints
// -------------------------------------------------------------
app.get('/api/customers', (req, res) => {
  try {
    let customers = db.getCustomers();
    const { search } = req.query;
    if (search) {
      const q = search.toLowerCase().trim();
      customers = customers.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.notes && c.notes.toLowerCase().includes(q))
      );
    }
    res.json({ success: true, count: customers.length, customers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/customers', (req, res) => {
  try {
    const customer = db.createCustomer(req.body);
    res.status(201).json({ success: true, customer, message: 'เพิ่มข้อมูลลูกค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/customers/:id', (req, res) => {
  try {
    const updated = db.updateCustomer(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลลูกค้า' });
    res.json({ success: true, customer: updated, message: 'อัปเดตข้อมูลลูกค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/customers/:id', (req, res) => {
  try {
    const ok = db.deleteCustomer(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลลูกค้า' });
    res.json({ success: true, message: 'ลบข้อมูลลูกค้าเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Expenses & Petty Cash Endpoints
// -------------------------------------------------------------
app.get('/api/expenses', (req, res) => {
  try {
    const { year, month } = req.query;
    const expenses = db.getExpenses(year, month);
    res.json({ success: true, count: expenses.length, expenses });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/expenses', (req, res) => {
  try {
    const expense = db.createExpense(req.body);
    res.status(201).json({ success: true, expense, message: 'บันทึกรายจ่ายเงินสดย่อยสำเร็จ' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/expenses/:id', (req, res) => {
  try {
    const ok = db.deleteExpense(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบรายการรายจ่าย' });
    res.json({ success: true, message: 'ลบรายการรายจ่ายเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Quotations & Invoices Endpoints
// -------------------------------------------------------------
app.get('/api/quotations', (req, res) => {
  try {
    const { type } = req.query;
    const list = db.getQuotations(type);
    res.json({ success: true, count: list.length, quotations: list });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/quotations/:id', (req, res) => {
  try {
    const doc = db.getQuotationById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'ไม่พบเอกสาร' });
    res.json({ success: true, quotation: doc });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/quotations', (req, res) => {
  try {
    const doc = db.createQuotation(req.body);
    res.status(201).json({ success: true, quotation: doc, message: 'สร้างเอกสารเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/quotations/:id', (req, res) => {
  try {
    const updated = db.updateQuotation(req.params.id, req.body);
    if (!updated) return res.status(404).json({ success: false, message: 'ไม่พบเอกสาร' });
    res.json({ success: true, quotation: updated, message: 'อัปเดตเอกสารเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/quotations/:id', (req, res) => {
  try {
    const ok = db.deleteQuotation(req.params.id);
    if (!ok) return res.status(404).json({ success: false, message: 'ไม่พบเอกสาร' });
    res.json({ success: true, message: 'ลบเอกสารเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Reports & Financial Statements (Monthly P&L, Daily, KPIs)
// -------------------------------------------------------------
app.get('/api/reports/dashboard', (req, res) => {
  try {
    const metrics = db.getDashboardMetrics();
    res.json({ success: true, metrics });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/reports/monthly-pnl', (req, res) => {
  try {
    const { year, month } = req.query;
    const pnl = db.getMonthlyPnL(year, month);
    res.json({ success: true, pnl });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// SPA Fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`=====================================================`);
  console.log(`🚀 POS & Workshop Repair System running at:`);
  console.log(`👉 http://localhost:${PORT}`);
  console.log(`=====================================================`);
});
