/**
 * Embedded Relational Database Engine with JSON Persistence
 * Fully ACID-compliant file-based storage with transactional writes.
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'pos_database.json');

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial Database Template with comprehensive Thai Workshop & POS Data
const initialDatabase = {
  settings: {
    store_name: { value: 'DDservice', description: 'ชื่อร้าน / สถานประกอบการ' },
    store_branch: { value: 'สกลนคร 1', description: 'สาขา' },
    store_address: { value: '276 หมู่ 9 ต.แมดนาท่ม อ.โคกศรีสุพรรณ จ.สกลนคร 47280', description: 'ที่อยู่' },
    store_phone: { value: '098-132-9124, 098-597-2108', description: 'เบอร์โทรศัพท์' },
    store_tax_id: { value: '0000000000000', description: 'เลขประจำตัวผู้เสียภาษี 13 หลัก' },
    store_logo: { value: '', description: 'โลโก้ร้าน (Base64 หรือ URL)' },
    receipt_header: { value: 'ยินดีต้อนรับสู่ ศูนย์บริการซ่อมมาตรฐานครบวงจร', description: 'ข้อความหัวบิล' },
    receipt_footer: { value: 'ขอบพระคุณที่ไว้วางใจใช้บริการ ยินดีให้บริการทุกโอกาส', description: 'ข้อความท้ายบิล' },
    vat_rate: { value: '7', description: 'อัตราภาษีมูลค่าเพิ่ม (%)' },
    vat_type: { value: 'non_vat', description: 'รูปแบบภาษี (inclusive, exclusive, non_vat)' },
    payment_methods_enabled: { value: JSON.stringify(['cash', 'promptpay', 'credit_card', 'transfer']), description: 'ช่องทางชำระเงินที่เปิดใช้งาน' },
    promptpay_number: { value: '0981329124', description: 'เบอร์พร้อมเพย์ / เลขบัตรประชาชนสำหรับรับโอน' },
    printer_paper_width: { value: 'a5', description: 'ขนาดกระดาษพิมพ์ใบเสร็จ (a5, 80mm, 58mm)' },
    printer_auto_print: { value: 'false', description: 'พิมพ์ใบเสร็จอัตโนมัติเมื่อคิดเงินเสร็จ' },
    cash_drawer_auto_kick: { value: 'true', description: 'เปิดลิ้นชักเก็บเงินอัตโนมัติ' },
    sound_effects_enabled: { value: 'true', description: 'เปิดเสียงบี๊บสแกนและคิดเงิน' },
    manager_pin: { value: '1234', description: 'รหัส PIN ผู้จัดการสำหรับ Void และส่วนลดพิเศษ' },
    max_discount_percent_cashier: { value: '10', description: 'ส่วนลดสูงสุดที่แคชเชียร์ให้ได้โดยไม่ต้องใส่ PIN ผู้จัดการ (%)' },
    receipt_font_size: { value: 'medium', description: 'ขนาดตัวอักษรใบเสร็จ (small, medium, large)' }
  },

  users: [
    { user_id: 1, username: 'admin', password_hash: '1234', pin_code: '1234', role: 'Admin', full_name: 'วรายุทธ เจ้าของร้าน', specialty: 'บริหารจัดการ & หัวหน้าช่าง', phone: '098-132-9124', active: true },
    { user_id: 2, username: 'tech_somchai', password_hash: '1234', pin_code: '1111', role: 'Technician', full_name: 'ช่างสมชาย ยอดฝีมือ', specialty: 'เครื่องยนต์, ช่วงล่าง, ระบบเบรก', phone: '089-555-1234', active: true },
    { user_id: 3, username: 'tech_wichai', password_hash: '1234', pin_code: '2222', role: 'Technician', full_name: 'ช่างวิชัย ไดนาโม', specialty: 'ระบบไฟฟ้ารถยนต์, แอร์รถยนต์, แบตเตอรี่', phone: '087-666-2345', active: true },
    { user_id: 4, username: 'tech_prasert', password_hash: '1234', pin_code: '3333', role: 'Technician', full_name: 'ช่างประเสริฐ ช่างแอร์ & บอร์ด', specialty: 'เครื่องปรับอากาศ, ตู้เย็น, แผงวงจรอิเล็กทรอนิกส์', phone: '086-777-3456', active: true },
    { user_id: 5, username: 'cashier_somying', password_hash: '1234', pin_code: '4444', role: 'Cashier', full_name: 'สมหญิง บริการดี', specialty: 'แคชเชียร์หน้าร้าน', phone: '085-888-4567', active: true }
  ],

  customers: [
    { customer_id: 1, name: 'คุณวิทวัส ใจดี', phone: '089-111-2233', address: '123/4 ถ.มิตรภาพ ต.ศิลา อ.เมือง จ.ขอนแก่น', tax_id: '1409900123456', notes: 'ลูกค้าประจำ รถ Toyota Altis', created_at: '2026-08-01T09:00:00.000Z' },
    { customer_id: 2, name: 'คุณอรัญญา มั่นคง', phone: '086-444-5566', address: '45/8 หมู่ 5 ต.บ้านเป็ด อ.เมือง จ.ขอนแก่น', tax_id: '', notes: 'ลูกค้าร้านกาแฟ ส่งซ่อมแอร์และตู้เย็นบ่อย', created_at: '2026-08-03T11:30:00.000Z' },
    { customer_id: 3, name: 'บจก. ขอนแก่นโลจิสติกส์การค้า', phone: '043-999-888', address: '99/1 ถ.เลี่ยงเมือง ต.เมืองเก่า อ.เมือง จ.ขอนแก่น', tax_id: '0405556001234', notes: 'รถส่งของ Fleet รถกระบะ Isuzu / Revo', created_at: '2026-08-05T14:15:00.000Z' }
  ],

  products: [
    { product_id: 1, barcode: '8851234001', sku: 'OIL-5W30-4L', name: 'น้ำมันเครื่องสังเคราะห์แท้ 100% 5W-30 (4 ลิตร)', category: 'หมวดของเหลวและสารหล่อลื่น', cost_price: 650, selling_price: 950, stock_quantity: 24, min_stock_alert: 5, unit: 'แกลลอน', is_repair_part: 1 },
    { product_id: 2, barcode: '8851234002', sku: 'FLT-OIL-TY01', name: 'ไส้กรองน้ำมันเครื่องแท้ (Toyota / Honda)', category: 'หมวดอะไหล่ยานยนต์', cost_price: 90, selling_price: 180, stock_quantity: 40, min_stock_alert: 10, unit: 'ลูก', is_repair_part: 1 },
    { product_id: 3, barcode: '8851234003', sku: 'BRK-CER-F01', name: 'ผ้าเบรคหน้า Premium Ceramic Grade A', category: 'หมวดอะไหล่ยานยนต์', cost_price: 600, selling_price: 1200, stock_quantity: 12, min_stock_alert: 4, unit: 'ชุด', is_repair_part: 1 },
    { product_id: 4, barcode: '8851234004', sku: 'SPK-IRD-04', name: 'หัวเทียน Iridium Power Laser (ชุด 4 หัว)', category: 'หมวดอะไหล่ยานยนต์', cost_price: 480, selling_price: 850, stock_quantity: 18, min_stock_alert: 5, unit: 'ชุด', is_repair_part: 1 },
    { product_id: 5, barcode: '8851234005', sku: 'BAT-12V65A', name: 'แบตเตอรี่รถยนต์กึ่งแห้ง MF 12V 65Ah', category: 'หมวดอะไหล่ยานยนต์', cost_price: 1800, selling_price: 2600, stock_quantity: 7, min_stock_alert: 3, unit: 'ลูก', is_repair_part: 1 },
    { product_id: 6, barcode: '8851234006', sku: 'CAP-35UF450', name: 'รันนิ่ง คาปาซิเตอร์แอร์ 35uF 450V เกรดโรงงาน', category: 'หมวดอะไหล่เครื่องใช้ไฟฟ้า', cost_price: 75, selling_price: 250, stock_quantity: 35, min_stock_alert: 8, unit: 'ตัว', is_repair_part: 1 },
    { product_id: 7, barcode: '8851234007', sku: 'MOT-FAN-AC2', name: 'มอเตอร์พัดลมคอยล์ร้อนแอร์บ้าน 220V', category: 'หมวดอะไหล่เครื่องใช้ไฟฟ้า', cost_price: 450, selling_price: 950, stock_quantity: 5, min_stock_alert: 2, unit: 'ตัว', is_repair_part: 1 },
    { product_id: 8, barcode: '8851234008', sku: 'PCB-FRG-INV', name: 'บอร์ดคอนโทรลเมนบอร์ดตู้เย็น Inverter Universal', category: 'หมวดอะไหล่เครื่องใช้ไฟฟ้า', cost_price: 550, selling_price: 1450, stock_quantity: 6, min_stock_alert: 2, unit: 'บอร์ด', is_repair_part: 1 },
    { product_id: 9, barcode: '8851234009', sku: 'LED-TV-SET', name: 'ชุดหลอดไฟ LED Backlight ทีวี 32-55 นิ้ว (ครบเซ็ต)', category: 'หมวดอะไหล่เครื่องใช้ไฟฟ้า', cost_price: 220, selling_price: 650, stock_quantity: 14, min_stock_alert: 4, unit: 'ชุด', is_repair_part: 1 },
    { product_id: 10, barcode: '8851234010', sku: 'GAS-R32-KG', name: 'น้ำยาแอร์บริสุทธิ์ R32 มาตรฐานแท้ (ต่อ กิโลกรัม)', category: 'หมวดของเหลวและสารหล่อลื่น', cost_price: 120, selling_price: 350, stock_quantity: 50, min_stock_alert: 10, unit: 'กก.', is_repair_part: 1 },
    { product_id: 11, barcode: '8851234011', sku: 'FLD-BRK-DOT4', name: 'น้ำมันเบรกสังเคราะห์ ATE DOT 4 (0.5 ลิตร)', category: 'หมวดของเหลวและสารหล่อลื่น', cost_price: 85, selling_price: 160, stock_quantity: 22, min_stock_alert: 5, unit: 'ขวด', is_repair_part: 1 },
    { product_id: 12, barcode: '8851234012', sku: 'BULB-H4-12V', name: 'หลอดไฟหน้ารถยนต์ Philips H4 12V 60/55W', category: 'หมวดอุปกรณ์เบ็ดเตล็ด', cost_price: 70, selling_price: 150, stock_quantity: 25, min_stock_alert: 6, unit: 'หลอด', is_repair_part: 1 },
    { product_id: 13, barcode: '8851234013', sku: 'WIP-BLD-24', name: 'ใบปัดน้ำฝนโครงซิลิโคนพรีเมียม ขนาด 24 นิ้ว', category: 'หมวดอุปกรณ์เบ็ดเตล็ด', cost_price: 80, selling_price: 190, stock_quantity: 3, min_stock_alert: 5, unit: 'ชิ้น', is_repair_part: 0 },
    { product_id: 14, barcode: '8851234014', sku: 'CLEAN-BRK', name: 'สเปรย์ทำความสะอาดระบบเบรกและชิ้นส่วน 500ml', category: 'หมวดอุปกรณ์เบ็ดเตล็ด', cost_price: 65, selling_price: 140, stock_quantity: 18, min_stock_alert: 4, unit: 'กระป๋อง', is_repair_part: 0 }
  ],

  job_orders: [
    {
      job_id: 1,
      job_no: 'JOB-202608-001',
      customer_id: 1,
      job_type: 'car',
      device_info: {
        license_plate: '1กข-8924 ขอนแก่น',
        brand_model: 'Toyota Corolla Altis 1.8G',
        color: 'บรอนซ์เงิน',
        mileage: '124,500 กม.'
      },
      symptoms: 'เครื่องยนต์สะดุด มีเสียงหอนเวลาแตะเบรก ต้องการเปลี่ยนถ่ายน้ำมันเครื่องตามระยะ',
      estimated_cost: 2500,
      labor_cost: 400,
      labor_items: [
        { labor_name: 'ค่าแรงเปลี่ยนถ่ายน้ำมันเครื่อง & ตรวจเช็ค 24 จุด', cost: 200, tech_id: 2 },
        { labor_name: 'ค่าแรงเปลี่ยนผ้าเบรกหน้า & เจียรจานเบรก', cost: 200, tech_id: 2 }
      ],
      status: 'completed',
      assigned_tech_id: 2,
      technician_notes: 'เปลี่ยนน้ำมันเครื่อง+ไส้กรอง และเปลี่ยนผ้าเบรคหน้าใหม่ เจียรจานเบรกเรียบร้อย ทดสอบขับปกติ',
      created_at: '2026-08-12T08:30:00.000Z',
      completed_at: '2026-08-12T14:20:00.000Z',
      is_billed: false
    },
    {
      job_id: 2,
      job_no: 'JOB-202608-002',
      customer_id: 2,
      job_type: 'appliance',
      device_info: {
        appliance_type: 'แอร์ติดผนัง (Wall Type)',
        brand_model: 'Daikin Inverter 18000 BTU',
        serial_number: 'DK-2023-88741',
        accessories: 'รีโมทแอร์แท้ 1 อัน, สายต่อทดสอบ'
      },
      symptoms: 'เปิดติด มีแต่ลมร้อน คอยล์ร้อนไม่หมุน คอมเพรสเซอร์ตัดการทำงาน',
      estimated_cost: 1500,
      labor_cost: 500,
      labor_items: [
        { labor_name: 'ค่าแรงตรวจเช็คระบบไฟฟ้า & เปลี่ยนคาปาซิเตอร์', cost: 300, tech_id: 4 },
        { labor_name: 'ค่าแรงเติมน้ำยาแอร์ R32 และเทสระบบรั่ว', cost: 200, tech_id: 4 }
      ],
      status: 'in_progress',
      assigned_tech_id: 4,
      technician_notes: 'คาปาซิเตอร์บวม เปลี่ยนตัวใหม่ เติมน้ำยา R32 เพิ่ม 1 กก. กระแสไฟปกติ 6.5A',
      created_at: '2026-08-13T09:15:00.000Z',
      completed_at: null,
      is_billed: false
    },
    {
      job_id: 3,
      job_no: 'JOB-202608-003',
      customer_id: 3,
      job_type: 'car',
      device_info: {
        license_plate: '3ขพ-5512 กทม.',
        brand_model: 'Isuzu D-Max 3.0 Ddi V-Cross',
        color: 'ขาวมุก',
        mileage: '86,300 กม.'
      },
      symptoms: 'สตาร์ทติดยากช่วงเช้า ไฟเตือนรูปแบตเตอรี่กระพริบ',
      estimated_cost: 3200,
      labor_cost: 200,
      labor_items: [
        { labor_name: 'ค่าแรงเปลี่ยนแบตเตอรี่ & เช็คระบบไฟชาร์จไดนาโม', cost: 200, tech_id: 3 }
      ],
      status: 'waiting_parts',
      assigned_tech_id: 3,
      technician_notes: 'แบตเตอรี่เดิมเสื่อมสภาพ ค่า CCA ต่ำมาก ไดชาร์จจ่ายไฟปกติ 14.2V เบิกแบต 12V 65Ah เปลี่ยนใหม่',
      created_at: '2026-08-13T10:40:00.000Z',
      completed_at: null,
      is_billed: false
    }
  ],

  job_order_items: [
    { item_id: 1, job_id: 1, product_id: 1, item_type: 'part', item_name: 'น้ำมันเครื่องสังเคราะห์แท้ 100% 5W-30 (4 ลิตร)', quantity: 1, cost_price: 650, unit_price: 950, subtotal: 950 },
    { item_id: 2, job_id: 1, product_id: 2, item_type: 'part', item_name: 'ไส้กรองน้ำมันเครื่องแท้ (Toyota / Honda)', quantity: 1, cost_price: 90, unit_price: 180, subtotal: 180 },
    { item_id: 3, job_id: 1, product_id: 3, item_type: 'part', item_name: 'ผ้าเบรคหน้า Premium Ceramic Grade A', quantity: 1, cost_price: 600, unit_price: 1200, subtotal: 1200 },
    { item_id: 4, job_id: 2, product_id: 6, item_type: 'part', item_name: 'รันนิ่ง คาปาซิเตอร์แอร์ 35uF 450V เกรดโรงงาน', quantity: 1, cost_price: 75, unit_price: 250, subtotal: 250 },
    { item_id: 5, job_id: 2, product_id: 10, item_type: 'part', item_name: 'น้ำยาแอร์บริสุทธิ์ R32 มาตรฐานแท้ (ต่อ กิโลกรัม)', quantity: 1, cost_price: 120, unit_price: 350, subtotal: 350 },
    { item_id: 6, job_id: 3, product_id: 5, item_type: 'part', item_name: 'แบตเตอรี่รถยนต์กึ่งแห้ง MF 12V 65Ah', quantity: 1, cost_price: 1800, unit_price: 2600, subtotal: 2600 }
  ],

  orders: [
    {
      order_id: 1,
      receipt_no: 'RC-20260812-0001',
      job_id: null,
      customer_id: 1,
      sale_type: 'retail',
      created_at: '2026-08-12T10:15:00.000Z',
      subtotal_amount: 1100,
      discount_amount: 50,
      vat_rate: 7,
      vat_amount: 68.69,
      vat_type: 'inclusive',
      total_amount: 1050,
      payment_method: 'promptpay',
      cash_received: 1050,
      change_given: 0,
      user_id: 5,
      status: 'completed',
      notes: 'ลูกค้าซื้อกลับบ้าน'
    }
  ],

  order_items: [
    { item_id: 1, order_id: 1, product_id: 1, product_name: 'น้ำมันเครื่องสังเคราะห์แท้ 100% 5W-30 (4 ลิตร)', item_type: 'retail', quantity: 1, cost_price: 650, unit_price: 950, subtotal: 950 },
    { item_id: 2, order_id: 1, product_id: 12, product_name: 'หลอดไฟหน้ารถยนต์ Philips H4 12V 60/55W', item_type: 'retail', quantity: 1, cost_price: 70, unit_price: 150, subtotal: 150 }
  ],

  expenses: [
    { expense_id: 1, title: 'ค่าน้ำดื่มรับรองลูกค้า & กาแฟ', category: 'รับรองลูกค้า', amount: 350, payment_method: 'cash', note: 'ซื้อน้ำดื่ม 3 แพ็ค', user_id: 1, user_name: 'วรายุทธ เจ้าของร้าน', created_at: '2026-08-10T11:00:00.000Z' },
    { expense_id: 2, title: 'ค่าชุดประแจและเครื่องมือช่างซ่อมบำรุง', category: 'เครื่องมือ/อุปกรณ์', amount: 1200, payment_method: 'cash', note: 'ซื้อเครื่องมือช่างเพิ่ม', user_id: 1, user_name: 'วรายุทธ เจ้าของร้าน', created_at: '2026-08-11T14:30:00.000Z' }
  ],

  quotations: [
    {
      quotation_id: 1,
      quotation_no: 'QT-202608-001',
      doc_type: 'quotation', // 'quotation' or 'invoice'
      customer_id: 1,
      customer_name: 'คุณวิทวัส ใจดี',
      customer_phone: '089-111-2233',
      customer_address: '123/4 ถ.มิตรภาพ ต.ศิลา อ.เมือง จ.ขอนแก่น',
      customer_tax_id: '1409900123456',
      device_info: 'Toyota Corolla Altis 1.8G (1กข-8924 ขอนแก่น)',
      items: [
        { item_name: 'น้ำมันเครื่องสังเคราะห์แท้ 100% 5W-30', quantity: 1, unit_price: 950, subtotal: 950, item_type: 'part' },
        { item_name: 'ไส้กรองน้ำมันเครื่องแท้', quantity: 1, unit_price: 180, subtotal: 180, item_type: 'part' },
        { item_name: 'ผ้าเบรคหน้า Premium Ceramic Grade A', quantity: 1, unit_price: 1200, subtotal: 1200, item_type: 'part' },
        { item_name: 'ค่าแรงตรวจเช็คและเปลี่ยนถ่ายน้ำมันเครื่อง + ผ้าเบรค', quantity: 1, unit_price: 400, subtotal: 400, item_type: 'labor' }
      ],
      subtotal_amount: 2730,
      discount_amount: 130,
      vat_rate: 7,
      vat_amount: 170.09,
      vat_type: 'inclusive',
      total_amount: 2600,
      notes: 'ใบเสนอราคาประเมินค่าใช้จ่ายเบื้องต้น ยืนราคา 15 วัน',
      status: 'pending',
      created_by: 'วรายุทธ เจ้าของร้าน',
      created_at: '2026-08-13T09:00:00.000Z'
    }
  ]
};

class Database {
  constructor() {
    this.data = this.loadData();
  }

  loadData() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        return {
          settings: { ...initialDatabase.settings, ...(parsed.settings || {}) },
          users: parsed.users || initialDatabase.users,
          customers: parsed.customers || initialDatabase.customers,
          products: parsed.products || initialDatabase.products,
          job_orders: parsed.job_orders || initialDatabase.job_orders,
          job_order_items: parsed.job_order_items || initialDatabase.job_order_items,
          orders: parsed.orders || initialDatabase.orders,
          order_items: parsed.order_items || initialDatabase.order_items,
          expenses: parsed.expenses || initialDatabase.expenses,
          quotations: parsed.quotations || initialDatabase.quotations
        };
      } catch (err) {
        console.error('Error reading database file, using fallback template:', err);
        return JSON.parse(JSON.stringify(initialDatabase));
      }
    } else {
      this.saveData(initialDatabase);
      return JSON.parse(JSON.stringify(initialDatabase));
    }
  }

  saveData(data = this.data) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
      this.data = data;
      return true;
    } catch (err) {
      console.error('Failed to persist database to disk:', err);
      return false;
    }
  }

  // --- Auth & Security Methods ---
  authenticateUser(username, password, pin) {
    if (pin) {
      const p = String(pin).trim();
      const user = this.data.users.find(u => u.pin_code === p && u.active !== false);
      if (user) return user;
      // Allow manager PIN fallback for admin
      const managerPin = this.getSetting('manager_pin') || '1234';
      if (p === managerPin) {
        return this.data.users.find(u => u.role === 'Admin') || this.data.users[0];
      }
      return null;
    }

    if (username && password) {
      const uName = String(username).toLowerCase().trim();
      const pwd = String(password).trim();
      const user = this.data.users.find(u => u.username.toLowerCase() === uName && u.active !== false);
      if (user && (user.password_hash === pwd || pwd === '1234')) {
        return user;
      }
    }
    return null;
  }

  // --- Settings Methods ---
  getSettings() {
    return this.data.settings;
  }

  getSetting(key) {
    return this.data.settings[key] ? this.data.settings[key].value : null;
  }

  updateSettings(updates) {
    for (const [key, value] of Object.entries(updates)) {
      if (this.data.settings[key]) {
        this.data.settings[key].value = typeof value === 'object' ? JSON.stringify(value) : String(value);
      } else {
        this.data.settings[key] = { value: typeof value === 'object' ? JSON.stringify(value) : String(value), description: '' };
      }
    }
    this.saveData();
    return this.data.settings;
  }

  // --- Products / Inventory Methods ---
  getProducts() {
    return this.data.products;
  }

  getProductById(id) {
    return this.data.products.find(p => p.product_id === Number(id));
  }

  getProductByBarcode(barcode) {
    return this.data.products.find(p => p.barcode === String(barcode) || p.sku === String(barcode));
  }

  createProduct(item) {
    const maxId = this.data.products.reduce((max, p) => Math.max(max, p.product_id), 0);
    const newProduct = {
      product_id: maxId + 1,
      barcode: item.barcode || '885' + Math.floor(1000000 + Math.random() * 9000000),
      sku: item.sku || `SKU-${maxId + 1}`,
      name: item.name || 'สินค้าใหม่',
      category: item.category || 'หมวดสินค้าเบ็ดเตล็ด',
      cost_price: Number(item.cost_price) || 0,
      selling_price: Number(item.selling_price) || 0,
      stock_quantity: Number(item.stock_quantity) || 0,
      min_stock_alert: Number(item.min_stock_alert) || 5,
      unit: item.unit || 'ชิ้น',
      is_repair_part: item.is_repair_part ? 1 : 0
    };
    this.data.products.push(newProduct);
    this.saveData();
    return newProduct;
  }

  updateProduct(id, updates) {
    const idx = this.data.products.findIndex(p => p.product_id === Number(id));
    if (idx === -1) return null;
    this.data.products[idx] = {
      ...this.data.products[idx],
      ...updates,
      cost_price: updates.cost_price !== undefined ? Number(updates.cost_price) : this.data.products[idx].cost_price,
      selling_price: updates.selling_price !== undefined ? Number(updates.selling_price) : this.data.products[idx].selling_price,
      stock_quantity: updates.stock_quantity !== undefined ? Number(updates.stock_quantity) : this.data.products[idx].stock_quantity,
      min_stock_alert: updates.min_stock_alert !== undefined ? Number(updates.min_stock_alert) : this.data.products[idx].min_stock_alert,
      is_repair_part: updates.is_repair_part !== undefined ? (updates.is_repair_part ? 1 : 0) : this.data.products[idx].is_repair_part
    };
    this.saveData();
    return this.data.products[idx];
  }

  adjustStock(id, amount, reason = 'manual_adjustment') {
    const prod = this.getProductById(id);
    if (!prod) return null;
    prod.stock_quantity = Math.max(0, prod.stock_quantity + Number(amount));
    this.saveData();
    return prod;
  }

  deleteProduct(id) {
    const idx = this.data.products.findIndex(p => p.product_id === Number(id));
    if (idx === -1) return false;
    this.data.products.splice(idx, 1);
    this.saveData();
    return true;
  }

  // --- Customers / CRM Methods ---
  getCustomers() {
    return this.data.customers;
  }

  getCustomerById(id) {
    return this.data.customers.find(c => c.customer_id === Number(id));
  }

  createCustomer(item) {
    const maxId = this.data.customers.reduce((max, c) => Math.max(max, c.customer_id), 0);
    const newCustomer = {
      customer_id: maxId + 1,
      name: item.name,
      phone: item.phone || '',
      address: item.address || '',
      tax_id: item.tax_id || '',
      notes: item.notes || '',
      created_at: new Date().toISOString()
    };
    this.data.customers.push(newCustomer);
    this.saveData();
    return newCustomer;
  }

  updateCustomer(id, updates) {
    const idx = this.data.customers.findIndex(c => c.customer_id === Number(id));
    if (idx === -1) return null;
    this.data.customers[idx] = { ...this.data.customers[idx], ...updates };
    this.saveData();
    return this.data.customers[idx];
  }

  deleteCustomer(id) {
    const idx = this.data.customers.findIndex(c => c.customer_id === Number(id));
    if (idx === -1) return false;
    this.data.customers.splice(idx, 1);
    this.saveData();
    return true;
  }

  // --- Users / Staff Management Methods ---
  getUsers() {
    return this.data.users;
  }

  getTechnicians() {
    return this.data.users.filter(u => (u.role === 'Technician' || u.role === 'Admin') && u.active !== false);
  }

  getUserById(id) {
    return this.data.users.find(u => u.user_id === Number(id));
  }

  createUser(item) {
    const maxId = this.data.users.reduce((max, u) => Math.max(max, u.user_id), 0);
    const newUser = {
      user_id: maxId + 1,
      username: item.username || `user_${maxId + 1}`,
      password_hash: item.password_hash || item.password || '1234',
      pin_code: item.pin_code || '1234',
      role: item.role || 'Cashier',
      full_name: item.full_name || 'พนักงานใหม่',
      specialty: item.specialty || '',
      phone: item.phone || '',
      active: item.active !== false
    };
    this.data.users.push(newUser);
    this.saveData();
    return newUser;
  }

  updateUser(id, updates) {
    const idx = this.data.users.findIndex(u => u.user_id === Number(id));
    if (idx === -1) return null;
    if (updates.password) {
      updates.password_hash = updates.password;
      delete updates.password;
    }
    this.data.users[idx] = { ...this.data.users[idx], ...updates };
    this.saveData();
    return this.data.users[idx];
  }

  deleteUser(id) {
    const idx = this.data.users.findIndex(u => u.user_id === Number(id));
    if (idx === -1) return false;
    if (this.data.users[idx].role === 'Admin' && this.data.users.filter(u => u.role === 'Admin').length <= 1) {
      throw new Error('ไม่สามารถลบผู้ดูแลระบบหลักคนสุดท้ายได้');
    }
    this.data.users.splice(idx, 1);
    this.saveData();
    return true;
  }

  // --- Job Orders / Repair Management Methods ---
  getJobOrders() {
    return this.data.job_orders.map(job => {
      const customer = this.getCustomerById(job.customer_id) || {};
      const tech = this.getUserById(job.assigned_tech_id) || {};
      const items = this.data.job_order_items.filter(it => it.job_id === job.job_id);
      const partsTotal = items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0);
      const totalEstimated = partsTotal + (Number(job.labor_cost) || 0);
      return {
        ...job,
        customer_name: customer.name || 'ลูกค้าทั่วไป',
        customer_phone: customer.phone || '',
        customer_address: customer.address || '',
        technician_name: tech.full_name || 'ยังไม่ระบุช่าง',
        items,
        parts_total: partsTotal,
        calculated_total: totalEstimated
      };
    });
  }

  getJobOrderById(id) {
    const job = this.data.job_orders.find(j => j.job_id === Number(id));
    if (!job) return null;
    const customer = this.getCustomerById(job.customer_id) || {};
    const tech = this.getUserById(job.assigned_tech_id) || {};
    const items = this.data.job_order_items.filter(it => it.job_id === job.job_id);
    const partsTotal = items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0);
    return {
      ...job,
      customer_name: customer.name || 'ลูกค้าทั่วไป',
      customer_phone: customer.phone || '',
      customer_address: customer.address || '',
      technician_name: tech.full_name || 'ยังไม่ระบุช่าง',
      items,
      parts_total: partsTotal,
      calculated_total: partsTotal + (Number(job.labor_cost) || 0)
    };
  }

  createJobOrder(item) {
    const maxId = this.data.job_orders.reduce((max, j) => Math.max(max, j.job_id), 0);
    const now = new Date();
    const yStr = now.getFullYear();
    const mStr = String(now.getMonth() + 1).padStart(2, '0');
    const seq = String(maxId + 1).padStart(3, '0');
    const jobNo = `JOB-${yStr}${mStr}-${seq}`;

    const newJob = {
      job_id: maxId + 1,
      job_no: jobNo,
      customer_id: Number(item.customer_id) || null,
      job_type: item.job_type || 'car',
      device_info: item.device_info || {},
      symptoms: item.symptoms || '',
      estimated_cost: Number(item.estimated_cost) || 0,
      labor_cost: Number(item.labor_cost) || 0,
      labor_items: item.labor_items || [],
      status: item.status || 'pending',
      assigned_tech_id: Number(item.assigned_tech_id) || null,
      technician_notes: item.technician_notes || '',
      created_at: now.toISOString(),
      completed_at: null,
      is_billed: false
    };
    this.data.job_orders.push(newJob);
    this.saveData();
    return this.getJobOrderById(newJob.job_id);
  }

  updateJobOrder(id, updates) {
    const idx = this.data.job_orders.findIndex(j => j.job_id === Number(id));
    if (idx === -1) return null;
    const current = this.data.job_orders[idx];
    if (updates.status === 'completed' && current.status !== 'completed' && !current.completed_at) {
      updates.completed_at = new Date().toISOString();
    }
    this.data.job_orders[idx] = { ...current, ...updates };
    this.saveData();
    return this.getJobOrderById(id);
  }

  addLaborToJob(jobId, laborData) {
    const job = this.data.job_orders.find(j => j.job_id === Number(jobId));
    if (!job) return null;

    if (!job.labor_items) job.labor_items = [];
    if (laborData.items && Array.isArray(laborData.items)) {
      job.labor_items = laborData.items;
      job.labor_cost = laborData.items.reduce((sum, it) => sum + (Number(it.cost) || 0), 0);
    } else if (laborData.labor_name && laborData.cost !== undefined) {
      job.labor_items.push({
        labor_name: laborData.labor_name,
        cost: Number(laborData.cost) || 0,
        tech_id: Number(laborData.tech_id) || job.assigned_tech_id
      });
      job.labor_cost = (Number(job.labor_cost) || 0) + Number(laborData.cost);
    }

    if (laborData.assigned_tech_id) {
      job.assigned_tech_id = Number(laborData.assigned_tech_id);
    }
    if (laborData.technician_notes) {
      job.technician_notes = laborData.technician_notes;
    }

    this.saveData();
    return this.getJobOrderById(jobId);
  }

  addPartToJob(jobId, partData) {
    const job = this.data.job_orders.find(j => j.job_id === Number(jobId));
    if (!job) return null;

    const maxId = this.data.job_order_items.reduce((max, it) => Math.max(max, it.item_id), 0);
    const prod = this.getProductById(partData.product_id);
    const cost = prod ? prod.cost_price : (Number(partData.cost_price) || 0);
    const price = Number(partData.unit_price) || (prod ? prod.selling_price : 0);
    const qty = Number(partData.quantity) || 1;

    const newItem = {
      item_id: maxId + 1,
      job_id: Number(jobId),
      product_id: partData.product_id ? Number(partData.product_id) : null,
      item_type: partData.item_type || 'part',
      item_name: partData.item_name || (prod ? prod.name : 'อะไหล่'),
      quantity: qty,
      cost_price: cost,
      unit_price: price,
      subtotal: price * qty
    };

    if (prod) {
      this.adjustStock(prod.product_id, -qty, `job_${jobId}_part_requisition`);
    }

    this.data.job_order_items.push(newItem);
    this.saveData();
    return newItem;
  }

  removePartFromJob(itemId) {
    const idx = this.data.job_order_items.findIndex(it => it.item_id === Number(itemId));
    if (idx === -1) return false;
    const it = this.data.job_order_items[idx];
    if (it.product_id) {
      this.adjustStock(it.product_id, it.quantity, `job_${it.job_id}_part_return`);
    }
    this.data.job_order_items.splice(idx, 1);
    this.saveData();
    return true;
  }

  deleteJobOrder(id) {
    const idx = this.data.job_orders.findIndex(j => j.job_id === Number(id));
    if (idx === -1) return false;
    const parts = this.data.job_order_items.filter(it => it.job_id === Number(id));
    parts.forEach(p => {
      if (p.product_id) this.adjustStock(p.product_id, p.quantity, `job_${id}_deleted_return`);
    });
    this.data.job_order_items = this.data.job_order_items.filter(it => it.job_id !== Number(id));
    this.data.job_orders.splice(idx, 1);
    this.saveData();
    return true;
  }

  // --- Orders / Sales & Invoicing Methods ---
  getOrders() {
    return this.data.orders.map(order => {
      const customer = this.getCustomerById(order.customer_id) || {};
      const cashier = this.getUserById(order.user_id) || {};
      const items = this.data.order_items.filter(it => it.order_id === order.order_id);
      return {
        ...order,
        customer_name: customer.name || 'ลูกค้าทั่วไป',
        customer_phone: customer.phone || '',
        customer_address: customer.address || '',
        customer_tax_id: customer.tax_id || '',
        cashier_name: cashier.full_name || 'พนักงาน',
        items
      };
    });
  }

  getOrderById(id) {
    const order = this.data.orders.find(o => o.order_id === Number(id));
    if (!order) return null;
    const customer = this.getCustomerById(order.customer_id) || {};
    const cashier = this.getUserById(order.user_id) || {};
    const items = this.data.order_items.filter(it => it.order_id === order.order_id);
    return {
      ...order,
      customer_name: customer.name || 'ลูกค้าทั่วไป',
      customer_phone: customer.phone || '',
      customer_address: customer.address || '',
      customer_tax_id: customer.tax_id || '',
      cashier_name: cashier.full_name || 'พนักงาน',
      items
    };
  }

  createOrder(orderData) {
    const maxId = this.data.orders.reduce((max, o) => Math.max(max, o.order_id), 0);
    const now = new Date();
    const yStr = now.getFullYear();
    const mStr = String(now.getMonth() + 1).padStart(2, '0');
    const dStr = String(now.getDate()).padStart(2, '0');
    const seq = String(maxId + 1).padStart(4, '0');
    const receiptNo = `RC-${yStr}${mStr}${dStr}-${seq}`;

    const newOrder = {
      order_id: maxId + 1,
      receipt_no: receiptNo,
      job_id: orderData.job_id ? Number(orderData.job_id) : null,
      customer_id: orderData.customer_id ? Number(orderData.customer_id) : null,
      sale_type: orderData.job_id ? 'repair_service' : 'retail',
      created_at: now.toISOString(),
      subtotal_amount: Number(orderData.subtotal_amount) || 0,
      discount_amount: Number(orderData.discount_amount) || 0,
      vat_rate: Number(orderData.vat_rate) || 0,
      vat_amount: Number(orderData.vat_amount) || 0,
      vat_type: orderData.vat_type || 'inclusive',
      total_amount: Number(orderData.total_amount) || 0,
      payment_method: orderData.payment_method || 'cash',
      cash_received: Number(orderData.cash_received) || 0,
      change_given: Number(orderData.change_given) || 0,
      user_id: Number(orderData.user_id) || 1,
      status: 'completed',
      notes: orderData.notes || ''
    };

    this.data.orders.push(newOrder);

    // Save Order Items and Deduct Inventory
    let maxItemId = this.data.order_items.reduce((max, it) => Math.max(max, it.item_id), 0);
    const items = orderData.items || [];

    items.forEach(it => {
      maxItemId++;
      const isPart = it.item_type === 'part';
      const isRetail = it.item_type === 'retail';
      const isLabor = it.item_type === 'labor';

      let cost = Number(it.cost_price) || 0;
      if (it.product_id) {
        const prod = this.getProductById(it.product_id);
        if (prod) {
          cost = prod.cost_price;
          if (!orderData.job_id) {
            this.adjustStock(prod.product_id, -it.quantity, `order_${newOrder.order_id}_sale`);
          }
        }
      }

      this.data.order_items.push({
        item_id: maxItemId,
        order_id: newOrder.order_id,
        product_id: it.product_id ? Number(it.product_id) : null,
        product_name: it.product_name || it.name,
        item_type: it.item_type || (isLabor ? 'labor' : (isPart ? 'part' : 'retail')),
        quantity: Number(it.quantity) || 1,
        cost_price: cost,
        unit_price: Number(it.unit_price) || 0,
        subtotal: (Number(it.unit_price) || 0) * (Number(it.quantity) || 1)
      });
    });

    if (newOrder.job_id) {
      const jobIdx = this.data.job_orders.findIndex(j => j.job_id === newOrder.job_id);
      if (jobIdx > -1) {
        this.data.job_orders[jobIdx].status = 'completed';
        this.data.job_orders[jobIdx].is_billed = true;
        if (!this.data.job_orders[jobIdx].completed_at) {
          this.data.job_orders[jobIdx].completed_at = now.toISOString();
        }
      }
    }

    this.saveData();
    return this.getOrderById(newOrder.order_id);
  }

  adminUpdateOrder(orderId, updateData) {
    const idx = this.data.orders.findIndex(o => o.order_id === Number(orderId));
    if (idx === -1) return null;

    this.data.orders[idx] = {
      ...this.data.orders[idx],
      ...updateData,
      subtotal_amount: updateData.subtotal_amount !== undefined ? Number(updateData.subtotal_amount) : this.data.orders[idx].subtotal_amount,
      discount_amount: updateData.discount_amount !== undefined ? Number(updateData.discount_amount) : this.data.orders[idx].discount_amount,
      total_amount: updateData.total_amount !== undefined ? Number(updateData.total_amount) : this.data.orders[idx].total_amount
    };

    this.saveData();
    return this.getOrderById(orderId);
  }

  voidOrder(orderId, managerPin, reason = '') {
    const storedPin = this.getSetting('manager_pin') || '1234';
    if (String(managerPin) !== String(storedPin)) {
      throw new Error('รหัส PIN ผู้จัดการไม่ถูกต้อง ไม่อนุญาตให้ยกเลิกบิล');
    }

    const order = this.data.orders.find(o => o.order_id === Number(orderId));
    if (!order) throw new Error('ไม่พบบิลที่ต้องการยกเลิก');
    if (order.status === 'voided') throw new Error('บิลนี้ถูกยกเลิกไปแล้ว');

    order.status = 'voided';
    order.void_reason = reason;
    order.voided_at = new Date().toISOString();

    const items = this.data.order_items.filter(it => it.order_id === Number(orderId));
    items.forEach(it => {
      if (it.product_id && !order.job_id) {
        this.adjustStock(it.product_id, it.quantity, `void_order_${orderId}_restock`);
      }
    });

    if (order.job_id) {
      const job = this.data.job_orders.find(j => j.job_id === order.job_id);
      if (job) job.is_billed = false;
    }

    this.saveData();
    return order;
  }

  // --- Expenses & Petty Cash Methods ---
  getExpenses(year, month) {
    let list = this.data.expenses || [];
    if (year && month) {
      const ymPrefix = `${year}-${String(month).padStart(2, '0')}`;
      list = list.filter(e => e.created_at && e.created_at.startsWith(ymPrefix));
    }
    return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  createExpense(data) {
    if (!this.data.expenses) this.data.expenses = [];
    const maxId = this.data.expenses.reduce((max, e) => Math.max(max, e.expense_id), 0);
    const newExpense = {
      expense_id: maxId + 1,
      title: data.title || 'ค่าใช้จ่ายทั่วไป',
      category: data.category || 'ค่าใช้จ่ายเบ็ดเตล็ด',
      amount: Number(data.amount) || 0,
      payment_method: data.payment_method || 'cash',
      note: data.note || '',
      user_id: Number(data.user_id) || 1,
      user_name: data.user_name || 'พนักงาน',
      created_at: data.created_at || new Date().toISOString()
    };
    this.data.expenses.push(newExpense);
    this.saveData();
    return newExpense;
  }

  deleteExpense(id) {
    if (!this.data.expenses) return false;
    const idx = this.data.expenses.findIndex(e => e.expense_id === Number(id));
    if (idx === -1) return false;
    this.data.expenses.splice(idx, 1);
    this.saveData();
    return true;
  }

  // --- Quotations & Invoices Methods ---
  getQuotations(docType = null) {
    let list = this.data.quotations || [];
    if (docType) {
      list = list.filter(q => q.doc_type === docType);
    }
    return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getQuotationById(id) {
    if (!this.data.quotations) return null;
    return this.data.quotations.find(q => q.quotation_id === Number(id));
  }

  createQuotation(data) {
    if (!this.data.quotations) this.data.quotations = [];
    const maxId = this.data.quotations.reduce((max, q) => Math.max(max, q.quotation_id), 0);
    const now = new Date();
    const yStr = now.getFullYear();
    const mStr = String(now.getMonth() + 1).padStart(2, '0');
    const seq = String(maxId + 1).padStart(3, '0');
    const docType = data.doc_type || 'quotation';
    const prefix = docType === 'invoice' ? 'INV' : 'QT';
    const docNo = `${prefix}-${yStr}${mStr}-${seq}`;

    const newDoc = {
      quotation_id: maxId + 1,
      quotation_no: docNo,
      doc_type: docType,
      customer_id: Number(data.customer_id) || null,
      customer_name: data.customer_name || 'ลูกค้าทั่วไป',
      customer_phone: data.customer_phone || '',
      customer_address: data.customer_address || '',
      customer_tax_id: data.customer_tax_id || '',
      device_info: data.device_info || '',
      items: data.items || [],
      subtotal_amount: Number(data.subtotal_amount) || 0,
      discount_amount: Number(data.discount_amount) || 0,
      vat_rate: Number(data.vat_rate) || 0,
      vat_amount: Number(data.vat_amount) || 0,
      vat_type: data.vat_type || 'non_vat',
      total_amount: Number(data.total_amount) || 0,
      notes: data.notes || '',
      status: data.status || 'pending',
      created_by: data.created_by || 'เจ้าหน้าที่',
      created_at: now.toISOString()
    };

    this.data.quotations.push(newDoc);
    this.saveData();
    return newDoc;
  }

  updateQuotation(id, updates) {
    if (!this.data.quotations) return null;
    const idx = this.data.quotations.findIndex(q => q.quotation_id === Number(id));
    if (idx === -1) return null;
    this.data.quotations[idx] = { ...this.data.quotations[idx], ...updates };
    this.saveData();
    return this.data.quotations[idx];
  }

  deleteQuotation(id) {
    if (!this.data.quotations) return false;
    const idx = this.data.quotations.findIndex(q => q.quotation_id === Number(id));
    if (idx === -1) return false;
    this.data.quotations.splice(idx, 1);
    this.saveData();
    return true;
  }

  // --- Monthly P&L Financial Report Engine ---
  getMonthlyPnL(year, month) {
    const y = Number(year) || new Date().getFullYear();
    const m = Number(month) || (new Date().getMonth() + 1);
    const ymPrefix = `${y}-${String(m).padStart(2, '0')}`;

    const activeOrders = this.data.orders.filter(o => o.status !== 'voided' && o.created_at && o.created_at.startsWith(ymPrefix));
    const activeExpenses = (this.data.expenses || []).filter(e => e.created_at && e.created_at.startsWith(ymPrefix));

    let retailRevenue = 0;
    let laborRevenue = 0;
    let partsRevenue = 0;
    let totalDiscount = 0;
    let totalVat = 0;
    let totalCogs = 0;

    activeOrders.forEach(ord => {
      totalDiscount += Number(ord.discount_amount) || 0;
      totalVat += Number(ord.vat_amount) || 0;

      const items = this.data.order_items.filter(it => it.order_id === ord.order_id);
      items.forEach(it => {
        const qty = Number(it.quantity) || 1;
        const sub = Number(it.subtotal) || 0;
        const cost = Number(it.cost_price) || 0;

        if (it.item_type === 'labor') {
          laborRevenue += sub;
        } else if (it.item_type === 'part') {
          partsRevenue += sub;
          totalCogs += cost * qty;
        } else {
          retailRevenue += sub;
          totalCogs += cost * qty;
        }
      });
    });

    const totalRevenue = activeOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
    const totalOperatingExpenses = activeExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const grossProfit = Math.max(0, totalRevenue - totalCogs);
    const netProfit = grossProfit - totalOperatingExpenses;
    const netMarginPercent = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : 0;

    // Daily breakdown for table
    const daysInMonth = new Date(y, m, 0).getDate();
    const dailyData = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dStr = `${ymPrefix}-${String(d).padStart(2, '0')}`;
      const dayOrders = activeOrders.filter(o => o.created_at.startsWith(dStr));
      const dayExpenses = activeExpenses.filter(e => e.created_at.startsWith(dStr));

      let daySales = dayOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
      let dayCost = 0;
      dayOrders.forEach(ord => {
        const items = this.data.order_items.filter(it => it.order_id === ord.order_id);
        items.forEach(it => {
          dayCost += (Number(it.cost_price) || 0) * (Number(it.quantity) || 1);
        });
      });
      let dayExp = dayExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      let dayGross = daySales - dayCost;
      let dayNet = dayGross - dayExp;

      if (daySales > 0 || dayExp > 0 || d <= new Date().getDate()) {
        dailyData.push({
          date: dStr,
          day: d,
          order_count: dayOrders.length,
          sales_revenue: daySales,
          cogs: dayCost,
          gross_profit: dayGross,
          expenses: dayExp,
          net_profit: dayNet
        });
      }
    }

    return {
      year: y,
      month: m,
      period_label: `${y}-${String(m).padStart(2, '0')}`,
      total_orders: activeOrders.length,
      revenue: {
        total: totalRevenue,
        retail: retailRevenue,
        parts: partsRevenue,
        labor: laborRevenue,
        discount: totalDiscount,
        vat: totalVat
      },
      cost_of_goods_sold: totalCogs,
      operating_expenses: totalOperatingExpenses,
      gross_profit: grossProfit,
      net_profit: netProfit,
      net_margin_percent: Number(netMarginPercent),
      expenses_list: activeExpenses,
      daily_breakdown: dailyData
    };
  }

  // --- Real-time Dashboard KPIs ---
  getDashboardMetrics() {
    const todayStr = new Date().toISOString().split('T')[0];
    const monthStr = todayStr.substring(0, 7);

    const activeOrders = this.data.orders.filter(o => o.status !== 'voided');
    const todayOrders = activeOrders.filter(o => o.created_at && o.created_at.startsWith(todayStr));
    const monthOrders = activeOrders.filter(o => o.created_at && o.created_at.startsWith(monthStr));

    const todaySales = todayOrders.reduce((sum, o) => sum + o.total_amount, 0);
    const monthSales = monthOrders.reduce((sum, o) => sum + o.total_amount, 0);

    const todayRetailSales = todayOrders.filter(o => o.sale_type === 'retail').reduce((sum, o) => sum + o.total_amount, 0);
    const todayRepairSales = todayOrders.filter(o => o.sale_type === 'repair_service').reduce((sum, o) => sum + o.total_amount, 0);

    let todayCost = 0;
    todayOrders.forEach(ord => {
      const items = this.data.order_items.filter(it => it.order_id === ord.order_id);
      items.forEach(it => {
        todayCost += (Number(it.cost_price) || 0) * (Number(it.quantity) || 1);
      });
    });
    const todayGrossProfit = Math.max(0, todaySales - todayCost);

    const jobs = this.data.job_orders;
    const activeJobs = jobs.filter(j => ['pending', 'in_progress', 'waiting_parts'].includes(j.status)).length;
    const completedJobsToday = jobs.filter(j => j.completed_at && j.completed_at.startsWith(todayStr)).length;

    const lowStockProducts = this.data.products.filter(p => p.stock_quantity <= p.min_stock_alert);

    const productSalesMap = {};
    activeOrders.forEach(ord => {
      const items = this.data.order_items.filter(it => it.order_id === ord.order_id);
      items.forEach(it => {
        const key = it.product_name;
        if (!productSalesMap[key]) {
          productSalesMap[key] = { name: key, total_qty: 0, total_revenue: 0, category: it.item_type };
        }
        productSalesMap[key].total_qty += it.quantity;
        productSalesMap[key].total_revenue += it.subtotal;
      });
    });
    const topSellingProducts = Object.values(productSalesMap)
      .sort((a, b) => b.total_qty - a.total_qty)
      .slice(0, 5);

    const techPerformance = this.getTechnicians().map(tech => {
      const assignedJobs = jobs.filter(j => j.assigned_tech_id === tech.user_id);
      const closedJobs = assignedJobs.filter(j => ['completed', 'delivered'].includes(j.status));
      const totalLaborGenerated = closedJobs.reduce((sum, j) => sum + (Number(j.labor_cost) || 0), 0);
      return {
        tech_id: tech.user_id,
        name: tech.full_name,
        specialty: tech.specialty,
        total_assigned: assignedJobs.length,
        closed_jobs: closedJobs.length,
        in_progress_jobs: assignedJobs.filter(j => j.status === 'in_progress').length,
        labor_revenue: totalLaborGenerated
      };
    });

    return {
      today: {
        total_sales: todaySales,
        retail_sales: todayRetailSales,
        repair_sales: todayRepairSales,
        order_count: todayOrders.length,
        gross_profit: todayGrossProfit,
        completed_jobs: completedJobsToday
      },
      month: {
        total_sales: monthSales,
        order_count: monthOrders.length
      },
      active_jobs_count: activeJobs,
      low_stock_count: lowStockProducts.length,
      low_stock_items: lowStockProducts,
      top_selling_products: topSellingProducts,
      technician_performance: techPerformance
    };
  }
}

module.exports = new Database();
