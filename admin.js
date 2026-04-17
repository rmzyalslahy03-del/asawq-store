// ================== admin.js - لوحة التحكم الكاملة مع Supabase ورفع الصور إلى Storage ==================
const ADMIN_SUPABASE_URL = 'https://yfewocuxzqaehirtnzft.supabase.co';
const ADMIN_SUPABASE_KEY = 'sb_publishable_l6xR4jAntftBR7YnUlV2wg_A0E5NaQB';
const adminSupabase = window.supabase.createClient(ADMIN_SUPABASE_URL, ADMIN_SUPABASE_KEY);

const SECRET_CODE = "26272";
let appData = {
    settings: {},
    header: {},
    ticker: [],
    categories: [],
    stores: {},
    products: {},
    testimonials: [],
    footer: {},
    carousel: [],
    design: {},
    messages: []
};

// ================== دوال مساعدة ==================
function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast-message';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function updateAutoSaveBadge() {
    const badge = document.getElementById('autoSaveBadge');
    if (badge) {
        badge.textContent = '✓ جاري الحفظ...';
        badge.style.background = '#f59e0b';
        setTimeout(() => {
            badge.textContent = '✓ جميع التغييرات محفوظة';
            badge.style.background = '#fbbf24';
        }, 500);
    }
}

// رفع ملف إلى Supabase Storage وإرجاع الرابط العام
async function uploadImageToStorage(file, folder) {
    if (!file) return null;
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;
    
    const { data, error } = await adminSupabase.storage
        .from('images')
        .upload(filePath, file, { cacheControl: '3600', upsert: false });
    
    if (error) throw error;
    
    const { data: { publicUrl } } = adminSupabase.storage
        .from('images')
        .getPublicUrl(filePath);
    
    return publicUrl;
}

// تحويل ملفات متعددة (لخلفية الهيدر)
async function uploadMultipleImages(files, folder) {
    const urls = [];
    for (let file of files) {
        const url = await uploadImageToStorage(file, folder);
        if (url) urls.push(url);
    }
    return urls;
}

window.previewImage = function(input, previewId) {
    const preview = document.getElementById(previewId);
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = e => { preview.src = e.target.result; preview.classList.add('show'); };
        reader.readAsDataURL(input.files[0]);
    } else if (preview) preview.classList.remove('show');
};

// ================== تحميل جميع البيانات من Supabase ==================
async function loadAllData() {
    try {
        const [settingsRes, headerRes, tickerRes, categoriesRes, storesRes, productsRes, testimonialsRes, footerRes, carouselRes, designRes, messagesRes] = await Promise.all([
            adminSupabase.from('settings').select('*').limit(1),
            adminSupabase.from('header').select('*').limit(1),
            adminSupabase.from('ticker').select('*').limit(1),
            adminSupabase.from('categories').select('*'),
            adminSupabase.from('stores').select('*'),
            adminSupabase.from('products').select('*'),
            adminSupabase.from('testimonials').select('*'),
            adminSupabase.from('footer').select('*').limit(1),
            adminSupabase.from('carousel').select('*'),
            adminSupabase.from('design').select('*').limit(1),
            adminSupabase.from('messages').select('*')
        ]);

        if (settingsRes.data && settingsRes.data.length) appData.settings = settingsRes.data[0];
        else appData.settings = { currency: 'SAR', language: 'ar', showSaudiFlag: false, cartEnabled: false, enableUserProfile: true, orderMethods: { whatsapp: true, email: true, chat: true }, trustBadges: [], contests: [], contactEmail: 'admin@example.com' };

        if (headerRes.data && headerRes.data.length) appData.header = headerRes.data[0];
        else appData.header = { title: 'أسواق ريادة المستهلك', subtitle: 'أفضل المتاجر والمنتجات', images: [] };

        if (tickerRes.data && tickerRes.data.length) appData.ticker = tickerRes.data[0].texts || [];
        else appData.ticker = ['🔥 عروض حصرية', '💎 أشهر الماركات'];

        appData.categories = categoriesRes.data || [];
        appData.testimonials = testimonialsRes.data || [];
        appData.carousel = carouselRes.data || [];
        appData.messages = messagesRes.data || [];

        if (footerRes.data && footerRes.data.length) appData.footer = footerRes.data[0];
        else appData.footer = { email: 'support@example.com', phone: '+966123456789', whatsapp: 'https://wa.me/96777856209', social: [], payments: [] };

        if (designRes.data && designRes.data.length) appData.design = designRes.data[0];
        else appData.design = { categoryBg: '#f9eef7', categoryText: '#9b4d96', categoryFontSize: '2rem', storeBg: '#ffffff', storeText: '#1e293b', storeFontSize: '1.3rem', productBg: '#ffffff', productText: '#1e293b', productFontSize: '0.85rem', adBg: 'linear-gradient(90deg, #fbbf24, #f59e0b)', adText: '#0f172a', adFontSize: '1.1rem', generalFontSize: '1rem' };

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

        populateForms();
        showToast('تم تحميل البيانات من الخادم');
    } catch (err) {
        console.error(err);
        showToast('خطأ في الاتصال بقاعدة البيانات');
    }
}

