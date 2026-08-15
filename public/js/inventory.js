/**
 * Inventory & Spare Parts Management Module
 * Supports Barcode Scanner Lookup, Stock Adjustment, Low Stock Alerts, Stock Audit Sheet & Barcode Label Printing
 */

const Inventory = {
  products: [],
  categoryFilter: 'all',
  lowStockOnly: false,
  searchQuery: '',
  printFilterMode: 'all',
  barcodePrintItems: [],

  init() {
    this.bindEvents();
    this.loadProducts();
  },

  async loadProducts() {
    try {
      const res = await API.getProducts();
      this.products = res.products || [];
      this.renderTable();
      this.updateLowStockBadge();
      this.populateBarcodeSelect();
    } catch (err) {
      console.error('Failed to load products:', err);
    }
  },

  updateLowStockBadge() {
    const lowCount = this.products.filter(p => p.stock_quantity <= p.min_stock_alert).length;
    const badge = document.getElementById('badge-low-stock');
    if (badge) {
      badge.textContent = `${lowCount} รายการใกล้หมด`;
      badge.style.display = lowCount > 0 ? 'inline-block' : 'none';
    }
  },

  bindEvents() {
    // Search input
    document.getElementById('inventory-search-input').addEventListener('input', (e) => {
      this.searchQuery = e.target.value.toLowerCase().trim();
      this.renderTable();
    });

    // Category filter
    document.getElementById('inventory-category-filter').addEventListener('change', (e) => {
      this.categoryFilter = e.target.value;
      this.renderTable();
    });

    // Low stock toggle
    document.getElementById('inventory-low-stock-toggle').addEventListener('change', (e) => {
      this.lowStockOnly = e.target.checked;
      this.renderTable();
    });

    // Open Add Product Modal
    document.getElementById('btn-open-add-product-modal').addEventListener('click', () => {
      this.openAddModal();
    });

    // Auto-generate barcode button
    document.getElementById('btn-gen-barcode').addEventListener('click', () => {
      const randomBarcode = '885' + Math.floor(100000000 + Math.random() * 900000000);
      document.getElementById('prod-barcode').value = randomBarcode;
    });

    // Form Submit
    document.getElementById('form-product').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveProduct();
    });

    // Close Modals
    document.getElementById('btn-close-product').addEventListener('click', () => {
      document.getElementById('modal-product').style.display = 'none';
    });
    document.getElementById('btn-cancel-product').addEventListener('click', () => {
      document.getElementById('modal-product').style.display = 'none';
    });

    // -------------------------------------------------------------
    // Print Inventory Audit Sheet Events
    // -------------------------------------------------------------
    document.getElementById('btn-print-inventory').addEventListener('click', () => {
      this.openPrintModal();
    });

    document.getElementById('btn-close-inventory-print').addEventListener('click', () => {
      document.getElementById('modal-inventory-print').style.display = 'none';
    });
    document.getElementById('btn-close-inventory-print-footer').addEventListener('click', () => {
      document.getElementById('modal-inventory-print').style.display = 'none';
    });

    document.getElementById('btn-do-print-inventory').addEventListener('click', () => {
      window.print();
    });

    document.getElementById('chk-include-count-box').addEventListener('change', () => {
      this.renderPrintSheet();
    });

    document.getElementById('btn-filter-print-all').addEventListener('click', () => {
      this.printFilterMode = 'all';
      this.renderPrintSheet();
    });

    document.getElementById('btn-filter-print-low').addEventListener('click', () => {
      this.printFilterMode = 'low';
      this.renderPrintSheet();
    });

    // -------------------------------------------------------------
    // Barcode Sticker Label Printing Events
    // -------------------------------------------------------------
    document.getElementById('btn-print-barcode-labels-action').addEventListener('click', () => {
      this.openBarcodeModal();
    });

    document.getElementById('btn-close-barcode-modal').addEventListener('click', () => {
      document.getElementById('modal-barcode-labels').style.display = 'none';
    });
    document.getElementById('btn-cancel-barcode-modal').addEventListener('click', () => {
      document.getElementById('modal-barcode-labels').style.display = 'none';
    });
    document.getElementById('btn-do-print-barcodes').addEventListener('click', () => {
      window.print();
    });

    document.getElementById('btn-add-barcode-item').addEventListener('click', () => {
      this.addBarcodeItem();
    });
    document.getElementById('btn-clear-barcode-items').addEventListener('click', () => {
      this.barcodePrintItems = [];
      this.renderBarcodeSheet();
    });
  },

  populateBarcodeSelect() {
    const sel = document.getElementById('barcode-product-select');
    if (!sel) return;
    sel.innerHTML = this.products.map(p =>
      `<option value="${p.product_id}">${p.name} (SKU: ${p.sku} | ${ReceiptEngine.formatMoney(p.selling_price)})</option>`
    ).join('');
  },

  renderTable() {
    const tbody = document.getElementById('inventory-table-body');
    let list = [...this.products];

    if (this.categoryFilter !== 'all') {
      list = list.filter(p => p.category === this.categoryFilter);
    }

    if (this.lowStockOnly) {
      list = list.filter(p => p.stock_quantity <= p.min_stock_alert);
    }

    if (this.searchQuery) {
      const q = this.searchQuery;
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center text-muted" style="padding: 40px;">
            ไม่พบรายการสินค้าที่ค้นหา
          </td>
        </tr>
      `;
      return;
    }

    const currentUser = App.getCurrentUser();
    const isAdmin = currentUser && currentUser.role === 'Admin';

    tbody.innerHTML = list.map(p => {
      const isLow = p.stock_quantity <= p.min_stock_alert;
      const isOut = p.stock_quantity <= 0;

      let statusBadge = '<span class="badge badge-success">ปกติ</span>';
      if (isOut) {
        statusBadge = '<span class="badge badge-danger">หมดสต๊อก</span>';
      } else if (isLow) {
        statusBadge = '<span class="badge badge-warning">ใกล้หมด</span>';
      }

      return `
        <tr>
          <td>
            <div style="font-family: monospace; font-weight: bold; color: #0f172a;">${p.barcode}</div>
            <small style="color: #64748b;">SKU: ${p.sku}</small>
          </td>
          <td>
            <div style="font-weight: 600; color: #1e293b;">${p.name}</div>
            ${p.is_part ? '<small class="badge badge-primary" style="font-size: 10px;">อะไหล่ซ่อม</small>' : ''}
          </td>
          <td><span class="badge">${p.category}</span></td>
          <td class="text-right text-muted">${ReceiptEngine.formatMoney(p.cost_price)}</td>
          <td class="text-right font-bold text-primary">${ReceiptEngine.formatMoney(p.selling_price)}</td>
          <td class="text-center">
            <span style="font-size: 14px; font-weight: bold; color: ${isLow ? '#dc2626' : '#0f172a'}">
              ${p.stock_quantity}
            </span>
            <small style="color: #64748b;"> ${p.unit}</small>
          </td>
          <td class="text-center">${statusBadge}</td>
          <td class="text-center">
            <div style="display: flex; gap: 4px; justify-content: center;">
              <button class="btn-outline btn-xs" onclick="Inventory.quickAdjustStock(${p.product_id})" title="ปรับปรุงสต๊อก">
                📦 ปรับ
              </button>
              <button class="btn-secondary btn-xs" onclick="Inventory.openEditModal(${p.product_id})" title="แก้ไขสินค้า">
                ✏️
              </button>
              <button class="btn-outline btn-xs" onclick="Inventory.quickPrintBarcode(${p.product_id})" title="พิมพ์สติกเกอร์">
                🏷️
              </button>
              ${isAdmin ? `
                <button class="btn-text-danger btn-xs" onclick="Inventory.deleteProduct(${p.product_id})" title="ลบสินค้า (Admin)">
                  🗑️
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddModal() {
    document.getElementById('modal-product-title').textContent = '➕ เพิ่มสินค้า / อะไหล่ใหม่';
    document.getElementById('form-product').reset();
    document.getElementById('prod-id').value = '';

    // Auto assign a default barcode
    document.getElementById('prod-barcode').value = '885' + Math.floor(100000000 + Math.random() * 900000000);
    document.getElementById('modal-product').style.display = 'flex';
  },

  openEditModal(id) {
    const p = this.products.find(item => item.product_id === Number(id));
    if (!p) return;

    document.getElementById('modal-product-title').textContent = '✏️ แก้ไขข้อมูลสินค้า / อะไหล่';
    document.getElementById('prod-id').value = p.product_id;
    document.getElementById('prod-name').value = p.name;
    document.getElementById('prod-barcode').value = p.barcode;
    document.getElementById('prod-sku').value = p.sku;
    document.getElementById('prod-category').value = p.category;
    document.getElementById('prod-unit').value = p.unit;
    document.getElementById('prod-cost').value = p.cost_price;
    document.getElementById('prod-price').value = p.selling_price;
    document.getElementById('prod-stock').value = p.stock_quantity;
    document.getElementById('prod-min-alert').value = p.min_stock_alert;
    document.getElementById('prod-is-part').checked = Boolean(p.is_part);

    document.getElementById('modal-product').style.display = 'flex';
  },

  async saveProduct() {
    const id = document.getElementById('prod-id').value;
    const payload = {
      name: document.getElementById('prod-name').value.trim(),
      barcode: document.getElementById('prod-barcode').value.trim(),
      sku: document.getElementById('prod-sku').value.trim(),
      category: document.getElementById('prod-category').value,
      unit: document.getElementById('prod-unit').value.trim() || 'ชิ้น',
      cost_price: Number(document.getElementById('prod-cost').value),
      selling_price: Number(document.getElementById('prod-price').value),
      stock_quantity: Number(document.getElementById('prod-stock').value),
      min_stock_alert: Number(document.getElementById('prod-min-alert').value),
      is_part: document.getElementById('prod-is-part').checked
    };

    try {
      if (id) {
        await API.updateProduct(id, payload);
      } else {
        await API.createProduct(payload);
      }

      SoundEngine.playScanBeep();
      document.getElementById('modal-product').style.display = 'none';
      await this.loadProducts();

      if (window.POS) POS.loadCatalog();
      if (window.Repairs) Repairs.loadInitialData();
    } catch (err) {
      alert('บันทึกสินค้าไม่สำเร็จ: ' + err.message);
    }
  },

  async quickAdjustStock(id) {
    const p = this.products.find(item => item.product_id === Number(id));
    if (!p) return;

    const input = prompt(`ปรับยอดสต๊อก [${p.name}]\nสต๊อกปัจจุบัน: ${p.stock_quantity} ${p.unit}\n\nกรุณาใส่จำนวนที่ต้องการเพิ่ม (+) หรือลด (-):`, '+10');
    if (input === null || input.trim() === '') return;

    const amount = Number(input);
    if (isNaN(amount) || amount === 0) {
      alert('กรุณากรอกตัวเลขที่ถูกต้อง (เช่น 5 หรือ -2)');
      return;
    }

    const reason = prompt('ระบุเหตุผลในการปรับปรุงสต๊อก:', amount > 0 ? 'รับสินค้าเข้าสต๊อก' : 'ปรับสต๊อกสินค้าสูญหาย/ชำรุด') || 'ปรับปรุงยอดสต๊อก';

    try {
      await API.adjustStock(id, amount, reason);
      SoundEngine.playScanBeep();
      await this.loadProducts();
      if (window.POS) POS.loadCatalog();
    } catch (err) {
      alert('ปรับสต๊อกไม่สำเร็จ: ' + err.message);
    }
  },

  async deleteProduct(id) {
    if (confirm('คุณแน่ใจหรือไม่ว่าต้องการลบสินค้านี้?')) {
      try {
        await API.deleteProduct(id);
        SoundEngine.playScanBeep();
        await this.loadProducts();
        if (window.POS) POS.loadCatalog();
      } catch (err) {
        alert('ลบสินค้าไม่สำเร็จ: ' + err.message);
      }
    }
  },

  // -------------------------------------------------------------------------
  // Print Stock Audit Sheet
  // -------------------------------------------------------------------------
  openPrintModal() {
    this.printFilterMode = 'all';
    this.renderPrintSheet();
    document.getElementById('modal-inventory-print').style.display = 'flex';
  },

  renderPrintSheet() {
    const settings = window.POS ? window.POS.settings : {};
    const storeName = settings.store_name?.value || 'DDservice';
    const branch = settings.store_branch?.value || 'สกลนคร 1';
    const address = settings.store_address?.value || '';
    const phone = settings.store_phone?.value || '';
    const logoUrl = settings.store_logo?.value || '';

    const includeCountBox = document.getElementById('chk-include-count-box').checked;

    let items = [...this.products];
    if (this.printFilterMode === 'low') {
      items = items.filter(p => p.stock_quantity <= p.min_stock_alert);
    }

    const totalQty = items.reduce((sum, p) => sum + p.stock_quantity, 0);
    const totalCostVal = items.reduce((sum, p) => sum + (p.stock_quantity * p.cost_price), 0);
    const totalRetailVal = items.reduce((sum, p) => sum + (p.stock_quantity * p.selling_price), 0);

    const currentUser = App.getCurrentUser();
    const dateStr = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

    let rowsHTML = '';
    items.forEach((p, idx) => {
      const isLow = p.stock_quantity <= p.min_stock_alert;
      const statusText = p.stock_quantity <= 0 ? 'หมดสต๊อก' : (isLow ? 'ใกล้หมด' : 'ปกติ');

      rowsHTML += `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="text-center" style="font-family:monospace; font-weight:bold;">${p.barcode}</td>
          <td style="font-family:monospace;">${p.sku}</td>
          <td>
            <b>${p.name}</b>
            ${p.is_part ? '<small style="color:#2563eb; font-weight:bold;"> [อะไหล่]</small>' : ''}
          </td>
          <td>${p.category}</td>
          <td class="text-right">${ReceiptEngine.formatMoney(p.cost_price)}</td>
          <td class="text-right font-bold">${ReceiptEngine.formatMoney(p.selling_price)}</td>
          <td class="text-center font-bold" style="color: ${isLow ? '#dc2626' : '#000'}">
            ${p.stock_quantity} ${p.unit}
          </td>
          ${includeCountBox ? `
            <td class="text-center">
              <div class="count-box-print"></div>
            </td>
            <td class="text-center">
              <div class="count-box-print" style="border-style: dotted;"></div>
            </td>
          ` : ''}
          <td class="text-center" style="font-size:10px;">${statusText}</td>
        </tr>
      `;
    });

    const html = `
      <div>
        <div class="inv-print-header">
          <div>
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
              ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="max-height:48px; max-width:90px; object-fit:contain;">` : ''}
              <div>
                <div class="inv-print-title">${storeName}</div>
                <div style="font-size:11px; color:#475569;">${branch} | ${address} | โทร. ${phone}</div>
              </div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-family:var(--font-family-heading); font-size:15px; font-weight:700; color:#0f172a;">
              📋 ใบตรวจนับสต๊อกและรายงานสินค้าคงเหลือ
            </div>
            <div style="font-size:11px; color:#475569; margin-top:2px;">INVENTORY AUDIT & STOCK COUNT SHEET</div>
            <div style="font-size:11px; color:#1e40af; margin-top:2px;">
              วันที่ออกรายงาน: ${dateStr} เวลา ${timeStr} น.
            </div>
            <div style="font-size:10.5px; color:#64748b; margin-top:2px;">ผู้ออกเอกสาร: ${currentUser.full_name} (${currentUser.role})</div>
          </div>
        </div>

        <div class="inv-print-summary-bar">
          <div class="inv-stat-box">
            <span class="inv-stat-label">จำนวนรายการสินค้า</span>
            <span class="inv-stat-val">${items.length} รายการ</span>
          </div>
          <div class="inv-stat-box">
            <span class="inv-stat-label">จำนวนชิ้นรวมในคลัง</span>
            <span class="inv-stat-val">${totalQty.toLocaleString()} ชิ้น</span>
          </div>
          <div class="inv-stat-box">
            <span class="inv-stat-label">มูลค่าสินค้าตามราคาทุน</span>
            <span class="inv-stat-val" style="color:#b45309;">${ReceiptEngine.formatMoney(totalCostVal)}</span>
          </div>
          <div class="inv-stat-box">
            <span class="inv-stat-label">มูลค่าสินค้าตามราคาขาย</span>
            <span class="inv-stat-val" style="color:#15803d;">${ReceiptEngine.formatMoney(totalRetailVal)}</span>
          </div>
        </div>

        <table class="inv-audit-table">
          <thead>
            <tr>
              <th style="width:30px;" class="text-center">#</th>
              <th style="width:95px;" class="text-center">บาร์โค้ด</th>
              <th style="width:85px;">SKU</th>
              <th>ชื่อสินค้า / รายการอะไหล่</th>
              <th style="width:110px;">หมวดหมู่</th>
              <th style="width:75px;" class="text-right">ราคาทุน</th>
              <th style="width:75px;" class="text-right">ราคาขาย</th>
              <th style="width:65px;" class="text-center">ในระบบ</th>
              ${includeCountBox ? `
                <th style="width:65px;" class="text-center">นับจริง</th>
                <th style="width:65px;" class="text-center">ผลต่าง (+/-)</th>
              ` : ''}
              <th style="width:60px;" class="text-center">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>

        <div class="inv-signatures-row">
          <div>
            <div class="sig-line">..............................................................................................</div>
            <div class="sig-title">( ผู้ตรวจนับสต๊อกสินค้า )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
          <div>
            <div class="sig-line">..............................................................................................</div>
            <div class="sig-title">( ผู้จัดการคลังสินค้า / ผู้ตรวจสอบ )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('printable-inventory-sheet').innerHTML = html;
  },

  // -------------------------------------------------------------------------
  // Barcode Label Sticker Printing
  // -------------------------------------------------------------------------
  openBarcodeModal() {
    if (this.barcodePrintItems.length === 0 && this.products.length > 0) {
      this.barcodePrintItems = this.products.slice(0, 4).map(p => ({ ...p, label_count: 3 }));
    }
    this.renderBarcodeSheet();
    document.getElementById('modal-barcode-labels').style.display = 'flex';
  },

  quickPrintBarcode(productId) {
    const prod = this.products.find(p => p.product_id === Number(productId));
    if (!prod) return;
    this.barcodePrintItems = [{ ...prod, label_count: 6 }];
    this.openBarcodeModal();
  },

  addBarcodeItem() {
    const prodId = document.getElementById('barcode-product-select').value;
    const copies = Number(document.getElementById('barcode-label-copies').value) || 1;
    const prod = this.products.find(p => p.product_id === Number(prodId));

    if (!prod) return;
    this.barcodePrintItems.push({ ...prod, label_count: copies });
    this.renderBarcodeSheet();
  },

  renderBarcodeSheet() {
    const settings = window.POS ? window.POS.settings : {};
    const html = ReceiptEngine.renderBarcodeLabelsHTML(this.barcodePrintItems, settings);
    document.getElementById('printable-barcode-sheet').innerHTML = html;
  }
};

window.Inventory = Inventory;
