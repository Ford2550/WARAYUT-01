/**
 * Application Master Controller, Coordinator & Authentication Engine
 * With Bulletproof Global Modal & Dismiss Manager & Isolated Module Error Boundaries
 */

const App = {
  currentUser: null,
  allUsers: [],
  pendingManagerAction: null,
  enteredPin: '',

  init() {
    this.bindAuthEvents();
    this.bindGlobalEvents();
    this.setupGlobalModalCloser();
    this.startClock();

    // Check login status
    const storedUser = localStorage.getItem('pos_current_user');
    if (storedUser) {
      try {
        this.currentUser = JSON.parse(storedUser);
        this.onLoginSuccess(this.currentUser, false);
      } catch (e) {
        this.showLoginScreen();
      }
    } else {
      this.showLoginScreen();
    }
  },

  showLoginScreen() {
    const loginView = document.getElementById('view-login');
    const appEl = document.getElementById('app');
    if (loginView) loginView.style.display = 'flex';
    if (appEl) appEl.style.filter = 'blur(4px)';
    this.enteredPin = '';
    this.updatePinDots();
  },

  onLoginSuccess(user, notify = true) {
    this.currentUser = user;
    localStorage.setItem('pos_current_user', JSON.stringify(user));

    const loginView = document.getElementById('view-login');
    const appEl = document.getElementById('app');
    if (loginView) loginView.style.display = 'none';
    if (appEl) appEl.style.filter = 'none';

    // Update UI profile widgets
    const userNameEl = document.getElementById('current-user-name');
    const userRoleEl = document.getElementById('current-user-role');
    if (userNameEl) userNameEl.textContent = user.full_name || user.username;
    if (userRoleEl) userRoleEl.textContent = user.role || 'ผู้ใช้งาน';

    if (notify && window.SoundEngine) SoundEngine.playScanBeep();

    this.loadUsers();

    // Initialize/Refresh each submodule inside its own isolated try...catch boundary
    const modules = [
      { name: 'Settings', obj: window.Settings },
      { name: 'POS', obj: window.POS },
      { name: 'Repairs', obj: window.Repairs },
      { name: 'Documents', obj: window.Documents },
      { name: 'Inventory', obj: window.Inventory },
      { name: 'CRM', obj: window.CRM },
      { name: 'Reports', obj: window.Reports }
    ];

    modules.forEach(m => {
      try {
        if (m.obj && typeof m.obj.init === 'function') {
          m.obj.init();
        }
      } catch (err) {
        console.error(`[Module Init Error] ${m.name}:`, err);
      }
    });
  },

  logout() {
    if (confirm('คุณต้องการออกจากระบบใช่หรือไม่?')) {
      localStorage.removeItem('pos_current_user');
      this.currentUser = null;
      if (window.SoundEngine) SoundEngine.playScanBeep();
      this.showLoginScreen();
    }
  },

  bindAuthEvents() {
    // Mode Switcher in Login
    const tabPwd = document.getElementById('tab-login-pwd');
    const tabPin = document.getElementById('tab-login-pin');
    const formPwd = document.getElementById('form-login-pwd');
    const panelPin = document.getElementById('panel-login-pin');

    tabPwd?.addEventListener('click', () => {
      tabPwd.classList.add('active');
      tabPin.classList.remove('active');
      if (formPwd) formPwd.style.display = 'block';
      if (panelPin) panelPin.style.display = 'none';
      document.getElementById('login-username')?.focus();
    });

    tabPin?.addEventListener('click', () => {
      tabPin.classList.add('active');
      tabPwd.classList.remove('active');
      if (formPwd) formPwd.style.display = 'none';
      if (panelPin) panelPin.style.display = 'block';
      this.enteredPin = '';
      this.updatePinDots();
    });

    // Password login submit
    formPwd?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = document.getElementById('login-username')?.value.trim();
      const p = document.getElementById('login-password')?.value;
      const errEl = document.getElementById('login-error-pwd');
      if (errEl) errEl.style.display = 'none';

      try {
        const res = await API.login({ username: u, password: p });
        if (res.success && res.user) {
          this.onLoginSuccess(res.user);
        }
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
          errEl.style.display = 'block';
        }
      }
    });

    // Quick PIN Keypad Digits
    document.querySelectorAll('.login-pin-keypad .btn-pin-digit[data-digit]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const digit = e.currentTarget.dataset.digit;
        if (this.enteredPin.length < 6) {
          this.enteredPin += digit;
          this.updatePinDots();
          if (this.enteredPin.length === 4) {
            this.submitPinLogin();
          }
        }
      });
    });

    document.getElementById('btn-pin-clear')?.addEventListener('click', () => {
      this.enteredPin = '';
      this.updatePinDots();
      const errEl = document.getElementById('login-error-pin');
      if (errEl) errEl.style.display = 'none';
    });

    document.getElementById('btn-pin-submit')?.addEventListener('click', () => {
      this.submitPinLogin();
    });

    // Logout buttons
    document.getElementById('btn-logout-topbar')?.addEventListener('click', () => this.logout());
    document.getElementById('btn-logout-sidebar')?.addEventListener('click', () => this.logout());
  },

  updatePinDots() {
    const len = this.enteredPin.length;
    for (let i = 1; i <= 4; i++) {
      const dot = document.getElementById(`pdot-${i}`);
      if (dot) dot.classList.toggle('filled', i <= len);
    }
  },

  async submitPinLogin() {
    const pin = this.enteredPin;
    const errEl = document.getElementById('login-error-pin');
    if (errEl) errEl.style.display = 'none';

    try {
      const res = await API.login({ pin });
      if (res.success && res.user) {
        this.onLoginSuccess(res.user);
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || 'รหัส PIN ไม่ถูกต้อง';
        errEl.style.display = 'block';
      }
      this.enteredPin = '';
      this.updatePinDots();
    }
  },

  async loadUsers() {
    try {
      const res = await API.getUsers();
      this.allUsers = res.users || [];
    } catch (err) {
      console.error('Failed to load user list:', err);
    }
  },

  getCurrentUser() {
    return this.currentUser || { user_id: 1, full_name: 'Admin', role: 'Admin' };
  },

  isAdmin() {
    return this.currentUser && this.currentUser.role === 'Admin';
  },

  bindGlobalEvents() {
    // Tab Navigation
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.dataset.tab;
        this.switchTab(tab);
      });
    });

    // Quick New Job Topbar button
    document.getElementById('btn-quick-new-job')?.addEventListener('click', () => {
      this.switchTab('repairs');
      if (window.Repairs && typeof window.Repairs.openNewJobModal === 'function') {
        window.Repairs.openNewJobModal();
      }
    });

    // Mobile Sidebar Toggle
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle && sidebar) {
      sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
      });
    }

    // Sound Toggle Header Button
    document.getElementById('btn-sound-toggle')?.addEventListener('click', () => {
      SoundEngine.enabled = !SoundEngine.enabled;
      const statusEl = document.getElementById('sound-status');
      const iconEl = document.getElementById('sound-icon');
      if (statusEl) statusEl.textContent = SoundEngine.enabled ? 'เปิด' : 'ปิด';
      if (iconEl) iconEl.textContent = SoundEngine.enabled ? '🔊' : '🔇';
      if (SoundEngine.enabled) SoundEngine.playScanBeep();
    });

    // Manager PIN Modal Events
    document.getElementById('btn-close-pin')?.addEventListener('click', () => {
      document.getElementById('modal-manager-pin').style.display = 'none';
      this.pendingManagerAction = null;
    });
    document.getElementById('btn-cancel-pin')?.addEventListener('click', () => {
      document.getElementById('modal-manager-pin').style.display = 'none';
      this.pendingManagerAction = null;
    });

    document.getElementById('btn-submit-pin')?.addEventListener('click', () => {
      this.verifyManagerPinSubmit();
    });

    document.getElementById('manager-pin-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.verifyManagerPinSubmit();
      }
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        this.switchTab('pos');
        const inp = document.getElementById('pos-search-input');
        if (inp) inp.focus();
      }
      if (e.key === 'F4') {
        e.preventDefault();
        this.switchTab('repairs');
        if (window.Repairs) Repairs.openNewJobModal();
      }
      if (e.key === 'F8') {
        e.preventDefault();
        if (window.POS && POS.cart && POS.cart.length > 0) {
          POS.openPaymentModal();
        }
      }
    });
  },

  /**
   * Universal Global Modal Closer & Backdrop Dismiss Manager
   */
  setupGlobalModalCloser() {
    // 1. Click Listener for Close Buttons, Finish Buttons, Cancel Buttons & Backdrop Overlays
    document.addEventListener('click', (e) => {
      const target = e.target;

      // Handle close button click
      const closeBtn = target.closest('.btn-close-modal, [id^="btn-close-"], [id^="btn-cancel-"], .btn-modal-dismiss');
      if (closeBtn) {
        // Prevent form submission if button is inside a form but meant to close
        if (closeBtn.type !== 'submit') {
          const overlay = closeBtn.closest('.modal-overlay');
          if (overlay) {
            overlay.style.display = 'none';
            if (overlay.id === 'modal-camera-scanner' && window.CameraScanner) {
              CameraScanner.closeScanner();
            }
          }
        }
      }

      // Handle click directly on modal backdrop overlay (outside modal-dialog)
      if (target.classList && target.classList.contains('modal-overlay')) {
        // Do not dismiss login screen or manager pin override on backdrop click
        if (target.id !== 'view-login' && target.id !== 'modal-manager-pin') {
          target.style.display = 'none';
          if (target.id === 'modal-camera-scanner' && window.CameraScanner) {
            CameraScanner.closeScanner();
          }
        }
      }
    });

    // 2. Escape Key Listener: closes top-most visible modal
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        const openOverlays = Array.from(document.querySelectorAll('.modal-overlay')).filter(el => {
          return el.id !== 'view-login' && el.style.display !== 'none' && window.getComputedStyle(el).display !== 'none';
        });

        if (openOverlays.length > 0) {
          const topOverlay = openOverlays[openOverlays.length - 1];
          topOverlay.style.display = 'none';
          if (topOverlay.id === 'modal-camera-scanner' && window.CameraScanner) {
            CameraScanner.closeScanner();
          }
        }
      }
    });
  },

  switchTab(tabId) {
    // Update Nav Buttons
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });

    // Update Views
    document.querySelectorAll('.view-content .tab-view').forEach(v => {
      v.classList.remove('active');
    });

    const targetView = document.getElementById(`view-${tabId}`);
    if (targetView) {
      targetView.classList.add('active');
    }

    // Update Topbar Titles
    const titles = {
      pos: { title: 'ระบบขายหน้าร้าน (POS Checkout)', subtitle: 'สแกนบาร์โค้ด หรือ ดึงบิลงานซ่อมมาคิดเงิน [F2]' },
      repairs: { title: 'ระบบจัดการงานซ่อม (Repair & Workshop)', subtitle: 'ติดตามสถานะงานซ่อมรถยนต์ และเครื่องใช้ไฟฟ้า [F4]' },
      documents: { title: 'ระบบเอกสารและการเงิน (Documents & Finance)', subtitle: 'ใบเสนอราคา ใบแจ้งหนี้/วางบิล และรายจ่ายเงินสดย่อย' },
      inventory: { title: 'คลังสินค้าและอะไหล่ (Inventory & Parts)', subtitle: 'จัดการสต๊อกสินค้า จุดสั่งซื้อขั้นต่ำ และพิมพ์สติกเกอร์บาร์โค้ด' },
      crm: { title: 'ลูกค้าสัมพันธ์ (CRM & Service History)', subtitle: 'ประวัติลูกค้า ทะเบียนรถ และประวัติการซ่อมบำรุง' },
      reports: { title: 'รายงานและงบการเงิน (Reports & P&L Statement)', subtitle: 'สรุปรายได้ ต้นทุน กำไรสุทธิรายเดือน และพิมพ์งบการเงิน A4' },
      settings: { title: 'พนักงานและตั้งค่าระบบ (Settings & Staff)', subtitle: 'จัดการผู้ใช้ ข้อมูลร้าน โลโก้ ภาษี และขนาดฟอนต์ใบเสร็จ' }
    };

    if (titles[tabId]) {
      const pageTitle = document.getElementById('page-title');
      const pageSub = document.getElementById('page-subtitle');
      if (pageTitle) pageTitle.textContent = titles[tabId].title;
      if (pageSub) pageSub.textContent = titles[tabId].subtitle;
    }

    // Tab-specific refreshes inside try...catch
    try {
      if (tabId === 'repairs' && window.Repairs) Repairs.loadInitialData();
      if (tabId === 'documents' && window.Documents) {
        Documents.loadQuotations();
        Documents.loadExpenses();
      }
      if (tabId === 'inventory' && window.Inventory) Inventory.loadProducts();
      if (tabId === 'reports' && window.Reports) {
        Reports.loadDashboard();
        Reports.loadOrders();
        Reports.loadMonthlyPnL();
      }
      if (tabId === 'crm' && window.CRM) CRM.loadCustomers();
      if (tabId === 'pos' && window.POS) {
        POS.loadCatalog();
        POS.loadUnbilledJobs();
      }
    } catch (err) {
      console.error(`Error refreshing tab ${tabId}:`, err);
    }
  },

  startClock() {
    const clockElem = document.getElementById('live-clock');
    const update = () => {
      const now = new Date();
      if (clockElem) clockElem.textContent = now.toLocaleTimeString('th-TH');
    };
    update();
    setInterval(update, 1000);
  },

  requestManagerPin(reasonText, callback) {
    if (this.isAdmin()) {
      callback();
      return;
    }
    this.pendingManagerAction = callback;
    const reasonEl = document.getElementById('pin-modal-reason');
    const pinInp = document.getElementById('manager-pin-input');
    const errEl = document.getElementById('pin-error-msg');
    const modal = document.getElementById('modal-manager-pin');

    if (reasonEl) reasonEl.textContent = reasonText;
    if (pinInp) pinInp.value = '';
    if (errEl) errEl.style.display = 'none';
    if (modal) modal.style.display = 'flex';
    if (pinInp) pinInp.focus();
  },

  async verifyManagerPinSubmit() {
    const pin = document.getElementById('manager-pin-input')?.value;
    const errorMsg = document.getElementById('pin-error-msg');

    try {
      await API.verifyPin(pin);
      document.getElementById('modal-manager-pin').style.display = 'none';
      if (typeof this.pendingManagerAction === 'function') {
        this.pendingManagerAction();
        this.pendingManagerAction = null;
      }
    } catch (err) {
      if (errorMsg) {
        errorMsg.textContent = err.message || 'รหัส PIN ไม่ถูกต้อง';
        errorMsg.style.display = 'block';
      }
    }
  }
};

window.App = App;

// Bootstrap Application on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