// ================== حفظ البيانات في Supabase ==================
async function saveSettings() { await adminSupabase.from('settings').upsert([appData.settings]); }
async function saveHeader() { await adminSupabase.from('header').upsert([appData.header]); }
async function saveTicker() { await adminSupabase.from('ticker').upsert([{ id: 1, texts: appData.ticker }]); }
async function saveCategories() { for (let cat of appData.categories) await adminSupabase.from('categories').upsert([cat]); }
async function saveStores() { const allStores = Object.values(appData.stores).flat(); for (let store of allStores) await adminSupabase.from('stores').upsert([store]); }
async function saveProducts() { const allProducts = Object.values(appData.products).flat(); for (let prod of allProducts) await adminSupabase.from('products').upsert([prod]); }
async function saveTestimonials() { for (let t of appData.testimonials) await adminSupabase.from('testimonials').upsert([t]); }
async function saveFooter() { await adminSupabase.from('footer').upsert([appData.footer]); }
async function saveCarousel() { for (let ad of appData.carousel) await adminSupabase.from('carousel').upsert([ad]); }
async function saveDesign() { await adminSupabase.from('design').upsert([appData.design]); }
async function saveMessages() { for (let msg of appData.messages) await adminSupabase.from('messages').upsert([msg]); }

async function saveAllData() {
    updateAutoSaveBadge();
    await Promise.all([saveSettings(), saveHeader(), saveTicker(), saveCategories(), saveStores(), saveProducts(), saveTestimonials(), saveFooter(), saveCarousel(), saveDesign(), saveMessages()]);
    showToast('✅ تم حفظ جميع البيانات في السحاب');
    // تحديث localStorage للموقع الرئيسي (اختياري، لأن Realtime سينعكس تلقائياً)
    localStorage.setItem('lastUpdateTime', Date.now().toString());
}

// ================== تعبئة النماذج ==================
function populateForms() {
    // الإعدادات العامة
    document.getElementById('currencySelect').value = appData.settings.currency || 'SAR';
    document.getElementById('languageSelect').value = appData.settings.language || 'ar';
    document.getElementById('showSaudiFlagCheckbox').checked = appData.settings.showSaudiFlag || false;
    document.getElementById('cartEnabledCheckbox').checked = appData.settings.cartEnabled || false;
    document.getElementById('enableUserProfileCheckbox').checked = appData.settings.enableUserProfile || false;
    document.getElementById('orderWhatsappCheckbox').checked = appData.settings.orderMethods?.whatsapp !== false;
    document.getElementById('orderEmailCheckbox').checked = appData.settings.orderMethods?.email !== false;
    document.getElementById('orderChatCheckbox').checked = appData.settings.orderMethods?.chat !== false;
    document.getElementById('contactEmail').value = appData.settings.contactEmail || '';

    // شارات الثقة
    document.getElementById('trustBadgesInput').value = (appData.settings.trustBadges || []).join('\n');
    renderTrustBadgesList();

    // المسابقات
    renderContestsList();

    // التصميم
    document.getElementById('categoryBg').value = appData.design.categoryBg || '';
    document.getElementById('categoryText').value = appData.design.categoryText || '#9b4d96';
    document.getElementById('categoryFontSize').value = appData.design.categoryFontSize || '2rem';
    document.getElementById('storeBg').value = appData.design.storeBg || '#ffffff';
    document.getElementById('storeText').value = appData.design.storeText || '#1e293b';
    document.getElementById('storeFontSize').value = appData.design.storeFontSize || '1.3rem';
    document.getElementById('productBg').value = appData.design.productBg || '#ffffff';
    document.getElementById('productText').value = appData.design.productText || '#1e293b';
    document.getElementById('productFontSize').value = appData.design.productFontSize || '0.85rem';
    document.getElementById('adBg').value = appData.design.adBg || 'linear-gradient(90deg, #fbbf24, #f59e0b)';
    document.getElementById('adText').value = appData.design.adText || '#0f172a';
    document.getElementById('adFontSize').value = appData.design.adFontSize || '1.1rem';
    document.getElementById('generalFontSize').value = appData.design.generalFontSize || '1rem';

    // الترويسة
    document.getElementById('headerTitleInput').value = appData.header.title || '';
    document.getElementById('headerSubtitleInput').value = appData.header.subtitle || '';
    document.getElementById('headerImagesInput').value = (appData.header.images || []).join('\n');

    // التيكر
    document.getElementById('tickerTextsInput').value = (appData.ticker || []).join(', ');

    // التذييل
    document.getElementById('footerEmail').value = appData.footer.email || '';
    document.getElementById('footerPhone').value = appData.footer.phone || '';
    document.getElementById('footerWhatsapp').value = appData.footer.whatsapp || '';
    document.getElementById('footerSocial').value = (appData.footer.social || []).map(s => `${s.icon}:${s.url}`).join(', ');
    document.getElementById('footerPayments').value = (appData.footer.payments || []).join(', ');

    // الفئات
    const catSelects = ['storeCategorySelect', 'productCategorySelect', 'storePermissionSelect'];
    catSelects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            select.innerHTML = '<option value="">اختر الفئة</option>';
            appData.categories.forEach(cat => {
                select.innerHTML += `<option value="${cat.name}">${cat.name}</option>`;
            });
        }
    });

    // تحديث قوائم المتاجر عند اختيار الفئة
    const storeCatSelect = document.getElementById('storeCategorySelect');
    if (storeCatSelect) {
        storeCatSelect.onchange = () => {
            const cat = storeCatSelect.value;
            const storesList = document.getElementById('storesList');
            if (storesList) {
                storesList.innerHTML = '';
                if (cat && appData.stores[cat]) {
                    appData.stores[cat].forEach(store => {
                        const div = document.createElement('div');
                        div.className = `admin-item ${store.hidden ? 'hidden-store' : ''}`;
                        div.innerHTML = `<span>${store.name}</span><div><button class="edit" onclick="editStore('${store.id}')">تعديل</button><button class="toggle-hidden" onclick="toggleStoreHidden('${store.id}')">${store.hidden ? 'إظهار' : 'إخفاء'}</button><button onclick="deleteStore('${store.id}')">حذف</button></div>`;
                        storesList.appendChild(div);
                    });
                }
            }
        };
    }

    const prodCatSelect = document.getElementById('productCategorySelect');
    if (prodCatSelect) {
        prodCatSelect.onchange = () => {
            const cat = prodCatSelect.value;
            const storeSelect = document.getElementById('productStoreSelect');
            if (storeSelect) {
                storeSelect.innerHTML = '<option value="">اختر المتجر</option>';
                if (cat && appData.stores[cat]) {
                    appData.stores[cat].forEach(store => {
                        storeSelect.innerHTML += `<option value="${store.id}">${store.name}</option>`;
                    });
                }
            }
        };
    }

    const permCatSelect = document.getElementById('storePermissionSelect');
    if (permCatSelect) {
        permCatSelect.onchange = () => {
            const cat = permCatSelect.value;
            const storeSelect = document.getElementById('storePermissionStoreSelect');
            if (storeSelect) {
                storeSelect.innerHTML = '<option value="">اختر المتجر</option>';
                if (cat && appData.stores[cat]) {
                    appData.stores[cat].forEach(store => {
                        storeSelect.innerHTML += `<option value="${store.id}">${store.name}</option>`;
                    });
                }
            }
        };
    }

    const productStoreSelect = document.getElementById('productStoreSelect');
    if (productStoreSelect) {
        productStoreSelect.onchange = () => {
            const storeId = productStoreSelect.value;
            const productsList = document.getElementById('productsList');
            if (productsList) {
                productsList.innerHTML = '';
                if (storeId && appData.products[storeId]) {
                    appData.products[storeId].forEach(prod => {
                        const div = document.createElement('div');
                        div.className = 'admin-item';
                        div.innerHTML = `<span><img src="${prod.image}?t=${Date.now()}" style="width:30px; height:30px; border-radius:8px;"> ${prod.name}</span><div><button class="edit" onclick="editProduct('${storeId}', ${prod.id})">تعديل</button><button onclick="deleteProduct('${storeId}', ${prod.id})">حذف</button></div>`;
                        productsList.appendChild(div);
                    });
                }
            }
        };
    }

    // قائمة الفئات
    const categoriesList = document.getElementById('categoriesList');
    if (categoriesList) {
        categoriesList.innerHTML = '';
        appData.categories.forEach(cat => {
            const div = document.createElement('div');
            div.className = 'admin-item';
            div.innerHTML = `<span>${cat.name}</span><div><button class="edit" onclick="editCategory('${cat.id}')">تعديل</button><button onclick="deleteCategory('${cat.id}')">حذف</button></div>`;
            categoriesList.appendChild(div);
        });
    }

    // قائمة الإعلانات الدوارة
    const carouselList = document.getElementById('carouselList');
    if (carouselList) {
        carouselList.innerHTML = '';
        appData.carousel.forEach(ad => {
            const div = document.createElement('div');
            div.className = 'admin-item';
            div.innerHTML = `<span>${ad.name}</span><div><button class="edit" onclick="editCarousel('${ad.id}')">تعديل</button><button onclick="deleteCarousel('${ad.id}')">حذف</button></div>`;
            carouselList.appendChild(div);
        });
    }

    // قائمة التقييمات
    const testimonialsList = document.getElementById('testimonialsList');
    if (testimonialsList) {
        testimonialsList.innerHTML = '';
        appData.testimonials.forEach((t, idx) => {
            const div = document.createElement('div');
            div.className = 'admin-item';
            div.innerHTML = `<span>${t.name}</span><div><button class="edit" onclick="editTestimonial(${idx})">تعديل</button><button onclick="deleteTestimonial(${idx})">حذف</button></div>`;
            testimonialsList.appendChild(div);
        });
    }

    // قائمة الرسائل
    renderMessagesList();
}

