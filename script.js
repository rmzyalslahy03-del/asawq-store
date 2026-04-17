// ================== script.js - الموقع الرئيسي (نسخة نهائية مع Realtime وبدون تخزين محلي للمحتوى) ==================
const SITE_SUPABASE_URL = 'https://yfewocuxzqaehirtnzft.supabase.co';
const SITE_SUPABASE_KEY = 'sb_publishable_l6xR4jAntftBR7YnUlV2wg_A0E5NaQB';
const siteSupabase = window.supabase.createClient(SITE_SUPABASE_URL, SITE_SUPABASE_KEY);

// بيانات التطبيق (لا تُحفظ في localStorage)
let appData = {
    header: { title: '', subtitle: '', images: [] },
    ticker: [],
    carousel: [],
    design: {},
    categories: [],
    stores: {},
    products: {},
    testimonials: [],
    footer: {},
    settings: {},
};

// بيانات المستخدم والسلة (تُحفظ محلياً لأنها خاصة بكل مستخدم)
let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
const users = JSON.parse(localStorage.getItem('users')) || [];
let cart = JSON.parse(localStorage.getItem('cart')) || [];

// متغيرات التنقل
let currentPage = 'home';      // 'home', 'category', 'store', 'search', 'profile', 'contact'
let currentCategorySlug = '';
let currentStoreId = '';
let currentSearchQuery = '';

// متغيرات التحديث التلقائي
let realtimeChannels = [];
let carouselInterval = null;
let headerInterval = null;
let currentHeaderIndex = 0;

