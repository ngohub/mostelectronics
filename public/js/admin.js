/**
 * Most Electronics - Admin Dashboard & Mini-ERP Engine
 */

let currentAdminTab = 'overview';
let adminProducts = [];
let adminCategories = [];
let adminOrders = [];
let adminShipping = [];
let adminSettings = {};
let editingProductId = null;

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  setupLiveCalculator();
  setupProductForm();
  setupLoginForm();
  await checkAuth();
});

// Authentication
async function checkAuth() {
  try {
    const res = await fetch('/api/admin/me');
    const data = await res.json();
    if (data.authenticated) {
      document.getElementById('login-screen').style.display = 'none';
      document.getElementById('admin-app').style.display = 'flex';
      await loadInitialData();
    } else {
      document.getElementById('login-screen').style.display = 'flex';
      document.getElementById('admin-app').style.display = 'none';
    }
  } catch (err) {
    console.error('Auth check error:', err);
  }
}

function setupLoginForm() {
  const form = document.getElementById('admin-login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    const errorEl = document.getElementById('login-error');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();

      if (data.success) {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('admin-app').style.display = 'flex';
        await loadInitialData();
      } else {
        errorEl.textContent = data.error || 'بيانات الدخول غير صحيحة';
        errorEl.style.display = 'block';
      }
    } catch (err) {
      errorEl.textContent = 'حدث خطأ في الاتصال بالسيرفر';
      errorEl.style.display = 'block';
    }
  });

  const logoutBtn = document.getElementById('btn-admin-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/admin/logout', { method: 'POST' });
      window.location.reload();
    });
  }
}

async function loadInitialData() {
  await loadSettings();
  await loadCategories();
  await loadOverview();
  await loadProducts();
}

// Navigation Tabs
function setupNavigation() {
  document.querySelectorAll('.admin-sidebar .nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = link.getAttribute('data-tab');
      if (!tab) return;

      document.querySelectorAll('.admin-sidebar .nav-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      const activePanel = document.getElementById(`tab-${tab}`);
      if (activePanel) activePanel.classList.add('active');

      currentAdminTab = tab;
      handleTabSwitch(tab);
    });
  });
}

function handleTabSwitch(tab) {
  if (tab === 'overview') loadOverview();
  else if (tab === 'products') loadProducts();
  else if (tab === 'low-stock') loadLowStock();
  else if (tab === 'orders') loadOrders();
  else if (tab === 'finance') loadFinanceLedger();
  else if (tab === 'shipping') loadShippingRates();
  else if (tab === 'settings') loadSettings();
}