// ================== دوال الحذف والإخفاء ==================
window.deleteCategory = async (id) => {
    if (confirm('تأكيد الحذف؟')) {
        appData.categories = appData.categories.filter(c => c.id !== id);
        await adminSupabase.from('categories').delete().eq('id', id);
        await saveAllData();
        populateForms();
    }
};

window.deleteStore = async (id) => {
    if (confirm('تأكيد الحذف؟')) {
        for (let cat in appData.stores) {
            appData.stores[cat] = appData.stores[cat].filter(s => s.id !== id);
        }
        delete appData.products[id];
        await adminSupabase.from('stores').delete().eq('id', id);
        await adminSupabase.from('products').delete().eq('storeId', id);
        await saveAllData();
        populateForms();
    }
};

window.deleteProduct = async (storeId, prodId) => {
    if (confirm('تأكيد الحذف؟')) {
        appData.products[storeId] = appData.products[storeId].filter(p => p.id !== prodId);
        await adminSupabase.from('products').delete().eq('storeId', storeId).eq('id', prodId);
        await saveAllData();
        populateForms();
    }
};

window.deleteTestimonial = async (idx) => {
    if (confirm('تأكيد الحذف؟')) {
        const deleted = appData.testimonials.splice(idx, 1)[0];
        if (deleted.id) await adminSupabase.from('testimonials').delete().eq('id', deleted.id);
        await saveAllData();
        populateForms();
    }
};

window.deleteCarousel = async (id) => {
    if (confirm('تأكيد الحذف؟')) {
        appData.carousel = appData.carousel.filter(c => c.id !== id);
        await adminSupabase.from('carousel').delete().eq('id', id);
        await saveAllData();
        populateForms();
    }
};