// ================== دوال مساعدة ==================
function showToast(msg, duration = 3000) {
    const toast = document.createElement('div');
    toast.className = 'update-notification';
    toast.innerHTML = `<i class="fas fa-info-circle"></i> ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
}

function showLoadingSpinner() { document.getElementById('loadingSpinner').style.display = 'flex'; }
function hideLoadingSpinner() { document.getElementById('loadingSpinner').style.display = 'none'; }

function getCurrencySymbol() {
    const symbols = { SAR: "ر.س", USD: "$", OMR: "ر.ع.", QAR: "ر.ق", AED: "د.إ" };
    return symbols[appData.settings.currency] || "ر.س";
}

function translate(key) {
    if (appData.settings.language === 'en') {
        const t = {
            'عدد الزوار': 'Visitors', 'سلة التسوق': 'Cart', 'الإجمالي': 'Total',
            'إرسال عبر واتساب': 'WhatsApp', 'إرسال عبر البريد': 'Email', 'محادثة مع المدير': 'Chat',
            'إضافة للسلة': 'Add', 'اطلب الان': 'Order', 'آراء عملائنا': 'Testimonials',
            'تواصل معنا': 'Contact', 'البريد الإلكتروني': 'Email', 'الهاتف': 'Phone',
            'خدمات الدفع': 'Payments', 'طرق دفع آمنة ومتعددة': 'Secure payments',
            'جميع الحقوق محفوظة': 'All rights reserved', 'العودة للرئيسية': 'Back',
            'زيارة المتجر الأصلي': 'Visit store', 'زيارة المتجر': 'Visit store'
        };
        return t[key] || key;
    }
    return key;
}

function saveUsers() { localStorage.setItem('users', JSON.stringify(users)); }
function saveCart() { localStorage.setItem('cart', JSON.stringify(cart)); updateCartDisplay(); }

// ================== تحميل جميع البيانات من Supabase (بدون تخزين محلي) ==================
async function loadAllData(silent = false) {
    if (!silent) showLoadingSpinner();
    try {
        const [settingsRes, headerRes, tickerRes, categoriesRes, storesRes, productsRes, testimonialsRes, footerRes, carouselRes, designRes] = await Promise.all([
            siteSupabase.from('settings').select('*').limit(1),
            siteSupabase.from('header').select('*').limit(1),
            siteSupabase.from('ticker').select('*').limit(1),
            siteSupabase.from('categories').select('*'),
            siteSupabase.from('stores').select('*'),
            siteSupabase.from('products').select('*'),
            siteSupabase.from('testimonials').select('*'),
            siteSupabase.from('footer').select('*').limit(1),
            siteSupabase.from('carousel').select('*'),
            siteSupabase.from('design').select('*').limit(1)
        ]);

        appData.settings = settingsRes.data?.[0] || { currency: 'SAR', language: 'ar', showSaudiFlag: false, cartEnabled: false, enableUserProfile: true, orderMethods: { whatsapp: true, email: true, chat: true }, trustBadges: [], contests: [], contactEmail: 'admin@example.com' };
        appData.header = headerRes.data?.[0] || { title: 'أسواق ريادة المستهلك', subtitle: 'أفضل المتاجر والمنتجات بأفضل الأسعار', images: [] };
        appData.ticker = tickerRes.data?.[0]?.texts || ['🔥 عروض حصرية', '💎 أشهر الماركات'];
        appData.categories = categoriesRes.data || [];
        appData.testimonials = testimonialsRes.data || [];
        appData.footer = footerRes.data?.[0] || { email: 'support@example.com', phone: '+966123456789', whatsapp: 'https://wa.me/96777856209', social: [], payments: [] };
        appData.carousel = carouselRes.data || [];
        appData.design = designRes.data?.[0] || { categoryBg: '#f9eef7', categoryText: '#9b4d96', categoryFontSize: '2rem', storeBg: '#ffffff', storeText: '#1e293b', storeFontSize: '1.3rem', productBg: '#ffffff', productText: '#1e293b', productFontSize: '0.85rem', adBg: 'linear-gradient(90deg, #fbbf24, #f59e0b)', adText: '#0f172a', adFontSize: '1.1rem', generalFontSize: '1rem' };

        // بناء stores و products
        appData.stores = {};
        appData.products = {};
        if (storesRes.data) {
            storesRes.data.forEach(store => {
                if (!appData.stores[store.category]) appData.stores[store.category] = [];
                appData.stores[store.category].push(store);
            });
        }
        if (productsRes.data) {
            productsRes.data.forEach(prod => {
                if (!appData.products[prod.storeId]) appData.products[prod.storeId] = [];
                appData.products[prod.storeId].push(prod);
            });
        }

        applyDesignSettings();
        renderCurrentPage();

        if (!silent) hideLoadingSpinner();
        if (!silent) showToast('تم تحديث البيانات');
        else showToast('تحديث فوري', 1500);
    } catch (err) {
        console.error(err);
        if (!silent) hideLoadingSpinner();
        if (!silent) showToast('خطأ في تحميل البيانات');
    }
}

// عرض الصفحة الحالية (بدون إعادة بناء كاملة للـ DOM إذا أمكن)
function renderCurrentPage() {
    if (currentPage === 'home') renderHomePage();
    else if (currentPage === 'category' && currentCategorySlug) showCategoryPage(currentCategorySlug);
    else if (currentPage === 'store' && currentStoreId) showStorePage(currentStoreId);
    else if (currentPage === 'search') performSearch(currentSearchQuery);
    else if (currentPage === 'profile') showProfilePage();
    else if (currentPage === 'contact') showContactPage();
    else showHomePage();
}

// ================== تطبيق إعدادات التصميم ==================
function applyDesignSettings() {
    const root = document.documentElement;
    root.style.setProperty('--category-bg', appData.design.categoryBg);
    root.style.setProperty('--category-text', appData.design.categoryText);
    root.style.setProperty('--category-font-size', appData.design.categoryFontSize);
    root.style.setProperty('--store-bg', appData.design.storeBg);
    root.style.setProperty('--store-text', appData.design.storeText);
    root.style.setProperty('--store-font-size', appData.design.storeFontSize);
    root.style.setProperty('--product-bg', appData.design.productBg);
    root.style.setProperty('--product-text', appData.design.productText);
    root.style.setProperty('--product-font-size', appData.design.productFontSize);
    root.style.setProperty('--ad-bg', appData.design.adBg);
    root.style.setProperty('--ad-text', appData.design.adText);
    root.style.setProperty('--ad-font-size', appData.design.adFontSize);
    root.style.setProperty('--general-font-size', appData.design.generalFontSize);
    document.body.style.fontSize = appData.design.generalFontSize;
}

// ================== خلفية الهيدر المتغيرة ==================
function changeHeaderBackground() {
    const header = document.getElementById('mainHeader');
    if (appData.header.images && appData.header.images.length) {
        header.style.backgroundImage = `url('${appData.header.images[currentHeaderIndex]}?t=${Date.now()}')`;
        currentHeaderIndex = (currentHeaderIndex + 1) % appData.header.images.length;
    }
}
function startHeaderInterval() {
    if (headerInterval) clearInterval(headerInterval);
    changeHeaderBackground();
    headerInterval = setInterval(changeHeaderBackground, 5000);
}

// ================== الكاروسيل ==================
function startCarousel() {
    if (carouselInterval) clearInterval(carouselInterval);
    const carousels = document.querySelectorAll('.carousel-ad');
    carousels.forEach(carousel => {
        const track = carousel.querySelector('.carousel-track');
        if (!track) return;
        const slides = track.children;
        if (!slides.length) return;
        let currentIndex = 0;
        const slideWidth = slides[0].getBoundingClientRect().width;
        track.style.transform = `translateX(-${currentIndex * slideWidth}px)`;
        const interval = setInterval(() => {
            currentIndex = (currentIndex + 1) % slides.length;
            track.style.transform = `translateX(-${currentIndex * slideWidth}px)`;
        }, 3000);
        carouselInterval = interval;
    });
}

// ================== سلة التسوق ==================
function updateCartDisplay() {
    const cartCountSpan = document.getElementById('cartCount');
    if (cartCountSpan) cartCountSpan.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
    const cartItemsDiv = document.getElementById('cartItems');
    if (!cartItemsDiv) return;
    cartItemsDiv.innerHTML = '';
    let total = 0;
    cart.forEach((item, index) => {
        total += item.newPrice * item.quantity;
        cartItemsDiv.innerHTML += `
            <div class="cart-item">
                <img src="${item.image}?t=${Date.now()}" alt="${item.name}">
                <div class="cart-item-details">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">${item.newPrice} ${getCurrencySymbol()} x${item.quantity}</div>
                </div>
                <div class="cart-item-remove" onclick="removeFromCart(${index})"><i class="fas fa-trash"></i></div>
            </div>
        `;
    });
    document.getElementById('cartTotal').innerHTML = `${translate('الإجمالي')}: ${total} ${getCurrencySymbol()}`;
    const actionsDiv = document.getElementById('cartActions');
    if (actionsDiv) {
        actionsDiv.innerHTML = '';
        if (appData.settings.orderMethods?.whatsapp) actionsDiv.innerHTML += `<button class="whatsapp" onclick="orderViaWhatsapp()"><i class="fab fa-whatsapp"></i> ${translate('إرسال عبر واتساب')}</button>`;
        if (appData.settings.orderMethods?.email) actionsDiv.innerHTML += `<button class="email" onclick="orderViaEmail()"><i class="far fa-envelope"></i> ${translate('إرسال عبر البريد')}</button>`;
        if (appData.settings.orderMethods?.chat) actionsDiv.innerHTML += `<button class="chat" onclick="chatWithAdmin()"><i class="fas fa-comment"></i> ${translate('محادثة مع المدير')}</button>`;
    }
}

window.addToCart = function(product) {
    if (!appData.settings.cartEnabled) return;
    const existing = cart.find(item => item.id === product.id && item.storeId === product.storeId);
    if (existing) existing.quantity++;
    else cart.push({ ...product, quantity: 1 });
    saveCart();
    document.getElementById('cartSidebar').classList.add('open');
};
window.removeFromCart = function(index) {
    cart.splice(index, 1);
    saveCart();
};
window.orderViaWhatsapp = function() {
    let msg = "طلب جديد:\n";
    cart.forEach(i => msg += `${i.name} - ${i.newPrice} ${getCurrencySymbol()} x${i.quantity}\n`);
    msg += `الإجمالي: ${cart.reduce((s, i) => s + i.newPrice * i.quantity, 0)} ${getCurrencySymbol()}`;
    window.open(`https://wa.me/${appData.footer.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
};
window.orderViaEmail = function() {
    let body = cart.map(i => `${i.name} - ${i.newPrice} ${getCurrencySymbol()} x${i.quantity}`).join('\n');
    body += `\nالإجمالي: ${cart.reduce((s, i) => s + i.newPrice * i.quantity, 0)} ${getCurrencySymbol()}`;
    window.location.href = `mailto:${appData.footer.email}?subject=طلب جديد&body=${encodeURIComponent(body)}`;
};
window.chatWithAdmin = function() { window.open(appData.footer.whatsapp, '_blank'); };