// 1. Overview KPIs
async function loadOverview() {
  try {
    const res = await fetch('/api/analytics/summary');
    const data = await res.json();

    document.getElementById('kpi-revenue').textContent = (data.revenue || 0).toFixed(2) + ' ج.م';
    document.getElementById('kpi-profit').textContent = (data.profit || 0).toFixed(2) + ' ج.م';
    document.getElementById('kpi-orders').textContent = data.total_orders || 0;
    document.getElementById('kpi-low-stock').textContent = data.low_stock_count || 0;
    document.getElementById('kpi-products-count').textContent = data.total_products || 0;
    document.getElementById('kpi-stock-cost-val').textContent = (data.inventory_cost_value || 0).toFixed(2) + ' ج.م';

    // Update sidebar badge
    const badge = document.getElementById('low-stock-nav-badge');
    if (badge) {
      if (data.low_stock_count > 0) {
        badge.textContent = data.low_stock_count;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    // Low stock alert banner
    const alertBanner = document.getElementById('overview-low-stock-banner');
    if (alertBanner) {
      if (data.low_stock_count > 0) {
        alertBanner.style.display = 'flex';
        document.getElementById('banner-low-stock-count').textContent = data.low_stock_count;
      } else {
        alertBanner.style.display = 'none';
      }
    }

    // Load recent orders snippet
    loadRecentOrders();
  } catch (err) {
    console.error('Error loading overview:', err);
  }
}

async function loadRecentOrders() {
  try {
    const res = await fetch('/api/orders?limit=5');
    const orders = await res.json();
    const tbody = document.getElementById('recent-orders-tbody');
    if (!tbody) return;

    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px; color:#94a3b8;">لا توجد طلبات مسجلة بعد</td></tr>';
      return;
    }

    tbody.innerHTML = orders.map(o => `
      <tr>
        <td><strong>${o.order_number}</strong></td>
        <td>${o.customer_name}<br><small style="color:#64748b;">${o.customer_phone}</small></td>
        <td>${o.governorate}</td>
        <td><strong>${o.total_amount.toFixed(2)} ج.م</strong></td>
        <td class="profit-val">+${o.total_profit.toFixed(2)} ج.م</td>
        <td><span class="status-pill status-${o.status}">${getStatusArabic(o.status)}</span></td>
        <td>
          <button class="btn-primary" style="padding:4px 8px; font-size:11px;" onclick="viewOrderInvoice('${o.order_number}')">
            <i class="fas fa-eye"></i> الفاتورة
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// 2. Products & Smart Pricing
async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    adminProducts = await res.json();
    renderProductsTable(adminProducts);
  } catch (err) {
    console.error('Error loading admin products:', err);
  }
}

function renderProductsTable(products) {
  const tbody = document.getElementById('admin-products-tbody');
  if (!tbody) return;

  if (products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px;">لا توجد منتجات مسجلة</td></tr>';
    return;
  }

  tbody.innerHTML = products.map(p => {
    const unitProfit = (p.selling_price - p.cost_price).toFixed(2);
    const isLow = p.stock_quantity <= (parseInt(adminSettings.low_stock_threshold) || 3);

    return `
      <tr style="${isLow ? 'background-color: #fff1f2;' : ''}">
        <td>
          <img src="${p.image_url}" style="width:40px; height:40px; object-fit:contain; border-radius:4px; border:1px solid #e2e8f0; background:#fff;" onerror="this.src='https://via.placeholder.com/40'">
        </td>
        <td><code>${p.sku}</code></td>
        <td>
          <strong>${p.name_ar}</strong>
          ${isLow ? '<span style="color:#e11d48; font-weight:800; font-size:11px; margin-right:6px;">(⚠️ قرب يخلص)</span>' : ''}
        </td>
        <td>${p.category_name_ar || '-'}</td>
        <td class="cost-val">${p.cost_price.toFixed(2)} ج.م</td>
        <td><span class="margin-chip">${p.margin_percent.toFixed(1)}%</span></td>
        <td class="selling-val">${p.selling_price.toFixed(2)} ج.م</td>
        <td class="profit-val">+${unitProfit} ج.م</td>
        <td>
          <strong style="${isLow ? 'color:#e11d48;' : ''}">${p.stock_quantity}</strong>
        </td>
        <td>
          <div style="display:flex; gap:6px;">
            <button class="btn-primary" style="padding:5px 9px; font-size:12px; background:#3b82f6;" onclick="editProduct(${p.id})">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn-primary" style="padding:5px 9px; font-size:12px; background:#ef4444;" onclick="deleteProduct(${p.id})">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Live Smart Margin Calculator inside Modal
function setupLiveCalculator() {
  const costInput = document.getElementById('prod-cost-price');
  const marginInput = document.getElementById('prod-margin-percent');
  const sellingInput = document.getElementById('prod-selling-price');

  const previewCost = document.getElementById('calc-preview-cost');
  const previewMargin = document.getElementById('calc-preview-margin');
  const previewSelling = document.getElementById('calc-preview-selling');
  const previewProfit = document.getElementById('calc-preview-profit');

  if (!costInput || !marginInput || !sellingInput) return;

  function updateFromMargin() {
    const cost = parseFloat(costInput.value) || 0;
    const margin = parseFloat(marginInput.value) || 0;
    const selling = Math.round((cost * (1 + margin / 100)) * 100) / 100;
    const profit = Math.round((selling - cost) * 100) / 100;

    sellingInput.value = selling;
    if (previewCost) previewCost.textContent = cost.toFixed(2) + ' ج.م';
    if (previewMargin) previewMargin.textContent = margin.toFixed(1) + '%';
    if (previewSelling) previewSelling.textContent = selling.toFixed(2) + ' ج.م';
    if (previewProfit) previewProfit.textContent = '+' + profit.toFixed(2) + ' ج.م';
  }

  function updateFromSelling() {
    const cost = parseFloat(costInput.value) || 0;
    const selling = parseFloat(sellingInput.value) || 0;
    let margin = 0;
    if (cost > 0) {
      margin = Math.round((((selling - cost) / cost) * 100) * 100) / 100;
    }
    const profit = Math.round((selling - cost) * 100) / 100;

    marginInput.value = margin;
    if (previewCost) previewCost.textContent = cost.toFixed(2) + ' ج.م';
    if (previewMargin) previewMargin.textContent = margin.toFixed(1) + '%';
    if (previewSelling) previewSelling.textContent = selling.toFixed(2) + ' ج.م';
    if (previewProfit) previewProfit.textContent = '+' + profit.toFixed(2) + ' ج.م';
  }

  costInput.addEventListener('input', updateFromMargin);
  marginInput.addEventListener('input', updateFromMargin);
  sellingInput.addEventListener('input', updateFromSelling);
}

// Product Form Modal Handlers
function openProductModal(isEdit = false) {
  const modal = document.getElementById('product-modal');
  const title = document.getElementById('product-modal-title');
  const form = document.getElementById('product-form');

  if (!isEdit) {
    editingProductId = null;
    form.reset();
    title.textContent = 'إضافة قطعة إلكترونية جديدة مع احتساب هامش الربح';
    document.getElementById('prod-margin-percent').value = adminSettings.default_margin_percent || '20';
    document.getElementById('prod-stock').value = '10';
    document.getElementById('prod-sku').value = 'ELEC-' + Math.floor(100000 + Math.random() * 900000);
  }

  populateCategoriesDropdown();
  modal.classList.add('open');
}

function closeProductModal() {
  document.getElementById('product-modal').classList.remove('open');
}

function populateCategoriesDropdown() {
  const select = document.getElementById('prod-category');
  if (!select) return;
  select.innerHTML = adminCategories.map(c => `
    <option value="${c.id}">${c.name_ar}</option>
  `).join('');
}

function setupProductForm() {
  const form = document.getElementById('product-form');
  if (!form) return;

  // Image Upload Listener
  const fileInput = document.getElementById('prod-image-file');
  const urlInput = document.getElementById('prod-image-url');

  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      if (e.target.files && e.target.files[0]) {
        const formData = new FormData();
        formData.append('image', e.target.files[0]);

        try {
          const res = await fetch('/api/upload', {
            method: 'POST',
            body: formData
          });
          const data = await res.json();
          if (data.success) {
            urlInput.value = data.url;
            showToast('تم رفع صورة القطعة بنجاح', 'success');
          }
        } catch (err) {
          showToast('فشل رفع الصورة', 'error');
        }
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const productData = {
      sku: document.getElementById('prod-sku').value.trim(),
      name_ar: document.getElementById('prod-name-ar').value.trim(),
      name: document.getElementById('prod-name-en').value.trim() || document.getElementById('prod-name-ar').value.trim(),
      category_id: parseInt(document.getElementById('prod-category').value, 10),
      cost_price: parseFloat(document.getElementById('prod-cost-price').value),
      margin_percent: parseFloat(document.getElementById('prod-margin-percent').value),
      selling_price: parseFloat(document.getElementById('prod-selling-price').value),
      stock_quantity: parseInt(document.getElementById('prod-stock').value, 10) || 0,
      image_url: document.getElementById('prod-image-url').value.trim() || 'https://via.placeholder.com/260x180?text=Component',
      description: document.getElementById('prod-description').value.trim()
    };

    if (!productData.name_ar || isNaN(productData.cost_price)) {
      showToast('يرجى كتابة اسم القطعة وسعر التكلفة', 'error');
      return;
    }

    try {
      let url = '/api/products';
      let method = 'POST';

      if (editingProductId) {
        url = `/api/products/${editingProductId}`;
        method = 'PUT';
      }

      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData)
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'حدث خطأ أثناء حفظ المنتج');
      }

      showToast(data.message || 'تم حفظ المنتج بنجاح', 'success');
      closeProductModal();
      await loadProducts();
      await loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function editProduct(id) {
  const prod = adminProducts.find(p => p.id === id);
  if (!prod) return;

  editingProductId = id;
  openProductModal(true);

  document.getElementById('product-modal-title').textContent = `تعديل قطعة: ${prod.name_ar}`;
  document.getElementById('prod-sku').value = prod.sku;
  document.getElementById('prod-name-ar').value = prod.name_ar;
  document.getElementById('prod-name-en').value = prod.name;
  document.getElementById('prod-category').value = prod.category_id;
  document.getElementById('prod-cost-price').value = prod.cost_price;
  document.getElementById('prod-margin-percent').value = prod.margin_percent;
  document.getElementById('prod-selling-price').value = prod.selling_price;
  document.getElementById('prod-stock').value = prod.stock_quantity;
  document.getElementById('prod-image-url').value = prod.image_url;
  document.getElementById('prod-description').value = prod.description || '';

  // Trigger preview update
  document.getElementById('prod-cost-price').dispatchEvent(new Event('input'));
}

async function deleteProduct(id) {
  if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;

  try {
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('تم حذف المنتج بنجاح', 'success');
      await loadProducts();
      await loadOverview();
    } else {
      showToast(data.error || 'فشل حذف المنتج', 'error');
    }
  } catch (err) {
    showToast('خطأ في السيرفر أثناء الحذف', 'error');
  }
}

// 3. Low Stock Management
async function loadLowStock() {
  try {
    const res = await fetch('/api/inventory/low-stock');
    const data = await res.json();
    const tbody = document.getElementById('low-stock-tbody');
    if (!tbody) return;

    if (data.items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#059669; font-weight:700;"><i class="fas fa-check-circle"></i> ممتاز! جميع القطع متوفرة بالمخزن بشكل كافٍ ولا توجد نواقص.</td></tr>';
      return;
    }

    tbody.innerHTML = data.items.map(p => `
      <tr style="background:#fff1f2;">
        <td><code>${p.sku}</code></td>
        <td><strong>${p.name_ar}</strong></td>
        <td>${p.category_name_ar}</td>
        <td><span style="color:#e11d48; font-weight:900; font-size:16px;">${p.stock_quantity} قطع</span></td>
        <td>${p.cost_price.toFixed(2)} ج.م</td>
        <td>
          <input type="number" id="quick-add-qty-${p.id}" value="20" min="1" style="width:65px; padding:5px; border:1px solid #cbd5e1; border-radius:4px;">
        </td>
        <td>
          <button class="btn-primary" style="background:#059669; font-size:12px;" onclick="quickRestock(${p.id})">
            <i class="fas fa-plus-circle"></i> تزويد المخزون
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

async function quickRestock(productId) {
  const qtyInput = document.getElementById(`quick-add-qty-${productId}`);
  const addQty = parseInt(qtyInput.value, 10);
  if (!addQty || addQty <= 0) return;

  const prod = adminProducts.find(p => p.id === productId);
  if (!prod) return;

  const newStock = prod.stock_quantity + addQty;
  try {
    const res = await fetch(`/api/products/${productId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stock_quantity: newStock })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`تمت إضافة ${addQty} قطعة إلى مخزون "${prod.name_ar}"`, 'success');
      await loadLowStock();
      await loadProducts();
      await loadOverview();
    }
  } catch (err) {
    showToast('فشل تزويد المخزون', 'error');
  }
}

// 4. Orders Management
async function loadOrders() {
  try {
    const res = await fetch('/api/orders');
    adminOrders = await res.json();
    renderOrdersTable(adminOrders);
  } catch (err) {
    console.error(err);
  }
}

function renderOrdersTable(orders) {
  const tbody = document.getElementById('admin-orders-tbody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px;">لا توجد طلبات مسجلة بعد</td></tr>';
    return;
  }

  tbody.innerHTML = orders.map(o => `
    <tr>
      <td><strong>${o.order_number}</strong><br><small style="color:#64748b;">${new Date(o.created_at).toLocaleDateString('ar-EG')}</small></td>
      <td><strong>${o.customer_name}</strong><br><small>${o.customer_phone}</small></td>
      <td>${o.governorate}<br><small style="color:#64748b;">${o.address}</small></td>
      <td>${o.items_total.toFixed(2)} ج.م</td>
      <td>${o.shipping_cost.toFixed(2)} ج.م</td>
      <td><strong style="color:var(--admin-primary); font-size:15px;">${o.total_amount.toFixed(2)} ج.م</strong></td>
      <td class="profit-val">+${o.total_profit.toFixed(2)} ج.م</td>
      <td>
        <select onchange="updateOrderStatus(${o.id}, this.value)" style="padding:5px 8px; border-radius:4px; font-family:inherit; font-weight:700; font-size:12px; border:1px solid #cbd5e1;">
          <option value="pending" ${o.status === 'pending' ? 'selected' : ''}>⏳ جديد قيد الانتظار</option>
          <option value="processing" ${o.status === 'processing' ? 'selected' : ''}>⚙️ جاري التجهيز</option>
          <option value="shipped" ${o.status === 'shipped' ? 'selected' : ''}>🚚 تم الشحن للمندوب</option>
          <option value="delivered" ${o.status === 'delivered' ? 'selected' : ''}>✅ تم التسليم بنجاح</option>
          <option value="cancelled" ${o.status === 'cancelled' ? 'selected' : ''}>❌ ملغي ومسترجع</option>
        </select>
      </td>
      <td>
        <button class="btn-primary" style="padding:4px 8px; font-size:11px;" onclick="viewOrderInvoice('${o.order_number}')">
          <i class="fas fa-file-invoice"></i> تفاصيل
        </button>
      </td>
    </tr>
  `).join('');
}

async function updateOrderStatus(orderId, newStatus) {
  try {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      await loadOverview();
    }
  } catch (err) {
    showToast('فشل تحديث حالة الطلب', 'error');
  }
}