window.toggleStoreHidden = async (id) => {
    for (let cat in appData.stores) {
        let store = appData.stores[cat].find(s => s.id === id);
        if (store) {
            store.hidden = !store.hidden;
            await adminSupabase.from('stores').update({ hidden: store.hidden }).eq('id', id);
            await saveAllData();
            populateForms();
            break;
        }
    }
};

// ================== دوال التعديل ==================
window.editCategory = (id) => {
    const cat = appData.categories.find(c => c.id === id);
    if (!cat) return;
    document.getElementById('editCategoryId').value = cat.id;
    document.getElementById('categoryName').value = cat.name;
    document.getElementById('categoryIcon').value = cat.icon;
    document.getElementById('categorySlug').value = cat.slug;
    document.getElementById('categoryColor').value = cat.color;
    document.getElementById('categoryFeaturedImage').value = cat.featuredImage || '';
    document.getElementById('categoryIndexImage').value = cat.indexImage || '';
    document.getElementById('categoryShowInIndex').checked = cat.showInIndex !== false;
    document.getElementById('categoryIndexOrder').value = cat.indexOrder || 0;
    document.getElementById('categoryAdText').value = cat.adText || '';
    document.getElementById('categoryAdEnabled').checked = cat.adEnabled || false;
    document.getElementById('addCategoryBtn').style.display = 'none';
    document.getElementById('updateCategoryBtn').style.display = 'block';
};

window.editStore = (id) => {
    let store = null;
    for (let cat in appData.stores) {
        store = appData.stores[cat].find(s => s.id === id);
        if (store) break;
    }
    if (!store) return;
    document.getElementById('editStoreId').value = store.id;
    document.getElementById('storeName').value = store.name;
    document.getElementById('storeLogo').value = store.logo || '';
    document.getElementById('storeExternalUrl').value = store.externalUrl || '';
    document.getElementById('storeDescription').value = store.description || '';
    document.getElementById('storePhone').value = store.phone || '';
    document.getElementById('storeAddress').value = store.address || '';
    document.getElementById('storeHidden').checked = store.hidden || false;
    document.getElementById('storeProductDisplayMode').value = store.productDisplayMode || 'grid';
    document.getElementById('storeProductDisplayBars').value = store.productDisplayBars || 3;
    document.getElementById('storeProductDisplayCount').value = store.productDisplayCount || 10;
    document.getElementById('addStoreBtn').style.display = 'none';
    document.getElementById('updateStoreBtn').style.display = 'block';
};

window.editProduct = (storeId, prodId) => {
    const prod = appData.products[storeId]?.find(p => p.id === prodId);
    if (!prod) return;
    document.getElementById('editProductStoreId').value = storeId;
    document.getElementById('editProductId').value = prodId;
    document.getElementById('productName').value = prod.name;
    document.getElementById('productOldPrice').value = prod.oldPrice;
    document.getElementById('productNewPrice').value = prod.newPrice;
    document.getElementById('productImage').value = prod.image || '';
    document.getElementById('productLink').value = prod.link || '';
    document.getElementById('addProductBtn').style.display = 'none';
    document.getElementById('updateProductBtn').style.display = 'block';
};

window.editTestimonial = (idx) => {
    const t = appData.testimonials[idx];
    document.getElementById('editTestimonialIndex').value = idx;
    document.getElementById('testimonialName').value = t.name;
    document.getElementById('testimonialImage').value = t.image || '';
    document.getElementById('testimonialRating').value = t.rating;
    document.getElementById('testimonialReview').value = t.review;
    document.getElementById('addTestimonialBtn').style.display = 'none';
    document.getElementById('updateTestimonialBtn').style.display = 'block';
};

window.editCarousel = (id) => {
    const ad = appData.carousel.find(c => c.id === id);
    if (!ad) return;
    document.getElementById('editCarouselId').value = ad.id;
    document.getElementById('carouselName').value = ad.name;
    document.getElementById('carouselLink').value = ad.link || '';
    document.getElementById('carouselImage').value = ad.image;
    document.getElementById('carouselOrder').value = ad.order || 0;
    document.getElementById('carouselActive').checked = ad.active !== false;
    const preview = document.getElementById('previewCarousel');
    if (preview) { preview.src = ad.image; preview.classList.add('show'); }
    document.getElementById('addCarouselBtn').style.display = 'none';
    document.getElementById('updateCarouselBtn').style.display = 'block';
};

// ================== أحداث الحفظ ==================
document.getElementById('saveDesignSettings')?.addEventListener('click', async () => {
    appData.design = {
        categoryBg: document.getElementById('categoryBg').value,
        categoryText: document.getElementById('categoryText').value,
        categoryFontSize: document.getElementById('categoryFontSize').value,
        storeBg: document.getElementById('storeBg').value,
        storeText: document.getElementById('storeText').value,
        storeFontSize: document.getElementById('storeFontSize').value,
        productBg: document.getElementById('productBg').value,
        productText: document.getElementById('productText').value,
        productFontSize: document.getElementById('productFontSize').value,
        adBg: document.getElementById('adBg').value,
        adText: document.getElementById('adText').value,
        adFontSize: document.getElementById('adFontSize').value,
        generalFontSize: document.getElementById('generalFontSize').value
    };
    await saveDesign();
    showToast('تم حفظ إعدادات التصميم');
});

document.getElementById('saveHeaderBtn')?.addEventListener('click', async () => {
    const textUrls = document.getElementById('headerImagesInput').value.split('\n').map(s => s.trim()).filter(s => s);
    const fileInput = document.getElementById('headerImagesFile');
    let fileUrls = [];
    if (fileInput.files.length) {
        fileUrls = await uploadMultipleImages(Array.from(fileInput.files), 'header');
    }
    appData.header.title = document.getElementById('headerTitleInput').value;
    appData.header.subtitle = document.getElementById('headerSubtitleInput').value;
    appData.header.images = [...textUrls, ...fileUrls];
    await saveHeader();
    showToast('تم حفظ الترويسة');
});

