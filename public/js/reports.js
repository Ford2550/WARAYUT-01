/**
 * Reports, Analytics Dashboard & Monthly P&L Financial Statement Module
 */

const Reports = {
  metrics: {},
  orders: [],
  monthlyPnLData: null,

  init() {
    this.bindEvents();
    this.loadDashboard();
    this.loadOrders();
    this.loadMonthlyPnL();
  },

  bindEvents() {
    // Subtabs
    document.getElementById('subtab-rep-overview')?.addEventListener('click', () => {
      this.switchSubtab('overview');
    });
    document.getElementById('subtab-rep-monthly-pnl')?.addEventListener('click', () => {
      this.switchSubtab('monthly-pnl');
      this.loadMonthlyPnL();
    });

    // PnL Filter Button
    document.getElementById('btn-load-pnl')?.addEventListener('click', () => {
      this.loadMonthlyPnL();
    });

    // Print PnL Statement
    document.getElementById('btn-print-pnl-action')?.addEventListener('click', () => {
      this.openPrintPnLModal();
    });

    document.getElementById('btn-close-pnl-modal')?.addEventListener('click', () => {
      document.getElementById('modal-print-pnl').style.display = 'none';
    });
    document.getElementById('btn-cancel-pnl-modal')?.addEventListener('click', () => {
      document.getElementById('modal-print-pnl').style.display = 'none';
    });
    document.getElementById('btn-do-print-pnl')?.addEventListener('click', () => {
      window.print();
    });

    // Admin Edit Order Form
    document.getElementById('btn-close-admin-edit-order')?.addEventListener('click', () => {
      document.getElementById('modal-admin-edit-order').style.display = 'none';
    });
    document.getElementById('btn-cancel-admin-edit-order')?.addEventListener('click', () => {
      document.getElementById('modal-admin-edit-order').style.display = 'none';
    });
    document.getElementById('form-admin-edit-order')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveAdminEditOrder();
    });
  },

  switchSubtab(tab) {
    const isOverview = tab === 'overview';
    document.getElementById('subtab-rep-overview')?.classList.toggle('active', isOverview);
    document.getElementById('subtab-rep-monthly-pnl')?.classList.toggle('active', !isOverview);

    document.getElementById('panel-rep-overview').style.display = isOverview ? 'block' : 'none';
    document.getElementById('panel-rep-monthly-pnl').style.display = !isOverview ? 'block' : 'none';
  },

  async loadDashboard() {
    try {
      const res = await API.getDashboardMetrics();
      this.metrics = res.metrics || {};
      this.renderKPIs();
      this.renderTopProducts();
      this.renderTechPerformance();
    } catch (err) {
      console.error('Failed to load dashboard metrics:', err);
    }
  },

  async loadOrders() {
    try {
      const res = await API.getOrders();
      this.orders = res.orders || [];
      this.renderOrdersTable();
    } catch (err) {
      console.error('Failed to load order history:', err);
    }
  },

  renderKPIs() {
    const m = this.metrics;
    if (!m.today) return;

    document.getElementById('rep-today-sales').textContent = ReceiptEngine.formatMoney(m.today.total_sales);
    document.getElementById('rep-today-retail').textContent = ReceiptEngine.formatMoney(m.today.retail_sales);
    document.getElementById('rep-today-repair').textContent = ReceiptEngine.formatMoney(m.today.repair_sales);
    document.getElementById('rep-today-profit').textContent = ReceiptEngine.formatMoney(m.today.gross_profit);
    document.getElementById('rep-active-jobs').textContent = `${m.active_jobs_count} งาน`;
    document.getElementById('rep-closed-jobs').textContent = m.today.completed_jobs;
    document.getElementById('rep-month-sales').textContent = ReceiptEngine.formatMoney(m.month.total_sales);
    document.getElementById('rep-month-orders').textContent = m.month.order_count;
  },

  renderTopProducts() {
    const tbody = document.getElementById('rep-top-products-body');
    const items = this.metrics.top_selling_products || [];

    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="text-center text-muted" style="padding: 20px;">ยังไม่มีข้อมูลยอดขาย</td></tr>`;
      return;
    }

    tbody.innerHTML = items.map(it => `
      <tr>
        <td>
          <b>${it.name}</b>
          <small class="badge" style="display:inline-block; margin-left:4px;">${it.category === 'part' ? 'อะไหล่' : 'สินค้า'}</small>
        </td>
        <td class="text-center font-bold">${it.total_qty}</td>
        <td class="text-right text-primary font-bold">${ReceiptEngine.formatMoney(it.total_revenue)}</td>
      </tr>
    `).join('');
  },

  renderTechPerformance() {
    const container = document.getElementById('rep-tech-perf-container');
    const techs = this.metrics.technician_performance || [];

    if (techs.length === 0) {
      container.innerHTML = `<p class="text-muted text-center" style="padding: 20px;">ยังไม่มีข้อมูลสถิติช่าง</p>`;
      return;
    }

    container.innerHTML = techs.map(t => `
      <div class="tech-card">
        <div class="tech-avatar">👨‍🔧</div>
        <div class="tech-info">
          <div class="tech-name">${t.name}</div>
          <div class="tech-specialty">${t.specialty || 'ช่างประจำศูนย์'}</div>
        </div>
        <div class="tech-stats">
          <div class="tech-stat-val text-primary">${ReceiptEngine.formatMoney(t.labor_revenue)}</div>
          <div class="tech-stat-label">ปิด ${t.closed_jobs} งาน (กำลังทำ ${t.in_progress_jobs})</div>
        </div>
      </div>
    `).join('');
  },

  renderOrdersTable() {
    const tbody = document.getElementById('rep-orders-table-body');
    document.getElementById('rep-orders-count').textContent = `${this.orders.length} บิล`;

    if (this.orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding: 30px;">ยังไม่มีประวัติการขาย</td></tr>`;
      return;
    }

    const currentUser = App.getCurrentUser();
    const isAdmin = currentUser && currentUser.role === 'Admin';

    tbody.innerHTML = this.orders.map(o => {
      const isVoid = o.status === 'voided';
      const isRepair = Boolean(o.job_id);

      return `
        <tr class="${isVoid ? 'row-voided' : ''}">
          <td>
            <strong style="color: #0f172a;">${o.receipt_no}</strong>
            ${isRepair ? `<small class="badge badge-primary" style="display:block; margin-top:2px;">JOB-${o.job_id}</small>` : ''}
          </td>
          <td>${new Date(o.created_at).toLocaleString('th-TH')}</td>
          <td><span class="badge">${isRepair ? '🔧 งานซ่อม' : '🛒 ขายหน้าร้าน'}</span></td>
          <td>${o.customer_name || 'ลูกค้าทั่วไป'}</td>
          <td>${o.payment_method === 'cash' ? '💵 เงินสด' : (o.payment_method === 'promptpay' ? '📱 พร้อมเพย์' : '💳 บัตรเครดิต')}</td>
          <td class="text-right font-bold ${isVoid ? 'text-muted' : 'text-primary'}" style="font-size: 14px;">
            ${ReceiptEngine.formatMoney(o.total_amount)}
          </td>
          <td class="text-center">
            ${isVoid ?
              `<span class="badge badge-danger" title="${o.void_reason || ''}">🚫 ยกเลิกแล้ว</span>` :
              `<span class="badge badge-success">✅ สำเร็จ</span>`
            }
          </td>
          <td class="text-center">
            <div style="display:flex; justify-content:center; gap:4px;">
              <button class="btn-outline btn-xs" onclick="Reports.reprintOrder(${o.order_id})" title="ดู/พิมพ์ใบเสร็จ">
                🖨️ พิมพ์
              </button>
              ${isAdmin && !isVoid ? `
                <button class="btn-secondary btn-xs" onclick="Reports.openAdminEditOrderModal(${o.order_id})" title="แก้ไขบิล (สิทธิ์ Admin)">
                  ✏️
                </button>
              ` : ''}
              ${!isVoid ? `
                <button class="btn-text-danger btn-xs" onclick="Reports.promptVoidOrder(${o.order_id})" title="ยกเลิกบิลคืนสต๊อก">
                  🚫
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async reprintOrder(orderId) {
    try {
      const res = await API.getOrder(orderId);
      const order = res.order;
      const settings = window.POS ? window.POS.settings : {};
      const paperWidth = settings.printer_paper_width?.value || 'a5';

      if (window.POS && POS.renderReceiptPreview) {
        POS.renderReceiptPreview(order, paperWidth);
      } else {
        const html = ReceiptEngine.renderThermalReceiptHTML(order, settings, paperWidth);
        document.getElementById('printable-thermal-receipt').innerHTML = html;
      }
      document.getElementById('modal-receipt').style.display = 'flex';
    } catch (err) {
      alert('ไม่สามารถเปิดใบเสร็จได้: ' + err.message);
    }
  },

  promptVoidOrder(orderId) {
    App.requestManagerPin('ยกเลิกบิลขายและคืนสต๊อกสินค้าทั้งหมด (Void Bill)', async () => {
      const reason = prompt('กรุณาระบุเหตุผลในการยกเลิกบิล:', 'ลูกค้าขอยกเลิก / เปลี่ยนใจ');
      if (!reason) return;

      const pin = document.getElementById('manager-pin-input').value || '1234';
      try {
        await API.voidOrder(orderId, pin, reason);
        SoundEngine.playScanBeep();
        alert('ยกเลิกบิลและคืนสต๊อกสินค้าเรียบร้อยแล้ว');
        await this.loadDashboard();
        await this.loadOrders();
        await this.loadMonthlyPnL();
        if (window.Inventory) Inventory.loadProducts();
        if (window.POS) POS.loadCatalog();
      } catch (err) {
        alert('ยกเลิกบิลไม่สำเร็จ: ' + err.message);
      }
    });
  },

  // -------------------------------------------------------------------------
  // Monthly P&L Financial Statement Engine
  // -------------------------------------------------------------------------
  async loadMonthlyPnL() {
    const month = document.getElementById('pnl-select-month')?.value || (new Date().getMonth() + 1);
    const year = document.getElementById('pnl-select-year')?.value || new Date().getFullYear();

    try {
      const res = await API.getMonthlyPnL(year, month);
      this.monthlyPnLData = res.pnl;
      this.renderMonthlyPnLView();
    } catch (err) {
      console.error('Failed to load monthly P&L:', err);
    }
  },

  renderMonthlyPnLView() {
    const pnl = this.monthlyPnLData;
    if (!pnl) return;

    document.getElementById('pnl-total-revenue').textContent = ReceiptEngine.formatMoney(pnl.revenue.total);
    document.getElementById('pnl-total-cogs').textContent = ReceiptEngine.formatMoney(pnl.cost_of_goods_sold);
    document.getElementById('pnl-total-expenses').textContent = ReceiptEngine.formatMoney(pnl.operating_expenses);
    document.getElementById('pnl-net-profit').textContent = ReceiptEngine.formatMoney(pnl.net_profit);
    document.getElementById('pnl-net-margin').textContent = `อัตรากำไรสุทธิ ${pnl.net_margin_percent}%`;

    const tbody = document.getElementById('pnl-daily-table-body');
    const daily = pnl.daily_breakdown || [];

    if (daily.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">ยังไม่มีข้อมูลการขายในเดือนนี้</td></tr>`;
      return;
    }

    tbody.innerHTML = daily.map(d => `
      <tr>
        <td><b>${d.date}</b></td>
        <td class="text-center">${d.order_count} บิล</td>
        <td class="text-right font-bold" style="color:#2563eb;">${ReceiptEngine.formatMoney(d.sales_revenue)}</td>
        <td class="text-right" style="color:#eab308;">${ReceiptEngine.formatMoney(d.cogs)}</td>
        <td class="text-right" style="color:#10b981;">${ReceiptEngine.formatMoney(d.gross_profit)}</td>
        <td class="text-right" style="color:#ef4444;">${ReceiptEngine.formatMoney(d.expenses)}</td>
        <td class="text-right font-bold" style="color:${d.net_profit >= 0 ? '#15803d' : '#dc2626'}; font-size:13.5px;">
          ${ReceiptEngine.formatMoney(d.net_profit)}
        </td>
      </tr>
    `).join('');
  },

  openPrintPnLModal() {
    const pnl = this.monthlyPnLData;
    if (!pnl) return;

    const settings = window.POS ? window.POS.settings : {};
    const storeName = settings.store_name?.value || 'DDservice';
    const branch = settings.store_branch?.value || 'สกลนคร 1';
    const address = settings.store_address?.value || '';
    const phone = settings.store_phone?.value || '';
    const taxId = settings.store_tax_id?.value || '';
    const logoUrl = settings.store_logo?.value || '';

    const currentUser = App.getCurrentUser();
    const monthsThai = ['', 'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const monthThaiName = monthsThai[pnl.month] || '';

    let rowsHTML = '';
    (pnl.daily_breakdown || []).forEach((d, idx) => {
      rowsHTML += `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td>${d.date}</td>
          <td class="text-center">${d.order_count}</td>
          <td class="text-right">${ReceiptEngine.formatMoney(d.sales_revenue)}</td>
          <td class="text-right">${ReceiptEngine.formatMoney(d.cogs)}</td>
          <td class="text-right">${ReceiptEngine.formatMoney(d.gross_profit)}</td>
          <td class="text-right">${ReceiptEngine.formatMoney(d.expenses)}</td>
          <td class="text-right font-bold" style="color:${d.net_profit >= 0 ? '#000' : '#dc2626'};">${ReceiptEngine.formatMoney(d.net_profit)}</td>
        </tr>
      `;
    });

    const html = `
      <div class="pnl-statement-sheet" id="printable-pnl-sheet">
        <div class="inv-print-header">
          <div>
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
              ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="max-height:48px; max-width:90px; object-fit:contain;">` : ''}
              <div>
                <div class="inv-print-title">${storeName}</div>
                <div style="font-size:11px; color:#475569;">${branch} | ${address}</div>
              </div>
            </div>
            <div style="font-size:11px; color:#475569;">โทร. ${phone} ${taxId ? `| เลขผู้เสียภาษี: ${taxId}` : ''}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-family:var(--font-family-heading); font-size:16px; font-weight:700; color:#0f172a;">
              📊 รายงานงบสรุปรายได้ ต้นทุน และกำไรสุทธิประจำเดือน
            </div>
            <div style="font-size:11px; color:#475569; margin-top:2px;">MONTHLY PROFIT & LOSS FINANCIAL STATEMENT</div>
            <div style="font-size:13px; font-weight:bold; color:#1e40af; margin-top:4px;">
              ประจำเดือน: ${monthThaiName} ${pnl.year + 543} (${pnl.year})
            </div>
            <div style="font-size:10.5px; color:#64748b; margin-top:2px;">ผู้พิมพ์รายงาน: ${currentUser.full_name} (${currentUser.role})</div>
          </div>
        </div>

        <div class="inv-print-summary-bar">
          <div class="inv-stat-box">
            <span class="inv-stat-label">รายได้รวมทั้งหมด</span>
            <span class="inv-stat-val" style="color:#1e40af;">${ReceiptEngine.formatMoney(pnl.revenue.total)}</span>
          </div>
          <div class="inv-stat-box">
            <span class="inv-stat-label">ต้นทุนสินค้า/อะไหล่ (COGS)</span>
            <span class="inv-stat-val" style="color:#b45309;">${ReceiptEngine.formatMoney(pnl.cost_of_goods_sold)}</span>
          </div>
          <div class="inv-stat-box">
            <span class="inv-stat-label">ค่าใช้จ่ายเงินสดย่อย</span>
            <span class="inv-stat-val" style="color:#dc2626;">${ReceiptEngine.formatMoney(pnl.operating_expenses)}</span>
          </div>
          <div class="inv-stat-box">
            <span class="inv-stat-label">กำไรสุทธิ (Net Profit)</span>
            <span class="inv-stat-val" style="color:#15803d;">${ReceiptEngine.formatMoney(pnl.net_profit)} (${pnl.net_margin_percent}%)</span>
          </div>
        </div>

        <div style="margin-bottom:6px; font-size:11.5px; display:flex; justify-content:space-between;">
          <span>แยกรายได้: <b>ขายหน้าร้าน ${ReceiptEngine.formatMoney(pnl.revenue.retail)}</b> | <b>ค่าแรงซ่อม ${ReceiptEngine.formatMoney(pnl.revenue.labor)}</b> | <b>อะไหล่ซ่อม ${ReceiptEngine.formatMoney(pnl.revenue.parts)}</b></span>
          <span>จำนวนบิลรวม: <b>${pnl.total_orders} บิล</b></span>
        </div>

        <table class="inv-audit-table">
          <thead>
            <tr>
              <th style="width:36px;" class="text-center">ลำดับ</th>
              <th>วันที่</th>
              <th style="width:70px;" class="text-center">จำนวนบิล</th>
              <th style="width:110px;" class="text-right">รายได้รวม</th>
              <th style="width:100px;" class="text-right">ต้นทุนสินค้า</th>
              <th style="width:100px;" class="text-right">กำไรขั้นต้น</th>
              <th style="width:100px;" class="text-right">รายจ่ายเงินสด</th>
              <th style="width:110px;" class="text-right">กำไรสุทธิ</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>

        <div class="inv-signatures-row">
          <div>
            <div class="sig-line">..............................................................................................</div>
            <div class="sig-title">( ผู้จัดทำรายงานการเงิน / พนักงานบัญชี )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
          <div>
            <div class="sig-line">..............................................................................................</div>
            <div class="sig-title">( ผู้ตรวจสอบ / ผู้จัดการร้าน : วรายุทธ )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('printable-pnl-sheet').innerHTML = html;
    document.getElementById('modal-print-pnl').style.display = 'flex';
  },

  // -------------------------------------------------------------------------
  // Admin Order Edit
  // -------------------------------------------------------------------------
  openAdminEditOrderModal(orderId) {
    const order = this.orders.find(o => o.order_id === Number(orderId));
    if (!order) return;

    document.getElementById('admin-edit-order-id').value = order.order_id;
    document.getElementById('admin-order-edit-subtitle').textContent = `${order.receipt_no} | ${order.customer_name || 'ลูกค้าทั่วไป'}`;
    document.getElementById('admin-edit-order-method').value = order.payment_method;
    document.getElementById('admin-edit-order-discount').value = order.discount_amount || 0;
    document.getElementById('admin-edit-order-total').value = order.total_amount;
    document.getElementById('admin-edit-order-notes').value = order.notes || '';

    document.getElementById('modal-admin-edit-order').style.display = 'flex';
  },

  async saveAdminEditOrder() {
    const orderId = document.getElementById('admin-edit-order-id').value;
    const payload = {
      payment_method: document.getElementById('admin-edit-order-method').value,
      discount_amount: Number(document.getElementById('admin-edit-order-discount').value) || 0,
      total_amount: Number(document.getElementById('admin-edit-order-total').value) || 0,
      notes: document.getElementById('admin-edit-order-notes').value.trim()
    };

    try {
      await API.adminUpdateOrder(orderId, payload);
      SoundEngine.playScanBeep();
      document.getElementById('modal-admin-edit-order').style.display = 'none';
      alert('บันทึกการแก้ไขบิลสำเร็จ (สิทธิ์ Admin)');
      await this.loadOrders();
      await this.loadDashboard();
      await this.loadMonthlyPnL();
    } catch (err) {
      alert('แก้ไขบิลไม่สำเร็จ: ' + err.message);
    }
  }
};

window.Reports = Reports;