document.getElementById('cartIcon')?.addEventListener('click', () => document.getElementById('cartSidebar').classList.toggle('open'));
document.getElementById('closeCart')?.addEventListener('click', () => document.getElementById('cartSidebar').classList.remove('open'));

// ================== الإعجابات والمفضلة ==================
window.toggleLike = function(productId, storeId, btn) {
    if (!currentUser) { showLoginDialog(); return; }
    const idx = currentUser.likes.indexOf(productId);
    if (idx === -1) {
        currentUser.likes.push(productId);
        btn.classList.add('liked');
        btn.innerHTML = '<i class="fas fa-heart"></i>';
    } else {
        currentUser.likes.splice(idx, 1);
        btn.classList.remove('liked');
        btn.innerHTML = '<i class="far fa-heart"></i>';
    }
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    const uidx = users.findIndex(u => u.username === currentUser.username);
    if (uidx !== -1) users[uidx] = currentUser;
    saveUsers();
};
window.toggleFavorite = function(productId, storeId, btn) {
    if (!currentUser) { showLoginDialog(); return; }
    const idx = currentUser.favorites.indexOf(productId);
    if (idx === -1) {
        currentUser.favorites.push(productId);
        btn.classList.add('favorited');
        btn.innerHTML = '<i class="fas fa-bookmark"></i>';
    } else {
        currentUser.favorites.splice(idx, 1);
        btn.classList.remove('favorited');
        btn.innerHTML = '<i class="far fa-bookmark"></i>';
    }
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    const uidx = users.findIndex(u => u.username === currentUser.username);
    if (uidx !== -1) users[uidx] = currentUser;
    saveUsers();
};

// ================== تسجيل الدخول والمستخدمين ==================
function showLoginDialog() {
    const html = `<div id="loginModal" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:10000;"><div style="background:white; padding:30px; border-radius:40px; width:300px;"><h3>تسجيل الدخول</h3><input type="text" id="loginUsername" placeholder="اسم المستخدم"><input type="password" id="loginPassword" placeholder="كلمة المرور"><button onclick="performLogin()" style="background:#fbbf24; border:none; padding:10px; width:100%; border-radius:40px; margin-top:10px;">دخول</button><button onclick="showRegisterDialog()" style="margin-top:10px; background:none; border:none; color:#3b82f6;">إنشاء حساب</button><button onclick="document.getElementById('loginModal').remove()" style="margin-top:10px; background:none; border:none; color:#ef4444;">إلغاء</button></div></div>`;
    document.body.insertAdjacentHTML('beforeend', html);
}
window.showRegisterDialog = function() {
    document.getElementById('loginModal')?.remove();
    const html = `<div id="registerModal" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:10000;"><div style="background:white; padding:30px; border-radius:40px; width:300px;"><h3>حساب جديد</h3><input type="text" id="regUsername" placeholder="اسم المستخدم"><input type="password" id="regPassword" placeholder="كلمة المرور"><button onclick="performRegister()" style="background:#fbbf24; border:none; padding:10px; width:100%; border-radius:40px; margin-top:10px;">تسجيل</button><button onclick="showLoginDialog()" style="margin-top:10px; background:none; border:none; color:#3b82f6;">تسجيل دخول</button><button onclick="document.getElementById('registerModal').remove()" style="margin-top:10px; background:none; border:none; color:#ef4444;">إلغاء</button></div></div>`;
    document.body.insertAdjacentHTML('beforeend', html);
};
window.performLogin = function() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
        currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        document.getElementById('loginModal').remove();
        showProfilePage();
    } else alert('بيانات غير صحيحة');
};
window.performRegister = function() {
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;
    if (!username || !password) { alert('املأ الحقول'); return; }
    if (users.find(u => u.username === username)) { alert('الاسم موجود'); return; }
    const newUser = { username, password, likes: [], favorites: [], purchases: [] };
    users.push(newUser);
    saveUsers();
    currentUser = newUser;
    localStorage.setItem('currentUser', JSON.stringify(newUser));
    document.getElementById('registerModal').remove();
    showProfilePage();
};
window.logout = function() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    showHomePage();
};