document.getElementById('saveTickerBtn')?.addEventListener('click', async () => {
    appData.ticker = document.getElementById('tickerTextsInput').value.split(',').map(s => s.trim());
    await saveTicker();
    showToast('تم حفظ شريط الإعلانات');
});

document.getElementById('saveFooterBtn')?.addEventListener('click', async () => {
    appData.footer.email = document.getElementById('footerEmail').value;
    appData.footer.phone = document.getElementById('footerPhone').value;
    appData.footer.whatsapp = document.getElementById('footerWhatsapp').value;
    const socialStr = document.getElementById('footerSocial').value;
    appData.footer.social = socialStr.split(',').map(s => {
        const parts = s.trim().split(':');
        return { icon: parts[0]?.trim() || '', url: parts[1]?.trim() || '#' };
    }).filter(s => s.icon);
    appData.footer.payments = document.getElementById('footerPayments').value.split(',').map(p => p.trim()).filter(p => p);
    await saveFooter();
    showToast('تم حفظ التذييل');
});

document.getElementById('saveGeneralSettings')?.addEventListener('click', async () => {
    appData.settings.currency = document.getElementById('currencySelect').value;
    appData.settings.language = document.getElementById('languageSelect').value;
    appData.settings.showSaudiFlag = document.getElementById('showSaudiFlagCheckbox').checked;
    appData.settings.cartEnabled = document.getElementById('cartEnabledCheckbox').checked;
    appData.settings.enableUserProfile = document.getElementById('enableUserProfileCheckbox').checked;
    if (!appData.settings.orderMethods) appData.settings.orderMethods = {};
    appData.settings.orderMethods.whatsapp = document.getElementById('orderWhatsappCheckbox').checked;
    appData.settings.orderMethods.email = document.getElementById('orderEmailCheckbox').checked;
    appData.settings.orderMethods.chat = document.getElementById('orderChatCheckbox').checked;
    appData.settings.contactEmail = document.getElementById('contactEmail').value;
    await saveSettings();
    showToast('تم حفظ الإعدادات العامة');
});

document.getElementById('saveTrustBadges')?.addEventListener('click', async () => {
    const badges = document.getElementById('trustBadgesInput').value.split('\n').map(s => s.trim()).filter(s => s);
    appData.settings.trustBadges = badges;
    await saveSettings();
    renderTrustBadgesList();
    showToast('تم حفظ شارات الثقة');
});

// المسابقات
document.getElementById('addContestBtn')?.addEventListener('click', async () => {
    const newContest = {
        name: document.getElementById('contestName').value,
        description: document.getElementById('contestDescription').value,
        endDate: document.getElementById('contestEndDate').value
    };
    if (!appData.settings.contests) appData.settings.contests = [];
    appData.settings.contests.push(newContest);
    await saveSettings();
    renderContestsList();
    document.getElementById('contestForm')?.reset();
});

document.getElementById('updateContestBtn')?.addEventListener('click', async () => {
    const index = document.getElementById('editContestId').value;
    if (index === '') return;
    appData.settings.contests[index] = {
        name: document.getElementById('contestName').value,
        description: document.getElementById('contestDescription').value,
        endDate: document.getElementById('contestEndDate').value
    };
    await saveSettings();
    renderContestsList();
    document.getElementById('addContestBtn').style.display = 'block';
    document.getElementById('updateContestBtn').style.display = 'none';
    document.getElementById('contestForm')?.reset();
});

// الفئات - إضافة
document.getElementById('addCategoryBtn')?.addEventListener('click', async () => {
    if (!document.getElementById('categoryName').value) return alert('اسم الفئة مطلوب');
    let featured = document.getElementById('categoryFeaturedImage').value;
    let index = document.getElementById('categoryIndexImage').value;
    if (document.getElementById('categoryFeaturedImageFile').files[0]) {
        featured = await uploadImageToStorage(document.getElementById('categoryFeaturedImageFile').files[0], 'categories');
    }
    if (document.getElementById('categoryIndexImageFile').files[0]) {
        index = await uploadImageToStorage(document.getElementById('categoryIndexImageFile').files[0], 'categories');
    }
    // لا نضع صور placeholder، نتركها فارغة إذا لم يرفع
    const newCat = {
        id: 'cat' + Date.now(),
        name: document.getElementById('categoryName').value,
        icon: document.getElementById('categoryIcon').value,
        slug: document.getElementById('categorySlug').value,
        color: document.getElementById('categoryColor').value,
        featuredImage: featured || null,
        indexImage: index || null,
        showInIndex: document.getElementById('categoryShowInIndex').checked,
        indexOrder: parseInt(document.getElementById('categoryIndexOrder').value) || 0,
        adText: document.getElementById('categoryAdText').value,
        adEnabled: document.getElementById('categoryAdEnabled').checked
    };
    appData.categories.push(newCat);
    appData.stores[newCat.name] = [];
    await adminSupabase.from('categories').insert([newCat]);
    await saveAllData();
    populateForms();
    document.getElementById('categoryForm')?.reset();
});

