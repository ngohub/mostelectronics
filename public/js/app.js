/**
 * Most Electronics - Customer Storefront Application Logic
 */

// Cart Management
const Cart = {
  get items() {
    try {
      return JSON.parse(localStorage.getItem('most_cart')) || [];
    } catch {
      return [];
    }
  },

  set items(val) {
    localStorage.setItem('most_cart', JSON.stringify(val));
    this.updateUI();
  },

  addItem(product, qty = 1) {
    const items = [...this.items];
    const existing = items.find(i => i.id === product.id);

    if (existing) {
      if (existing.quantity + qty > product.stock_quantity) {
        showToast(`عفواً، الكمية المتاحة في المخزن (${product.stock_quantity}) فقط`, 'error');
        return false;
      }
      existing.quantity += qty;
    } else {
      if (qty > product.stock_quantity) {
        showToast(`عفواً، الكمية المتاحة في المخزن (${product.stock_quantity}) فقط`, 'error');
        return false;
      }
      items.push({
        id: product.id,
        sku: product.sku,
        name: product.name_ar || product.name,
        price: parseFloat(product.selling_price),
        image: product.image_url || '/images/default-component.svg',
        stock: product.stock_quantity,
        quantity: qty
      });
    }

    this.items = items;
    showToast(`تمت إضافة "${product.name_ar || product.name}" إلى السلة`, 'success');
    return true;
  },

  updateQuantity(productId, qty) {
    let items = [...this.items];
    const item = items.find(i => i.id === productId);
    if (!item) return;

    if (qty <= 0) {
      this.removeItem(productId);
      return;
    }

    if (qty > item.stock) {
      showToast(`أقصى كمية متوفرة في المخزن هي ${item.stock}`, 'error');
      return;
    }

    item.quantity = qty;
    this.items = items;
  },

  removeItem(productId) {
    const items = this.items.filter(i => i.id !== productId);
    this.items = items;
    showToast('تم حذف المنتج من السلة', 'info');
  },

  clear() {
    this.items = [];
  },

  getTotal() {
    return this.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  },

  getCount() {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  },

  updateUI() {
    const countBadges = document.querySelectorAll('.cart-count-badge');
    const count = this.getCount();
    countBadges.forEach(b => { b.textContent = count; });

    // Render Drawer items if drawer exists
    const drawerList = document.getElementById('cart-drawer-items');
    const drawerTotal = document.getElementById('cart-drawer-total');
    if (!drawerList) return;

    if (this.items.length === 0) {
      drawerList.innerHTML = `
        <div class="cart-empty-state">
          <i class="fas fa-shopping-basket"></i>
          <p>سلة مشترياتك فارغة حالياً</p>
          <button class="btn-primary" style="margin-top:15px;" onclick="closeCartDrawer()">ابدأ التسوق الآن</button>
        </div>
      `;
      if (drawerTotal) drawerTotal.textContent = '0 ج.م';
      return;
    }

    drawerList.innerHTML = this.items.map(item => `
      <div class="cart-item">
        <img src="${item.image}" alt="${item.name}" class="cart-item-img" onerror="this.src='https://via.placeholder.com/60?text=Part'">
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${item.price.toFixed(2)} ج.م</div>
          <div class="cart-qty-control">
            <button class="qty-btn" onclick="Cart.updateQuantity(${item.id}, ${item.quantity - 1})">-</button>
            <span class="qty-num">${item.quantity}</span>
            <button class="qty-btn" onclick="Cart.updateQuantity(${item.id}, ${item.quantity + 1})">+</button>
          </div>
        </div>
        <button class="cart-item-remove" onclick="Cart.removeItem(${item.id})" title="حذف">
          <i class="fas fa-trash-alt"></i>
        </button>
      </div>
    `).join('');

    if (drawerTotal) {
      drawerTotal.textContent = this.getTotal().toFixed(2) + ' ج.م';
    }
  }
};

