/**
 * Settings & Staff User Management Module
 */

const Settings = {
  data: {},
  users: [],

  init() {
    this.bindEvents();
    this.loadSettings();
    this.loadUsers();
  },

  async loadSettings() {
    try {
      const res = await API.getSettings();
      this.data = res.settings || {};
      this.populateForm();
      this.applyGlobalSettings();
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  },

  async loadUsers() {
    try {
      const res = await API.getUsers();
      this.users = res.users || [];
      this.renderUsersTable();
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  },

  bindEvents() {
    // Navigation between settings tabs
    document.querySelectorAll('.settings-menu-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const sec = e.currentTarget.dataset.sec;
        this.switchSection(sec);
      });
    });

    // Save All Settings Button
    document.getElementById('btn-save-all-settings').addEventListener('click', () => {
      this.saveSettings();
    });

    // Test Print Receipt
    document.getElementById('btn-test-print-receipt').addEventListener('click', () => {
      const sampleOrder = {
        order_id: 9999,
        receipt_no: 'RC-SAMPLE-0001',
        customer_name: 'คุณสมศักดิ์ สุขเจริญ (ลูกค้าตัวอย่าง)',
        customer_phone: '081-999-8877',
        customer_address: '99/1 ถ.มิตรภาพ ต.ศิลา อ.เมือง จ.ขอนแก่น',
        customer_tax_id: '0105559876543',
        cashier_name: App.getCurrentUser().full_name,
        created_at: new Date().toISOString(),
        subtotal_amount: 1900,
        discount_amount: 100,
        vat_rate: Number(document.getElementById('set-vat-rate').value) || 7,
        vat_amount: 117.76,
        vat_type: document.getElementById('set-vat-type').value,
        total_amount: 1800,
        payment_method: 'cash',
        cash_received: 2000,
        change_given: 200,
        job_id: 1,
        items: [
          { product_name: 'น้ำมันเครื่องสังเคราะห์แท้ 5W-30', quantity: 1, unit_price: 950, subtotal: 950, item_type: 'part' },
          { product_name: 'ค่าแรงเปลี่ยนถ่ายน้ำมันเครื่อง & ตรวจเช็ค 24 จุด', quantity: 1, unit_price: 400, subtotal: 400, item_type: 'labor' },
          { product_name: 'ไส้กรองน้ำมันเครื่องแท้', quantity: 1, unit_price: 180, subtotal: 180, item_type: 'part' }
        ]
      };

      const paperWidth = document.getElementById('set-printer-paper-width').value;
      if (window.POS && POS.renderReceiptPreview) {
        POS.renderReceiptPreview(sampleOrder, paperWidth);
      } else {
        const html = ReceiptEngine.renderThermalReceiptHTML(sampleOrder, this.data, paperWidth);
        document.getElementById('printable-thermal-receipt').innerHTML = html;
      }
      document.getElementById('modal-receipt').style.display = 'flex';
    });

    // Logo File Upload handler (Convert to Base64)
    const logoFileInput = document.getElementById('set-store-logo-file');
    const logoUrlInput = document.getElementById('set-store-logo-url');

    if (logoFileInput) {
      logoFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const base64 = event.target.result;
            logoUrlInput.value = base64;
            this.updateLogoPreview(base64);
          };
          reader.readAsDataURL(file);
        }
      });
    }

    if (logoUrlInput) {
      logoUrlInput.addEventListener('input', (e) => {
        this.updateLogoPreview(e.target.value.trim());
      });
    }

    // PromptPay Test Button & Live Preview
    const ppInput = document.getElementById('set-promptpay-number');
    const testPpBtn = document.getElementById('btn-test-promptpay-qr');

    if (testPpBtn) {
      testPpBtn.addEventListener('click', () => {
        this.updatePromptPayPreview(ppInput?.value.trim());
      });
    }

    if (ppInput) {
      ppInput.addEventListener('input', () => {
        this.updatePromptPayPreview(ppInput.value.trim());
      });
    }

    // User Management Events
    document.getElementById('btn-open-add-user-modal')?.addEventListener('click', () => {
      this.openAddUserModal();
    });

    document.getElementById('btn-close-user-modal')?.addEventListener('click', () => {
      document.getElementById('modal-user-form').style.display = 'none';
    });
    document.getElementById('btn-cancel-user-modal')?.addEventListener('click', () => {
      document.getElementById('modal-user-form').style.display = 'none';
    });

    document.getElementById('form-user')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveUser();
    });
  },

  updatePromptPayPreview(ppNumber) {
    const target = ppNumber || '0981329124';
    const numDisplay = document.getElementById('settings-pp-preview-number');
    const qrBox = document.getElementById('settings-pp-qr-box');

    if (numDisplay) numDisplay.textContent = target;
    if (qrBox && window.ReceiptEngine) {
      ReceiptEngine.renderPromptPayQR(qrBox, target, 0, 110);
    }
  },

  updateLogoPreview(url) {
    const previewBox = document.getElementById('set-store-logo-preview-box');
    if (!previewBox) return;
    if (url) {
      previewBox.innerHTML = `<img src="${url}" alt="Logo" style="max-height:40px; max-width:55px; object-fit:contain;">`;
    } else {
      previewBox.innerHTML = `<span style="font-size:10px; color:#999;">ตัวอย่าง</span>`;
    }
  },

  switchSection(secId) {
    document.querySelectorAll('.settings-menu-item').forEach(b => {
      b.classList.toggle('active', b.dataset.sec === secId);
    });

    document.querySelectorAll('.settings-section').forEach(s => {
      s.classList.toggle('active', s.id === `sec-${secId}`);
    });
  },

  populateForm() {
    const s = this.data;

    // Store & Receipt
    document.getElementById('set-store-name').value = s.store_name?.value || '';
    document.getElementById('set-store-branch').value = s.store_branch?.value || '';
    document.getElementById('set-store-address').value = s.store_address?.value || '';
    document.getElementById('set-store-phone').value = s.store_phone?.value || '';
    document.getElementById('set-store-tax-id').value = s.store_tax_id?.value || '';
    document.getElementById('set-receipt-header').value = s.receipt_header?.value || '';
    document.getElementById('set-receipt-footer').value = s.receipt_footer?.value || '';

    // Logo
    const logoVal = s.store_logo?.value || '';
    document.getElementById('set-store-logo-url').value = logoVal;
    this.updateLogoPreview(logoVal);

    // Tax & Financial
    document.getElementById('set-vat-rate').value = s.vat_rate?.value || '7';
    document.getElementById('set-vat-type').value = s.vat_type?.value || 'inclusive';
    const ppNum = s.promptpay_number?.value || '0981329124';
    document.getElementById('set-promptpay-number').value = ppNum;
    this.updatePromptPayPreview(ppNum);

    // Hardware & Font Size
    document.getElementById('set-printer-paper-width').value = s.printer_paper_width?.value || 'a5';
    document.getElementById('set-receipt-font-size').value = s.receipt_font_size?.value || 'medium';
    document.getElementById('set-printer-auto-print').value = s.printer_auto_print?.value || 'true';
    document.getElementById('set-cash-drawer-auto-kick').value = s.cash_drawer_auto_kick?.value || 'true';
    document.getElementById('set-sound-effects').value = s.sound_effects_enabled?.value || 'true';

    // Roles & Security
    document.getElementById('set-manager-pin').value = s.manager_pin?.value || '1234';
    document.getElementById('set-max-discount-cashier').value = s.max_discount_percent_cashier?.value || '10';
  },

  applyGlobalSettings() {
    const s = this.data;

    // Update Header and Sidebar store name
    if (s.store_name?.value) {
      document.getElementById('sidebar-store-name').textContent = s.store_name.value;
      const titleEl = document.getElementById('login-store-title');
      if (titleEl) titleEl.textContent = s.store_name.value;
    }

    // Update Logo across navbar and sidebar
    const logoUrl = s.store_logo?.value;
    const navLogo = document.getElementById('navbar-logo-img');
    const sideLogo = document.getElementById('sidebar-logo-img');
    const loginLogo = document.getElementById('login-logo-img');
    const sideIcon = document.getElementById('sidebar-default-icon');

    if (logoUrl) {
      if (navLogo) { navLogo.src = logoUrl; navLogo.style.display = 'inline-block'; }
      if (sideLogo) { sideLogo.src = logoUrl; sideLogo.style.display = 'inline-block'; }
      if (loginLogo) { loginLogo.src = logoUrl; loginLogo.style.display = 'block'; }
      if (sideIcon) sideIcon.style.display = 'none';
    } else {
      if (navLogo) navLogo.style.display = 'none';
      if (sideLogo) sideLogo.style.display = 'none';
      if (loginLogo) loginLogo.style.display = 'none';
      if (sideIcon) sideIcon.style.display = 'block';
    }

    // Update PromptPay number in POS
    const ppAcc = document.getElementById('pp-account-number');
    if (ppAcc && s.promptpay_number?.value) {
      ppAcc.textContent = s.promptpay_number.value;
    }

    // Update sound state
    const soundEnabled = s.sound_effects_enabled?.value === 'true';
    SoundEngine.enabled = soundEnabled;
    const soundStatus = document.getElementById('sound-status');
    const soundIcon = document.getElementById('sound-icon');
    if (soundStatus) soundStatus.textContent = soundEnabled ? 'เปิด' : 'ปิด';
    if (soundIcon) soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
  },

  async saveSettings() {
    const payload = {
      store_name: document.getElementById('set-store-name').value.trim(),
      store_branch: document.getElementById('set-store-branch').value.trim(),
      store_address: document.getElementById('set-store-address').value.trim(),
      store_phone: document.getElementById('set-store-phone').value.trim(),
      store_tax_id: document.getElementById('set-store-tax-id').value.trim(),
      store_logo: document.getElementById('set-store-logo-url').value.trim(),
      receipt_header: document.getElementById('set-receipt-header').value.trim(),
      receipt_footer: document.getElementById('set-receipt-footer').value.trim(),

      vat_rate: document.getElementById('set-vat-rate').value,
      vat_type: document.getElementById('set-vat-type').value,
      promptpay_number: document.getElementById('set-promptpay-number').value.trim(),

      printer_paper_width: document.getElementById('set-printer-paper-width').value,
      receipt_font_size: document.getElementById('set-receipt-font-size').value,
      printer_auto_print: document.getElementById('set-printer-auto-print').value,
      cash_drawer_auto_kick: document.getElementById('set-cash-drawer-auto-kick').value,
      sound_effects_enabled: document.getElementById('set-sound-effects').value,

      manager_pin: document.getElementById('set-manager-pin').value.trim(),
      max_discount_percent_cashier: document.getElementById('set-max-discount-cashier').value
    };

    try {
      const res = await API.updateSettings(payload);
      this.data = res.settings;
      this.applyGlobalSettings();
      if (window.POS) POS.loadSettings();

      SoundEngine.playScanBeep();
      alert('บันทึกการตั้งค่าระบบเรียบร้อยแล้ว');
    } catch (err) {
      alert('บันทึกการตั้งค่าไม่สำเร็จ: ' + err.message);
    }
  },

  // -------------------------------------------------------------------------
  // User Management Methods
  // -------------------------------------------------------------------------
  renderUsersTable() {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;

    if (this.users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding:20px;">ยังไม่มีรายชื่อพนักงาน</td></tr>`;
      return;
    }

    const roleBadgeMap = {
      Admin: '<span class="badge badge-primary">👑 Admin (เต็มสิทธิ์)</span>',
      Manager: '<span class="badge badge-success">⭐ Manager</span>',
      Technician: '<span class="badge badge-warning">🔧 Technician (ช่าง)</span>',
      Cashier: '<span class="badge badge-info">🛒 Cashier (แคชเชียร์)</span>'
    };

    tbody.innerHTML = this.users.map(u => `
      <tr>
        <td><b>${u.username}</b></td>
        <td>${u.full_name}</td>
        <td>${u.specialty || '-'}</td>
        <td>${roleBadgeMap[u.role] || u.role}</td>
        <td>${u.phone || '-'}</td>
        <td><span style="font-family:monospace; background:#e2e8f0; padding:2px 6px; border-radius:3px;">••••</span></td>
        <td class="text-center">
          <span class="badge ${u.active !== false ? 'badge-success' : 'badge-danger'}">
            ${u.active !== false ? 'เปิดใช้งาน' : 'ระงับ'}
          </span>
        </td>
        <td class="text-center">
          <div style="display:flex; justify-content:center; gap:4px;">
            <button class="btn-secondary btn-xs" onclick="Settings.openEditUserModal(${u.user_id})">✏️ แก้ไข</button>
            <button class="btn-text-danger btn-xs" onclick="Settings.deleteUser(${u.user_id})">🗑️ ลบ</button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  openAddUserModal() {
    document.getElementById('modal-user-title').textContent = '👥 เพิ่มพนักงานใหม่';
    document.getElementById('form-user').reset();
    document.getElementById('user-edit-id').value = '';
    document.getElementById('user-active-input').checked = true;
    document.getElementById('modal-user-form').style.display = 'flex';
  },

  openEditUserModal(id) {
    const u = this.users.find(user => user.user_id === Number(id));
    if (!u) return;

    document.getElementById('modal-user-title').textContent = '✏️ แก้ไขข้อมูลพนักงาน';
    document.getElementById('user-edit-id').value = u.user_id;
    document.getElementById('user-username-input').value = u.username;
    document.getElementById('user-fullname-input').value = u.full_name;
    document.getElementById('user-role-select').value = u.role;
    document.getElementById('user-specialty-input').value = u.specialty || '';
    document.getElementById('user-phone-input').value = u.phone || '';
    document.getElementById('user-password-input').value = '';
    document.getElementById('user-pin-input').value = '';
    document.getElementById('user-active-input').checked = u.active !== false;

    document.getElementById('modal-user-form').style.display = 'flex';
  },

  async saveUser() {
    const editId = document.getElementById('user-edit-id').value;
    const payload = {
      username: document.getElementById('user-username-input').value.trim(),
      full_name: document.getElementById('user-fullname-input').value.trim(),
      role: document.getElementById('user-role-select').value,
      specialty: document.getElementById('user-specialty-input').value.trim(),
      phone: document.getElementById('user-phone-input').value.trim(),
      active: document.getElementById('user-active-input').checked
    };

    const pwd = document.getElementById('user-password-input').value.trim();
    if (pwd) payload.password = pwd;

    const pin = document.getElementById('user-pin-input').value.trim();
    if (pin) payload.pin_code = pin;

    try {
      if (editId) {
        await API.updateUser(editId, payload);
      } else {
        await API.createUser(payload);
      }

      SoundEngine.playScanBeep();
      document.getElementById('modal-user-form').style.display = 'none';
      await this.loadUsers();
      if (window.App) App.loadUsers();
      if (window.Repairs) Repairs.loadInitialData();
    } catch (err) {
      alert('บันทึกข้อมูลพนักงานไม่สำเร็จ: ' + err.message);
    }
  },

  async deleteUser(id) {
    if (confirm('คุณแน่ใจหรือไม่ว่าต้องการลบผู้ใช้งานนี้?')) {
      try {
        await API.deleteUser(id);
        SoundEngine.playScanBeep();
        await this.loadUsers();
        if (window.App) App.loadUsers();
        if (window.Repairs) Repairs.loadInitialData();
      } catch (err) {
        alert('ลบผู้ใช้ไม่สำเร็จ: ' + err.message);
      }
    }
  }
};

window.Settings = Settings;