// تحديث فئة
document.getElementById('updateCategoryBtn')?.addEventListener('click', async () => {
    const id = document.getElementById('editCategoryId').value;
    const cat = appData.categories.find(c => c.id === id);
    if (!cat) return;
    let featured = document.getElementById('categoryFeaturedImage').value;
    let index = document.getElementById('categoryIndexImage').value;
    if (document.getElementById('categoryFeaturedImageFile').files[0]) {
        featured = await uploadImageToStorage(document.getElementById('categoryFeaturedImageFile').files[0], 'categories');
    }
    if (document.getElementById('categoryIndexImageFile').files[0]) {
        index = await uploadImageToStorage(document.getElementById('categoryIndexImageFile').files[0], 'categories');
    }
    const oldName = cat.name;
    cat.name = document.getElementById('categoryName').value;
    cat.icon = document.getElementById('categoryIcon').value;
    cat.slug = document.getElementById('categorySlug').value;
    cat.color = document.getElementById('categoryColor').value;
    if (featured) cat.featuredImage = featured;
    if (index) cat.indexImage = index;
    cat.showInIndex = document.getElementById('categoryShowInIndex').checked;
    cat.indexOrder = parseInt(document.getElementById('categoryIndexOrder').value) || 0;
    cat.adText = document.getElementById('categoryAdText').value;
    cat.adEnabled = document.getElementById('categoryAdEnabled').checked;
    if (oldName !== cat.name) {
        appData.stores[cat.name] = appData.stores[oldName] || [];
        delete appData.stores[oldName];
        if (appData.stores[cat.name]) appData.stores[cat.name].forEach(s => s.category = cat.name);
    }
    await adminSupabase.from('categories').update(cat).eq('id', id);
    await saveAllData();
    populateForms();
    document.getElementById('addCategoryBtn').style.display = 'block';
    document.getElementById('updateCategoryBtn').style.display = 'none';
    document.getElementById('categoryForm')?.reset();
});

// المتاجر - إضافة
document.getElementById('addStoreBtn')?.addEventListener('click', async () => {
    const cat = document.getElementById('storeCategorySelect').value;
    if (!cat) return alert('اختر فئة');
    let logo = document.getElementById('storeLogo').value;
    if (document.getElementById('storeLogoFile').files[0]) {
        logo = await uploadImageToStorage(document.getElementById('storeLogoFile').files[0], 'stores');
    }
    const newStore = {
        id: 'store' + Date.now(),
        name: document.getElementById('storeName').value,
        category: cat,
        logo: logo || null,
        externalUrl: document.getElementById('storeExternalUrl').value,
        description: document.getElementById('storeDescription').value,
        phone: document.getElementById('storePhone').value,
        address: document.getElementById('storeAddress').value,
        hidden: document.getElementById('storeHidden').checked,
        ownerCode: "",
        allowUpload: false,
        productDisplayMode: document.getElementById('storeProductDisplayMode').value,
        productDisplayBars: parseInt(document.getElementById('storeProductDisplayBars').value) || 3,
        productDisplayCount: parseInt(document.getElementById('storeProductDisplayCount').value) || 10
    };
    if (!appData.stores[cat]) appData.stores[cat] = [];
    appData.stores[cat].push(newStore);
    appData.products[newStore.id] = [];
    await adminSupabase.from('stores').insert([newStore]);
    await saveAllData();
    populateForms();
    document.getElementById('storeForm')?.reset();
});

// تحديث متجر
document.getElementById('updateStoreBtn')?.addEventListener('click', async () => {
    const id = document.getElementById('editStoreId').value;
    let store = null, oldCat = null;
    for (let cat in appData.stores) {
        store = appData.stores[cat].find(s => s.id === id);
        if (store) { oldCat = cat; break; }
    }
    if (!store) return;
    let logo = document.getElementById('storeLogo').value;
    if (document.getElementById('storeLogoFile').files[0]) {
        logo = await uploadImageToStorage(document.getElementById('storeLogoFile').files[0], 'stores');
    }
    store.name = document.getElementById('storeName').value;
    if (logo) store.logo = logo;
    store.externalUrl = document.getElementById('storeExternalUrl').value;
    store.description = document.getElementById('storeDescription').value;
    store.phone = document.getElementById('storePhone').value;
    store.address = document.getElementById('storeAddress').value;
    store.hidden = document.getElementById('storeHidden').checked;
    store.productDisplayMode = document.getElementById('storeProductDisplayMode').value;
    store.productDisplayBars = parseInt(document.getElementById('storeProductDisplayBars').value) || 3;
    store.productDisplayCount = parseInt(document.getElementById('storeProductDisplayCount').value) || 10;
    const newCat = document.getElementById('storeCategorySelect').value;
    if (newCat && newCat !== oldCat) {
        appData.stores[oldCat] = appData.stores[oldCat].filter(s => s.id !== id);
        if (!appData.stores[newCat]) appData.stores[newCat] = [];
        store.category = newCat;
        appData.stores[newCat].push(store);
    }
    await adminSupabase.from('stores').update(store).eq('id', id);
    await saveAllData();
    populateForms();
    document.getElementById('addStoreBtn').style.display = 'block';
    document.getElementById('updateStoreBtn').style.display = 'none';
    document.getElementById('storeForm')?.reset();
});

// المنتجات - إضافة
document.getElementById('addProductBtn')?.addEventListener('click', async () => {
    const storeId = document.getElementById('productStoreSelect').value;
    if (!storeId) return alert('اختر متجر');
    let image = document.getElementById('productImage').value;
    if (document.getElementById('productImageFile').files[0]) {
        image = await uploadImageToStorage(document.getElementById('productImageFile').files[0], 'products');
    }
    const products = appData.products[storeId] || [];
    const maxId = products.reduce((max, p) => Math.max(max, p.id), 0);
    const newProd = {
        id: maxId + 1,
        name: document.getElementById('productName').value,
        oldPrice: parseInt(document.getElementById('productOldPrice').value),
        newPrice: parseInt(document.getElementById('productNewPrice').value),
        image: image || null,
        link: document.getElementById('productLink').value || '#',
        storeId: storeId
    };
    if (!appData.products[storeId]) appData.products[storeId] = [];
    appData.products[storeId].push(newProd);
    await adminSupabase.from('products').insert([newProd]);
    await saveAllData();
    populateForms();
    document.getElementById('productForm')?.reset();
});

