/**
 * API Client Service for POS & Workshop System
 */

const API = {
  baseUrl: '/api',

  async request(endpoint, options = {}) {
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    };

    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }

    try {
      const res = await fetch(`${this.baseUrl}${endpoint}`, config);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
      }
      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      throw err;
    }
  },

  // Auth
  login(credentials) { return this.request('/auth/login', { method: 'POST', body: credentials }); },
  verifyPin(pin) { return this.request('/auth/verify-pin', { method: 'POST', body: { pin } }); },

  // Settings
  getSettings() { return this.request('/settings'); },
  updateSettings(data) { return this.request('/settings', { method: 'PUT', body: data }); },

  // Products & Inventory
  getProducts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/products?${query}`);
  },
  getProduct(id) { return this.request(`/products/${id}`); },
  createProduct(data) { return this.request('/products', { method: 'POST', body: data }); },
  updateProduct(id, data) { return this.request(`/products/${id}`, { method: 'PUT', body: data }); },
  adjustStock(id, amount, reason) { return this.request(`/products/${id}/adjust-stock`, { method: 'POST', body: { amount, reason } }); },
  deleteProduct(id) { return this.request(`/products/${id}`, { method: 'DELETE' }); },

  // Job Orders (Repair & Service)
  getJobOrders(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/job-orders?${query}`);
  },
  getJobOrder(id) { return this.request(`/job-orders/${id}`); },
  createJobOrder(data) { return this.request('/job-orders', { method: 'POST', body: data }); },
  updateJobOrder(id, data) { return this.request(`/job-orders/${id}`, { method: 'PUT', body: data }); },
  addJobLabor(jobId, laborData) { return this.request(`/job-orders/${jobId}/labor`, { method: 'POST', body: laborData }); },
  addJobPart(jobId, item) { return this.request(`/job-orders/${jobId}/parts`, { method: 'POST', body: item }); },
  removeJobPart(itemId) { return this.request(`/job-orders/parts/${itemId}`, { method: 'DELETE' }); },
  deleteJobOrder(id) { return this.request(`/job-orders/${id}`, { method: 'DELETE' }); },

  // Orders & POS Checkout
  getOrders(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/orders?${query}`);
  },
  getOrder(id) { return this.request(`/orders/${id}`); },
  createOrder(data) { return this.request('/orders', { method: 'POST', body: data }); },
  adminUpdateOrder(id, data) { return this.request(`/orders/${id}`, { method: 'PUT', body: data }); },
  voidOrder(id, managerPin, reason) { return this.request(`/orders/${id}/void`, { method: 'POST', body: { manager_pin: managerPin, reason } }); },

  // Customers & CRM
  getCustomers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/customers?${query}`);
  },
  getCustomer(id) { return this.request(`/customers/${id}`); },
  createCustomer(data) { return this.request('/customers', { method: 'POST', body: data }); },
  updateCustomer(id, data) { return this.request(`/customers/${id}`, { method: 'PUT', body: data }); },
  deleteCustomer(id) { return this.request(`/customers/${id}`, { method: 'DELETE' }); },

  // Users & Staff Management
  getUsers() { return this.request('/users'); },
  getTechnicians() { return this.request('/technicians'); },
  createUser(data) { return this.request('/users', { method: 'POST', body: data }); },
  updateUser(id, data) { return this.request(`/users/${id}`, { method: 'PUT', body: data }); },
  deleteUser(id) { return this.request(`/users/${id}`, { method: 'DELETE' }); },

  // Expenses & Petty Cash
  getExpenses(year, month) {
    const query = year && month ? `?year=${year}&month=${month}` : '';
    return this.request(`/expenses${query}`);
  },
  createExpense(data) { return this.request('/expenses', { method: 'POST', body: data }); },
  deleteExpense(id) { return this.request(`/expenses/${id}`, { method: 'DELETE' }); },

  // Quotations & Invoices
  getQuotations(type) {
    const query = type ? `?type=${type}` : '';
    return this.request(`/quotations${query}`);
  },
  getQuotation(id) { return this.request(`/quotations/${id}`); },
  createQuotation(data) { return this.request('/quotations', { method: 'POST', body: data }); },
  updateQuotation(id, data) { return this.request(`/quotations/${id}`, { method: 'PUT', body: data }); },
  deleteQuotation(id) { return this.request(`/quotations/${id}`, { method: 'DELETE' }); },

  // Reports & Financial Statements
  getDashboardMetrics() { return this.request('/reports/dashboard'); },
  getMonthlyPnL(year, month) {
    const query = year && month ? `?year=${year}&month=${month}` : '';
    return this.request(`/reports/monthly-pnl${query}`);
  }
};

window.API = API;