function showProfilePage() {
    currentPage = 'profile';
    document.getElementById('homePage').classList.add('hidden');
    document.getElementById('profilePage').classList.remove('hidden');
    const profileDiv = document.getElementById('profilePage');
    let likesHtml = '', favHtml = '', purchasesHtml = '';
    const likedProducts = [];
    currentUser.likes.forEach(pid => {
        for (let sid in appData.products) {
            const p = appData.products[sid]?.find(pr => pr.id === pid);
            if (p) { likedProducts.push(p); break; }
        }
    });
    likedProducts.forEach(p => likesHtml += `<div class="profile-product-card"><img src="${p.image}?t=${Date.now()}"><div>${p.name}</div></div>`);
    const favProducts = [];
    currentUser.favorites.forEach(pid => {
        for (let sid in appData.products) {
            const p = appData.products[sid]?.find(pr => pr.id === pid);
            if (p) { favProducts.push(p); break; }
        }
    });
    favProducts.forEach(p => favHtml += `<div class="profile-product-card"><img src="${p.image}?t=${Date.now()}"><div>${p.name}</div></div>`);
    currentUser.purchases.forEach(p => purchasesHtml += `<div class="profile-product-card"><img src="${p.image}?t=${Date.now()}"><div>${p.name}</div></div>`);
    profileDiv.innerHTML = `<div class="profile-page"><div style="display:flex; justify-content:space-between;"><h2>مرحباً ${currentUser.username}</h2><button onclick="logout()" style="background:#ef4444; color:white; border:none; padding:10px 20px; border-radius:40px;">تسجيل خروج</button></div><div class="profile-tabs"><button class="profile-tab active" onclick="showProfileTab('likes')">الإعجابات</button><button class="profile-tab" onclick="showProfileTab('favorites')">المفضلة</button><button class="profile-tab" onclick="showProfileTab('purchases')">المشتريات</button></div><div id="profileTabContent"><div class="profile-products">${likesHtml || '<p>لا توجد</p>'}</div></div></div>`;
}
window.showProfileTab = function(tab) {
    document.querySelectorAll('.profile-tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    let html = '';
    if (tab === 'likes') {
        const liked = [];
        currentUser.likes.forEach(pid => {
            for (let sid in appData.products) {
                const p = appData.products[sid]?.find(pr => pr.id === pid);
                if (p) { liked.push(p); break; }
            }
        });
        liked.forEach(p => html += `<div class="profile-product-card"><img src="${p.image}?t=${Date.now()}"><div>${p.name}</div></div>`);
    } else if (tab === 'favorites') {
        const fav = [];
        currentUser.favorites.forEach(pid => {
            for (let sid in appData.products) {
                const p = appData.products[sid]?.find(pr => pr.id === pid);
                if (p) { fav.push(p); break; }
            }
        });
        fav.forEach(p => html += `<div class="profile-product-card"><img src="${p.image}?t=${Date.now()}"><div>${p.name}</div></div>`);
    } else if (tab === 'purchases') {
        currentUser.purchases.forEach(p => html += `<div class="profile-product-card"><img src="${p.image}?t=${Date.now()}"><div>${p.name}</div></div>`);
    }
    document.getElementById('profileTabContent').innerHTML = `<div class="profile-products">${html || '<p>لا توجد</p>'}</div>`;
};

// ================== صفحة الاتصال ==================
function showContactPage() {
    currentPage = 'contact';
    document.getElementById('homePage').classList.add('hidden');
    document.getElementById('contactPage').classList.remove('hidden');
    document.getElementById('contactPage').innerHTML = `<div class="contact-form"><h2>اتصل بنا</h2><form id="contactForm"><input type="text" id="contactName" placeholder="الاسم" required><input type="email" id="contactEmail" placeholder="البريد الإلكتروني" required><input type="text" id="contactSubject" placeholder="الموضوع" required><textarea id="contactMessage" rows="5" placeholder="الرسالة" required></textarea><button type="submit">إرسال</button></form></div>`;
    document.getElementById('contactForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('contactName').value;
        const email = document.getElementById('contactEmail').value;
        const subject = document.getElementById('contactSubject').value;
        const message = document.getElementById('contactMessage').value;
        const newMsg = { name, email, subject, message, date: new Date().toISOString() };
        await siteSupabase.from('messages').insert([newMsg]);
        showToast('تم إرسال رسالتك');
        showHomePage();
    });
}

// ================== البحث ==================
function performSearch(query) {
    if (!query) {
        query = document.getElementById('searchInput').value.trim().toLowerCase();
        if (!query) return;
    }
    currentPage = 'search';
    currentSearchQuery = query;
    document.getElementById('homePage').classList.add('hidden');
    document.getElementById('searchPage').classList.remove('hidden');
    const results = [];
    for (let sid in appData.products) {
        appData.products[sid].forEach(prod => {
            if (prod.name.toLowerCase().includes(query)) results.push({ type: 'product', ...prod, storeId: sid });
        });
    }
    for (let cat in appData.stores) {
        appData.stores[cat].forEach(store => {
            if (store.name.toLowerCase().includes(query)) results.push({ type: 'store', ...store });
        });
    }
    appData.categories.forEach(cat => {
        if (cat.name.toLowerCase().includes(query)) results.push({ type: 'category', ...cat });
    });
    let html = `<h2 style="margin:1rem;">نتائج البحث عن "${query}"</h2>`;
    if (results.length === 0) html += '<p style="margin:1rem;">لا توجد نتائج</p>';
    else {
        html += '<div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(200px,1fr)); gap:20px; padding:1rem;">';
        results.forEach(item => {
            if (item.type === 'product') html += `<div class="product-item"><img src="${item.image}?t=${Date.now()}"><div class="product-name">${item.name}</div></div>`;
            else if (item.type === 'store') html += `<div class="store-card" style="cursor:pointer;" onclick="location.href='#store/${item.id}'"><div class="store-header"><img src="${item.logo}?t=${Date.now()}" class="store-logo"><div><h3>${item.name}</h3></div></div></div>`;
            else if (item.type === 'category') html += `<div class="index-item" onclick="location.href='#category/${item.slug}'"><div class="index-image" style="background-image:url('${item.indexImage}?t=${Date.now()}')"></div><div class="index-title">${item.name}</div></div>`;
        });
        html += '</div>';
    }
    document.getElementById('searchPage').innerHTML = html;
}

