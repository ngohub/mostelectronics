/**
 * Most Electronics - Checkout & Dynamic Shipping Logic
 */

let shippingZones = [];
let selectedZone = null;

async function initCheckout() {
  const items = Cart.items;
  if (items.length === 0) {
    window.location.href = '/';
    return;
  }

  renderCheckoutItems();
  await loadShippingZones();
  setupGovernorateChange();
  setupOrderSubmission();
}

function renderCheckoutItems() {
  const container = document.getElementById('checkout-items-list');
  if (!container) return;

  const items = Cart.items;
  container.innerHTML = items.map(item => `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid #edf2f7;">
      <div style="display: flex; align-items: center; gap: 10px;">
        <img src="${item.image}" style="width: 45px; height: 45px; object-fit: contain; border: 1px solid #e2e8f0; border-radius: 4px;" onerror="this.src='https://via.placeholder.com/45'">
        <div>
          <div style="font-weight: 700; font-size: 13px;">${item.name}</div>
          <div style="font-size: 12px; color: #64748b;">${item.quantity} × ${item.price.toFixed(2)} ج.م</div>
        </div>
      </div>
      <div style="font-weight: 800; font-size: 14px; color: var(--primary-color);">
        ${(item.quantity * item.price).toFixed(2)} ج.م
      </div>
    </div>
  `).join('');

  updateCalculations();
}

async function loadShippingZones() {
  try {
    const res = await fetch('/api/shipping-zones');
    shippingZones = await res.json();

    const select = document.getElementById('governorate-select');
    if (!select) return;

    select.innerHTML = '<option value="">-- اختر محافظتك لتحديد مصاريف الشحن --</option>' + 
      shippingZones.map(z => `
        <option value="${z.governorate_ar}" data-cost="${z.shipping_cost}" data-days="${z.estimated_days}">
          ${z.governorate_ar} (شحن: ${z.shipping_cost} ج.م - مدة التوصيل: ${z.estimated_days})
        </option>
      `).join('');
  } catch (err) {
    console.error('Error loading shipping zones:', err);
  }
}

function setupGovernorateChange() {
  const select = document.getElementById('governorate-select');
  if (!select) return;

  select.addEventListener('change', (e) => {
    const selectedOption = select.options[select.selectedIndex];
    if (e.target.value) {
      const cost = parseFloat(selectedOption.getAttribute('data-cost')) || 0;
      const days = selectedOption.getAttribute('data-days') || '';
      selectedZone = {
        name: e.target.value,
        cost: cost,
        days: days
      };
    } else {
      selectedZone = null;
    }
    updateCalculations();
  });
}

function updateCalculations() {
  const subtotal = Cart.getTotal();
  const shippingCost = selectedZone ? selectedZone.cost : 0;
  const grandTotal = subtotal + shippingCost;

  const subtotalEl = document.getElementById('summary-subtotal');
  const shippingEl = document.getElementById('summary-shipping');
  const totalEl = document.getElementById('summary-grand-total');
  const shippingNoteEl = document.getElementById('shipping-note');

  if (subtotalEl) subtotalEl.textContent = `${subtotal.toFixed(2)} ج.م`;
  
  if (shippingEl) {
    if (selectedZone) {
      shippingEl.textContent = `${shippingCost.toFixed(2)} ج.م`;
      shippingEl.style.color = '#1e293b';
    } else {
      shippingEl.textContent = 'يرجى اختيار المحافظة';
      shippingEl.style.color = '#e11d48';
    }
  }

  if (totalEl) totalEl.textContent = `${grandTotal.toFixed(2)} ج.م`;

  if (shippingNoteEl) {
    if (selectedZone) {
      shippingNoteEl.innerHTML = `<i class="fas fa-truck"></i> التوصيل إلى <strong>${selectedZone.name}</strong> خلال <strong>${selectedZone.days}</strong>`;
      shippingNoteEl.style.display = 'block';
    } else {
      shippingNoteEl.style.display = 'none';
    }
  }
}

function setupOrderSubmission() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!selectedZone) {
      showToast('يرجى اختيار المحافظة لحساب تكلفة الشحن', 'error');
      document.getElementById('governorate-select').focus();
      return;
    }

    const name = document.getElementById('cust-name').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const email = document.getElementById('cust-email') ? document.getElementById('cust-email').value.trim() : '';
    const address = document.getElementById('cust-address').value.trim();
    const notes = document.getElementById('order-notes') ? document.getElementById('order-notes').value.trim() : '';
    const submitBtn = document.getElementById('btn-submit-order');

    if (!name || !phone || !address) {
      showToast('يرجى تعبئة جميع الحقول المطلوبة (الاسم، الهاتف، والعنوان)', 'error');
      return;
    }

    // Prepare order payload
    const orderData = {
      customer_name: name,
      customer_phone: phone,
      customer_email: email,
      governorate: selectedZone.name,
      address: address,
      notes: notes,
      payment_method: 'cod',
      items: Cart.items.map(i => ({ id: i.id, quantity: i.quantity }))
    };

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري تأكيد طلبك...';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'حدث خطأ أثناء تسجيل الطلب');
      }

      // Clear Cart on successful order
      Cart.clear();

      // Redirect to success page
      window.location.href = `/order-success.html?order_number=${data.order_number}`;

    } catch (err) {
      showToast(err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> تأكيد الطلب (الدفع عند الاستلام)';
    }
  });
}

document.addEventListener('DOMContentLoaded', initCheckout);