// Toast Notifications
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = type === 'success' ? 'fa-check-circle' : (type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle');
  toast.innerHTML = `<i class="fas ${icon}"></i> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Cart Drawer Handlers
function openCartDrawer() {
  const overlay = document.getElementById('cart-drawer-overlay');
  if (overlay) {
    Cart.updateUI();
    overlay.classList.add('open');
  }
}

function closeCartDrawer() {
  const overlay = document.getElementById('cart-drawer-overlay');
  if (overlay) {
    overlay.classList.remove('open');
  }
}

// Storefront Application Initializer
let allProducts = [];
let allCategories = [];
let activeCategory = 'all';

async function initStore() {
  Cart.updateUI();
  await loadCategories();
  await loadProducts();
  setupEventListeners();
}

async function loadCategories() {
  try {
    const res = await fetch('/api/categories');
    allCategories = await res.json();
    renderCategories();
  } catch (err) {
    console.error('Error loading categories:', err);
  }
}

function renderCategories() {
  const grid = document.getElementById('categories-grid');
  const navList = document.getElementById('nav-categories-list');
  if (!grid) return;

  grid.innerHTML = `
    <div class="category-card active" data-slug="all" onclick="filterByCategory('all')">
      <div class="category-icon"><i class="fas fa-th-large"></i></div>
      <div class="category-name">جميع المكونات</div>
      <div class="category-count">عرض الكل</div>
    </div>
    ${allCategories.map(c => `
      <div class="category-card" data-slug="${c.slug}" onclick="filterByCategory('${c.slug}')">
        <div class="category-icon"><i class="${c.icon || 'fas fa-microchip'}"></i></div>
        <div class="category-name">${c.name_ar}</div>
        <div class="category-count">${c.product_count} منتج</div>
      </div>
    `).join('')}
  `;

  if (navList) {
    navList.innerHTML = `
      <a href="javascript:void(0)" class="nav-item active" onclick="filterByCategory('all')">
        <i class="fas fa-home"></i> الرئيسية
      </a>
      ${allCategories.map(c => `
        <a href="javascript:void(0)" class="nav-item" onclick="filterByCategory('${c.slug}')">
          <i class="${c.icon || 'fas fa-microchip'}"></i> ${c.name_ar}
        </a>
      `).join('')}
    `;
  }
}

async function loadProducts(params = {}) {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  grid.innerHTML = '<div style="grid-column: 1/-1; text-align:center; padding: 40px;"><i class="fas fa-spinner fa-spin fa-2x" style="color:var(--primary-color)"></i><p style="margin-top:10px;">جاري تحميل المنتجات...</p></div>';

  try {
    let url = '/api/products?active_only=true';
    if (params.category && params.category !== 'all') url += `&category=${params.category}`;
    if (params.search) url += `&search=${encodeURIComponent(params.search)}`;
    if (params.sort) url += `&sort=${params.sort}`;

    const res = await fetch(url);
    allProducts = await res.json();
    renderProducts(allProducts);
  } catch (err) {
    grid.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:red; padding: 30px;">فشل تحميل المنتجات. يرجى المحاولة لاحقاً.</div>';
  }
}

function renderProducts(products) {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  if (products.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding: 60px 20px;">
        <i class="fas fa-search" style="font-size: 40px; color: #cbd5e1; margin-bottom: 15px;"></i>
        <h3 style="font-weight: 700;">لا توجد قطع تطابق بحثك</h3>
        <p style="color: var(--text-muted); margin-top: 5px;">جرّب البحث بكلمات أخرى أو اختر قسماً مختلفاً</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = products.map(p => {
    const isLowStock = p.stock_quantity > 0 && p.stock_quantity <= 3;
    const isOutStock = p.stock_quantity <= 0;

    let stockBadge = '';
    if (isOutStock) {
      stockBadge = '<span class="badge badge-out-of-stock"><i class="fas fa-times-circle"></i> نفد من المخزن</span>';
    } else if (isLowStock) {
      stockBadge = `<span class="badge badge-low-stock"><i class="fas fa-exclamation-triangle"></i> متبقي ${p.stock_quantity} فقط!</span>`;
    } else {
      stockBadge = '<span class="badge badge-in-stock"><i class="fas fa-check-circle"></i> متوفر في المخزن</span>';
    }

    return `
      <div class="product-card">
        <div class="product-thumb-wrap">
          <div class="product-badges">
            ${stockBadge}
            <span class="badge badge-category">${p.category_name_ar}</span>
          </div>
          <img src="${p.image_url}" alt="${p.name_ar}" class="product-thumb" onerror="this.src='https://via.placeholder.com/260x180?text=Electronic+Part'">
        </div>
        <div class="product-info">
          <div>
            <div class="product-sku">كود: ${p.sku}</div>
            <h3 class="product-title" title="${p.name_ar}">
              <a href="/product.html?id=${p.id}">${p.name_ar}</a>
            </h3>
            <p class="product-desc">${p.description || 'قطعة إلكترونية أصلية عالية الجودة مناسبة لكافة المشاريع والابتكارات.'}</p>
          </div>
          <div class="product-meta">
            <div class="product-price-box">
              <span class="price-label">السعر:</span>
              <div class="product-price">${p.selling_price.toFixed(2)} <small>ج.م</small></div>
            </div>
            <button class="btn-add-cart" ${isOutStock ? 'disabled' : ''} onclick="handleAddToCart(${p.id})">
              <i class="fas fa-cart-plus"></i> ${isOutStock ? 'غير متوفر' : 'أضف للسلة'}
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function handleAddToCart(productId) {
  const prod = allProducts.find(p => p.id === productId);
  if (!prod) return;
  const added = Cart.addItem(prod, 1);
  if (added) {
    openCartDrawer();
  }
}

function filterByCategory(slug) {
  activeCategory = slug;

  document.querySelectorAll('.category-card').forEach(c => {
    c.classList.toggle('active', c.dataset.slug === slug);
  });

  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.remove('active');
  });

  loadProducts({ category: slug });
}

function setupEventListeners() {
  const searchInput = document.getElementById('main-search-input');
  if (searchInput) {
    let timeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        loadProducts({ category: activeCategory, search: e.target.value });
      }, 300);
    });
  }

  const sortSelect = document.getElementById('sort-products-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      loadProducts({ category: activeCategory, sort: e.target.value });
    });
  }
}

document.addEventListener('DOMContentLoaded', initStore);
