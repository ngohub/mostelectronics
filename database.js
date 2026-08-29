/**
 * JSON-backed Pure-JS Database Engine (SQLite-like Query Interface)
 * Persists directly to disk in data/store_data.json
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbFilePath = path.join(dataDir, 'store_data.json');

// Default initial state
const initialState = {
  users: [
    {
      id: 1,
      username: 'admin',
      password_hash: bcrypt.hashSync('admin123', 10),
      role: 'admin',
      created_at: new Date().toISOString()
    }
  ],
  settings: {
    default_margin_percent: '20',
    low_stock_threshold: '3',
    store_name: 'إلكترونيات مصر | Most Electronics Store',
    store_phone: '+20 100 000 0000',
    store_email: 'sales@mostelectronics.com',
    store_currency: 'ج.م',
    enable_cod: 'true'
  },
  categories: [
    { id: 1, name: 'Microcontrollers & Dev Boards', name_ar: 'الميكروكنترولر والبوردات', slug: 'microcontrollers', icon: 'fas fa-microchip', description: 'Arduino, ESP32, ESP8266, Raspberry Pi and Development Kits' },
    { id: 2, name: 'Sensors & Modules', name_ar: 'الحساسات والموديولات', slug: 'sensors', icon: 'fas fa-wave-square', description: 'Ultrasonic, Temperature, Gas, Motion, and Optical Sensors' },
    { id: 3, name: 'Motors & Actuators', name_ar: 'المحركات والمشغلات', slug: 'motors', icon: 'fas fa-cogs', description: 'Servo, Stepper, DC Motors and Driver Shields' },
    { id: 4, name: 'Electronic Components', name_ar: 'العناصر الإلكترونية', slug: 'components', icon: 'fas fa-bolt', description: 'Resistors, Capacitors, Diodes, Transistors, and ICs' },
    { id: 5, name: 'Power & Batteries', name_ar: 'مزودات الطاقة والبطاريات', slug: 'power', icon: 'fas fa-battery-full', description: 'Lithium Batteries, Step-down Buck Converters, Adapters' },
    { id: 6, name: 'Tools, Soldering & Wires', name_ar: 'الأدوات واللحام والأسلاك', slug: 'tools', icon: 'fas fa-tools', description: 'Soldering Irons, Breadboards, Jumper Wires, Multimeters' }
  ],
  shipping_zones: [
    { id: 1, governorate: 'Cairo', governorate_ar: 'القاهرة', shipping_cost: 45, estimated_days: '24-48 ساعة', is_active: 1 },
    { id: 2, governorate: 'Giza', governorate_ar: 'الجيزة', shipping_cost: 45, estimated_days: '24-48 ساعة', is_active: 1 },
    { id: 3, governorate: 'Alexandria', governorate_ar: 'الإسكندرية', shipping_cost: 55, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 4, governorate: 'Qalyubia', governorate_ar: 'القليوبية', shipping_cost: 50, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 5, governorate: 'Sharqia', governorate_ar: 'الشرقية', shipping_cost: 55, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 6, governorate: 'Dakahlia', governorate_ar: 'الدقهلية - المنصورة', shipping_cost: 55, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 7, governorate: 'Gharbia', governorate_ar: 'الغربية - طنطا', shipping_cost: 55, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 8, governorate: 'Monufia', governorate_ar: 'المنوفية', shipping_cost: 55, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 9, governorate: 'Beheira', governorate_ar: 'البحيرة - دمنهور', shipping_cost: 60, estimated_days: '2-4 أيام', is_active: 1 },
    { id: 10, governorate: 'Kafr El Sheikh', governorate_ar: 'كفر الشيخ', shipping_cost: 60, estimated_days: '2-4 أيام', is_active: 1 },
    { id: 11, governorate: 'Damietta', governorate_ar: 'دمياط', shipping_cost: 60, estimated_days: '2-4 أيام', is_active: 1 },
    { id: 12, governorate: 'Port Said', governorate_ar: 'بورسعيد', shipping_cost: 60, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 13, governorate: 'Ismailia', governorate_ar: 'الإسماعيلية', shipping_cost: 60, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 14, governorate: 'Suez', governorate_ar: 'السويس', shipping_cost: 60, estimated_days: '2-3 أيام', is_active: 1 },
    { id: 15, governorate: 'Beni Suef', governorate_ar: 'بني سويف', shipping_cost: 70, estimated_days: '3-4 أيام', is_active: 1 },
    { id: 16, governorate: 'Faiyum', governorate_ar: 'الفيوم', shipping_cost: 70, estimated_days: '3-4 أيام', is_active: 1 },
    { id: 17, governorate: 'Minya', governorate_ar: 'المنيا', shipping_cost: 75, estimated_days: '3-5 أيام', is_active: 1 },
    { id: 18, governorate: 'Asyut', governorate_ar: 'أسيوط', shipping_cost: 75, estimated_days: '3-5 أيام', is_active: 1 },
    { id: 19, governorate: 'Sohag', governorate_ar: 'سوهاج', shipping_cost: 80, estimated_days: '3-5 أيام', is_active: 1 },
    { id: 20, governorate: 'Qena', governorate_ar: 'قنا', shipping_cost: 85, estimated_days: '3-5 أيام', is_active: 1 },
    { id: 21, governorate: 'Luxor', governorate_ar: 'الأقصر', shipping_cost: 85, estimated_days: '3-5 أيام', is_active: 1 },
    { id: 22, governorate: 'Aswan', governorate_ar: 'أسوان', shipping_cost: 90, estimated_days: '4-6 أيام', is_active: 1 },
    { id: 23, governorate: 'Red Sea', governorate_ar: 'البحر الأحمر (الغردقة)', shipping_cost: 90, estimated_days: '4-6 أيام', is_active: 1 },
    { id: 24, governorate: 'South Sinai', governorate_ar: 'جنوب سيناء (شرم الشيخ)', shipping_cost: 95, estimated_days: '4-6 أيام', is_active: 1 },
    { id: 25, governorate: 'Matrouh', governorate_ar: 'مطروح والساحل الشمالي', shipping_cost: 90, estimated_days: '4-6 أيام', is_active: 1 }
  ],
  products: [
    {
      id: 1,
      sku: 'ARD-UNO-R3',
      name: 'Arduino Uno R3 Compatible Board with USB Cable',
      name_ar: 'بوردة أردوينو أونو R3 مع كابل USB عالي الجودة',
      category_id: 1,
      cost_price: 180.0,
      margin_percent: 25.0,
      selling_price: 225.0,
      stock_quantity: 14,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1608555885573-7502801c388e?auto=format&fit=crop&w=600&q=80',
      description: 'بوردة تطوير أردوينو أونو R3 الشهيرة مع متحكم ATmega328P، مثالية للمشاريع التعليمية والهندسية والروبوتات.',
      created_at: new Date().toISOString()
    },
    {
      id: 2,
      sku: 'ESP32-WROOM-32',
      name: 'ESP32 NodeMCU WiFi + Bluetooth Dev Board',
      name_ar: 'بوردة ESP32 NodeMCU واي فاي وبلوتوث مدمج',
      category_id: 1,
      cost_price: 210.0,
      margin_percent: 28.57,
      selling_price: 270.0,
      stock_quantity: 2, // Low stock (<= 3)
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=600&q=80',
      description: 'معالج ثنائي النواة عالي السرعة يدعم WiFi 2.4GHz وبلوتوث BLE، أساسي لمشاريع إنترنت الأشياء IoT والتحكم الذكي.',
      created_at: new Date().toISOString()
    },
    {
      id: 3,
      sku: 'RPI-4B-4GB',
      name: 'Raspberry Pi 4 Model B - 4GB RAM',
      name_ar: 'راسبيري باي 4 موديل B رام 4 جيجابايت أصلية',
      category_id: 1,
      cost_price: 3400.0,
      margin_percent: 15.0,
      selling_price: 3910.0,
      stock_quantity: 3, // Low stock (<= 3)
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1517077304055-6e89abbf09b0?auto=format&fit=crop&w=600&q=80',
      description: 'كمبيوتر صغير متكامل رباعي النواة مع مخرجي Micro-HDMI بدقة 4K ومنفذي USB 3.0 ومنافذ جيجابت إيثرنت.',
      created_at: new Date().toISOString()
    },
    {
      id: 4,
      sku: 'SEN-HCSR04',
      name: 'HC-SR04 Ultrasonic Distance Sensor',
      name_ar: 'حساس المسافة بالموجات فوق الصوتية HC-SR04',
      category_id: 2,
      cost_price: 28.0,
      margin_percent: 42.85,
      selling_price: 40.0,
      stock_quantity: 45,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
      description: 'حساس قياس مسافات دقيق من 2 سم حتى 400 سم، مناسب للروبوتات وتفادي العوائق وتحديد الارتفاعات.',
      created_at: new Date().toISOString()
    },
    {
      id: 5,
      sku: 'SEN-DHT22',
      name: 'DHT22 AM2302 High Accuracy Temperature & Humidity Sensor',
      name_ar: 'حساس الحرارة والرطوبة الرقمي عالي الدقة DHT22',
      category_id: 2,
      cost_price: 95.0,
      margin_percent: 26.31,
      selling_price: 120.0,
      stock_quantity: 1, // Critical low stock (<= 3)
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=600&q=80',
      description: 'حساس حرارة ورطوبة احترافي لقياسات الطقس والبيوت المحمية ومحطات الأرصاد بدقة متناهية.',
      created_at: new Date().toISOString()
    },
    {
      id: 6,
      sku: 'MOT-SG90',
      name: 'TowerPro SG90 9g Micro Servo Motor',
      name_ar: 'موتور سيرفو ميكرو SG90 عالي الجودة 9 جرام',
      category_id: 3,
      cost_price: 35.0,
      margin_percent: 28.57,
      selling_price: 45.0,
      stock_quantity: 28,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=600&q=80',
      description: 'محرك سيرفو صغير بزاوية دوران 180 درجة، مناسب لأذرع الروبوتات والسيارات الذكية والكاميرات المتحركة.',
      created_at: new Date().toISOString()
    },
    {
      id: 7,
      sku: 'DRV-L298N',
      name: 'L298N Dual H-Bridge Motor Driver Module',
      name_ar: 'درايفر مواتير L298N موديول H-Bridge مزدوج',
      category_id: 3,
      cost_price: 55.0,
      margin_percent: 36.36,
      selling_price: 75.0,
      stock_quantity: 16,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80',
      description: 'وحدة تشغيل محركات تيار مستمر DC ومحركات خطوية Stepper مع تبريد ألومنيوم وتحمل تيار حتى 2 أمبير.',
      created_at: new Date().toISOString()
    },
    {
      id: 8,
      sku: 'RES-KIT-600',
      name: '600pcs Resistor Assortment Kit (30 Values)',
      name_ar: 'طقم مقاومات كربوني 600 قطعة - 30 قيمة مختلفة',
      category_id: 4,
      cost_price: 70.0,
      margin_percent: 35.71,
      selling_price: 95.0,
      stock_quantity: 22,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
      description: 'مجموعة متكاملة من المقاومات 1/4 واط تشمل القيم من 10 أوم حتى 1 ميجا أوم مع نسبة خطأ 1%.',
      created_at: new Date().toISOString()
    },
    {
      id: 9,
      sku: 'CAP-KIT-120',
      name: '120pcs Electrolytic Capacitor Kit (12 Values)',
      name_ar: 'طقم مكثفات كيميائية 120 قطعة - 12 قيمة شائعة',
      category_id: 4,
      cost_price: 65.0,
      margin_percent: 30.76,
      selling_price: 85.0,
      stock_quantity: 2, // Low stock (<= 3)
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=600&q=80',
      description: 'مكثفات كهربائية لتنعيم وتنظيم الجهد من 1uF حتى 470uF بجهد حتى 50 فولت.',
      created_at: new Date().toISOString()
    },
    {
      id: 10,
      sku: 'PWR-LM2596',
      name: 'LM2596 DC-DC Step-Down Buck Converter Module',
      name_ar: 'موديول منظم وخافض جهد LM2596 Step-Down',
      category_id: 5,
      cost_price: 32.0,
      margin_percent: 40.62,
      selling_price: 45.0,
      stock_quantity: 35,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1592659762303-90081d14b077?auto=format&fit=crop&w=600&q=80',
      description: 'منظم جهد خافض تيار مستمر بجهد دخل من 4.5 إلى 40 فولت وخرج قابل للتعديل بدقة عالية.',
      created_at: new Date().toISOString()
    },
    {
      id: 11,
      sku: 'BAT-18650-3000',
      name: '18650 Rechargeable Li-ion Battery 3.7V 3000mAh',
      name_ar: 'بطارية ليثيوم أيون 18650 قابلة للشحن 3.7V سعة 3000mAh',
      category_id: 5,
      cost_price: 80.0,
      margin_percent: 31.25,
      selling_price: 105.0,
      stock_quantity: 19,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1619725002198-6a689b72f41d?auto=format&fit=crop&w=600&q=80',
      description: 'بطارية ليثيوم عالية السعة لتشغيل مشاريع الروبوتات والباور بنك والإلكترونيات المحمولة بأمان.',
      created_at: new Date().toISOString()
    },
    {
      id: 12,
      sku: 'TOOL-SOLD-60W',
      name: '60W Adjustable Temperature Soldering Iron Kit',
      name_ar: 'كاوية لحام قصدير 60 واط مع تحكم في درجة الحرارة',
      category_id: 6,
      cost_price: 160.0,
      margin_percent: 25.0,
      selling_price: 200.0,
      stock_quantity: 11,
      is_active: 1,
      image_url: 'https://images.unsplash.com/photo-1581092162384-8987c1d64718?auto=format&fit=crop&w=600&q=80',
      description: 'طقم كاوية لحام احترافية مع مفتاح تحكم بالحرارة 200-450 درجة مئوية مع رؤوس إضافية وحامل كاوية.',
      created_at: new Date().toISOString()
    }
  ],
  orders: [],
  order_items: [],
  inventory_logs: []
};

// Seed initial logs
initialState.products.forEach(p => {
  initialState.inventory_logs.push({
    id: initialState.inventory_logs.length + 1,
    product_id: p.id,
    change_type: 'purchase_in',
    quantity_changed: p.stock_quantity,
    cost_price: p.cost_price,
    total_value: p.stock_quantity * p.cost_price,
    reason: 'إضافة منتج أولي للمخزن',
    created_at: new Date().toISOString()
  });
});

let data = initialState;

// Load data from file if exists
if (fs.existsSync(dbFilePath)) {
  try {
    const raw = fs.readFileSync(dbFilePath, 'utf8');
    data = JSON.parse(raw);
  } catch (err) {
    console.error('Error loading db file, using defaults:', err);
    saveData();
  }
} else {
  saveData();
}

function saveData() {
  fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2), 'utf8');
}

// Database Engine Interface
class DatabaseEngine {
  prepare(sql) {
    const normalized = sql.trim().replace(/\s+/g, ' ');

    return {
      get: (...params) => {
        // Users
        if (normalized.startsWith('SELECT * FROM users WHERE username = ?')) {
          const user = data.users.find(u => u.username === params[0]);
          return user || null;
        }
        if (normalized.startsWith('SELECT COUNT(*) as count FROM users')) {
          return { count: data.users.length };
        }

        // Settings
        if (normalized.includes('FROM settings WHERE key = ?')) {
          const key = params[0];
          return data.settings[key] !== undefined ? { value: data.settings[key] } : null;
        }
        if (normalized.includes("FROM settings WHERE key = 'default_margin_percent'")) {
          return { value: data.settings.default_margin_percent || '20' };
        }
        if (normalized.includes("FROM settings WHERE key = 'low_stock_threshold'")) {
          return { value: data.settings.low_stock_threshold || '3' };
        }

        // Products single
        if (normalized.startsWith('SELECT * FROM products WHERE id = ?')) {
          const id = parseInt(params[0], 10);
          return data.products.find(p => p.id === id) || null;
        }
        if (normalized.includes('FROM products p JOIN categories c ON p.category_id = c.id WHERE p.id = ? OR p.sku = ?')) {
          const val = params[0];
          const prod = data.products.find(p => p.id == val || p.sku == val);
          if (!prod) return null;
          const cat = data.categories.find(c => c.id === prod.category_id) || {};
          return { ...prod, category_name_ar: cat.name_ar, category_name: cat.name, category_slug: cat.slug };
        }

        // Shipping Zone single
        if (normalized.includes('FROM shipping_zones WHERE governorate_ar = ? OR governorate = ?')) {
          const gov = params[0];
          return data.shipping_zones.find(z => z.governorate_ar === gov || z.governorate === gov) || null;
        }

        // Order single
        if (normalized.includes('FROM orders WHERE order_number = ?')) {
          const ord = data.orders.find(o => o.order_number === params[0]);
          return ord || null;
        }
        if (normalized.includes('FROM orders WHERE id = ?')) {
          const ord = data.orders.find(o => o.id === parseInt(params[0], 10));
          return ord || null;
        }

        // Analytics Summary
        if (normalized.includes('FROM orders WHERE status != \'cancelled\'')) {
          const validOrders = data.orders.filter(o => o.status !== 'cancelled');
          const total_revenue = validOrders.reduce((sum, o) => sum + (o.items_total || 0), 0);
          const total_cost = validOrders.reduce((sum, o) => sum + (o.total_cost || 0), 0);
          const total_profit = validOrders.reduce((sum, o) => sum + (o.total_profit || 0), 0);
          return {
            total_revenue,
            total_cost,
            total_profit,
            total_orders: validOrders.length
          };
        }
        if (normalized.includes("FROM orders WHERE status = 'pending'")) {
          const pending = data.orders.filter(o => o.status === 'pending');
          return { count: pending.length };
        }
        if (normalized.includes('COUNT(id) as count FROM products WHERE stock_quantity <= ?')) {
          const threshold = parseInt(params[0], 10);
          const count = data.products.filter(p => p.is_active === 1 && p.stock_quantity <= threshold).length;
          return { count };
        }
        if (normalized.includes('COUNT(id) as count, COALESCE(SUM(stock_quantity * cost_price)')) {
          const active = data.products.filter(p => p.is_active === 1);
          const costVal = active.reduce((sum, p) => sum + (p.stock_quantity * p.cost_price), 0);
          const sellVal = active.reduce((sum, p) => sum + (p.stock_quantity * p.selling_price), 0);
          return { count: active.length, inventory_cost_value: costVal, inventory_selling_value: sellVal };
        }

        return null;
      },

      all: (...params) => {
        // Settings All
        if (normalized.includes('SELECT key, value FROM settings')) {
          return Object.entries(data.settings).map(([key, value]) => ({ key, value }));
        }

        // Categories All
        if (normalized.includes('FROM categories c LEFT JOIN products p')) {
          return data.categories.map(c => {
            const count = data.products.filter(p => p.category_id === c.id && p.is_active === 1).length;
            return { ...c, product_count: count };
          });
        }
        if (normalized.includes('SELECT * FROM categories')) {
          return data.categories;
        }

        // Shipping Zones
        if (normalized.includes('SELECT * FROM shipping_zones WHERE is_active = 1')) {
          return [...data.shipping_zones].filter(z => z.is_active === 1).sort((a,b) => a.governorate_ar.localeCompare(b.governorate_ar, 'ar'));
        }
        if (normalized.includes('SELECT * FROM shipping_zones')) {
          return data.shipping_zones;
        }

        // Products List
        if (normalized.includes('FROM products p JOIN categories c ON p.category_id = c.id')) {
          let list = data.products.map(p => {
            const cat = data.categories.find(c => c.id === p.category_id) || {};
            return { ...p, category_name_ar: cat.name_ar, category_name: cat.name, category_slug: cat.slug };
          });

          // Check filters
          if (normalized.includes('p.is_active = 1')) {
            list = list.filter(p => p.is_active === 1);
          }

          let paramIdx = 0;
          if (normalized.includes('(c.slug = ? OR c.id = ?)')) {
            const catVal = params[paramIdx];
            paramIdx += 2;
            list = list.filter(p => p.category_slug === catVal || p.category_id == catVal);
          }

          if (normalized.includes('(p.name LIKE ? OR p.name_ar LIKE ? OR p.sku LIKE ? OR p.description LIKE ?)')) {
            const searchPattern = (params[paramIdx] || '').replace(/%/g, '').toLowerCase();
            paramIdx += 4;
            list = list.filter(p => 
              (p.name_ar && p.name_ar.toLowerCase().includes(searchPattern)) ||
              (p.name && p.name.toLowerCase().includes(searchPattern)) ||
              (p.sku && p.sku.toLowerCase().includes(searchPattern)) ||
              (p.description && p.description.toLowerCase().includes(searchPattern))
            );
          }

          if (normalized.includes('p.stock_quantity <= ?')) {
            const threshold = parseInt(params[paramIdx] || 3, 10);
            list = list.filter(p => p.stock_quantity <= threshold);
          }

          if (normalized.includes('ORDER BY p.selling_price ASC')) {
            list.sort((a,b) => a.selling_price - b.selling_price);
          } else if (normalized.includes('ORDER BY p.selling_price DESC')) {
            list.sort((a,b) => b.selling_price - a.selling_price);
          } else if (normalized.includes('ORDER BY p.stock_quantity ASC')) {
            list.sort((a,b) => a.stock_quantity - b.stock_quantity);
          } else {
            list.sort((a,b) => b.id - a.id);
          }

          return list;
        }

        // Orders List
        if (normalized.startsWith('SELECT * FROM orders')) {
          let list = [...data.orders];
          if (normalized.includes('status = ?')) {
            list = list.filter(o => o.status === params[0]);
          }
          list.sort((a,b) => b.id - a.id);
          if (normalized.includes('LIMIT ?')) {
            const limit = parseInt(params[params.length - 1], 10);
            list = list.slice(0, limit);
          }
          return list;
        }

        // Order Items List
        if (normalized.includes('FROM order_items WHERE order_id = ?')) {
          const ordId = parseInt(params[0], 10);
          return data.order_items.filter(i => i.order_id === ordId);
        }

        // Inventory Logs
        if (normalized.includes('FROM inventory_logs l JOIN products p')) {
          return data.inventory_logs.map(l => {
            const prod = data.products.find(p => p.id === l.product_id) || {};
            return {
              ...l,
              product_name: prod.name_ar || 'منتج',
              sku: prod.sku || '-'
            };
          }).sort((a,b) => b.id - a.id).slice(0, 100);
        }

        return [];
      },

      run: (...params) => {
        let lastInsertRowid = 0;
        let changes = 0;

        // Insert User
        if (normalized.startsWith('INSERT INTO users')) {
          const id = data.users.length ? Math.max(...data.users.map(u => u.id)) + 1 : 1;
          data.users.push({
            id,
            username: params[0],
            password_hash: params[1],
            role: params[2] || 'admin',
            created_at: new Date().toISOString()
          });
          lastInsertRowid = id;
          changes = 1;
        }

        // Insert/Replace Setting
        else if (normalized.includes('INTO settings (key, value) VALUES (?, ?)')) {
          data.settings[params[0]] = String(params[1]);
          changes = 1;
        }

        // Insert Product
        else if (normalized.startsWith('INSERT INTO products')) {
          const id = data.products.length ? Math.max(...data.products.map(p => p.id)) + 1 : 1;
          data.products.push({
            id,
            sku: params[0],
            name: params[1],
            name_ar: params[2],
            category_id: parseInt(params[3], 10),
            cost_price: parseFloat(params[4]),
            margin_percent: parseFloat(params[5]),
            selling_price: parseFloat(params[6]),
            stock_quantity: parseInt(params[7], 10),
            image_url: params[8],
            description: params[9],
            is_active: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
          lastInsertRowid = id;
          changes = 1;
        }

        // Update Product
        else if (normalized.startsWith('UPDATE products SET')) {
          if (normalized.includes('stock_quantity = stock_quantity - ? WHERE id = ?')) {
            const qty = parseInt(params[0], 10);
            const id = parseInt(params[1], 10);
            const prod = data.products.find(p => p.id === id);
            if (prod) {
              prod.stock_quantity = Math.max(0, prod.stock_quantity - qty);
              changes = 1;
            }
          } else if (normalized.includes('stock_quantity = stock_quantity + ? WHERE id = ?')) {
            const qty = parseInt(params[0], 10);
            const id = parseInt(params[1], 10);
            const prod = data.products.find(p => p.id === id);
            if (prod) {
              prod.stock_quantity += qty;
              changes = 1;
            }
          } else {
            const id = parseInt(params[params.length - 1], 10);
            const prod = data.products.find(p => p.id === id);
            if (prod) {
              prod.sku = params[0];
              prod.name = params[1];
              prod.name_ar = params[2];
              prod.category_id = parseInt(params[3], 10);
              prod.cost_price = parseFloat(params[4]);
              prod.margin_percent = parseFloat(params[5]);
              prod.selling_price = parseFloat(params[6]);
              prod.stock_quantity = parseInt(params[7], 10);
              prod.image_url = params[8];
              prod.description = params[9];
              prod.is_active = params[10];
              prod.updated_at = new Date().toISOString();
              changes = 1;
            }
          }
        }

        // Delete Product
        else if (normalized.startsWith('DELETE FROM products WHERE id = ?')) {
          const id = parseInt(params[0], 10);
          data.products = data.products.filter(p => p.id !== id);
          changes = 1;
        }

        // Insert Order
        else if (normalized.startsWith('INSERT INTO orders')) {
          const id = data.orders.length ? Math.max(...data.orders.map(o => o.id)) + 1 : 1;
          data.orders.push({
            id,
            order_number: params[0],
            customer_name: params[1],
            customer_phone: params[2],
            customer_email: params[3],
            address: params[4],
            governorate: params[5],
            shipping_cost: parseFloat(params[6]),
            items_total: parseFloat(params[7]),
            total_amount: parseFloat(params[8]),
            total_cost: parseFloat(params[9]),
            total_profit: parseFloat(params[10]),
            payment_method: params[11],
            notes: params[12],
            status: 'pending',
            created_at: new Date().toISOString()
          });
          lastInsertRowid = id;
          changes = 1;
        }

        // Update Order Status
        else if (normalized.startsWith('UPDATE orders SET status = ? WHERE id = ?')) {
          const status = params[0];
          const id = parseInt(params[1], 10);
          const order = data.orders.find(o => o.id === id);
          if (order) {
            order.status = status;
            changes = 1;
          }
        }

        // Insert Order Item
        else if (normalized.startsWith('INSERT INTO order_items')) {
          const id = data.order_items.length ? Math.max(...data.order_items.map(i => i.id)) + 1 : 1;
          data.order_items.push({
            id,
            order_id: parseInt(params[0], 10),
            product_id: parseInt(params[1], 10),
            product_name: params[2],
            cost_price: parseFloat(params[3]),
            selling_price: parseFloat(params[4]),
            quantity: parseInt(params[5], 10),
            subtotal_cost: parseFloat(params[6]),
            subtotal_selling: parseFloat(params[7]),
            profit: parseFloat(params[8])
          });
          lastInsertRowid = id;
          changes = 1;
        }

        // Insert Inventory Log
        else if (normalized.startsWith('INSERT INTO inventory_logs')) {
          const id = data.inventory_logs.length ? Math.max(...data.inventory_logs.map(l => l.id)) + 1 : 1;
          data.inventory_logs.push({
            id,
            product_id: parseInt(params[0], 10),
            change_type: params[1],
            quantity_changed: parseInt(params[2], 10),
            cost_price: parseFloat(params[3]),
            total_value: parseFloat(params[4]),
            reason: params[5],
            created_at: new Date().toISOString()
          });
          lastInsertRowid = id;
          changes = 1;
        }

        // Update Shipping Zone
        else if (normalized.startsWith('UPDATE shipping_zones')) {
          const id = parseInt(params[3], 10);
          const zone = data.shipping_zones.find(z => z.id === id);
          if (zone) {
            zone.shipping_cost = parseFloat(params[0]);
            zone.estimated_days = params[1];
            zone.is_active = params[2];
            changes = 1;
          }
        }

        saveData();
        return { lastInsertRowid, changes };
      }
    };
  }

  transaction(fn) {
    return (...args) => {
      const result = fn(...args);
      saveData();
      return result;
    };
  }

  exec(sql) {
    return true;
  }
}

const db = new DatabaseEngine();
module.exports = db;
