/**
 * POS Checkout & Job Billing Engine
 * Ultra-Responsive, Beautiful, Accurate Financial Calculations & Linked Repair Invoicing
 */

const POS = {
  cart: [],
  linkedJob: null,
  activeCategory: 'all',
  searchQuery: '',
  allProducts: [],
  settings: {},
  calculatedSubtotal: 0,
  calculatedDiscount: 0,
  calculatedVatAmount: 0,
  calculatedTotal: 0,
  calculatedVatType: 'inclusive',
  calculatedVatRate: 7,
  activePaymentMethod: 'cash',
  lastCompletedOrder: null,

  init() {
    this.bindEvents();
    this.loadCatalog();
    this.loadSettings();
    this.loadUnbilledJobs();
  },

  async loadSettings() {
    try {
      const res = await API.getSettings();
      this.settings = res.settings || {};
      this.calculateCart();
    } catch (err) {
      console.error('Failed to load settings in POS:', err);
    }
  },

  async loadCatalog() {
    try {
      const res = await API.getProducts();
      this.allProducts = res.products || [];
      this.renderProducts();
    } catch (err) {
      console.error('Failed to load products for POS:', err);
    }
  },

  bindEvents() {
    // Mode toggles (Retail vs Repair Job Billing)
    document.getElementById('btn-mode-retail')?.addEventListener('click', () => {
      this.setMode('retail');
    });

    document.getElementById('btn-mode-repair')?.addEventListener('click', () => {
      this.setMode('repair');
    });

    document.getElementById('btn-refresh-unbilled-jobs')?.addEventListener('click', () => {
      this.loadUnbilledJobs();
    });

    // Barcode & Search input
    const searchInput = document.getElementById('pos-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.renderProducts();
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleBarcodeScan(this.searchQuery.trim());
        }
      });
    }

    // Category pills
    document.getElementById('pos-category-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-btn');
      if (!btn) return;
      document.querySelectorAll('#pos-category-pills .pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      this.activeCategory = btn.dataset.category || 'all';
      this.renderProducts();
    });

    // Cart clear & unlink
    document.getElementById('btn-clear-cart')?.addEventListener('click', () => {
      if (this.cart.length > 0 && confirm('คุณต้องการล้างรายการสินค้าในบิลทั้งหมดหรือไม่?')) {
        this.clearCart();
      }
    });

    document.getElementById('btn-unlink-job')?.addEventListener('click', () => {
      this.unlinkJob();
    });

    // Discount changes
    document.getElementById('cart-discount-input')?.addEventListener('input', () => {
      this.calculateCart();
    });
    document.getElementById('cart-discount-type')?.addEventListener('change', () => {
      this.calculateCart();
    });

    // Open Payment Modal
    document.getElementById('btn-open-payment')?.addEventListener('click', () => {
      this.openPaymentModal();
    });

    // Payment method tabs
    document.querySelectorAll('#payment-method-tabs .pay-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const method = e.currentTarget.dataset.method;
        this.switchPaymentMethod(method);
      });
    });

    // Cash input & Quick buttons
    const cashInput = document.getElementById('pay-cash-received');
    if (cashInput) {
      cashInput.addEventListener('input', () => {
        this.calculateChange();
      });
    }

    document.querySelectorAll('.quick-cash-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const val = e.currentTarget.dataset.val;
        const total = this.calculatedTotal || 0;
        if (val === 'exact') {
          if (cashInput) cashInput.value = Math.ceil(total);
        } else {
          const addVal = Number(val);
          if (cashInput) cashInput.value = (Number(cashInput.value) || 0) + addVal;
        }
        this.calculateChange();
      });
    });

    // Confirm Payment
    document.getElementById('btn-confirm-payment')?.addEventListener('click', () => {
      this.processCheckout();
    });

    // Close Payment Modal
    document.getElementById('btn-close-payment')?.addEventListener('click', () => {
      document.getElementById('modal-payment').style.display = 'none';
    });
    document.getElementById('btn-cancel-payment')?.addEventListener('click', () => {
      document.getElementById('modal-payment').style.display = 'none';
    });

    // Receipt Close & Print
    document.getElementById('btn-close-receipt')?.addEventListener('click', () => {
      document.getElementById('modal-receipt').style.display = 'none';
    });
    document.getElementById('btn-close-receipt-footer')?.addEventListener('click', () => {
      document.getElementById('modal-receipt').style.display = 'none';
    });
    document.getElementById('btn-print-receipt-action')?.addEventListener('click', () => {
      window.print();
    });

    // Receipt Size Switcher Buttons (A5 / 80mm / 58mm)
    document.querySelectorAll('#receipt-size-picker .btn-size-toggle').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const size = e.currentTarget.dataset.size;
        document.querySelectorAll('#receipt-size-picker .btn-size-toggle').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        if (POS.lastCompletedOrder) {
          POS.renderReceiptPreview(POS.lastCompletedOrder, size);
        }
      });
    });
  },

  setMode(mode) {
    const retailBtn = document.getElementById('btn-mode-retail');
    const repairBtn = document.getElementById('btn-mode-repair');
    const selectorPanel = document.getElementById('repair-job-selector-panel');

    if (mode === 'retail') {
      retailBtn?.classList.add('active');
      repairBtn?.classList.remove('active');
      if (selectorPanel) selectorPanel.style.display = 'none';
    } else {
      retailBtn?.classList.remove('active');
      repairBtn?.classList.add('active');
      if (selectorPanel) selectorPanel.style.display = 'block';
      this.loadUnbilledJobs();
    }
  },

  async loadUnbilledJobs() {
    try {
      const res = await API.getJobOrders({ unbilled_only: 'true' });
      const jobs = res.jobs || res.job_orders || [];
      const badge = document.getElementById('ready-jobs-badge');
      if (badge) badge.textContent = jobs.length;

      const container = document.getElementById('unbilled-jobs-grid');
      if (!container) return;

      if (jobs.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1/-1; padding: 16px; text-align: center; color: #64748b; font-size: 13px;">
            ไม่มีงานซ่อมที่รอคิดเงินในขณะนี้
          </div>
        `;
        return;
      }

      container.innerHTML = jobs.map(j => {
        const isCar = j.job_type === 'car';
        const dev = j.device_info || {};
        const devTitle = isCar ? `${dev.brand_model || ''} (${dev.license_plate || '-'})` : `${dev.appliance_type || ''} ${dev.brand_model || ''}`;
        const isSelected = this.linkedJob && this.linkedJob.job_id === j.job_id;

        return `
          <div class="unbilled-job-chip ${isSelected ? 'selected' : ''}" onclick="POS.selectJobForBilling(${j.job_id})">
            <div class="chip-header">
              <span class="job-no">${j.job_no}</span>
              <span class="badge ${j.status === 'completed' ? 'badge-success' : 'badge-warning'}">
                ${j.status === 'completed' ? 'ซ่อมเสร็จ' : 'กำลังซ่อม'}
              </span>
            </div>
            <div class="device">${devTitle}</div>
            <div style="font-size: 11.5px; color: #64748b; margin-top:2px;">ลูกค้า: <b>${j.customer_name || 'ลูกค้าทั่วไป'}</b></div>
            <div class="chip-header" style="margin-top: 6px;">
              <span class="cost-line">รวม: ${ReceiptEngine.formatMoney(j.calculated_total || j.estimated_cost || 0)}</span>
              <span style="font-size: 11px; color: #2563eb; font-weight: 600;">+ เลือกคิดเงิน</span>
            </div>
          </div>
        `;
      }).join('');
    } catch (err) {
      console.error('Failed to load unbilled jobs:', err);
    }
  },

  async selectJobForBilling(jobId) {
    try {
      const res = await API.getJobOrder(jobId);
      const job = res.job || res.job_order;
      if (!job) return;

      if (window.SoundEngine) SoundEngine.playScanBeep();
      this.linkedJob = job;

      // Update Linked Job Banner
      const banner = document.getElementById('cart-linked-job-banner');
      const isCar = job.job_type === 'car';
      const dev = job.device_info || {};
      const devTitle = isCar ? `${dev.brand_model || ''} (${dev.license_plate || '-'})` : `${dev.appliance_type || ''} ${dev.brand_model || ''}`;

      const noEl = document.getElementById('cart-linked-job-no');
      const metaEl = document.getElementById('cart-linked-job-meta');
      if (noEl) noEl.textContent = job.job_no;
      if (metaEl) metaEl.textContent = `${job.customer_name || 'ลูกค้าทั่วไป'} | ${devTitle} | ช่าง: ${job.technician_name || '-'}`;
      if (banner) banner.style.display = 'flex';

      // Clear existing cart items and load job items + labor fee
      this.cart = [];

      // 1. Add labor fee if > 0
      if (job.labor_cost > 0) {
        this.cart.push({
          product_id: null,
          job_id: job.job_id,
          name: `ค่าแรงและบริการตรวจซ่อม (${job.job_no})`,
          item_type: 'labor',
          unit_price: Number(job.labor_cost),
          quantity: 1,
          cost_price: 0
        });
      }

      // 2. Add requisitioned parts
      (job.items || []).forEach(it => {
        this.cart.push({
          product_id: it.product_id,
          job_id: job.job_id,
          name: it.item_name,
          item_type: 'part',
          unit_price: Number(it.unit_price),
          quantity: Number(it.quantity) || 1,
          cost_price: Number(it.cost_price) || 0
        });
      });

      this.renderCart();
      this.loadUnbilledJobs();
    } catch (err) {
      alert('ไม่สามารถดึงข้อมูลใบสั่งซ่อมได้: ' + err.message);
    }
  },

  unlinkJob() {
    this.linkedJob = null;
    const banner = document.getElementById('cart-linked-job-banner');
    if (banner) banner.style.display = 'none';
    this.clearCart();
    this.loadUnbilledJobs();
  },

  handleBarcodeScan(code) {
    if (!code) return;
    const match = this.allProducts.find(p => p.barcode === code || (p.sku && p.sku.toLowerCase() === code.toLowerCase()));
    if (match) {
      this.addToCart(match);
      const inp = document.getElementById('pos-search-input');
      if (inp) inp.value = '';
      this.searchQuery = '';
      this.renderProducts();
    } else {
      if (window.SoundEngine) SoundEngine.playErrorSound();
      alert(`ไม่พบสินค้าที่มีบาร์โค้ดหรือรหัส: ${code}`);
    }
  },

  renderProducts() {
    const grid = document.getElementById('pos-product-grid');
    if (!grid) return;

    let prods = [...this.allProducts];

    if (this.activeCategory !== 'all') {
      prods = prods.filter(p => p.category === this.activeCategory);
    }

    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase().trim();
      prods = prods.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q))
      );
    }

    if (prods.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; padding: 40px 20px; text-align: center; color: #64748b;">
          <div style="font-size: 36px; margin-bottom: 8px;">🔍</div>
          <div style="font-size: 15px; font-weight: 500;">ไม่พบสินค้าที่ตรงกับคำค้นหา</div>
          <small style="color:#94a3b8;">ลองเปลี่ยนคำค้นหา หรือเลือกหมวดหมู่อื่น</small>
        </div>
      `;
      return;
    }

    grid.innerHTML = prods.map(p => {
      const isLow = p.stock_quantity <= p.min_stock_alert;
      const isOut = p.stock_quantity <= 0;

      return `
        <div class="product-card" onclick="POS.addToCartById(${p.product_id})">
          <div class="card-cat-badge">${(p.category || '').replace('หมวด', '')}</div>
          <div class="prod-title" title="${p.name}">${p.name}</div>
          <div class="prod-footer">
            <div class="prod-price">${ReceiptEngine.formatMoney(p.selling_price)}</div>
            <div class="prod-stock ${isLow ? 'stock-alert' : ''}">
              ${isOut ? '❌ หมด' : `คงเหลือ: ${p.stock_quantity} ${p.unit || 'ชิ้น'}`}
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  addToCartById(productId) {
    const prod = this.allProducts.find(p => p.product_id === Number(productId));
    if (prod) this.addToCart(prod);
  },

  addToCart(product) {
    if (window.SoundEngine) SoundEngine.playScanBeep();
    const existingIndex = this.cart.findIndex(it => it.product_id === product.product_id && !it.job_id);

    if (existingIndex > -1) {
      this.cart[existingIndex].quantity += 1;
    } else {
      this.cart.push({
        product_id: product.product_id,
        job_id: null,
        name: product.name,
        item_type: product.is_repair_part ? 'part' : 'retail',
        unit_price: Number(product.selling_price),
        quantity: 1,
        cost_price: Number(product.cost_price || 0)
      });
    }

    this.renderCart();
  },

  updateQuantity(index, delta) {
    if (!this.cart[index]) return;
    const newQty = this.cart[index].quantity + delta;
    if (newQty <= 0) {
      this.cart.splice(index, 1);
    } else {
      this.cart[index].quantity = newQty;
    }
    this.renderCart();
  },

  setQuantity(index, qty) {
    if (!this.cart[index]) return;
    const q = parseInt(qty, 10);
    if (isNaN(q) || q <= 0) {
      this.cart.splice(index, 1);
    } else {
      this.cart[index].quantity = q;
    }
    this.renderCart();
  },

  removeItem(index) {
    this.cart.splice(index, 1);
    this.renderCart();
  },

  clearCart() {
    this.cart = [];
    this.linkedJob = null;
    const banner = document.getElementById('cart-linked-job-banner');
    if (banner) banner.style.display = 'none';
    const discInput = document.getElementById('cart-discount-input');
    if (discInput) discInput.value = 0;
    this.renderCart();
  },

  renderCart() {
    const container = document.getElementById('cart-items-container');
    const countBadge = document.getElementById('cart-item-count');
    const checkoutBtn = document.getElementById('btn-open-payment');

    if (!container) return;

    const totalCount = this.cart.reduce((sum, it) => sum + it.quantity, 0);
    if (countBadge) countBadge.textContent = `${totalCount} รายการ`;

    if (this.cart.length === 0) {
      container.innerHTML = `
        <div class="empty-cart-state">
          <div class="empty-icon">🛒</div>
          <p>ยังไม่มีรายการสินค้า</p>
          <small>สแกนบาร์โค้ด, สแกนกล้อง หรือคลิกเลือกสินค้าจากรายการ</small>
        </div>
      `;
      if (checkoutBtn) checkoutBtn.disabled = true;
      this.calculateCart();
      return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;
    container.innerHTML = this.cart.map((it, idx) => `
      <div class="cart-item-row">
        <div class="cart-item-info">
          <div class="cart-item-name">${it.name}</div>
          <div class="cart-item-unit-price">${ReceiptEngine.formatMoney(it.unit_price)} / หน่วย</div>
        </div>

        <div class="qty-control-group">
          <button type="button" class="qty-btn" onclick="POS.updateQuantity(${idx}, -1)">-</button>
          <input type="number" class="qty-input" value="${it.quantity}" min="1" onchange="POS.setQuantity(${idx}, this.value)">
          <button type="button" class="qty-btn" onclick="POS.updateQuantity(${idx}, 1)">+</button>
        </div>

        <div class="cart-item-subtotal">
          ${ReceiptEngine.formatMoney(it.unit_price * it.quantity)}
        </div>

        <button type="button" class="btn-remove-item" onclick="POS.removeItem(${idx})" title="ลบรายการ">✕</button>
      </div>
    `).join('');

    this.calculateCart();
  },

  calculateCart() {
    const subtotal = this.cart.reduce((sum, it) => sum + (it.unit_price * it.quantity), 0);
    const subtotalEl = document.getElementById('cart-subtotal');
    if (subtotalEl) subtotalEl.textContent = ReceiptEngine.formatMoney(subtotal);

    // Calculate Discount
    const discountInput = document.getElementById('cart-discount-input');
    const discountTypeEl = document.getElementById('cart-discount-type');
    const discountVal = discountInput ? (Number(discountInput.value) || 0) : 0;
    const discountType = discountTypeEl ? discountTypeEl.value : 'amount';
    let discountAmount = 0;

    if (discountType === 'percent') {
      discountAmount = (subtotal * discountVal) / 100;
    } else {
      discountAmount = discountVal;
    }
    discountAmount = Math.min(subtotal, Math.max(0, discountAmount));

    const discAmtEl = document.getElementById('cart-discount-amount');
    if (discAmtEl) discAmtEl.textContent = `-${ReceiptEngine.formatMoney(discountAmount)}`;

    const afterDiscount = Math.max(0, subtotal - discountAmount);

    // Calculate VAT based on settings
    const vatRate = Number(this.settings.vat_rate?.value) || 7;
    const vatType = this.settings.vat_type?.value || 'inclusive'; // inclusive, exclusive, non_vat
    let vatAmount = 0;
    let grandTotal = afterDiscount;

    const vatLabel = document.getElementById('cart-vat-label');
    if (vatType === 'inclusive') {
      vatAmount = (afterDiscount * vatRate) / (100 + vatRate);
      grandTotal = afterDiscount;
      if (vatLabel) vatLabel.textContent = `ภาษีมูลค่าเพิ่ม (VAT ${vatRate}% รวมใน)`;
    } else if (vatType === 'exclusive') {
      vatAmount = (afterDiscount * vatRate) / 100;
      grandTotal = afterDiscount + vatAmount;
      if (vatLabel) vatLabel.textContent = `ภาษีมูลค่าเพิ่ม (VAT ${vatRate}% แยกนอก)`;
    } else {
      vatAmount = 0;
      grandTotal = afterDiscount;
      if (vatLabel) vatLabel.textContent = `ยกเว้นภาษีมูลค่าเพิ่ม (Non-VAT)`;
    }

    const vatAmtEl = document.getElementById('cart-vat-amount');
    if (vatAmtEl) vatAmtEl.textContent = ReceiptEngine.formatMoney(vatAmount);

    const grandTotalEl = document.getElementById('cart-grand-total');
    if (grandTotalEl) grandTotalEl.textContent = ReceiptEngine.formatMoney(grandTotal);

    const checkoutBtnAmt = document.getElementById('btn-checkout-amount');
    if (checkoutBtnAmt) checkoutBtnAmt.textContent = ReceiptEngine.formatMoney(grandTotal);

    this.calculatedSubtotal = subtotal;
    this.calculatedDiscount = discountAmount;
    this.calculatedVatAmount = vatAmount;
    this.calculatedTotal = grandTotal;
    this.calculatedVatType = vatType;
    this.calculatedVatRate = vatRate;
  },

  openPaymentModal() {
    if (this.cart.length === 0) return;

    // Check discount threshold vs cashier permission
    const discountVal = Number(document.getElementById('cart-discount-input')?.value) || 0;
    const discountType = document.getElementById('cart-discount-type')?.value || 'amount';
    const discountPercent = discountType === 'percent'
      ? discountVal
      : (this.calculatedSubtotal > 0 ? (discountVal / this.calculatedSubtotal) * 100 : 0);

    const maxAllowedDiscount = Number(this.settings.max_discount_percent_cashier?.value) || 10;
    const currentUser = App.getCurrentUser();

    if (currentUser.role === 'Cashier' && discountPercent > maxAllowedDiscount) {
      App.requestManagerPin(`อนุมัติส่วนลดพิเศษ ${discountPercent.toFixed(1)}% (เกินเพดานแคชเชียร์ ${maxAllowedDiscount}%)`, () => {
        this.showPaymentModal();
      });
      return;
    }

    this.showPaymentModal();
  },

  showPaymentModal() {
    const modal = document.getElementById('modal-payment');
    const grandDisplay = document.getElementById('pay-modal-grand-total');
    const cashInput = document.getElementById('pay-cash-received');

    if (grandDisplay) grandDisplay.textContent = ReceiptEngine.formatMoney(this.calculatedTotal);
    if (cashInput) cashInput.value = Math.ceil(this.calculatedTotal);
    this.calculateChange();

    this.switchPaymentMethod('cash');
    if (modal) modal.style.display = 'flex';
  },

  switchPaymentMethod(method) {
    this.activePaymentMethod = method;
    document.querySelectorAll('#payment-method-tabs .pay-tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.method === method);
    });

    const cashPanel = document.getElementById('panel-pay-cash');
    const ppPanel = document.getElementById('panel-pay-promptpay');
    const ccPanel = document.getElementById('panel-pay-credit_card');
    const tfPanel = document.getElementById('panel-pay-transfer');

    if (cashPanel) cashPanel.style.display = method === 'cash' ? 'block' : 'none';
    if (ppPanel) ppPanel.style.display = method === 'promptpay' ? 'block' : 'none';
    if (ccPanel) ccPanel.style.display = method === 'credit_card' ? 'block' : 'none';
    if (tfPanel) tfPanel.style.display = method === 'transfer' ? 'block' : 'none';

    if (method === 'promptpay') {
      this.renderPromptPayQR();
    }
  },

  calculateChange() {
    const received = Number(document.getElementById('pay-cash-received')?.value) || 0;
    const total = this.calculatedTotal || 0;
    const change = Math.max(0, received - total);
    const changeEl = document.getElementById('pay-cash-change');
    if (changeEl) changeEl.textContent = ReceiptEngine.formatMoney(change);
  },

  renderPromptPayQR() {
    const promptPayNumber = this.settings.promptpay_number?.value || '0981329124';
    const ppNumEl = document.getElementById('pp-account-number');
    const ppAmtEl = document.getElementById('pp-amount-text');

    if (ppNumEl) ppNumEl.textContent = promptPayNumber;
    if (ppAmtEl) ppAmtEl.textContent = ReceiptEngine.formatMoney(this.calculatedTotal);

    const box = document.getElementById('promptpay-qr-box') || document.getElementById('promptpay-qr-canvas-box');
    if (box && window.ReceiptEngine) {
      ReceiptEngine.renderPromptPayQR(box, promptPayNumber, this.calculatedTotal, 180);
    }
  },

  async processCheckout() {
    const method = this.activePaymentMethod || 'cash';
    const total = this.calculatedTotal;
    const cashInput = document.getElementById('pay-cash-received');
    const cashReceived = method === 'cash' ? (Number(cashInput?.value) || total) : total;

    if (method === 'cash' && cashReceived < total) {
      if (window.SoundEngine) SoundEngine.playErrorSound();
      alert('จำนวนเงินสดที่รับมาน้อยกว่ายอดชำระสุทธิ กรุณาตรวจสอบยอดเงิน');
      return;
    }

    const change = method === 'cash' ? Math.max(0, cashReceived - total) : 0;
    const currentUser = App.getCurrentUser();

    const orderPayload = {
      job_id: this.linkedJob ? this.linkedJob.job_id : null,
      customer_id: this.linkedJob ? this.linkedJob.customer_id : null,
      subtotal_amount: this.calculatedSubtotal,
      discount_amount: this.calculatedDiscount,
      vat_rate: this.calculatedVatRate,
      vat_amount: this.calculatedVatAmount,
      vat_type: this.calculatedVatType,
      total_amount: this.calculatedTotal,
      payment_method: method,
      cash_received: cashReceived,
      change_given: change,
      user_id: currentUser.user_id,
      items: this.cart
    };

    try {
      const res = await API.createOrder(orderPayload);
      const order = res.order;

      // Play Cash drawer sound & payment sound
      if (window.SoundEngine) {
        SoundEngine.playCashRegisterSound();
        if (this.settings.cash_drawer_auto_kick?.value === 'true' && method === 'cash') {
          setTimeout(() => SoundEngine.playDrawerKickSound(), 200);
        }
      }

      // Close Payment Modal
      const modalPayment = document.getElementById('modal-payment');
      if (modalPayment) modalPayment.style.display = 'none';

      // Refresh Inventory Catalog, Dashboard, and Repairs
      this.loadCatalog();
      if (window.Reports) Reports.loadDashboard();
      if (window.Repairs) Repairs.loadInitialData();

      // Render Receipt Modal
      const paperWidth = this.settings.printer_paper_width?.value || 'a5';
      this.lastCompletedOrder = order;
      this.renderReceiptPreview(order, paperWidth);
      const receiptModal = document.getElementById('modal-receipt');
      if (receiptModal) receiptModal.style.display = 'flex';

      // Auto print if enabled
      if (this.settings.printer_auto_print?.value === 'true') {
        setTimeout(() => window.print(), 400);
      }

      // Reset cart and linked job
      this.clearCart();
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการบันทึกการขาย: ' + err.message);
    }
  },

  renderReceiptPreview(order, paperWidth = 'a5') {
    this.lastCompletedOrder = order;
    document.querySelectorAll('#receipt-size-picker .btn-size-toggle').forEach(b => {
      b.classList.toggle('active', b.dataset.size === paperWidth);
    });

    const receiptHTML = ReceiptEngine.renderThermalReceiptHTML(order, this.settings, paperWidth);
    const receiptContainer = document.getElementById('printable-thermal-receipt');
    if (receiptContainer) receiptContainer.innerHTML = receiptHTML;
  }
};

window.POS = POS;
