/**
 * Repair Workshop & Job Orders Module
 * Supports Automotive & Appliance Repair Pipelines, Labor Wages, and Spare Parts Requisition
 */

const Repairs = {
  jobOrders: [],
  technicians: [],
  products: [],
  customers: [],
  activeType: 'car',
  activeStatus: 'all',
  searchQuery: '',
  currentEditingJob: null,

  init() {
    this.bindEvents();
    this.loadInitialData();
  },

  async loadInitialData() {
    try {
      const [techRes, prodRes, custRes, jobRes] = await Promise.all([
        API.getTechnicians(),
        API.getProducts(),
        API.getCustomers(),
        API.getJobOrders()
      ]);

      this.technicians = techRes.technicians || [];
      this.products = prodRes.products || [];
      this.customers = custRes.customers || [];
      this.jobOrders = jobRes.jobs || [];

      this.populateTechDropdowns();
      this.populateCustomerDropdowns();
      this.populatePartsDropdown();
      this.renderJobsTable();
      this.updatePipelineBadge();
    } catch (err) {
      console.error('Failed to load repairs initial data:', err);
    }
  },

  updatePipelineBadge() {
    const activeCount = this.jobOrders.filter(j => ['pending', 'in_progress', 'waiting_parts'].includes(j.status)).length;
    const badge = document.getElementById('badge-active-repairs');
    if (badge) {
      badge.textContent = activeCount;
      badge.style.display = activeCount > 0 ? 'inline-block' : 'none';
    }
  },

  bindEvents() {
    // Quick New Job Topbar button
    const quickBtn = document.getElementById('btn-quick-new-job');
    if (quickBtn) {
      quickBtn.addEventListener('click', () => {
        App.switchTab('repairs');
        this.openNewJobModal();
      });
    }

    // New Job Modal Button
    document.getElementById('btn-open-new-job-modal').addEventListener('click', () => {
      this.openNewJobModal();
    });

    // Close Modals
    document.getElementById('btn-close-job-modal').addEventListener('click', () => {
      document.getElementById('modal-job-order').style.display = 'none';
    });
    document.getElementById('btn-cancel-job-modal').addEventListener('click', () => {
      document.getElementById('modal-job-order').style.display = 'none';
    });

    // Job Type Pills inside New Job Modal
    document.getElementById('pill-type-car').addEventListener('click', () => {
      this.setJobType('car');
    });
    document.getElementById('pill-type-appliance').addEventListener('click', () => {
      this.setJobType('appliance');
    });

    // Quick Add Customer Button
    document.getElementById('btn-quick-add-cust').addEventListener('click', () => {
      if (window.CRM) CRM.openAddCustomerModal();
    });

    // Save Job Order Form
    document.getElementById('form-job-order').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveJobOrder();
    });

    // Search and Status Filters
    document.getElementById('repairs-search-input').addEventListener('input', (e) => {
      this.searchQuery = e.target.value.toLowerCase().trim();
      this.renderJobsTable();
    });

    document.getElementById('repairs-status-filter').addEventListener('change', (e) => {
      this.activeStatus = e.target.value;
      this.renderJobsTable();
    });

    document.getElementById('repairs-type-filter').addEventListener('change', (e) => {
      this.activeTypeFilter = e.target.value;
      this.renderJobsTable();
    });

    // Parts & Labor Modal Events
    document.getElementById('btn-close-parts-labor').addEventListener('click', () => {
      document.getElementById('modal-parts-labor').style.display = 'none';
    });
    document.getElementById('btn-cancel-parts-labor').addEventListener('click', () => {
      document.getElementById('modal-parts-labor').style.display = 'none';
    });

    document.getElementById('btn-pl-add-part').addEventListener('click', () => {
      this.addPartToJob();
    });

    document.getElementById('pl-labor-cost').addEventListener('input', () => {
      this.recalculateJobGrandTotal();
    });

    document.getElementById('btn-save-parts-labor').addEventListener('click', () => {
      this.savePartsAndLabor();
    });

    // Direct Labor Entry Modal Events
    document.getElementById('btn-close-labor-entry').addEventListener('click', () => {
      document.getElementById('modal-labor-entry').style.display = 'none';
    });
    document.getElementById('btn-cancel-labor-entry').addEventListener('click', () => {
      document.getElementById('modal-labor-entry').style.display = 'none';
    });
    document.getElementById('btn-save-labor-entry').addEventListener('click', () => {
      this.saveDirectLaborEntry();
    });

    // Job Slip Print
    document.getElementById('btn-close-job-slip').addEventListener('click', () => {
      document.getElementById('modal-job-slip').style.display = 'none';
    });
    document.getElementById('btn-close-job-slip-footer').addEventListener('click', () => {
      document.getElementById('modal-job-slip').style.display = 'none';
    });
    document.getElementById('btn-print-job-slip-action').addEventListener('click', () => {
      window.print();
    });
  },

  populateTechDropdowns() {
    const techSelects = [
      document.getElementById('job-assigned-tech'),
      document.getElementById('pl-job-tech'),
      document.getElementById('labor-tech-select')
    ];
    techSelects.forEach(sel => {
      if (!sel) return;
      sel.innerHTML = this.technicians.map(t =>
        `<option value="${t.user_id}">${t.full_name} (${t.specialty})</option>`
      ).join('');
    });
  },

  populateCustomerDropdowns() {
    const sel = document.getElementById('job-customer-select');
    if (!sel) return;
    sel.innerHTML = '<option value="">-- เลือกลูกค้าในระบบ หรือกด "+ ลูกค้าใหม่" --</option>' +
      this.customers.map(c => `<option value="${c.customer_id}">${c.name} (${c.phone})</option>`).join('');
  },

  populatePartsDropdown() {
    const sel = document.getElementById('pl-part-catalog-select');
    if (!sel) return;
    sel.innerHTML = this.products.map(p =>
      `<option value="${p.product_id}" data-price="${p.selling_price}">${p.name} - คงเหลือ ${p.stock_quantity} ${p.unit} (${ReceiptEngine.formatMoney(p.selling_price)})</option>`
    ).join('');
  },

  setJobType(type) {
    this.activeType = type;
    const carPill = document.getElementById('pill-type-car');
    const appPill = document.getElementById('pill-type-appliance');
    const carFields = document.getElementById('job-vehicle-fields');
    const appFields = document.getElementById('job-appliance-fields');

    if (type === 'car') {
      carPill.classList.add('active');
      appPill.classList.remove('active');
      carFields.style.display = 'block';
      appFields.style.display = 'none';
    } else {
      carPill.classList.remove('active');
      appPill.classList.add('active');
      carFields.style.display = 'none';
      appFields.style.display = 'block';
    }
  },

  openNewJobModal() {
    document.getElementById('modal-job-title').textContent = '🚗 เปิดใบรับงานซ่อมใหม่ (Job Intake)';
    document.getElementById('form-job-order').reset();
    document.getElementById('job-edit-id').value = '';
    this.setJobType('car');
    document.getElementById('modal-job-order').style.display = 'flex';
  },

  async saveJobOrder() {
    const editId = document.getElementById('job-edit-id').value;
    const type = this.activeType;
    const custId = document.getElementById('job-customer-select').value;

    let deviceInfo = {};
    if (type === 'car') {
      deviceInfo = {
        license_plate: document.getElementById('job-car-license').value.trim(),
        brand_model: document.getElementById('job-car-brand').value.trim(),
        color: document.getElementById('job-car-color').value.trim(),
        mileage: document.getElementById('job-car-mileage').value.trim()
      };
    } else {
      deviceInfo = {
        appliance_type: document.getElementById('job-appliance-type').value,
        brand_model: document.getElementById('job-appliance-brand').value.trim(),
        serial_number: document.getElementById('job-appliance-serial').value.trim(),
        accessories: document.getElementById('job-appliance-accessories').value.trim()
      };
    }

    const payload = {
      customer_id: custId ? Number(custId) : null,
      job_type: type,
      device_info: deviceInfo,
      symptoms: document.getElementById('job-symptoms').value.trim(),
      assigned_tech_id: Number(document.getElementById('job-assigned-tech').value),
      estimated_cost: Number(document.getElementById('job-estimated-cost').value) || 0
    };

    try {
      let createdJob;
      if (editId) {
        const res = await API.updateJobOrder(editId, payload);
        createdJob = res.job;
      } else {
        const res = await API.createJobOrder(payload);
        createdJob = res.job;
      }

      SoundEngine.playScanBeep();
      document.getElementById('modal-job-order').style.display = 'none';

      await this.loadInitialData();

      // Show Printable Job Slip
      if (!editId) {
        this.printJobSlip(createdJob.job_id);
      }
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการบันทึกงานซ่อม: ' + err.message);
    }
  },

  renderJobsTable() {
    const tbody = document.getElementById('jobs-table-body');
    let list = [...this.jobOrders];

    if (this.activeStatus && this.activeStatus !== 'all') {
      list = list.filter(j => j.status === this.activeStatus);
    }
    if (this.activeTypeFilter && this.activeTypeFilter !== 'all') {
      list = list.filter(j => j.job_type === this.activeTypeFilter);
    }
    if (this.searchQuery) {
      const q = this.searchQuery;
      list = list.filter(j =>
        j.job_no.toLowerCase().includes(q) ||
        (j.customer_name && j.customer_name.toLowerCase().includes(q)) ||
        JSON.stringify(j.device_info || {}).toLowerCase().includes(q) ||
        j.symptoms.toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:40px;">ไม่พบรายการงานซ่อมตามเงื่อนไขที่เลือก</td></tr>`;
      return;
    }

    const statusBadgeMap = {
      pending: '<span class="badge badge-warning">⏳ รอดำเนินการ</span>',
      in_progress: '<span class="badge badge-primary">🔧 กำลังซ่อม</span>',
      waiting_parts: '<span class="badge badge-info">📦 รออะไหล่</span>',
      completed: '<span class="badge badge-success">✅ ซ่อมเสร็จสมบูรณ์</span>',
      delivered: '<span class="badge" style="background:#e2e8f0; color:#334155;">🏁 ส่งมอบ/ชำระแล้ว</span>'
    };

    const currentUser = App.getCurrentUser();
    const isAdmin = currentUser && currentUser.role === 'Admin';

    tbody.innerHTML = list.map(j => {
      const isCar = j.job_type === 'car';
      const dev = j.device_info || {};
      const devTitle = isCar ? `${dev.brand_model || ''} (${dev.license_plate || '-'})` : `${dev.appliance_type || ''} ${dev.brand_model || ''}`;

      return `
        <tr>
          <td>
            <strong style="color:#1e40af;">${j.job_no}</strong>
            <small style="display:block; color:#64748b;">${new Date(j.created_at).toLocaleDateString('th-TH')}</small>
          </td>
          <td><span class="badge">${isCar ? '🚗 ยานยนต์' : '🔌 เครื่องใช้ไฟฟ้า'}</span></td>
          <td>
            <b>${j.customer_name}</b> <small style="color:#64748b;">(${j.customer_phone || '-'})</small>
            <div style="font-size:11.5px; color:#1e293b; margin-top:2px;">${devTitle}</div>
          </td>
          <td style="max-width:220px; font-size:11.5px;">${j.symptoms}</td>
          <td><b>${j.technician_name}</b></td>
          <td class="text-right">
            <strong style="color:#2563eb; font-size:13.5px;">${ReceiptEngine.formatMoney(j.calculated_total || j.estimated_cost)}</strong>
            <small style="display:block; color:#64748b;">ค่าแรง: ${ReceiptEngine.formatMoney(j.labor_cost || 0)}</small>
          </td>
          <td class="text-center">${statusBadgeMap[j.status] || j.status}</td>
          <td class="text-center">
            <div style="display:flex; justify-content:center; gap:4px; flex-wrap:wrap;">
              <button class="btn-primary btn-xs" onclick="Repairs.openDirectLaborModal(${j.job_id})" title="กรอกค่าแรงช่าง">
                🔧 ค่าแรง
              </button>
              <button class="btn-secondary btn-xs" onclick="Repairs.openPartsLaborModal(${j.job_id})" title="เบิกอะไหล่">
                🛠️ อะไหล่
              </button>
              <button class="btn-outline btn-xs" onclick="Repairs.printJobSlip(${j.job_id})" title="พิมพ์ใบรับงาน">
                📄 ใบรับ
              </button>
              ${!j.is_billed ? `
                <button class="btn-success btn-xs" onclick="Repairs.sendToPOS(${j.job_id})" title="ดึงไปคิดเงิน">
                  💳 คิดเงิน
                </button>
              ` : ''}
              ${isAdmin ? `
                <button class="btn-text-danger btn-xs" onclick="Repairs.deleteJobOrder(${j.job_id})" title="ลบงานซ่อม (Admin)">
                  🗑️
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  // -------------------------------------------------------------------------
  // Direct Labor Entry Modal (for In-Progress repairs)
  // -------------------------------------------------------------------------
  openDirectLaborModal(jobId) {
    const job = this.jobOrders.find(j => j.job_id === Number(jobId));
    if (!job) return;

    this.currentEditingJob = job;
    document.getElementById('labor-job-id').value = job.job_id;
    document.getElementById('labor-modal-job-subtitle').textContent = `${job.job_no} | ${job.customer_name} (${job.job_type === 'car' ? job.device_info?.license_plate : job.device_info?.brand_model})`;
    document.getElementById('labor-tech-select').value = job.assigned_tech_id || (this.technicians[0]?.user_id || '');
    document.getElementById('labor-name-input').value = 'ค่าแรงบริการตรวจเช็คและซ่อมบำรุง';
    document.getElementById('labor-amount-input').value = job.labor_cost || 300;
    document.getElementById('labor-tech-note-input').value = job.technician_notes || '';

    document.getElementById('modal-labor-entry').style.display = 'flex';
  },

  async saveDirectLaborEntry() {
    const jobId = document.getElementById('labor-job-id').value;
    const payload = {
      labor_name: document.getElementById('labor-name-input').value.trim(),
      cost: Number(document.getElementById('labor-amount-input').value) || 0,
      tech_id: Number(document.getElementById('labor-tech-select').value),
      assigned_tech_id: Number(document.getElementById('labor-tech-select').value),
      technician_notes: document.getElementById('labor-tech-note-input').value.trim()
    };

    try {
      await API.addJobLabor(jobId, payload);
      SoundEngine.playScanBeep();
      document.getElementById('modal-labor-entry').style.display = 'none';
      await this.loadInitialData();
      if (window.Reports && Reports.loadDashboard) Reports.loadDashboard();
    } catch (err) {
      alert('บันทึกค่าแรงไม่สำเร็จ: ' + err.message);
    }
  },

  // -------------------------------------------------------------------------
  // Parts & Status Modal
  // -------------------------------------------------------------------------
  async openPartsLaborModal(jobId) {
    try {
      const res = await API.getJobOrder(jobId);
      this.currentEditingJob = res.job;
      const job = this.currentEditingJob;

      const isCar = job.job_type === 'car';
      const dev = job.device_info || {};
      const devTitle = isCar ? `${dev.brand_model || ''} (${dev.license_plate || '-'})` : `${dev.appliance_type || ''} ${dev.brand_model || ''}`;

      document.getElementById('pl-job-id').value = job.job_id;
      document.getElementById('pl-job-title').textContent = `${job.job_no} | ${devTitle} (${job.customer_name})`;
      document.getElementById('pl-job-status').value = job.status;
      document.getElementById('pl-job-tech').value = job.assigned_tech_id || (this.technicians[0]?.user_id || '');
      document.getElementById('pl-tech-notes').value = job.technician_notes || '';
      document.getElementById('pl-labor-cost').value = job.labor_cost || 0;

      this.renderPartsSubform();
      this.recalculateJobGrandTotal();
      document.getElementById('modal-parts-labor').style.display = 'flex';
    } catch (err) {
      alert('ไม่สามารถเปิดข้อมูลงานซ่อมได้: ' + err.message);
    }
  },

  renderPartsSubform() {
    const tbody = document.getElementById('pl-parts-table-body');
    const items = this.currentEditingJob.items || [];
    const partsTotal = items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0);

    document.getElementById('pl-parts-total-badge').textContent = `รวมอะไหล่: ${ReceiptEngine.formatMoney(partsTotal)}`;

    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:16px;">ยังไม่มีการเบิกอะไหล่ในงานซ่อมนี้</td></tr>`;
      return;
    }

    tbody.innerHTML = items.map(it => `
      <tr>
        <td><b>${it.item_name}</b></td>
        <td class="text-center font-bold">${it.quantity}</td>
        <td class="text-right">${ReceiptEngine.formatMoney(it.unit_price)}</td>
        <td class="text-right font-bold">${ReceiptEngine.formatMoney(it.subtotal)}</td>
        <td class="text-center">
          <button type="button" class="btn-text-danger btn-xs" onclick="Repairs.removePartFromJob(${it.item_id})">✕ คืนสต๊อก</button>
        </td>
      </tr>
    `).join('');
  },

  async addPartToJob() {
    const jobId = document.getElementById('pl-job-id').value;
    const prodSelect = document.getElementById('pl-part-catalog-select');
    const prodId = prodSelect.value;
    const qty = Number(document.getElementById('pl-part-qty').value) || 1;

    if (!prodId) return;

    try {
      await API.addJobPart(jobId, { product_id: prodId, quantity: qty });
      SoundEngine.playScanBeep();

      // Refresh job data
      const res = await API.getJobOrder(jobId);
      this.currentEditingJob = res.job;
      this.renderPartsSubform();
      this.recalculateJobGrandTotal();
      await this.loadInitialData();
    } catch (err) {
      alert('เบิกอะไหล่ไม่สำเร็จ: ' + err.message);
    }
  },

  async removePartFromJob(itemId) {
    const jobId = document.getElementById('pl-job-id').value;
    try {
      await API.removeJobPart(jobId, itemId);
      SoundEngine.playScanBeep();

      const res = await API.getJobOrder(jobId);
      this.currentEditingJob = res.job;
      this.renderPartsSubform();
      this.recalculateJobGrandTotal();
      await this.loadInitialData();
    } catch (err) {
      alert('ยกเลิกรายการเบิกไม่สำเร็จ: ' + err.message);
    }
  },

  recalculateJobGrandTotal() {
    const items = this.currentEditingJob ? (this.currentEditingJob.items || []) : [];
    const partsTotal = items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0);
    const laborCost = Number(document.getElementById('pl-labor-cost').value) || 0;
    const grand = partsTotal + laborCost;
    document.getElementById('pl-job-grand-total').textContent = ReceiptEngine.formatMoney(grand);
  },

  async savePartsAndLabor() {
    const jobId = document.getElementById('pl-job-id').value;
    const payload = {
      status: document.getElementById('pl-job-status').value,
      assigned_tech_id: Number(document.getElementById('pl-job-tech').value),
      technician_notes: document.getElementById('pl-tech-notes').value.trim(),
      labor_cost: Number(document.getElementById('pl-labor-cost').value) || 0
    };

    try {
      await API.updateJobOrder(jobId, payload);
      SoundEngine.playScanBeep();
      document.getElementById('modal-parts-labor').style.display = 'none';
      await this.loadInitialData();
      if (window.POS) POS.loadUnbilledJobs();
    } catch (err) {
      alert('บันทึกผลการซ่อมไม่สำเร็จ: ' + err.message);
    }
  },

  async printJobSlip(jobId) {
    try {
      const res = await API.getJobOrder(jobId);
      const job = res.job;
      const settings = window.POS ? window.POS.settings : {};
      const html = ReceiptEngine.renderJobSlipHTML(job, settings);
      document.getElementById('job-slip-print-wrapper').innerHTML = html;
      document.getElementById('modal-job-slip').style.display = 'flex';
    } catch (err) {
      alert('ไม่สามารถเปิดใบรับงานได้: ' + err.message);
    }
  },

  sendToPOS(jobId) {
    const job = this.jobOrders.find(j => j.job_id === Number(jobId));
    if (!job) return;
    App.switchTab('pos');
    if (window.POS) {
      POS.setMode('repair');
      POS.linkRepairJob(job);
    }
  },

  async deleteJobOrder(jobId) {
    if (confirm('คุณแน่ใจหรือไม่ว่าต้องการลบใบสั่งซ่อมนี้ (สิทธิ์ Admin)? อะไหล่ที่เบิกจะถูกคืนสต๊อก')) {
      try {
        await API.deleteJobOrder(jobId);
        SoundEngine.playScanBeep();
        await this.loadInitialData();
      } catch (err) {
        alert('ลบงานซ่อมไม่สำเร็จ: ' + err.message);
      }
    }
  }
};

window.Repairs = Repairs;
