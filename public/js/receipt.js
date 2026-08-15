/**
 * Receipt, Quotation, Invoicing & QR Code Generation Engine
 * Handles Thai PromptPay EMVCo Payload, A5 Official Invoices, Thermal Receipts, Barcode Labels & Font Customization
 */

const ReceiptEngine = {
  // Thai Baht Text Converter (แปลงตัวเลขเป็นตัวหนังสือบาทไทย)
  bahtText(num) {
    if (isNaN(num) || num === null || num === undefined) return '';
    num = Number(num);
    if (num === 0) return 'ศูนย์บาทถ้วน';

    const numbers = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
    const units = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

    let numStr = num.toFixed(2);
    let [integerPart, decimalPart] = numStr.split('.');

    function convertGroup(groupStr) {
      let result = '';
      const len = groupStr.length;
      for (let i = 0; i < len; i++) {
        const digit = parseInt(groupStr[i], 10);
        const position = len - i - 1;

        if (digit !== 0) {
          if (position === 0 && digit === 1 && len > 1 && parseInt(groupStr[len - 2], 10) !== 0) {
            result += 'เอ็ด';
          } else if (position === 1 && digit === 1) {
            result += '';
          } else if (position === 1 && digit === 2) {
            result += 'ยี่';
          } else {
            result += numbers[digit];
          }
          result += units[position];
        }
      }
      return result;
    }

    let text = '';
    // Handle integer part
    if (integerPart.length > 6) {
      const millions = integerPart.slice(0, -6);
      const remainder = integerPart.slice(-6);
      text += convertGroup(millions) + 'ล้าน' + convertGroup(remainder) + 'บาท';
    } else {
      text += convertGroup(integerPart) + 'บาท';
    }

    // Handle decimal part
    if (parseInt(decimalPart, 10) === 0) {
      text += 'ถ้วน';
    } else {
      const dec1 = parseInt(decimalPart[0], 10);
      const dec2 = parseInt(decimalPart[1], 10);

      if (dec1 > 0) {
        if (dec1 === 1) text += 'สิบ';
        else if (dec1 === 2) text += 'ยี่สิบ';
        else text += numbers[dec1] + 'สิบ';
      }
      if (dec2 > 0) {
        if (dec2 === 1 && dec1 > 0) text += 'เอ็ด';
        else text += numbers[dec2];
      }
      text += 'สตางค์';
    }

    return text;
  },

  // EMVCo PromptPay Payload Generator (Thailand Standard)
  generatePromptPayPayload(target, amount = 0) {
    target = String(target || '0981329124').replace(/[^0-9]/g, '');
    let targetType = '01'; // Default: Mobile phone (01)
    let formattedTarget = target;

    if (target.length === 10) {
      targetType = '01';
      formattedTarget = '0066' + target.substring(1);
    } else if (target.length === 13) {
      targetType = '02';
      formattedTarget = target;
    }

    const targetFormattedLength = String(formattedTarget.length).padStart(2, '0');
    const merchantInfo = `0016A000000677010111${targetType}${targetFormattedLength}${formattedTarget}`;

    let payload = '';
    payload += '000201'; // Payload Format Indicator
    payload += amount > 0 ? '010212' : '010211'; // Dynamic vs Static
    payload += `29${String(merchantInfo.length).padStart(2, '0')}${merchantInfo}`;
    payload += '5802TH'; // Country Code TH
    payload += '5303764'; // Currency THB (764)

    if (amount > 0) {
      const amtStr = Number(amount).toFixed(2);
      payload += `54${String(amtStr.length).padStart(2, '0')}${amtStr}`;
    }

    payload += '6304';
    const crc = this.crc16(payload);
    return payload + crc;
  },

  crc16(data) {
    let crc = 0xFFFF;
    for (let i = 0; i < data.length; i++) {
      let x = ((crc >> 8) ^ data.charCodeAt(i)) & 0xFF;
      x ^= x >> 4;
      crc = ((crc << 8) ^ (x << 12) ^ (x << 5) ^ x) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  },

  // Format Currency
  formatMoney(num) {
    return '฿' + Number(num || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },

  // Render PromptPay QR Code directly into DOM element
  renderPromptPayQR(container, target, amount = 0, size = 180) {
    const payload = this.generatePromptPayPayload(target, amount);
    const elem = typeof container === 'string' ? document.getElementById(container) : container;
    if (!elem) return;

    elem.innerHTML = '';
    if (window.QRCode) {
      new QRCode(elem, {
        text: payload,
        width: size,
        height: size,
        colorDark: '#000000',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel ? QRCode.CorrectLevel.M : 0
      });
    }
  },

  // Main Receipt Dispatcher (Supports 'a5', '80mm', '58mm')
  renderThermalReceiptHTML(order, settings, paperWidth = 'a5') {
    if (paperWidth === 'a5' || paperWidth === 'A5') {
      return this.renderA5ReceiptHTML(order, settings);
    }
    return this.renderRollReceiptHTML(order, settings, paperWidth);
  },

  // =========================================================================
  // 1. OFFICIAL A5 RECEIPT & TAX INVOICE (ขนาด A5 - 148 x 210 มม.)
  // =========================================================================
  renderA5ReceiptHTML(order, settings) {
    const storeName = settings.store_name?.value || 'DDservice';
    const branch = settings.store_branch?.value || 'สกลนคร 1';
    const address = settings.store_address?.value || '';
    const phone = settings.store_phone?.value || '';
    const taxId = settings.store_tax_id?.value || '';
    const logoUrl = settings.store_logo?.value || '';
    const headerMsg = settings.receipt_header?.value || '';
    const footerMsg = settings.receipt_footer?.value || '';
    const fontSize = settings.receipt_font_size?.value || 'medium';

    const dateObj = new Date(order.created_at || Date.now());
    const dateStr = dateObj.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = dateObj.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

    const isJobOrder = Boolean(order.job_id);

    // Retrieve linked job info if available
    let jobInfoHTML = '';
    if (isJobOrder && window.Repairs) {
      const job = Repairs.jobOrders.find(j => j.job_id === Number(order.job_id));
      if (job) {
        const isCar = job.job_type === 'car';
        const dev = job.device_info || {};
        if (isCar) {
          jobInfoHTML = `
            <div><b>ทะเบียนรถ:</b> <span style="font-weight:700; color:#1e40af;">${dev.license_plate || '-'}</span> | <b>ยี่ห้อ/รุ่น:</b> ${dev.brand_model || '-'} (${dev.color || '-'})</div>
            <div><b>เลขไมล์:</b> ${dev.mileage || '-'} | <b>ช่างผู้รับผิดชอบ:</b> ${job.technician_name || '-'}</div>
          `;
        } else {
          jobInfoHTML = `
            <div><b>ประเภท:</b> ${dev.appliance_type || '-'} | <b>ยี่ห้อ/รุ่น:</b> ${dev.brand_model || '-'}</div>
            <div><b>S/N:</b> ${dev.serial_number || '-'} | <b>ช่างผู้รับผิดชอบ:</b> ${job.technician_name || '-'}</div>
          `;
        }
      }
    }

    // Build Item Rows for A5 Grid
    let itemRows = '';
    const items = order.items || [];
    items.forEach((it, idx) => {
      const isLabor = it.item_type === 'labor';
      const itemCode = it.product_id ? `SKU-${it.product_id}` : (isLabor ? 'LABOR' : 'SVC');
      itemRows += `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="text-center" style="font-size:11px; color:#475569;">${itemCode}</td>
          <td>
            <div style="font-weight:600; color:#0f172a;">${isLabor ? '🔧 [ค่าแรงบริการ] ' : ''}${it.product_name}</div>
          </td>
          <td class="text-center font-bold">${it.quantity}</td>
          <td class="text-right">${this.formatMoney(it.unit_price)}</td>
          <td class="text-right font-bold">${this.formatMoney(it.subtotal)}</td>
        </tr>
      `;
    });

    // Fill blank rows to keep A5 balanced if few items
    const minRows = 4;
    if (items.length < minRows) {
      for (let i = items.length; i < minRows; i++) {
        itemRows += `
          <tr class="blank-row">
            <td class="text-center" style="color:#cbd5e1;">${i + 1}</td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
          </tr>
        `;
      }
    }

    const paymentLabel = {
      cash: '💵 เงินสด (Cash)',
      promptpay: '📱 พร้อมเพย์ QR (PromptPay)',
      credit_card: '💳 บัตรเครดิต (Credit Card)',
      transfer: '🏦 โอนเงินผ่านธนาคาร (Bank Transfer)'
    }[order.payment_method] || order.payment_method;

    const thaiBaht = this.bahtText(order.total_amount);

    return `
      <div class="receipt-a5 font-receipt-${fontSize}" id="receipt-a5-sheet">
        <!-- A5 Document Header -->
        <div class="a5-header-grid">
          <div class="a5-store-info">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
              ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="max-height:48px; max-width:90px; object-fit:contain; border-radius:4px;">` : ''}
              <div>
                <div class="a5-store-title">${storeName}</div>
                <div class="a5-store-branch">${branch}</div>
              </div>
            </div>
            <div class="a5-store-text">${address}</div>
            <div class="a5-store-text"><b>โทรศัพท์:</b> ${phone}</div>
            ${taxId ? `<div class="a5-store-text"><b>เลขประจำตัวผู้เสียภาษีอากร:</b> ${taxId}</div>` : ''}
          </div>

          <div class="a5-doc-meta-box">
            <div class="a5-doc-title">ใบเสร็จรับเงิน / ใบกำกับภาษี</div>
            <div class="a5-doc-subtitle">RECEIPT / TAX INVOICE (A5)</div>
            <div class="a5-meta-table">
              <div class="meta-row"><span>เลขที่บิล (No.):</span> <b>${order.receipt_no}</b></div>
              <div class="meta-row"><span>วันที่ (Date):</span> <span>${dateStr}</span></div>
              <div class="meta-row"><span>เวลา (Time):</span> <span>${timeStr} น.</span></div>
              <div class="meta-row"><span>แคชเชียร์ (Cashier):</span> <span>${order.cashier_name || 'พนักงาน'}</span></div>
            </div>
          </div>
        </div>

        <!-- Customer & Service Vehicle Card (2 Columns) -->
        <div class="a5-cust-vehicle-card">
          <div class="cust-col">
            <div class="col-heading">👤 ข้อมูลลูกค้า (Customer Details)</div>
            <div><b>ชื่อลูกค้า:</b> <span style="font-size:13.5px; font-weight:700;">${order.customer_name || 'ลูกค้าทั่วไป (หน้าร้าน)'}</span></div>
            ${order.customer_phone ? `<div><b>โทรศัพท์:</b> ${order.customer_phone}</div>` : ''}
            ${order.customer_address ? `<div><b>ที่อยู่:</b> ${order.customer_address}</div>` : ''}
            ${order.customer_tax_id ? `<div><b>เลขผู้เสียภาษี:</b> ${order.customer_tax_id}</div>` : ''}
          </div>

          <div class="service-col">
            <div class="col-heading">${isJobOrder ? '🚗 ข้อมูลงานบริการ/ยานยนต์ (Service Info)' : '🛒 ข้อมูลการซื้อขาย (Sale Info)'}</div>
            ${isJobOrder ? `
              <div><b>เลขที่ใบสั่งซ่อม:</b> <span style="color:#2563eb; font-weight:700;">JOB-${order.job_id}</span></div>
              ${jobInfoHTML}
            ` : `
              <div><b>ประเภทรายการ:</b> การขายปลีกหน้าร้าน (Retail Store Sale)</div>
              <div><b>จุดบริการ:</b> เคาน์เตอร์ชำระเงินหน้าร้าน</div>
            `}
          </div>
        </div>

        <!-- Itemized Table -->
        <table class="a5-table">
          <thead>
            <tr>
              <th style="width: 38px;" class="text-center">ลำดับ</th>
              <th style="width: 70px;" class="text-center">รหัส</th>
              <th>รายการสินค้า / ค่าแรงบริการ (Description)</th>
              <th style="width: 50px;" class="text-center">จำนวน</th>
              <th style="width: 95px;" class="text-right">ราคา/หน่วย</th>
              <th style="width: 105px;" class="text-right">จำนวนเงิน (บาท)</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
        </table>

        <!-- A5 Bottom Summary Grid -->
        <div class="a5-summary-grid">
          <!-- Left: Thai Baht Text & Payment -->
          <div class="a5-summary-left">
            <div class="baht-text-box">
              <span style="font-size:11px; color:#475569;">จำนวนเงินตัวอักษร:</span>
              <div class="baht-text-content">( ${thaiBaht} )</div>
            </div>

            <div class="a5-payment-info-box">
              <div class="pay-line"><b>วิธีการชำระเงิน:</b> ${paymentLabel}</div>
              ${order.payment_method === 'cash' ? `
                <div class="pay-line">
                  <span>รับเงินสด: <b>${this.formatMoney(order.cash_received)}</b></span>
                  <span style="margin-left:14px;">เงินทอน: <b style="color:#15803d;">${this.formatMoney(order.change_given)}</b></span>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Right: Numeric Calculations & Grand Total -->
          <div class="a5-summary-right">
            <div class="calc-row">
              <span>รวมเป็นเงิน (Subtotal):</span>
              <span>${this.formatMoney(order.subtotal_amount)}</span>
            </div>
            ${order.discount_amount > 0 ? `
              <div class="calc-row text-danger">
                <span>ส่วนลด (Discount):</span>
                <span>-${this.formatMoney(order.discount_amount)}</span>
              </div>
            ` : ''}
            <div class="calc-row" style="font-size:11px; color:#64748b;">
              <span>ภาษีมูลค่าเพิ่ม VAT ${order.vat_rate}% (${order.vat_type === 'inclusive' ? 'รวมใน' : (order.vat_type === 'exclusive' ? 'แยกนอก' : 'ไม่คิด VAT')}):</span>
              <span>${this.formatMoney(order.vat_amount)}</span>
            </div>
            <div class="calc-row-grand-total">
              <span class="grand-label">ยอดสุทธิ (TOTAL)</span>
              <span class="grand-val">${this.formatMoney(order.total_amount)}</span>
            </div>
          </div>
        </div>

        <!-- A5 Signatures & Footer -->
        <div class="a5-signatures-grid">
          <div class="sig-box">
            <div class="sig-line">......................................................................</div>
            <div class="sig-title">( ผู้รับบริการ / ลูกค้า )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>

          <div class="sig-box">
            <div class="sig-line">......................................................................</div>
            <div class="sig-title">( ผู้รับเงิน / แคชเชียร์ : ${order.cashier_name || 'พนักงาน'} )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
        </div>

        <div class="a5-footer-text">
          <span>${footerMsg || 'ขอบพระคุณที่ไว้วางใจใช้บริการ ยินดีให้บริการทุกโอกาส'}</span>
        </div>
      </div>
    `;
  },

  // =========================================================================
  // 2. THERMAL ROLL RECEIPT (58mm / 80mm)
  // =========================================================================
  renderRollReceiptHTML(order, settings, paperWidth = '80mm') {
    const is80 = paperWidth === '80mm';
    const storeName = settings.store_name?.value || 'DDservice';
    const branch = settings.store_branch?.value || 'สกลนคร 1';
    const address = settings.store_address?.value || '';
    const phone = settings.store_phone?.value || '';
    const taxId = settings.store_tax_id?.value || '';
    const logoUrl = settings.store_logo?.value || '';
    const headerMsg = settings.receipt_header?.value || '';
    const footerMsg = settings.receipt_footer?.value || '';
    const fontSize = settings.receipt_font_size?.value || 'medium';

    const dateStr = new Date(order.created_at || Date.now()).toLocaleString('th-TH');

    let itemsRows = '';
    (order.items || []).forEach(it => {
      const isLabor = it.item_type === 'labor';
      itemsRows += `
        <tr>
          <td colspan="3" style="font-weight: 600; padding-top: 4px;">
            ${isLabor ? '🔧 [ค่าแรง] ' : ''}${it.product_name}
          </td>
        </tr>
        <tr>
          <td style="padding-left: 8px; color: #444;">${it.quantity} x ${this.formatMoney(it.unit_price)}</td>
          <td></td>
          <td style="text-align: right; font-weight: bold;">${this.formatMoney(it.subtotal)}</td>
        </tr>
      `;
    });

    const paymentLabel = {
      cash: 'เงินสด (Cash)',
      promptpay: 'พร้อมเพย์ QR (PromptPay)',
      credit_card: 'บัตรเครดิต (Credit Card)',
      transfer: 'โอนเงินผ่านบัญชี (Transfer)'
    }[order.payment_method] || order.payment_method;

    return `
      <div class="thermal-receipt ${is80 ? 'paper-80mm' : 'paper-58mm'} font-receipt-${fontSize}">
        <div class="receipt-header-center">
          ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="max-height:40px; max-width:80px; object-fit:contain; margin-bottom:4px;">` : ''}
          <h3>${storeName}</h3>
          <div><small>${branch}</small></div>
          <div><small>${address}</small></div>
          <div><small>โทร. ${phone}</small></div>
          ${taxId ? `<div><small>เลขประจำตัวผู้เสียภาษี: ${taxId}</small></div>` : ''}
          ${headerMsg ? `<div style="margin-top:4px; font-weight:500;">${headerMsg}</div>` : ''}
        </div>

        <div class="receipt-divider"></div>

        <div style="font-size: 11px;">
          <div class="receipt-line-flex">
            <span>เลขที่บิล: <b>${order.receipt_no}</b></span>
            <span>${order.job_id ? '<span style="color:#0284c7;font-weight:bold;">[บิลงานซ่อม]</span>' : '[ขายปลีก]'}</span>
          </div>
          <div class="receipt-line-flex">
            <span>วันที่: ${dateStr}</span>
          </div>
          <div class="receipt-line-flex">
            <span>ลูกค้า: ${order.customer_name || 'ลูกค้าทั่วไป'}</span>
            <span>แคชเชียร์: ${order.cashier_name || 'พนักงาน'}</span>
          </div>
        </div>

        <div class="receipt-divider"></div>

        <table class="receipt-table">
          <thead>
            <tr style="border-bottom: 1px dashed #000;">
              <th style="text-align: left;">รายการ</th>
              <th></th>
              <th style="text-align: right;">จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <div class="receipt-divider"></div>

        <div style="font-size: 12px;">
          <div class="receipt-line-flex">
            <span>รวมเป็นเงิน (Subtotal):</span>
            <span>${this.formatMoney(order.subtotal_amount)}</span>
          </div>
          ${order.discount_amount > 0 ? `
          <div class="receipt-line-flex" style="color: #dc2626;">
            <span>ส่วนลด (Discount):</span>
            <span>-${this.formatMoney(order.discount_amount)}</span>
          </div>` : ''}
          <div class="receipt-line-flex" style="font-size: 11px; color: #555;">
            <span>ภาษีมูลค่าเพิ่ม VAT ${order.vat_rate}%:</span>
            <span>${this.formatMoney(order.vat_amount)}</span>
          </div>
          
          <div class="receipt-double-divider"></div>

          <div class="receipt-line-flex" style="font-size: 15px; font-weight: bold;">
            <span>ยอดสุทธิ (TOTAL):</span>
            <span>${this.formatMoney(order.total_amount)}</span>
          </div>

          <div class="receipt-divider"></div>

          <div class="receipt-line-flex">
            <span>วิธีชำระ:</span>
            <span>${paymentLabel}</span>
          </div>
          ${order.payment_method === 'cash' ? `
          <div class="receipt-line-flex">
            <span>รับเงิน:</span>
            <span>${this.formatMoney(order.cash_received)}</span>
          </div>
          <div class="receipt-line-flex">
            <span>เงินทอน:</span>
            <span style="font-weight:bold;">${this.formatMoney(order.change_given)}</span>
          </div>` : ''}
        </div>

        <div class="receipt-divider"></div>

        <div style="text-align: center; font-size: 11px; margin-top: 6px;">
          <div>${footerMsg || 'ขอบพระคุณที่ไว้วางใจใช้บริการ'}</div>
          <div style="margin-top: 4px; font-size: 10px; color: #666;">*** ขอบคุณที่ใช้บริการ ***</div>
        </div>
      </div>
    `;
  },

  // =========================================================================
  // 3. JOB ORDER INTAKE SLIP (Job Card)
  // =========================================================================
  renderJobSlipHTML(job, settings) {
    const storeName = settings.store_name?.value || 'DDservice';
    const address = settings.store_address?.value || '';
    const phone = settings.store_phone?.value || '';
    const logoUrl = settings.store_logo?.value || '';
    const dateStr = new Date(job.created_at).toLocaleString('th-TH');

    const isCar = job.job_type === 'car';
    const dev = job.device_info || {};

    return `
      <div class="job-slip" style="padding: 16px; background: #fff; border: 1px solid #000; font-family: 'Sarabun', sans-serif;">
        <div style="text-align: center; border-bottom: 1px solid #000; padding-bottom: 8px; margin-bottom: 8px;">
          ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="max-height:40px; margin-bottom:4px;">` : ''}
          <h3 style="margin: 0; font-size: 16px;">${storeName}</h3>
          <small>${address} | โทร. ${phone}</small>
          <div style="font-weight: bold; margin-top: 4px; font-size: 14px; background: #eee; padding: 2px;">
            📄 ใบรับส่งซ่อม / JOB ORDER SLIP
          </div>
        </div>

        <div style="font-size: 12px; line-height: 1.4;">
          <div><b>เลขที่ใบรับงาน:</b> <span style="font-size: 14px; font-weight: bold;">${job.job_no}</span></div>
          <div><b>วันที่รับเครื่อง/รถ:</b> ${dateStr}</div>
          <div><b>ลูกค้า:</b> ${job.customer_name || '-'} (โทร. ${job.customer_phone || '-'})</div>
          
          <div style="border-top: 1px dashed #ccc; margin: 6px 0;"></div>

          <div style="font-weight: bold; color: #1e40af;">${isCar ? '🚗 ข้อมูลยานยนต์' : '🔌 ข้อมูลเครื่องใช้ไฟฟ้า'}</div>
          ${isCar ? `
            <div><b>ทะเบียน:</b> ${dev.license_plate || '-'} | <b>รุ่น:</b> ${dev.brand_model || '-'}</div>
            <div><b>สี:</b> ${dev.color || '-'} | <b>เลขไมล์:</b> ${dev.mileage || '-'}</div>
          ` : `
            <div><b>ประเภท:</b> ${dev.appliance_type || '-'} | <b>ยี่ห้อ/รุ่น:</b> ${dev.brand_model || '-'}</div>
            <div><b>S/N:</b> ${dev.serial_number || '-'}</div>
            <div><b>อุปกรณ์ที่นำมาด้วย:</b> ${dev.accessories || '-'}</div>
          `}

          <div style="border-top: 1px dashed #ccc; margin: 6px 0;"></div>

          <div><b>อาการเสียที่แจ้ง:</b> ${job.symptoms}</div>
          <div><b>ประเมินราคาเบื้องต้น:</b> ${this.formatMoney(job.estimated_cost)}</div>
          <div><b>ช่างผู้รับผิดชอบ:</b> ${job.technician_name || 'ยังไม่ระบุ'}</div>
        </div>

        <div style="border-top: 1px solid #000; margin-top: 12px; padding-top: 8px; display: flex; justify-content: space-between; font-size: 10.5px; text-align: center;">
          <div>
            <div>...................................</div>
            <div>( ลายมือชื่อลูกค้า )</div>
          </div>
          <div>
            <div>...................................</div>
            <div>( ผู้รับงาน / ช่าง )</div>
          </div>
        </div>
      </div>
    `;
  },

  // =========================================================================
  // 4. QUOTATION & INVOICE DOCUMENT (A5 / A4 Format)
  // =========================================================================
  renderQuotationDocumentHTML(doc, settings) {
    const storeName = settings.store_name?.value || 'DDservice';
    const branch = settings.store_branch?.value || 'สกลนคร 1';
    const address = settings.store_address?.value || '';
    const phone = settings.store_phone?.value || '';
    const taxId = settings.store_tax_id?.value || '';
    const logoUrl = settings.store_logo?.value || '';
    const isInvoice = doc.doc_type === 'invoice';

    const docTitle = isInvoice ? 'ใบแจ้งหนี้ / ใบวางบิล' : 'ใบเสนอราคา / ใบประเมินราคา';
    const docSubtitle = isInvoice ? 'INVOICE / BILLING NOTE' : 'QUOTATION / COST ESTIMATE';

    const dateStr = new Date(doc.created_at || Date.now()).toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const thaiBaht = this.bahtText(doc.total_amount);

    let rowsHTML = '';
    (doc.items || []).forEach((it, idx) => {
      rowsHTML += `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td><b>${it.item_name}</b></td>
          <td class="text-center">${it.quantity}</td>
          <td class="text-right">${this.formatMoney(it.unit_price)}</td>
          <td class="text-right font-bold">${this.formatMoney(it.subtotal)}</td>
        </tr>
      `;
    });

    return `
      <div class="receipt-a5" style="max-width: 780px;">
        <div class="a5-header-grid">
          <div class="a5-store-info">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
              ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="max-height:48px; max-width:90px; object-fit:contain;">` : ''}
              <div>
                <div class="a5-store-title">${storeName}</div>
                <div class="a5-store-branch">${branch}</div>
              </div>
            </div>
            <div class="a5-store-text">${address}</div>
            <div class="a5-store-text"><b>โทรศัพท์:</b> ${phone}</div>
            ${taxId ? `<div class="a5-store-text"><b>เลขประจำตัวผู้เสียภาษี:</b> ${taxId}</div>` : ''}
          </div>

          <div class="a5-doc-meta-box">
            <div class="a5-doc-title">${docTitle}</div>
            <div class="a5-doc-subtitle">${docSubtitle}</div>
            <div class="a5-meta-table">
              <div class="meta-row"><span>เลขที่เอกสาร:</span> <b>${doc.quotation_no}</b></div>
              <div class="meta-row"><span>วันที่ออกเอกสาร:</span> <span>${dateStr}</span></div>
              <div class="meta-row"><span>ผู้ออกเอกสาร:</span> <span>${doc.created_by || 'เจ้าหน้าที่'}</span></div>
            </div>
          </div>
        </div>

        <div class="a5-cust-vehicle-card">
          <div>
            <div class="col-heading">👤 ลูกค้า / บริษัทผู้รับบริการ</div>
            <div><b>ชื่อ:</b> <span style="font-weight:700;">${doc.customer_name || 'ลูกค้าทั่วไป'}</span></div>
            ${doc.customer_phone ? `<div><b>โทรศัพท์:</b> ${doc.customer_phone}</div>` : ''}
            ${doc.customer_address ? `<div><b>ที่อยู่:</b> ${doc.customer_address}</div>` : ''}
            ${doc.customer_tax_id ? `<div><b>เลขผู้เสียภาษี:</b> ${doc.customer_tax_id}</div>` : ''}
          </div>
          <div>
            <div class="col-heading">🚗 ข้อมูลงานบริการ / ทรัพย์สินที่ประเมิน</div>
            <div><b>รายละเอียด:</b> ${doc.device_info || 'ตามรายการที่เสนอ'}</div>
            <div><b>สถานะเอกสาร:</b> <span class="badge badge-primary">${doc.status === 'approved' ? 'อนุมัติแล้ว' : 'รอการอนุมัติ'}</span></div>
            ${doc.notes ? `<div><b>หมายเหตุ:</b> ${doc.notes}</div>` : ''}
          </div>
        </div>

        <table class="a5-table">
          <thead>
            <tr>
              <th style="width: 38px;" class="text-center">ลำดับ</th>
              <th>รายการสินค้า / รายการค่าบริการตรวจซ่อม</th>
              <th style="width: 60px;" class="text-center">จำนวน</th>
              <th style="width: 100px;" class="text-right">ราคา/หน่วย</th>
              <th style="width: 110px;" class="text-right">จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>

        <div class="a5-summary-grid">
          <div>
            <div class="baht-text-box">
              <span style="font-size:11px; color:#475569;">จำนวนเงินตัวอักษร:</span>
              <div class="baht-text-content">( ${thaiBaht} )</div>
            </div>
            <div style="font-size:11px; color:#475569; margin-top:8px;">
              <div>• ราคานี้ยืนยันความถูกต้องภายใน 15 วัน นับจากวันที่ออกเอกสาร</div>
              <div>• ขอบพระคุณที่ให้ความไว้วางใจในบริการของเรา</div>
            </div>
          </div>

          <div class="a5-summary-right">
            <div class="calc-row"><span>รวมเงิน (Subtotal):</span> <span>${this.formatMoney(doc.subtotal_amount)}</span></div>
            ${doc.discount_amount > 0 ? `<div class="calc-row text-danger"><span>ส่วนลด (Discount):</span> <span>-${this.formatMoney(doc.discount_amount)}</span></div>` : ''}
            <div class="calc-row"><span>ภาษีมูลค่าเพิ่ม VAT:</span> <span>${this.formatMoney(doc.vat_amount)}</span></div>
            <div class="calc-row-grand-total">
              <span class="grand-label">ยอดสุทธิ (TOTAL)</span>
              <span class="grand-val">${this.formatMoney(doc.total_amount)}</span>
            </div>
          </div>
        </div>

        <div class="a5-signatures-grid">
          <div class="sig-box">
            <div class="sig-line">......................................................................</div>
            <div class="sig-title">( ผู้อนุมัติสั่งซื้อ / ลูกค้าผู้รับบริการ )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
          <div class="sig-box">
            <div class="sig-line">......................................................................</div>
            <div class="sig-title">( ผู้จัดทำเอกสาร / ผู้จัดการฝ่ายประเมินราคา )</div>
            <div class="sig-date">วันที่ ..... / ..... / .........</div>
          </div>
        </div>
      </div>
    `;
  },

  // =========================================================================
  // 5. PRINTABLE BARCODE PRICE STICKERS (A4 / Label Sheet Grid)
  // =========================================================================
  renderBarcodeLabelsHTML(products, settings) {
    const storeName = settings.store_name?.value || 'DDservice';

    let cardsHTML = '';
    products.forEach(p => {
      const copies = Number(p.label_count) || 1;
      for (let i = 0; i < copies; i++) {
        cardsHTML += `
          <div class="barcode-sticker-card">
            <div class="sticker-store-name">${storeName}</div>
            <div class="sticker-prod-name" title="${p.name}">${p.name}</div>
            <div class="sticker-barcode-wrap">
              <div class="fake-barcode-bars">||| | || |||| | ||| || ||| |</div>
              <div class="sticker-barcode-num">${p.barcode}</div>
            </div>
            <div class="sticker-footer-row">
              <span class="sticker-sku">SKU: ${p.sku}</span>
              <span class="sticker-price">${this.formatMoney(p.selling_price)}</span>
            </div>
          </div>
        `;
      }
    });

    return `
      <div class="barcode-labels-sheet" id="printable-barcode-sheet">
        <div class="barcode-grid-container">
          ${cardsHTML}
        </div>
      </div>
    `;
  }
};

window.ReceiptEngine = ReceiptEngine;