async function viewOrderInvoice(orderNumber) {
  try {
    const res = await fetch(`/api/orders/track/${orderNumber}`);
    const order = await res.json();
    const modal = document.getElementById('invoice-modal');
    const content = document.getElementById('invoice-modal-content');

    content.innerHTML = `
      <div style="padding: 10px; font-family: 'Cairo', sans-serif;">
        <div style="display:flex; justify-content:space-between; border-bottom:2px solid #930031; padding-bottom:15px; margin-bottom:15px;">
          <div>
            <h2 style="color:#930031; font-weight:800; margin-bottom:4px;">فاتورة طلب إلكتروني</h2>
            <div style="font-size:13px; color:#64748b;">رقم الفاتورة: <strong>${order.order_number}</strong></div>
            <div style="font-size:12px; color:#64748b;">التاريخ: ${new Date(order.created_at).toLocaleString('ar-EG')}</div>
          </div>
          <div style="text-align:left;">
            <strong style="color:#1e293b;">إلكترونيات مصر</strong><br>
            <small style="color:#64748b;">الدفع: عند الاستلام (COD)</small>
          </div>
        </div>

        <div style="background:#f8fafc; padding:12px; border-radius:6px; margin-bottom:15px; font-size:13px;">
          <strong>بيانات العميل والشحن:</strong>
          <div>الاسم: ${order.customer_name} | الهاتف: ${order.customer_phone}</div>
          <div>العنوان: ${order.address} - المحافظة: ${order.governorate}</div>
          ${order.notes ? `<div>ملاحظات: ${order.notes}</div>` : ''}
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:13px; margin-bottom:15px;">
          <thead>
            <tr style="background:#f1f5f9; border-bottom:1.5px solid #cbd5e1;">
              <th style="padding:8px; text-align:right;">القطعة</th>
              <th style="padding:8px; text-align:center;">الكمية</th>
              <th style="padding:8px; text-align:center;">السعر</th>
              <th style="padding:8px; text-align:left;">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${order.items.map(i => `
              <tr style="border-bottom:1px solid #edf2f7;">
                <td style="padding:8px;">${i.product_name}</td>
                <td style="padding:8px; text-align:center;">${i.quantity}</td>
                <td style="padding:8px; text-align:center;">${i.selling_price.toFixed(2)} ج.م</td>
                <td style="padding:8px; text-align:left;"><strong>${i.subtotal_selling.toFixed(2)} ج.م</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; font-size:14px;">
          <div>إجمالي المكونات: <strong>${order.items_total.toFixed(2)} ج.م</strong></div>
          <div>مصاريف الشحن والتوصيل (${order.governorate}): <strong>${order.shipping_cost.toFixed(2)} ج.م</strong></div>
          <div style="font-size:17px; font-weight:800; color:#930031; border-top:1.5px solid #cbd5e1; padding-top:6px;">
            المبلغ المطلوب تحصيله: ${order.total_amount.toFixed(2)} ج.م
          </div>
        </div>
      </div>
    `;

    modal.classList.add('open');
  } catch (err) {
    showToast('تعذر عرض تفاصيل الفاتورة', 'error');
  }
}

// 5. Financial Ledger
async function loadFinanceLedger() {
  try {
    const res = await fetch('/api/analytics/ledger');
    const logs = await res.json();
    const tbody = document.getElementById('finance-ledger-tbody');
    if (!tbody) return;

    if (logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px;">لا توجد حركات مسجلة بالسجل</td></tr>';
      return;
    }

    tbody.innerHTML = logs.map(l => {
      const isSale = l.change_type === 'sale_out';
      const isPurchase = l.change_type === 'purchase_in';

      let typeBadge = '<span class="status-pill status-processing">تعديل</span>';
      if (isSale) typeBadge = '<span class="status-pill status-shipped">📤 صادر (مبيعات)</span>';
      if (isPurchase) typeBadge = '<span class="status-pill status-delivered">📥 وارد (مشتريات/إضافة)</span>';

      return `
        <tr>
          <td><small>${new Date(l.created_at).toLocaleString('ar-EG')}</small></td>
          <td>${typeBadge}</td>
          <td><strong>${l.product_name}</strong> (<code>${l.sku}</code>)</td>
          <td><strong>${Math.abs(l.quantity_changed)}</strong></td>
          <td>${l.cost_price ? l.cost_price.toFixed(2) + ' ج.م' : '-'}</td>
          <td>${l.reason || '-'}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error(err);
  }
}

