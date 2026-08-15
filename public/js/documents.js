/**
 * Documents, Quotations, Invoicing & Petty Cash Module
 */

const Documents = {
  quotations: [],
  expenses: [],
  activeSubtab: 'quotations',
  quoteItems: [],

  init() {
    this.bindEvents();
    this.loadQuotations();
    this.loadExpenses();
  },

  bindEvents() {
    // Subtab switching
    document.querySelectorAll('.doc-subtabs-bar .btn-doc-subtab').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const sub = e.currentTarget.dataset.subtab;
        this.switchSubtab(sub);
      });
    });

    // Search filters
    const quoteSearch = document.getElementById('quote-search-input');
    if (quoteSearch) {
      quoteSearch.addEventListener('input', () => this.renderQuotationsTable());
    }
    const invSearch = document.getElementById('invoice-search-input');
    if (invSearch) {
      invSearch.addEventListener('input', () => this.renderInvoicesTable());
    }
    const expSearch = document.getElementById('expense-search-input');
    if (expSearch) {
      expSearch.addEventListener('input', () => this.renderExpensesTable());
    }

    // Modal triggers
    document.getElementById('btn-open-add-quotation').addEventListener('click', () => {
      this.openQuotationModal('quotation');
    });
    document.getElementById('btn-open-add-invoice').addEventListener('click', () => {
      this.openQuotationModal('invoice');
    });
    document.getElementById('btn-open-add-expense').addEventListener('click', () => {
      this.openExpenseModal();
    });

    // Close buttons
    document.getElementById('btn-close-quotation').addEventListener('click', () => {
      document.getElementById('modal-quotation').style.display = 'none';
    });
    document.getElementById('btn-cancel-quotation').addEventListener('click', () => {
      document.getElementById('modal-quotation').style.display = 'none';
    });

    document.getElementById('btn-close-expense').addEventListener('click', () => {
      document.getElementById('modal-expense-entry').style.display = 'none';
    });
    document.getElementById('btn-cancel-expense').addEventListener('click', () => {
      document.getElementById('modal-expense-entry').style.display = 'none';
    });

    document.getElementById('btn-close-doc-modal').addEventListener('click', () => {
      document.getElementById('modal-print-doc').style.display = 'none';
    });
    document.getElementById('btn-cancel-doc-modal').addEventListener('click', () => {
      document.getElementById('modal-print-doc').style.display = 'none';
    });
    document.getElementById('btn-do-print-doc').addEventListener('click', () => {
      window.print();
    });

    // Add item row in quotation
    document.getElementById('btn-quote-add-row').addEventListener('click', () => {
      this.addQuoteItemRow();
    });

    // Discount change in quotation
    document.getElementById('quote-discount').addEventListener('input', () => {
      this.calculateQuoteTotal();
    });

    // Form submits
    document.getElementById('form-quotation').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveQuotation();
    });

    document.getElementById('form-expense').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveExpense();
    });
  },

  switchSubtab(subtab) {
    this.activeSubtab = subtab;
    document.querySelectorAll('.doc-subtabs-bar .btn-doc-subtab').forEach(b => {
      b.classList.toggle('active', b.dataset.subtab === subtab);
    });

    document.getElementById('panel-doc-quotations').style.display = subtab === 'quotations' ? 'block' : 'none';
    document.getElementById('panel-doc-invoices').style.display = subtab === 'invoices' ? 'block' : 'none';
    document.getElementById('panel-doc-expenses').style.display = subtab === 'expenses' ? 'block' : 'none';
  },

  async loadQuotations() {
    try {
      const res = await API.getQuotations();
      this.quotations = res.quotations || [];
      this.renderQuotationsTable();
      this.renderInvoicesTable();
    } catch (err) {
      console.error('Failed to load quotations:', err);
    }
  },

  async loadExpenses() {
    try {
      const res = await API.getExpenses();
      this.expenses = res.expenses || [];
      this.renderExpensesTable();
    } catch (err) {
      console.error('Failed to load expenses:', err);
    }
  },

  renderQuotationsTable() {
    const tbody = document.getElementById('quotations-table-body');
    const q = (document.getElementById('quote-search-input')?.value || '').toLowerCase().trim();
    let list = this.quotations.filter(d => d.doc_type === 'quotation' || !d.doc_type);

    if (q) {
      list = list.filter(d =>
        d.quotation_no.toLowerCase().includes(q) ||
        (d.customer_name && d.customer_name.toLowerCase().includes(q)) ||
        (d.device_info && d.device_info.toLowerCase().includes(q))
      );
    }

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">ยังไม่มีเอกสารใบเสนอราคา</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(d => {
      const dateStr = new Date(d.created_at).toLocaleDateString('th-TH');
      return `
        <tr>
          <td><strong style="color:#2563eb;">${d.quotation_no}</strong></td>
          <td>${dateStr}</td>
          <td><b>${d.customer_name}</b> <small style="display:block; color:#64748b;">${d.customer_phone || ''}</small></td>
          <td>${d.device_info || '-'}</td>
          <td class="text-right font-bold" style="color:#0f172a;">${ReceiptEngine.formatMoney(d.total_amount)}</td>
          <td class="text-center">
            <span class="badge ${d.status === 'approved' ? 'badge-success' : 'badge-primary'}">
              ${d.status === 'approved' ? 'อนุมัติแล้ว' : 'รออนุมัติ'}
            </span>
          </td>
          <td class="text-center">
            <div style="display:flex; justify-content:center; gap:4px;">
              <button class="btn-outline btn-xs" onclick="Documents.printDocument(${d.quotation_id})">🖨️ พิมพ์</button>
              <button class="btn-secondary btn-xs" onclick="Documents.openEditQuotation(${d.quotation_id})">✏️</button>
              <button class="btn-text-danger" onclick="Documents.deleteQuotation(${d.quotation_id})">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  renderInvoicesTable() {
    const tbody = document.getElementById('invoices-table-body');
    const q = (document.getElementById('invoice-search-input')?.value || '').toLowerCase().trim();
    let list = this.quotations.filter(d => d.doc_type === 'invoice');

    if (q) {
      list = list.filter(d =>
        d.quotation_no.toLowerCase().includes(q) ||
        (d.customer_name && d.customer_name.toLowerCase().includes(q))
      );
    }

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">ยังไม่มีเอกสารใบแจ้งหนี้/วางบิล</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(d => {
      const dateStr = new Date(d.created_at).toLocaleDateString('th-TH');
      return `
        <tr>
          <td><strong style="color:#1e40af;">${d.quotation_no}</strong></td>
          <td>${dateStr}</td>
          <td><b>${d.customer_name}</b> <small style="display:block; color:#64748b;">${d.customer_phone || ''}</small></td>
          <td>${d.device_info || '-'}</td>
          <td class="text-right font-bold" style="color:#15803d;">${ReceiptEngine.formatMoney(d.total_amount)}</td>
          <td class="text-center"><span class="badge badge-warning">รอรับชำระ</span></td>
          <td class="text-center">
            <div style="display:flex; justify-content:center; gap:4px;">
              <button class="btn-outline btn-xs" onclick="Documents.printDocument(${d.quotation_id})">🖨️ พิมพ์</button>
              <button class="btn-secondary btn-xs" onclick="Documents.openEditQuotation(${d.quotation_id})">✏️</button>
              <button class="btn-text-danger" onclick="Documents.deleteQuotation(${d.quotation_id})">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  renderExpensesTable() {
    const tbody = document.getElementById('expenses-table-body');
    const q = (document.getElementById('expense-search-input')?.value || '').toLowerCase().trim();
    let list = [...this.expenses];

    if (q) {
      list = list.filter(e =>
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.user_name && e.user_name.toLowerCase().includes(q))
      );
    }

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">ยังไม่มีรายการรายจ่ายเงินสดย่อย</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(e => {
      const dateStr = new Date(e.created_at).toLocaleString('th-TH');
      return `
        <tr>
          <td>${dateStr}</td>
          <td><b>${e.title}</b> ${e.note ? `<small style="display:block; color:#64748b;">${e.note}</small>` : ''}</td>
          <td><span class="badge">${e.category}</span></td>
          <td>${e.payment_method === 'cash' ? '💵 เงินสด' : '🏦 โอนเงิน'}</td>
          <td>${e.user_name || '-'}</td>
          <td class="text-right font-bold" style="color:#dc2626;">-${ReceiptEngine.formatMoney(e.amount)}</td>
          <td class="text-center">
            <button class="btn-text-danger" onclick="Documents.deleteExpense(${e.expense_id})">🗑️ ลบ</button>
          </td>
        </tr>
      `;
    }).join('');
  },

  openQuotationModal(type = 'quotation') {
    document.getElementById('form-quotation').reset();
    document.getElementById('quote-doc-id').value = '';
    document.getElementById('quote-doc-type').value = type;

    const isInv = type === 'invoice';
    document.getElementById('modal-quotation-title').textContent = isInv ? '🧾 สร้างใบแจ้งหนี้ / ใบวางบิลใหม่ (Invoice)' : '📑 สร้างใบเสนอราคาใหม่ (Quotation)';

    this.quoteItems = [
      { item_name: 'บริการตรวจเช็คและบำรุงรักษา', quantity: 1, unit_price: 500, subtotal: 500 }
    ];
    this.renderQuoteItemRows();
    document.getElementById('modal-quotation').style.display = 'flex';
  },

  openEditQuotation(id) {
    const doc = this.quotations.find(q => q.quotation_id === Number(id));
    if (!doc) return;

    document.getElementById('quote-doc-id').value = doc.quotation_id;
    document.getElementById('quote-doc-type').value = doc.doc_type || 'quotation';
    document.getElementById('quote-cust-name').value = doc.customer_name || '';
    document.getElementById('quote-cust-phone').value = doc.customer_phone || '';
    document.getElementById('quote-cust-tax').value = doc.customer_tax_id || '';
    document.getElementById('quote-cust-address').value = doc.customer_address || '';
    document.getElementById('quote-device-info').value = doc.device_info || '';
    document.getElementById('quote-notes').value = doc.notes || '';
    document.getElementById('quote-discount').value = doc.discount_amount || 0;

    this.quoteItems = doc.items && doc.items.length > 0 ? [...doc.items] : [
      { item_name: 'รายการตรวจซ่อม', quantity: 1, unit_price: 500, subtotal: 500 }
    ];
    this.renderQuoteItemRows();
    document.getElementById('modal-quotation').style.display = 'flex';
  },

  addQuoteItemRow() {
    this.quoteItems.push({ item_name: '', quantity: 1, unit_price: 0, subtotal: 0 });
    this.renderQuoteItemRows();
  },

  removeQuoteItemRow(idx) {
    this.quoteItems.splice(idx, 1);
    this.renderQuoteItemRows();
  },

  updateQuoteItem(idx, field, val) {
    if (!this.quoteItems[idx]) return;
    if (field === 'item_name') {
      this.quoteItems[idx].item_name = val;
    } else if (field === 'quantity') {
      this.quoteItems[idx].quantity = Number(val) || 1;
    } else if (field === 'unit_price') {
      this.quoteItems[idx].unit_price = Number(val) || 0;
    }
    this.quoteItems[idx].subtotal = this.quoteItems[idx].quantity * this.quoteItems[idx].unit_price;
    this.calculateQuoteTotal();
  },

  renderQuoteItemRows() {
    const tbody = document.getElementById('quote-items-table-body');
    tbody.innerHTML = this.quoteItems.map((it, idx) => `
      <tr>
        <td>
          <input type="text" class="form-control" value="${it.item_name}" placeholder="ชื่อสินค้า/ค่าบริการ..." oninput="Documents.updateQuoteItem(${idx}, 'item_name', this.value)" required>
        </td>
        <td>
          <input type="number" class="form-control text-center" value="${it.quantity}" min="1" oninput="Documents.updateQuoteItem(${idx}, 'quantity', this.value)">
        </td>
        <td>
          <input type="number" class="form-control text-right" value="${it.unit_price}" step="any" oninput="Documents.updateQuoteItem(${idx}, 'unit_price', this.value)">
        </td>
        <td class="text-right font-bold" id="quote-row-sub-${idx}">
          ${ReceiptEngine.formatMoney(it.subtotal)}
        </td>
        <td class="text-center">
          <button type="button" class="btn-text-danger" onclick="Documents.removeQuoteItemRow(${idx})">✕</button>
        </td>
      </tr>
    `).join('');
    this.calculateQuoteTotal();
  },

  calculateQuoteTotal() {
    const subtotal = this.quoteItems.reduce((sum, it) => sum + (it.quantity * it.unit_price), 0);
    const discount = Number(document.getElementById('quote-discount').value) || 0;
    const total = Math.max(0, subtotal - discount);

    this.quoteItems.forEach((it, idx) => {
      const el = document.getElementById(`quote-row-sub-${idx}`);
      if (el) el.textContent = ReceiptEngine.formatMoney(it.quantity * it.unit_price);
    });

    document.getElementById('quote-grand-total').textContent = ReceiptEngine.formatMoney(total);
  },

  async saveQuotation() {
    const id = document.getElementById('quote-doc-id').value;
    const type = document.getElementById('quote-doc-type').value;
    const subtotal = this.quoteItems.reduce((sum, it) => sum + (it.quantity * it.unit_price), 0);
    const discount = Number(document.getElementById('quote-discount').value) || 0;
    const total = Math.max(0, subtotal - discount);
    const currentUser = App.getCurrentUser();

    const payload = {
      doc_type: type,
      customer_name: document.getElementById('quote-cust-name').value.trim(),
      customer_phone: document.getElementById('quote-cust-phone').value.trim(),
      customer_tax_id: document.getElementById('quote-cust-tax').value.trim(),
      customer_address: document.getElementById('quote-cust-address').value.trim(),
      device_info: document.getElementById('quote-device-info').value.trim(),
      notes: document.getElementById('quote-notes').value.trim(),
      items: this.quoteItems,
      subtotal_amount: subtotal,
      discount_amount: discount,
      total_amount: total,
      created_by: currentUser.full_name
    };

    try {
      let savedDoc;
      if (id) {
        const res = await API.updateQuotation(id, payload);
        savedDoc = res.quotation;
      } else {
        const res = await API.createQuotation(payload);
        savedDoc = res.quotation;
      }

      SoundEngine.playScanBeep();
      document.getElementById('modal-quotation').style.display = 'none';
      await this.loadQuotations();

      // Show print preview
      this.printDocument(savedDoc.quotation_id);
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการบันทึกเอกสาร: ' + err.message);
    }
  },

  async deleteQuotation(id) {
    if (confirm('คุณแน่ใจหรือไม่ว่าต้องการลบเอกสารนี้?')) {
      try {
        await API.deleteQuotation(id);
        await this.loadQuotations();
      } catch (err) {
        alert('ลบเอกสารไม่สำเร็จ: ' + err.message);
      }
    }
  },

  async printDocument(id) {
    try {
      const res = await API.getQuotation(id);
      const doc = res.quotation;
      const settings = window.POS ? window.POS.settings : {};
      const html = ReceiptEngine.renderQuotationDocumentHTML(doc, settings);
      document.getElementById('printable-quotation-sheet').innerHTML = html;
      document.getElementById('modal-print-doc').style.display = 'flex';
    } catch (err) {
      alert('ไม่สามารถเปิดเอกสารได้: ' + err.message);
    }
  },

  // Expenses methods
  openExpenseModal() {
    document.getElementById('form-expense').reset();
    document.getElementById('modal-expense-entry').style.display = 'flex';
  },

  async saveExpense() {
    const currentUser = App.getCurrentUser();
    const payload = {
      title: document.getElementById('exp-title').value.trim(),
      category: document.getElementById('exp-category').value,
      amount: Number(document.getElementById('exp-amount').value),
      payment_method: document.getElementById('exp-payment-method').value,
      note: document.getElementById('exp-note').value.trim(),
      user_id: currentUser.user_id,
      user_name: currentUser.full_name
    };

    try {
      await API.createExpense(payload);
      SoundEngine.playScanBeep();
      document.getElementById('modal-expense-entry').style.display = 'none';
      await this.loadExpenses();
      if (window.Reports && Reports.loadMonthlyPnL) Reports.loadMonthlyPnL();
    } catch (err) {
      alert('บันทึกรายจ่ายไม่สำเร็จ: ' + err.message);
    }
  },

  async deleteExpense(id) {
    if (confirm('คุณแน่ใจหรือไม่ว่าต้องการลบรายการรายจ่ายนี้?')) {
      try {
        await API.deleteExpense(id);
        await this.loadExpenses();
        if (window.Reports && Reports.loadMonthlyPnL) Reports.loadMonthlyPnL();
      } catch (err) {
        alert('ลบรายจ่ายไม่สำเร็จ: ' + err.message);
      }
    }
  }
};

window.Documents = Documents;