// ================== عرض الصفحة الرئيسية ==================
function renderHomePage() {
    document.getElementById('headerTitle').textContent = appData.header.title;
    document.getElementById('headerSubtitle').textContent = appData.header.subtitle;
    document.getElementById('tickerContent').innerHTML = (appData.ticker || []).map(t => `<span>${t}</span>`).join('');
    document.getElementById('saudiFlagContainer').style.display = appData.settings.showSaudiFlag ? 'inline' : 'none';
    document.getElementById('cartIcon').style.display = appData.settings.cartEnabled ? 'block' : 'none';
    document.getElementById('profileLink').style.display = appData.settings.enableUserProfile ? 'inline-block' : 'none';

    if (appData.settings.contests && appData.settings.contests.length) {
        document.getElementById('contestsBar').style.display = 'block';
        document.getElementById('contestsContent').innerHTML = appData.settings.contests.map(c => `<span class="contest-item"><i class="fas fa-trophy"></i> ${c.name} - ${c.description} (ينتهي: ${c.endDate})</span>`).join('');
    } else document.getElementById('contestsBar').style.display = 'none';

    const indexGrid = document.getElementById('indexGrid');
    indexGrid.innerHTML = '';
    const catsForIndex = appData.categories.filter(c => c.showInIndex).sort((a, b) => (a.indexOrder || 0) - (b.indexOrder || 0));
    catsForIndex.forEach(cat => {
        const a = document.createElement('a');
        a.href = `#category/${cat.slug}`;
        a.className = 'index-item';
        a.innerHTML = `<div class="index-image" style="background-image:url('${cat.indexImage}?t=${Date.now()}');"></div><div class="index-title"><i class="${cat.icon}" style="color:${cat.color};"></i> ${cat.name}</div>`;
        a.addEventListener('click', (e) => { e.preventDefault(); showCategoryPage(cat.slug); });
        indexGrid.appendChild(a);
    });

    const container = document.getElementById('categoriesContainer');
    container.innerHTML = '';
    const activeCarousels = (appData.carousel || []).filter(c => c.active).sort((a, b) => (a.order || 0) - (b.order || 0));
    appData.categories.forEach((cat, idx) => {
        const catName = cat.name;
        const stores = (appData.stores[catName] || []).filter(s => !s.hidden);
        const section = document.createElement('section');
        section.className = `category-section cat-${cat.slug}`;
        section.style.background = `var(--category-bg)`;
        let adHtml = '';
        if (cat.adEnabled && cat.adText) adHtml = `<div class="category-ticker"><div class="category-ticker-content">${cat.adText}</div></div>`;
        section.innerHTML = `<div class="category-header"><h2 class="category-title" style="color:var(--category-text); border-right-color:var(--category-text)"><i class="${cat.icon}"></i> ${catName}</h2><img src="${cat.featuredImage}?t=${Date.now()}" class="category-featured-image"></div>${adHtml}<div class="stores-grid" id="storesGrid-${cat.id}"></div>`;
        const storesGrid = section.querySelector(`#storesGrid-${cat.id}`);
        stores.forEach(store => {
            const products = appData.products[store.id] || [];
            let productsHtml = '';
            products.slice(0, 20).forEach(prod => {
                const addToCartBtn = appData.settings.cartEnabled ? `<button class="add-to-cart-btn" onclick="addToCart({id:${prod.id}, storeId:'${store.id}', name:'${prod.name}', newPrice:${prod.newPrice}, image:'${prod.image}'})"><i class="fas fa-cart-plus"></i> ${translate('إضافة للسلة')}</button>` : '';
                productsHtml += `<div class="product-item" data-product-id="${prod.id}" data-store-id="${store.id}" data-product-name="${prod.name}" data-product-url="${window.location.href.split('#')[0]}#product/${store.id}/${prod.id}">
                    <img src="${prod.image}?t=${Date.now()}" loading="lazy">
                    <div class="product-name">${prod.name}</div>
                    <div class="price-container"><span class="old-price">${prod.oldPrice} ${getCurrencySymbol()}</span><span class="new-price">${prod.newPrice} ${getCurrencySymbol()}</span></div>
                    <div><a href="#store/${store.id}" class="product-visit-btn"><i class="fas fa-store"></i> ${translate('زيارة المتجر')}</a>${addToCartBtn}</div>
                    <div><button class="like-btn ${currentUser && currentUser.likes.includes(prod.id) ? 'liked' : ''}" onclick="toggleLike(${prod.id}, '${store.id}', this)">${currentUser && currentUser.likes.includes(prod.id) ? '<i class="fas fa-heart"></i>' : '<i class="far fa-heart"></i>'}</button>
                    <button class="favorite-btn ${currentUser && currentUser.favorites.includes(prod.id) ? 'favorited' : ''}" onclick="toggleFavorite(${prod.id}, '${store.id}', this)">${currentUser && currentUser.favorites.includes(prod.id) ? '<i class="fas fa-bookmark"></i>' : '<i class="far fa-bookmark"></i>'}</button></div>
                </div>`;
            });
            const storeLink = (store.externalUrl && store.externalUrl !== '#') ? store.externalUrl : '#';
            storesGrid.innerHTML += `<div class="store-card" data-store-id="${store.id}" data-store-name="${store.name}" data-store-url="${window.location.href.split('#')[0]}#store/${store.id}">
                <div class="store-header"><img src="${store.logo}?t=${Date.now()}" class="store-logo"><div class="store-info"><h3><span>${store.name}</span><a href="${storeLink}" target="_blank" class="store-visit-btn" onclick="event.stopPropagation();"><i class="fas fa-external-link-alt"></i> ${translate('زيارة')}</a></h3><span class="store-category-badge" style="background:${cat.color}30; color:${cat.color};">${store.category}</span></div></div>
                <div class="products-horizontal"><div class="products-track">${productsHtml}</div></div>
            </div>`;
        });
        container.appendChild(section);
        if ((idx + 1) % 4 === 0 && activeCarousels.length) {
            const carouselDiv = document.createElement('div');
            carouselDiv.className = 'carousel-ad';
            carouselDiv.innerHTML = `<div class="carousel-track">${activeCarousels.map(ad => `<div class="carousel-slide"><a href="${ad.link || '#'}" target="_blank"><img src="${ad.image}?t=${Date.now()}" alt="${ad.name}"></a></div>`).join('')}</div>`;
            container.appendChild(carouselDiv);
        }
    });
    startCarousel();

    const testimonialsTrack = document.getElementById('testimonialsTrack');
    testimonialsTrack.innerHTML = '';
    appData.testimonials.forEach(t => {
        let stars = '';
        for (let s = 0; s < 5; s++) stars += s < t.rating ? '<i class="fas fa-star"></i>' : '<i class="far fa-star"></i>';
        testimonialsTrack.innerHTML += `<div class="testimonial-card"><img src="${t.image}?t=${Date.now()}" class="customer-img"><div class="customer-name">${t.name}</div><div class="customer-rating">${stars}</div><div class="customer-review">${t.review}</div></div>`;
    });

    const trustContainer = document.getElementById('trustBadgesContainer');
    trustContainer.innerHTML = '';
    (appData.settings.trustBadges || []).forEach(b => { trustContainer.innerHTML += `<img src="${b}?t=${Date.now()}" alt="badge">`; });

    const footerSection = document.getElementById('footerSection');
    footerSection.innerHTML = `<div class="contact-section"><h3>${translate('تواصل معنا')}</h3><p>${translate('البريد الإلكتروني')}: ${appData.footer.email}</p><p>${translate('الهاتف')}: ${appData.footer.phone}</p><div class="social-icons">${(appData.footer.social || []).map(s => `<a href="${s.url}" target="_blank"><i class="${s.icon}"></i></a>`).join('')}</div><button onclick="showContactPage()" style="background:#3b82f6; color:white; border:none; padding:10px 20px; border-radius:40px; margin-top:10px; cursor:pointer;">اتصل بنا</button></div><div class="payment-section"><h3>${translate('خدمات الدفع')}</h3><p>${translate('طرق دفع آمنة ومتعددة')}</p><div class="payment-methods">${(appData.footer.payments || []).map(p => `<i class="${p}"></i>`).join('')}</div></div>`;
    updateCartDisplay();
    attachLongPressShare();
}