// 6. Shipping Rates Management
async function loadShippingRates() {
  try {
    const res = await fetch('/api/shipping-zones/all');
    adminShipping = await res.json();
    const tbody = document.getElementById('shipping-rates-tbody');
    if (!tbody) return;

    tbody.innerHTML = adminShipping.map(z => `
      <tr>
        <td><strong>${z.governorate_ar}</strong> (${z.governorate})</td>
        <td>
          <input type="number" id="ship-cost-${z.id}" value="${z.shipping_cost}" style="width:80px; padding:5px; border:1px solid #cbd5e1; border-radius:4px; font-weight:700;"> ج.م
        </td>
        <td>
          <input type="text" id="ship-days-${z.id}" value="${z.estimated_days}" style="width:120px; padding:5px; border:1px solid #cbd5e1; border-radius:4px;">
        </td>
        <td>
          <label style="cursor:pointer; display:flex; align-items:center; gap:6px;">
            <input type="checkbox" id="ship-active-${z.id}" ${z.is_active ? 'checked' : ''}> تفعيل التوصيل
          </label>
        </td>
        <td>
          <button class="btn-primary" style="padding:5px 12px; font-size:12px;" onclick="saveShippingZone(${z.id})">
            <i class="fas fa-save"></i> حفظ
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

async function saveShippingZone(zoneId) {
  const cost = parseFloat(document.getElementById(`ship-cost-${zoneId}`).value);
  const days = document.getElementById(`ship-days-${zoneId}`).value.trim();
  const isActive = document.getElementById(`ship-active-${zoneId}`).checked;

  try {
    const res = await fetch(`/api/shipping-zones/${zoneId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shipping_cost: cost, estimated_days: days, is_active: isActive })
    });
    const data = await res.json();
    if (data.success) {
      showToast('تم تحديث سعر الشحن بنجاح', 'success');
    }
  } catch (err) {
    showToast('فشل تحديث سعر الشحن', 'error');
  }
}

