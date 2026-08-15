/**
 * Customer Relationship Management (CRM) & Service History Module
 */

const CRM = {
  customers: [],
  selectedCustomer: null,
  searchQuery: '',

  init() {
    this.bindEvents();
    this.loadCustomers();
  },

  async loadCustomers() {
    try {
      const res = await API.getCustomers();
      this.customers = res.customers || [];
      const countEl = document.getElementById('crm-total-count');
      if (countEl) countEl.textContent = `${this.customers.length} คน`;
      this.renderCustomerList();
      if (this.customers.length > 0 && !this.selectedCustomer) {
        this.selectCustomer(this.customers[0].customer_id);
      }
    } catch (err) {
      console.error('Failed to load customers:', err);
    }
  },

  bindEvents() {
    // Search input
    document.getElementById('crm-search-input')?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.toLowerCase().trim();
      this.renderCustomerList();
    });

    // Add Customer Modal
    document.getElementById('btn-open-add-customer-modal')?.addEventListener('click', () => {
      this.openAddModal();
    });

    // Save Customer Form
    document.getElementById('form-customer')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveCustomer();
    });

    // Close Modal
    document.getElementById('btn-close-customer')?.addEventListener('click', () => {
      document.getElementById('modal-customer').style.display = 'none';
    });
    document.getElementById('btn-cancel-customer')?.addEventListener('click', () => {
      document.getElementById('modal-customer').style.display = 'none';
    });
  },

  renderCustomerList() {
    const container = document.getElementById('customer-list-container');
    if (!container) return;

    let list = [...this.customers];

    if (this.searchQuery) {
      const q = this.searchQuery;
      list = list.filter(c =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q)) ||
        (c.tax_id && c.tax_id.includes(q))
      );
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div style="padding: 30px 10px; text-align: center; color: #64748b;">
          ไม่พบข้อมูลลูกค้า
        </div>
      `;
      return;
    }

    container.innerHTML = list.map(c => {
      const isSelected = this.selectedCustomer && this.selectedCustomer.customer_id === c.customer_id;
      return `
        <div class="customer-item-card ${isSelected ? 'active' : ''}" onclick="CRM.selectCustomer(${c.customer_id})">
          <div style="display: flex; justify-content: space-between; align-items: baseline;">
            <strong style="color: #0f172a; font-size: 14px;">${c.name}</strong>
            <small style="color: #64748b;">${c.phone || '-'}</small>
          </div>
          ${c.notes ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">🏷️ ${c.notes}</div>` : ''}
        </div>
      `;
    }).join('');
  },

  async selectCustomer(customerId) {
    try {
      const res = await API.getCustomer(customerId);
      this.selectedCustomer = res.customer;
      this.renderCustomerList();
      this.renderCustomerDetail();
    } catch (err) {
      console.error('Failed to load customer details:', err);
    }
  },

  renderCustomerDetail() {
    const detailPanel = document.getElementById('crm-detail-panel');
    if (!detailPanel) return;

    const c = this.selectedCustomer;
    if (!c) {
      detailPanel.innerHTML = `
        <div class="empty-state-card">
          <div class="empty-icon">👥</div>
          <p>เลือกรายชื่อลูกค้าเพื่อดูประวัติการซ่อมบำรุงและยอดซื้อสะสม</p>
        </div>
      `;
      return;
    }

    const jobs = c.job_orders || [];
    const totalSpent = (c.orders || []).reduce((sum, o) => sum + (o.status !== 'voided' ? o.total_amount : 0), 0);

    const jobsTimelineHTML = jobs.length === 0
      ? `<p class="text-muted" style="font-size: 13px;">ยังไม่มีประวัติการส่งซ่อม</p>`
      : jobs.map(j => {
          const isCar = j.job_type === 'car';
          const dev = j.device_info || {};
          const devTitle = isCar ? `${dev.brand_model || ''} (${dev.license_plate || '-'})` : `${dev.appliance_type || ''} ${dev.brand_model || ''}`;

          return `
            <div class="timeline-item">
              <div class="timeline-badge">🚗</div>
              <div class="timeline-content">
                <div style="display: flex; justify-content: space-between;">
                  <strong style="color: #1e40af;">${j.job_no}</strong>
                  <span class="badge ${j.status === 'completed' || j.status === 'delivered' ? 'badge-success' : 'badge-warning'}">
                    ${j.status === 'completed' ? 'ซ่อมเสร็จ' : (j.status === 'delivered' ? 'ส่งมอบแล้ว' : 'กำลังซ่อม')}
                  </span>
                </div>
                <div style="font-size: 13px; font-weight: 500; margin-top: 2px;">${devTitle}</div>
                <div style="font-size: 12.5px; color: #475569; margin-top: 2px;">อาการ: ${j.symptoms}</div>
                <div style="display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: #64748b;">
                  <span>ช่าง: ${j.technician_name || '-'}</span>
                  <span style="font-weight: 600; color: #0f172a;">${ReceiptEngine.formatMoney(j.calculated_total || 0)}</span>
                </div>
              </div>
            </div>
          `;
        }).join('');

    detailPanel.innerHTML = `
      <div class="crm-customer-header">
        <div>
          <h2>${c.name}</h2>
          <div style="color: #64748b; font-size: 13.5px; margin-top: 4px;">
            📞 <b>${c.phone || '-'}</b> ${c.tax_id ? `| 🆔 เลขผู้เสียภาษี: ${c.tax_id}` : ''}
          </div>
          ${c.address ? `<div style="color: #64748b; font-size: 13px; margin-top: 2px;">📍 ที่อยู่: ${c.address}</div>` : ''}
          ${c.notes ? `<div style="color: #475569; font-size: 13px; margin-top: 4px;">🏷️ <i>${c.notes}</i></div>` : ''}
        </div>
        <div style="text-align: right;">
          <small style="color: #64748b; display: block;">ยอดใช้จ่ายสะสมทั้งหมด</small>
          <h2 style="color: #10b981; font-size: 22px;">${ReceiptEngine.formatMoney(totalSpent)}</h2>
          <button type="button" class="btn-outline btn-xs mt-2" onclick="CRM.openEditModal(${c.customer_id})">✏️ แก้ไขข้อมูล</button>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr; gap: 20px;">
        <div>
          <h3 style="font-size: 15px; margin-bottom: 10px;">🔧 ประวัติการเข้ารับบริการซ่อม (${jobs.length} งาน)</h3>
          <div class="customer-history-timeline">
            ${jobsTimelineHTML}
          </div>
        </div>
      </div>
    `;
  },

  openAddModal() {
    const title = document.getElementById('modal-customer-title');
    const form = document.getElementById('form-customer');
    const idInp = document.getElementById('cust-id');
    const modal = document.getElementById('modal-customer');

    if (title) title.textContent = '➕ เพิ่มข้อมูลลูกค้าใหม่';
    if (form) form.reset();
    if (idInp) idInp.value = '';
    if (modal) modal.style.display = 'flex';
  },

  openAddCustomerModal() {
    this.openAddModal();
  },

  openEditModal(id) {
    const cust = this.customers.find(c => c.customer_id === Number(id));
    if (!cust) return;

    document.getElementById('modal-customer-title').textContent = '✏️ แก้ไขข้อมูลลูกค้า';
    document.getElementById('cust-id').value = cust.customer_id;
    document.getElementById('cust-name').value = cust.name;
    document.getElementById('cust-phone').value = cust.phone || '';
    document.getElementById('cust-tax-id').value = cust.tax_id || '';
    document.getElementById('cust-address').value = cust.address || '';
    document.getElementById('cust-notes').value = cust.notes || '';

    document.getElementById('modal-customer').style.display = 'flex';
  },

  async saveCustomer() {
    const id = document.getElementById('cust-id').value;
    const payload = {
      name: document.getElementById('cust-name').value.trim(),
      phone: document.getElementById('cust-phone').value.trim(),
      tax_id: document.getElementById('cust-tax-id').value.trim(),
      address: document.getElementById('cust-address').value.trim(),
      notes: document.getElementById('cust-notes').value.trim()
    };

    try {
      if (id) {
        await API.updateCustomer(id, payload);
      } else {
        await API.createCustomer(payload);
      }

      if (window.SoundEngine) SoundEngine.playScanBeep();
      document.getElementById('modal-customer').style.display = 'none';

      await this.loadCustomers();
      if (window.Repairs) Repairs.loadInitialData();
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการบันทึกลูกค้า: ' + err.message);
    }
  }
};

window.CRM = CRM;