// ================== الضغط الطويل للمشاركة ==================
function attachLongPressShare() {
    const items = document.querySelectorAll('.product-item img, .store-logo');
    items.forEach(img => {
        img.addEventListener('contextmenu', (e) => { e.preventDefault(); showSharePopup(e, img); });
        let timer;
        img.addEventListener('touchstart', () => { timer = setTimeout(() => showSharePopup({ clientX: 0, clientY: 0 }, img), 500); });
        img.addEventListener('touchend', () => clearTimeout(timer));
        img.addEventListener('touchmove', () => clearTimeout(timer));
    });
}
function showSharePopup(e, img) {
    const existing = document.querySelector('.share-popup'); if (existing) existing.remove();
    const parent = img.closest('.product-item') || img.closest('.store-card'); if (!parent) return;
    let name, url;
    if (parent.classList.contains('product-item')) { name = parent.dataset.productName; url = parent.dataset.productUrl; }
    else { name = parent.dataset.storeName; url = parent.dataset.storeUrl; }
    const popup = document.createElement('div');
    popup.className = 'share-popup';
    popup.style.position = 'fixed';
    popup.style.bottom = '80px'; popup.style.left = '20px';
    popup.style.background = 'white'; popup.style.borderRadius = '40px'; popup.style.padding = '10px 15px'; popup.style.display = 'flex'; popup.style.gap = '15px'; popup.style.zIndex = '10000';
    popup.innerHTML = `<a href="https://wa.me/?text=${encodeURIComponent(name + ' ' + url)}" target="_blank"><i class="fab fa-whatsapp" style="color:#25d366;"></i></a><a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank"><i class="fab fa-facebook" style="color:#1877f2;"></i></a><a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(name)}&url=${encodeURIComponent(url)}" target="_blank"><i class="fab fa-twitter" style="color:#1da1f2;"></i></a><button onclick="copyToClipboard('${url}')"><i class="fas fa-link"></i></button>`;
    document.body.appendChild(popup);
    setTimeout(() => popup.remove(), 5000);
    document.addEventListener('click', function close(e) { if (!popup.contains(e.target)) { popup.remove(); document.removeEventListener('click', close); } });
}
window.copyToClipboard = function(txt) { navigator.clipboard.writeText(txt).then(() => alert('تم نسخ الرابط')); };

// ================== صفحات الفئة والمتجر والمنتج ==================
function showCategoryPage(slug) {
    currentPage = 'category';
    currentCategorySlug = slug;
    const cat = appData.categories.find(c => c.slug === slug);
    if (!cat) return;
    document.getElementById('homePage').classList.add('hidden');
    document.getElementById('categoryPage').classList.remove('hidden');
    const stores = (appData.stores[cat.name] || []).filter(s => !s.hidden);
    let horiz = '', grid = '';
    stores.slice(0, 10).forEach(s => { horiz += `<div class="store-horizontal-card" onclick="location.href='#store/${s.id}'"><img src="${s.logo}?t=${Date.now()}"><h4>${s.name}</h4></div>`; });
    stores.forEach(s => { grid += `<div class="store-card" onclick="location.href='#store/${s.id}'"><div class="store-header"><img src="${s.logo}?t=${Date.now()}" class="store-logo"><div class="store-info"><h3>${s.name}</h3><span class="store-category-badge" style="background:${cat.color}30; color:${cat.color};">${s.category}</span></div></div></div>`; });
    document.getElementById('categoryPage').innerHTML = `<div style="padding:2rem;"><button class="back-home-btn" onclick="showHomePage()">${translate('العودة للرئيسية')}</button><h2 style="color:${cat.color};">${cat.name}</h2>${horiz ? '<div class="stores-horizontal"><div class="stores-track">' + horiz + '</div></div>' : ''}<div class="stores-grid">${grid || '<p>لا توجد متاجر</p>'}</div></div>`;
}