// 7. Settings
async function loadSettings() {
  try {
    const res = await fetch('/api/settings');
    adminSettings = await res.json();

    const marginInput = document.getElementById('setting-default-margin');
    const thresholdInput = document.getElementById('setting-low-stock');
    const nameInput = document.getElementById('setting-store-name');
    const phoneInput = document.getElementById('setting-store-phone');

    if (marginInput) marginInput.value = adminSettings.default_margin_percent || '20';
    if (thresholdInput) thresholdInput.value = adminSettings.low_stock_threshold || '3';
    if (nameInput) nameInput.value = adminSettings.store_name || '';
    if (phoneInput) phoneInput.value = adminSettings.store_phone || '';
  } catch (err) {
    console.error(err);
  }
}

async function saveSettings(e) {
  if (e) e.preventDefault();
  const settingsData = {
    default_margin_percent: document.getElementById('setting-default-margin').value,
    low_stock_threshold: document.getElementById('setting-low-stock').value,
    store_name: document.getElementById('setting-store-name').value,
    store_phone: document.getElementById('setting-store-phone').value
  };

  try {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsData)
    });
    const data = await res.json();
    if (data.success) {
      showToast('تم حفظ الإعدادات بنجاح', 'success');
      await loadSettings();
      await loadOverview();
    }
  } catch (err) {
    showToast('فشل حفظ الإعدادات', 'error');
  }
}

async function loadCategories() {
  try {
    const res = await fetch('/api/categories');
    adminCategories = await res.json();
  } catch (err) {
    console.error(err);
  }
}

function getStatusArabic(status) {
  switch (status) {
    case 'pending': return 'قيد الانتظار';
    case 'processing': return 'جاري التجهيز';
    case 'shipped': return 'تم الشحن';
    case 'delivered': return 'تم التسليم';
    case 'cancelled': return 'ملغي';
    default: return status;
  }
}