// تحديث منتج
document.getElementById('updateProductBtn')?.addEventListener('click', async () => {
    const storeId = document.getElementById('editProductStoreId').value;
    const prodId = parseInt(document.getElementById('editProductId').value);
    const prod = appData.products[storeId]?.find(p => p.id === prodId);
    if (!prod) return;
    let image = document.getElementById('productImage').value;
    if (document.getElementById('productImageFile').files[0]) {
        image = await uploadImageToStorage(document.getElementById('productImageFile').files[0], 'products');
    }
    prod.name = document.getElementById('productName').value;
    prod.oldPrice = parseInt(document.getElementById('productOldPrice').value);
    prod.newPrice = parseInt(document.getElementById('productNewPrice').value);
    if (image) prod.image = image;
    prod.link = document.getElementById('productLink').value || '#';
    await adminSupabase.from('products').update(prod).eq('storeId', storeId).eq('id', prodId);
    await saveAllData();
    populateForms();
    document.getElementById('addProductBtn').style.display = 'block';
    document.getElementById('updateProductBtn').style.display = 'none';
    document.getElementById('productForm')?.reset();
});

// التقييمات - إضافة
document.getElementById('addTestimonialBtn')?.addEventListener('click', async () => {
    let image = document.getElementById('testimonialImage').value;
    if (document.getElementById('testimonialImageFile').files[0]) {
        image = await uploadImageToStorage(document.getElementById('testimonialImageFile').files[0], 'testimonials');
    }
    const newTestimonial = {
        name: document.getElementById('testimonialName').value,
        image: image || null,
        rating: parseInt(document.getElementById('testimonialRating').value),
        review: document.getElementById('testimonialReview').value
    };
    const { data } = await adminSupabase.from('testimonials').insert([newTestimonial]).select();
    appData.testimonials.push(data[0]);
    await saveAllData();
    populateForms();
    document.getElementById('testimonialForm')?.reset();
});

// تحديث تقييم
document.getElementById('updateTestimonialBtn')?.addEventListener('click', async () => {
    const idx = parseInt(document.getElementById('editTestimonialIndex').value);
    if (isNaN(idx) || idx < 0 || idx >= appData.testimonials.length) return;
    let image = document.getElementById('testimonialImage').value;
    if (document.getElementById('testimonialImageFile').files[0]) {
        image = await uploadImageToStorage(document.getElementById('testimonialImageFile').files[0], 'testimonials');
    }
    const updated = {
        ...appData.testimonials[idx],
        name: document.getElementById('testimonialName').value,
        image: image || appData.testimonials[idx].image,
        rating: parseInt(document.getElementById('testimonialRating').value),
        review: document.getElementById('testimonialReview').value
    };
    await adminSupabase.from('testimonials').update(updated).eq('id', updated.id);
    appData.testimonials[idx] = updated;
    await saveAllData();
    populateForms();
    document.getElementById('addTestimonialBtn').style.display = 'block';
    document.getElementById('updateTestimonialBtn').style.display = 'none';
    document.getElementById('testimonialForm')?.reset();
});

// الإعلانات الدوارة - إضافة
document.getElementById('addCarouselBtn')?.addEventListener('click', async () => {
    if (!document.getElementById('carouselName').value) return alert('أدخل اسم الإعلان');
    let image = document.getElementById('carouselImage').value;
    if (document.getElementById('carouselImageFile').files[0]) {
        image = await uploadImageToStorage(document.getElementById('carouselImageFile').files[0], 'carousel');
    }
    if (!image) return alert('الصورة مطلوبة');
    const newAd = {
        id: 'carousel' + Date.now(),
        name: document.getElementById('carouselName').value,
        link: document.getElementById('carouselLink').value,
        image: image,
        order: parseInt(document.getElementById('carouselOrder').value) || 0,
        active: document.getElementById('carouselActive').checked
    };
    await adminSupabase.from('carousel').insert([newAd]);
    appData.carousel.push(newAd);
    await saveAllData();
    populateForms();
    document.getElementById('carouselForm')?.reset();
    const preview = document.getElementById('previewCarousel');
    if (preview) preview.classList.remove('show');
});

// تحديث إعلان دوار
document.getElementById('updateCarouselBtn')?.addEventListener('click', async () => {
    const id = document.getElementById('editCarouselId').value;
    const ad = appData.carousel.find(c => c.id === id);
    if (!ad) return;
    let image = document.getElementById('carouselImage').value;
    if (document.getElementById('carouselImageFile').files[0]) {
        image = await uploadImageToStorage(document.getElementById('carouselImageFile').files[0], 'carousel');
    }
    if (!image) return alert('الصورة مطلوبة');
    ad.name = document.getElementById('carouselName').value;
    ad.link = document.getElementById('carouselLink').value;
    ad.image = image;
    ad.order = parseInt(document.getElementById('carouselOrder').value) || 0;
    ad.active = document.getElementById('carouselActive').checked;
    await adminSupabase.from('carousel').update(ad).eq('id', id);
    await saveAllData();
    populateForms();
    document.getElementById('addCarouselBtn').style.display = 'block';
    document.getElementById('updateCarouselBtn').style.display = 'none';
    document.getElementById('carouselForm')?.reset();
    const preview = document.getElementById('previewCarousel');
    if (preview) preview.classList.remove('show');
});