function showStorePage(storeId) {
    currentPage = 'store';
    currentStoreId = storeId;
    let store = null;
    for (let cat in appData.stores) { const f = appData.stores[cat].find(s => s.id === storeId); if (f) { store = f; break; } }
    if (!store) return;
    document.getElementById('homePage').classList.add('hidden');
    document.getElementById('storePage').classList.remove('hidden');
    const products = appData.products[storeId] || [];
    const numberOfBars = store.productDisplayBars || 3;
    let productsHtml = '';
    if (store.productDisplayMode === 'grid') {
        productsHtml = '<div class="store-products-grid">';
        products.forEach(prod => {
            const addBtn = appData.settings.cartEnabled ? `<button class="add-to-cart-btn" onclick="addToCart({id:${prod.id}, storeId:'${store.id}', name:'${prod.name}', newPrice:${prod.newPrice}, image:'${prod.image}'})"><i class="fas fa-cart-plus"></i> ${translate('إضافة للسلة')}</button>` : '';
            productsHtml += `<div class="product-item"><img src="${prod.image}?t=${Date.now()}"><div class="product-name">${prod.name}</div><div class="price-container"><span class="old-price">${prod.oldPrice} ${getCurrencySymbol()}</span><span class="new-price">${prod.newPrice} ${getCurrencySymbol()}</span></div><div><a href="${prod.link || '#'}" target="_blank" class="product-visit-btn"><i class="fas fa-external-link-alt"></i> ${translate('اطلب الان')}</a>${addBtn}</div><div><button class="like-btn ${currentUser && currentUser.likes.includes(prod.id) ? 'liked' : ''}" onclick="toggleLike(${prod.id}, '${store.id}', this)">${currentUser && currentUser.likes.includes(prod.id) ? '<i class="fas fa-heart"></i>' : '<i class="far fa-heart"></i>'}</button><button class="favorite-btn ${currentUser && currentUser.favorites.includes(prod.id) ? 'favorited' : ''}" onclick="toggleFavorite(${prod.id}, '${store.id}', this)">${currentUser && currentUser.favorites.includes(prod.id) ? '<i class="fas fa-bookmark"></i>' : '<i class="far fa-bookmark"></i>'}</button></div></div>`;
        });
        productsHtml += '</div>';
    } else {
        const chunkSize = Math.ceil(products.length / numberOfBars);
        for (let i = 0; i < products.length; i += chunkSize) {
            const chunk = products.slice(i, i + chunkSize);
            let chunkHtml = '';
            chunk.forEach(prod => {
                const addBtn = appData.settings.cartEnabled ? `<button class="add-to-cart-btn" onclick="addToCart({id:${prod.id}, storeId:'${store.id}', name:'${prod.name}', newPrice:${prod.newPrice}, image:'${prod.image}'})"><i class="fas fa-cart-plus"></i> ${translate('إضافة للسلة')}</button>` : '';
                chunkHtml += `<div class="product-item"><img src="${prod.image}?t=${Date.now()}"><div class="product-name">${prod.name}</div><div class="price-container"><span class="old-price">${prod.oldPrice} ${getCurrencySymbol()}</span><span class="new-price">${prod.newPrice} ${getCurrencySymbol()}</span></div><div><a href="${prod.link || '#'}" target="_blank" class="product-visit-btn"><i class="fas fa-external-link-alt"></i> ${translate('اطلب الان')}</a>${addBtn}</div><div><button class="like-btn ${currentUser && currentUser.likes.includes(prod.id) ? 'liked' : ''}" onclick="toggleLike(${prod.id}, '${store.id}', this)">${currentUser && currentUser.likes.includes(prod.id) ? '<i class="fas fa-heart"></i>' : '<i class="far fa-heart"></i>'}</button><button class="favorite-btn ${currentUser && currentUser.favorites.includes(prod.id) ? 'favorited' : ''}" onclick="toggleFavorite(${prod.id}, '${store.id}', this)">${currentUser && currentUser.favorites.includes(prod.id) ? '<i class="fas fa-bookmark"></i>' : '<i class="far fa-bookmark"></i>'}</button></div></div>`;
            });
            productsHtml += `<div class="multi-horizontal"><div class="section-title">${store.name} - قسم ${Math.floor(i / chunkSize) + 1}</div><div class="products-horizontal"><div class="products-track">${chunkHtml}</div></div></div>`;
        }
    }
    const shareButtons = `<div class="share-buttons"><a href="https://wa.me/?text=${encodeURIComponent(store.name + ' ' + window.location.href)}" target="_blank"><i class="fab fa-whatsapp"></i></a><a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}" target="_blank"><i class="fab fa-facebook-f"></i></a><a href="https://twitter.com/intent/tweet?text=${encodeURIComponent(store.name)}&url=${encodeURIComponent(window.location.href)}" target="_blank"><i class="fab fa-twitter"></i></a></div>`;
    let ownerHtml = '';
    if (store.allowUpload) {
        ownerHtml = `<div class="store-owner-upload"><h4>رفع شعار جديد</h4><input type="password" id="ownerCode-${store.id}" placeholder="الرمز السري"><input type="file" id="ownerLogo-${store.id}" accept="image/*"><button onclick="uploadStoreLogo('${store.id}')">رفع</button></div>`;
    }
    const viewToggle = `<div class="view-toggle"><button class="${store.productDisplayMode === 'grid' ? 'active' : ''}" onclick="setStoreView('${store.id}','grid')">شبكي</button><button class="${store.productDisplayMode === 'list' ? 'active' : ''}" onclick="setStoreView('${store.id}','list')">قائمة أفقية</button></div>`;
    document.getElementById('storePage').innerHTML = `<div style="padding:2rem;"><button class="back-home-btn" onclick="showHomePage()">${translate('العودة للرئيسية')}</button><div style="display:flex; justify-content:space-between; flex-wrap:wrap;"><div style="display:flex; gap:20px;"><img src="${store.logo}?t=${Date.now()}" style="width:100px; height:100px; border-radius:20px;" id="storeLogo-${store.id}"><div><h2>${store.name}</h2><p>${store.description || ''}</p><p><i class="fas fa-phone"></i> ${store.phone || ''}</p><p><i class="fas fa-map-marker-alt"></i> ${store.address || ''}</p><a href="${store.externalUrl || '#'}" target="_blank" class="store-visit-btn">${translate('زيارة المتجر الأصلي')}</a>${shareButtons}</div></div>${viewToggle}</div>${ownerHtml}<h3>منتجات المتجر</h3>${productsHtml || '<p>لا توجد منتجات</p>'}</div>`;
    attachLongPressShare();
}

