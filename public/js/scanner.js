/**
 * Mobile Phone Camera & Webcam Barcode Scanner Engine
 * Supports 1D/2D Barcodes (EAN-13, EAN-8, Code 128, Code 39, QR Code, UPC-A)
 */

const CameraScanner = {
  html5QrCode: null,
  isScanning: false,
  activeCallback: null,
  currentCameraId: null,
  availableCameras: [],
  torchOn: false,

  init() {
    this.bindEvents();
  },

  bindEvents() {
    // POS Camera Scan Button
    document.getElementById('btn-pos-camera-scan')?.addEventListener('click', () => {
      this.openScanner((barcode) => {
        if (window.POS) {
          POS.handleBarcodeScan(barcode);
        }
      }, 'สแกนบาร์โค้ดสินค้าเข้าบิลขาย (POS)');
    });

    // Inventory Camera Scan Button
    document.getElementById('btn-inventory-camera-scan')?.addEventListener('click', () => {
      this.openScanner((barcode) => {
        const searchInput = document.getElementById('inventory-search-input');
        if (searchInput) {
          searchInput.value = barcode;
          searchInput.dispatchEvent(new Event('input'));
        }
      }, 'สแกนบาร์โค้ดค้นหาสินค้าในคลัง (Inventory)');
    });

    // Product Modal Barcode Scanner Button
    document.getElementById('btn-prod-barcode-cam')?.addEventListener('click', () => {
      this.openScanner((barcode) => {
        const barcodeInput = document.getElementById('prod-barcode');
        if (barcodeInput) {
          barcodeInput.value = barcode;
        }
      }, 'สแกนบาร์โค้ดลงทะเบียนสินค้า');
    });

    // Repairs Spare Parts Requisition Scanner Button
    document.getElementById('btn-pl-camera-scan')?.addEventListener('click', () => {
      this.openScanner((barcode) => {
        if (window.Repairs && window.Repairs.products) {
          const matchedProd = Repairs.products.find(p => p.barcode === barcode || p.sku.toLowerCase() === barcode.toLowerCase());
          if (matchedProd) {
            const selectEl = document.getElementById('pl-part-catalog-select');
            if (selectEl) {
              selectEl.value = matchedProd.product_id;
            }
            Repairs.addPartToJob();
          } else {
            alert(`ไม่พบอะไหล่ที่มีรหัสบาร์โค้ด: ${barcode}`);
          }
        }
      }, 'สแกนบาร์โค้ดเบิกอะไหล่ในงานซ่อม');
    });

    // Modal Close buttons
    document.getElementById('btn-close-camera-scanner')?.addEventListener('click', () => {
      this.closeScanner();
    });
    document.getElementById('btn-cancel-camera-scanner')?.addEventListener('click', () => {
      this.closeScanner();
    });

    // Camera Switcher
    document.getElementById('camera-select-dropdown')?.addEventListener('change', (e) => {
      const newCamId = e.target.value;
      if (newCamId && newCamId !== this.currentCameraId) {
        this.switchCamera(newCamId);
      }
    });

    // Flashlight / Torch Toggle
    document.getElementById('btn-camera-torch')?.addEventListener('click', () => {
      this.toggleTorch();
    });

    // Manual Barcode Input Fallback
    document.getElementById('btn-submit-manual-barcode')?.addEventListener('click', () => {
      const input = document.getElementById('camera-manual-barcode-input');
      const val = input ? input.value.trim() : '';
      if (val) {
        this.onBarcodeDetected(val);
        input.value = '';
      }
    });
    document.getElementById('camera-manual-barcode-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = e.target.value.trim();
        if (val) {
          this.onBarcodeDetected(val);
          e.target.value = '';
        }
      }
    });
  },

  async openScanner(callback, title = 'สแกนบาร์โค้ดด้วยกล้อง') {
    this.activeCallback = callback;
    document.getElementById('camera-scanner-title').textContent = title;
    document.getElementById('modal-camera-scanner').style.display = 'flex';
    document.getElementById('camera-scanner-feedback').textContent = 'กำลังเปิดกล้องถ่ายภาพ...';

    // Ensure Html5Qrcode library is loaded
    if (typeof Html5Qrcode === 'undefined') {
      document.getElementById('camera-scanner-feedback').textContent = '⚠️ ไม่พบไลบรารีสแกนเนอร์ กำลังโหลด...';
      await this.loadScannerScript();
    }

    try {
      if (!this.html5QrCode) {
        this.html5QrCode = new Html5Qrcode('camera-reader-viewport');
      }

      // Get available cameras
      const devices = await Html5Qrcode.getCameras();
      this.availableCameras = devices || [];

      const selectEl = document.getElementById('camera-select-dropdown');
      if (selectEl && devices && devices.length > 0) {
        selectEl.innerHTML = devices.map((d, i) => `
          <option value="${d.id}">${d.label || `กล้องที่ ${i + 1} (${d.id.substring(0, 8)}...)`}</option>
        `).join('');

        // Prefer back camera (environment) if on mobile
        let chosenCameraId = devices[0].id;
        const backCam = devices.find(d => (d.label || '').toLowerCase().includes('back') || (d.label || '').toLowerCase().includes('environment') || (d.label || '').toLowerCase().includes('rear'));
        if (backCam) chosenCameraId = backCam.id;

        selectEl.value = chosenCameraId;
        this.currentCameraId = chosenCameraId;
      }

      await this.startCameraStream(this.currentCameraId || { facingMode: 'environment' });
    } catch (err) {
      console.error('Camera access error:', err);
      document.getElementById('camera-scanner-feedback').innerHTML = `
        <span class="text-danger">⚠️ ไม่สามารถเข้าถึงกล้องได้: ${err.message || 'โปรดอนุญาตสิทธิ์การใช้กล้องในเบราว์เซอร์'}</span>
      `;
    }
  },

  async startCameraStream(cameraIdOrConfig) {
    if (this.isScanning) {
      await this.stopCameraStream();
    }

    const config = {
      fps: 15,
      qrbox: { width: 280, height: 180 },
      aspectRatio: 1.333334,
      experimentalFeatures: {
        useBarCodeDetectorIfSupported: true
      }
    };

    try {
      await this.html5QrCode.start(
        cameraIdOrConfig,
        config,
        (decodedText, decodedResult) => {
          this.onBarcodeDetected(decodedText, decodedResult);
        },
        (errorMessage) => {
          // Continuous frame parsing error - ignore normal scan misses
        }
      );

      this.isScanning = true;
      document.getElementById('camera-scanner-feedback').textContent = '🎯 เล็งกรอบสี่เหลี่ยมไปที่บาร์โค้ดสินค้า';
    } catch (err) {
      console.error('Failed to start camera:', err);
      document.getElementById('camera-scanner-feedback').innerHTML = `
        <span class="text-danger">เกิดข้อผิดพลาดในการเปิดกล้อง: ${err.message || err}</span>
      `;
    }
  },

  async switchCamera(newCameraId) {
    this.currentCameraId = newCameraId;
    await this.startCameraStream(newCameraId);
  },

  async toggleTorch() {
    if (!this.html5QrCode || !this.isScanning) return;
    try {
      this.torchOn = !this.torchOn;
      await this.html5QrCode.applyVideoConstraints({
        advanced: [{ torch: this.torchOn }]
      });
      document.getElementById('btn-camera-torch').classList.toggle('active', this.torchOn);
    } catch (err) {
      console.warn('Torch is not supported on this device:', err);
      alert('อุปกรณ์นี้ไม่รองรับการเปิดไฟฉาย (Flashlight)');
    }
  },

  onBarcodeDetected(barcodeText) {
    if (!barcodeText) return;

    // Visual & Sound Feedback
    if (window.SoundEngine) SoundEngine.playScanBeep();

    const feedbackEl = document.getElementById('camera-scanner-feedback');
    if (feedbackEl) {
      feedbackEl.innerHTML = `<span class="text-success font-bold">✅ สแกนสำเร็จ: ${barcodeText}</span>`;
    }

    // Flash green border on viewfinder
    const viewport = document.getElementById('camera-reader-viewport');
    if (viewport) {
      viewport.classList.add('scan-success-flash');
      setTimeout(() => viewport.classList.remove('scan-success-flash'), 400);
    }

    // Trigger Callback
    if (typeof this.activeCallback === 'function') {
      this.activeCallback(barcodeText);
    }

    // Auto close scanner modal after detection
    setTimeout(() => {
      this.closeScanner();
    }, 450);
  },

  async stopCameraStream() {
    if (this.html5QrCode && this.isScanning) {
      try {
        await this.html5QrCode.stop();
      } catch (e) {
        console.warn('Error stopping scanner:', e);
      }
      this.isScanning = false;
    }
  },

  async closeScanner() {
    await this.stopCameraStream();
    document.getElementById('modal-camera-scanner').style.display = 'none';
    this.activeCallback = null;
    this.torchOn = false;
    const torchBtn = document.getElementById('btn-camera-torch');
    if (torchBtn) torchBtn.classList.remove('active');
  },

  loadScannerScript() {
    return new Promise((resolve, reject) => {
      if (typeof Html5Qrcode !== 'undefined') return resolve();
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load html5-qrcode script'));
      document.head.appendChild(script);
    });
  }
};

window.CameraScanner = CameraScanner;

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  CameraScanner.init();
});