// أذونات المتاجر
document.getElementById('saveStorePermissions')?.addEventListener('click', async () => {
    const storeId = document.getElementById('storePermissionStoreSelect').value;
    if (!storeId) return alert('اختر متجراً');
    let store = null;
    for (let cat in appData.stores) {
        store = appData.stores[cat].find(s => s.id === storeId);
        if (store) break;
    }
    if (store) {
        store.ownerCode = document.getElementById('storeOwnerCode').value;
        store.allowUpload = document.getElementById('storeAllowUpload').checked;
        await adminSupabase.from('stores').update({ ownerCode: store.ownerCode, allowUpload: store.allowUpload }).eq('id', storeId);
        await saveAllData();
        showToast('تم حفظ أذونات المتجر');
    }
});

// دوال شارات الثقة
function renderTrustBadgesList() {
    const list = document.getElementById('trustBadgesList');
    if (!list) return;
    list.innerHTML = '';
    (appData.settings.trustBadges || []).forEach((badge, index) => {
        const div = document.createElement('div');
        div.className = 'admin-item';
        div.innerHTML = `<span><img src="${badge}?t=${Date.now()}" style="width:30px; height:30px;"> ${badge.substring(0,30)}...</span><div><button onclick="deleteTrustBadge(${index})">حذف</button></div>`;
        list.appendChild(div);
    });
}

window.deleteTrustBadge = async (index) => {
    appData.settings.trustBadges.splice(index, 1);
    await saveSettings();
    renderTrustBadgesList();
};

function renderContestsList() {
    const list = document.getElementById('contestsList');
    if (!list) return;
    list.innerHTML = '';
    (appData.settings.contests || []).forEach((contest, index) => {
        const div = document.createElement('div');
        div.className = 'admin-item';
        div.innerHTML = `<span>${contest.name} (${contest.endDate})</span><div><button class="edit" onclick="editContest(${index})">تعديل</button><button onclick="deleteContest(${index})">حذف</button></div>`;
        list.appendChild(div);
    });
}

window.deleteContest = async (index) => {
    appData.settings.contests.splice(index, 1);
    await saveSettings();
    renderContestsList();
};

window.editContest = (index) => {
    const contest = appData.settings.contests[index];
    document.getElementById('editContestId').value = index;
    document.getElementById('contestName').value = contest.name;
    document.getElementById('contestDescription').value = contest.description;
    document.getElementById('contestEndDate').value = contest.endDate;
    document.getElementById('addContestBtn').style.display = 'none';
    document.getElementById('updateContestBtn').style.display = 'block';
};

function renderMessagesList() {
    const list = document.getElementById('messagesList');
    if (!list) return;
    list.innerHTML = '';
    (appData.messages || []).forEach((msg, index) => {
        const div = document.createElement('div');
        div.className = 'admin-item';
        div.innerHTML = `<span><strong>${msg.name}</strong> (${msg.email})<br>${msg.subject}: ${msg.message.substring(0,50)}...</span><div><button onclick="deleteMessage(${index})">حذف</button></div>`;
        list.appendChild(div);
    });
}

window.deleteMessage = async (index) => {
    const msg = appData.messages[index];
    if (msg.id) await adminSupabase.from('messages').delete().eq('id', msg.id);
    appData.messages.splice(index, 1);
    await saveMessages();
    renderMessagesList();
};

// ================== أزرار المعاينة والنشر ==================
document.getElementById('publishBtn')?.addEventListener('click', async () => {
    await saveAllData();
    localStorage.setItem('lastUpdateTime', Date.now().toString());
    showToast('📢 تم نشر التحديثات إلى السحاب!');
});

document.getElementById('previewChangesBtn')?.addEventListener('click', () => {
    saveAllData();
    window.open('index.html?preview=' + Date.now(), '_blank');
});

// ================== عداد الزوار ==================
document.getElementById('resetVisitorBtn')?.addEventListener('click', () => {
    localStorage.setItem('visitorCount', '0');
    document.getElementById('visitorCount').innerText = '0';
    showToast('✅ تم إعادة تعيين العداد');
});

function updateVisitorCount() {
    const count = localStorage.getItem('visitorCount') || '0';
    const visitorSpan = document.getElementById('visitorCount');
    if (visitorSpan) visitorSpan.innerText = count;
}

// ================== تسجيل الدخول ==================
window.checkLogin = function() {
    const code = document.getElementById('secretCodeInput').value;
    if (code === SECRET_CODE) {
        document.getElementById('loginOverlay').style.display = 'none';
        document.getElementById('adminContent').style.display = 'block';
        document.getElementById('previewChangesBtn').style.display = 'block';
        document.getElementById('publishBtn').style.display = 'block';
        sessionStorage.setItem('adminLoggedIn', 'true');
        initializeAdmin();
        showToast('تم الدخول بنجاح');
    } else {
        alert('الرمز السري غير صحيح');
    }
};

// ================== التهيئة ==================
async function initializeAdmin() {
    updateVisitorCount();
    await loadAllData();
}

// إذا كان المستخدم قد سجل دخوله مسبقاً
if (sessionStorage.getItem('adminLoggedIn') === 'true') {
    document.getElementById('loginOverlay').style.display = 'none';
    document.getElementById('adminContent').style.display = 'block';
    document.getElementById('previewChangesBtn').style.display = 'block';
    document.getElementById('publishBtn').style.display = 'block';
    initializeAdmin();
}

// الاستماع لتغيير localStorage (لعداد الزوار)
window.addEventListener('storage', (e) => {
    if (e.key === 'visitorCount') updateVisitorCount();
});