window.setStoreView = async function(storeId, mode) {
    for (let cat in appData.stores) {
        const store = appData.stores[cat].find(s => s.id === storeId);
        if (store) {
            store.productDisplayMode = mode;
            await siteSupabase.from('stores').update({ productDisplayMode: mode }).eq('id', storeId);
            showStorePage(storeId);
            break;
        }
    }
};

window.uploadStoreLogo = async function(storeId) {
    const code = document.getElementById(`ownerCode-${storeId}`).value;
    const fileInput = document.getElementById(`ownerLogo-${storeId}`);
    let store = null;
    for (let cat in appData.stores) { const s = appData.stores[cat].find(s => s.id === storeId); if (s) { store = s; break; } }
    if (!store) return;
    if (code !== store.ownerCode) { alert('الرمز السري غير صحيح'); return; }
    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            store.logo = e.target.result;
            await siteSupabase.from('stores').update({ logo: e.target.result }).eq('id', storeId);
            document.getElementById(`storeLogo-${storeId}`).src = e.target.result;
            alert('تم رفع الشعار');
        };
        reader.readAsDataURL(fileInput.files[0]);
    }
};

window.showProductModal = function(storeId, productId) {
    const product = appData.products[storeId]?.find(p => p.id == productId);
    if (!product) return;
    document.getElementById('modalProductImage').src = product.image + '?t=' + Date.now();
    document.getElementById('modalProductName').textContent = product.name;
    document.getElementById('modalProductPrice').innerHTML = `<span class="old-price">${product.oldPrice} ${getCurrencySymbol()}</span><span class="new-price">${product.newPrice} ${getCurrencySymbol()}</span>`;
    document.getElementById('modalProductDescription').textContent = product.description || '';
    document.getElementById('modalProductLink').href = `#store/${storeId}`;
    document.getElementById('modalAddToCart').onclick = () => addToCart({ id: product.id, storeId, name: product.name, newPrice: product.newPrice, image: product.image });
    const url = window.location.href.split('#')[0] + `#product/${storeId}/${productId}`;
    document.getElementById('shareWhatsapp').href = `https://wa.me/?text=${encodeURIComponent(product.name + ' ' + url)}`;
    document.getElementById('shareFacebook').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    document.getElementById('shareTwitter').href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(product.name)}&url=${encodeURIComponent(url)}`;
    document.getElementById('productModal').classList.remove('hidden');
};
window.closeProductModal = function() { document.getElementById('productModal').classList.add('hidden'); };

function showHomePage() {
    currentPage = 'home';
    currentCategorySlug = '';
    currentStoreId = '';
    document.getElementById('homePage').classList.remove('hidden');
    document.getElementById('categoryPage').classList.add('hidden');
    document.getElementById('storePage').classList.add('hidden');
    document.getElementById('searchPage').classList.add('hidden');
    document.getElementById('profilePage').classList.add('hidden');
    document.getElementById('contactPage').classList.add('hidden');
    closeProductModal();
    renderHomePage();
}

// ================== Realtime Subscriptions ==================
function subscribeToRealtime() {
    realtimeChannels.forEach(ch => siteSupabase.removeChannel(ch));
    realtimeChannels = [];
    const tables = ['settings', 'header', 'ticker', 'categories', 'stores', 'products', 'testimonials', 'footer', 'carousel', 'design'];
    tables.forEach(table => {
        const channel = siteSupabase
            .channel(`public:${table}`)
            .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
                console.log(`Realtime update on ${table}:`, payload.eventType);
                loadAllData(true);
            })
            .subscribe();
        realtimeChannels.push(channel);
    });
}

// ================== عداد الزوار ==================
let visitorCount = localStorage.getItem('visitorCount') ? parseInt(localStorage.getItem('visitorCount')) : 0;
if (!sessionStorage.getItem('visited')) {
    visitorCount++;
    localStorage.setItem('visitorCount', visitorCount);
    sessionStorage.setItem('visited', 'true');
}
document.getElementById('visitorCount').textContent = visitorCount;

// ================== تحديث الصفحة بالسحب للأسفل (pull-to-refresh) ==================
let touchStartY = 0;
let isRefreshing = false;
function handleTouchStart(e) {
    if (window.scrollY === 0) {
        touchStartY = e.touches[0].clientY;
    }
}
function handleTouchMove(e) {
    if (window.scrollY === 0 && !isRefreshing) {
        const touchY = e.touches[0].clientY;
        const diff = touchY - touchStartY;
        if (diff > 80) {
            isRefreshing = true;
            showToast('جاري تحديث الصفحة...');
            window.location.reload();
        }
    }
}
document.addEventListener('touchstart', handleTouchStart);
document.addEventListener('touchmove', handleTouchMove);

// ================== بدء التشغيل ==================
applyDesignSettings();
startHeaderInterval();
loadAllData();
subscribeToRealtime();

// معالجة رابط التجزئة عند بدء التشغيل
if (window.location.hash) {
    const hash = window.location.hash;
    if (hash.startsWith('#category/')) showCategoryPage(hash.split('/')[1]);
    else if (hash.startsWith('#store/')) showStorePage(hash.split('/')[1]);
    else if (hash.startsWith('#product/')) { const parts = hash.split('/'); showProductModal(parts[1], parts[2]); }
    else showHomePage();
} else {
    showHomePage();
}

// ربط زر البحث
document.getElementById('searchBtn').addEventListener('click', () => performSearch());
document.getElementById('searchInput').addEventListener('keypress', (e) => { if (e.key === 'Enter') performSearch(); });