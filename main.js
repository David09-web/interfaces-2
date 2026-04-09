/**
 * Elite Boots - Main JavaScript
 * Carrito con localStorage, totales dinámicos y UI sincronizada.
 */

const CART_STORAGE_KEY = 'elite_boots_cart_v1';
const AUTH_STORAGE_KEY = 'elite_boots_auth_v1';
const ADDRESS_STORAGE_KEY = 'elite_boots_addresses_v1';
const SEARCH_RECENTS_KEY = 'elite_boots_search_recents_v1';
const AUTH_AVATAR_SRC = 'https://ui-avatars.com/api/?name=David&background=333&color=fff';
const GUEST_AVATAR_SRC = 'https://ui-avatars.com/api/?name=Guest&background=52525b&color=e4e4e7';

function isAuthenticated() {
    return localStorage.getItem(AUTH_STORAGE_KEY) === '1';
}

function defaultAddresses() {
    return [
        {
            id: 'addr-home',
            label: 'CASA',
            name: 'Juan Perez',
            line1: 'Calle 10 # 5-20, Torre 2, Apto 401',
            city: 'Bogota',
            phone: '3101234567',
        },
        {
            id: 'addr-office',
            label: 'OFICINA',
            name: 'Juan Perez',
            line1: 'Carrera 7 # 71-21, Piso 15',
            city: 'Bogota',
            phone: '3129876543',
        },
    ];
}

function loadAddresses() {
    try {
        const raw = localStorage.getItem(ADDRESS_STORAGE_KEY);
        if (!raw) return defaultAddresses();
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : defaultAddresses();
    } catch {
        return defaultAddresses();
    }
}

function saveAddresses(items) {
    try {
        localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
        console.warn('No se pudieron guardar direcciones', e);
    }
}

function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str == null ? '' : String(str);
    return d.innerHTML;
}

function escapeAttr(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;');
}

function formatCOP(amount) {
    const n = Math.round(Number(amount) || 0);
    return '$' + n.toLocaleString('es-CO');
}

function getProductsSafe() {
    const p = window.ELITE_BOOTS_PRODUCTS;
    return Array.isArray(p) ? p : [];
}

function loadSearchRecents() {
    try {
        const raw = localStorage.getItem(SEARCH_RECENTS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
    } catch {
        return [];
    }
}

function productCardHTML(p) {
    const id = escapeAttr(p.id);
    const name = escapeHtml((p.name || '').toUpperCase());
    const img = escapeAttr(p.image || '');
    const brand = escapeHtml((p.tagBrand || p.brand || '').toString().toUpperCase());
    const price = formatCOP(p.price) + ' COP';
    return `
        <div class="product-card">
            <div class="product-img-wrapper">
                <span class="product-brand-tag">${brand}</span>
                <img src="${img}" alt="${name}" loading="lazy">
            </div>
            <div class="product-info">
                <h4 class="product-title">${name}</h4>
                <div class="product-price mb-sm">${escapeHtml(price)}</div>
                <div class="product-status d-flex align-center gap-xs text-success text-xs block mb-md">
                    <div class="status-dot"></div> STOCK DISPONIBLE
                </div>
                <a href="producto.html?id=${id}" class="btn btn-outline w-100 text-xs text-center d-block">VER MÁS</a>
            </div>
        </div>`;
}

function saveSearchRecents(items) {
    try {
        localStorage.setItem(SEARCH_RECENTS_KEY, JSON.stringify(items));
    } catch {
        // ignore
    }
}

function loadCart() {
    try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveCart(items) {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
        console.warn('No se pudo guardar el carrito', e);
    }
}

function lineKey(productId, size) {
    return String(productId) + '::' + String(size);
}

function totalUnits(items) {
    return items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
}

function cartSubtotal(items) {
    return items.reduce((sum, it) => {
        const q = Number(it.qty) || 0;
        const p = Number(it.unitPrice) || 0;
        return sum + p * q;
    }, 0);
}

function findLineIndex(items, productId, size) {
    const k = lineKey(productId, size);
    return items.findIndex((it) => lineKey(it.productId, it.size) === k);
}

function addLineToCart({ productId, name, size, unitPrice, image, qty = 1 }) {
    const items = loadCart();
    const i = findLineIndex(items, productId, size);
    const q = Math.max(1, Number(qty) || 1);
    if (i >= 0) {
        items[i].qty = (Number(items[i].qty) || 0) + q;
    } else {
        items.push({
            productId: String(productId),
            name: String(name),
            size: String(size),
            unitPrice: Number(unitPrice) || 0,
            image: String(image || ''),
            qty: q,
        });
    }
    saveCart(items);
    renderCartUI();
}

function removeLine(productId, size) {
    let items = loadCart();
    const k = lineKey(productId, size);
    items = items.filter((it) => lineKey(it.productId, it.size) !== k);
    saveCart(items);
    renderCartUI();
}

function changeLineQty(productId, size, delta) {
    const items = loadCart();
    const i = findLineIndex(items, productId, size);
    if (i < 0) return;
    const next = (Number(items[i].qty) || 0) + delta;
    if (next < 1) {
        items.splice(i, 1);
    } else {
        items[i].qty = next;
    }
    saveCart(items);
    renderCartUI();
}

function cartItemHTML(it) {
    const pidAttr = escapeAttr(it.productId);
    const sizeAttr = escapeAttr(it.size);
    const name = escapeHtml(it.name);
    const img = escapeAttr(it.image);
    const qty = Number(it.qty) || 0;
    const unit = Number(it.unitPrice) || 0;
    const lineTotal = unit * qty;
    return `
        <div class="cart-item d-flex gap-md mb-md bg-surface p-sm rounded border-light relative"
            data-cart-product-id="${pidAttr}" data-cart-size="${sizeAttr}">
            <button type="button" class="remove-item position-absolute text-secondary hover-error" style="top: 8px; right: 8px;" aria-label="Quitar producto"><i class="ph ph-trash"></i></button>
            <img src="${img}" alt="" width="80" height="80" style="width: 80px; height: 80px; object-fit: cover; border-radius: 4px; background: #2a2a2a;" loading="lazy">
            <div class="w-100">
                <h4 class="text-sm uppercase font-bold pr-lg">${name}</h4>
                <p class="text-xs text-secondary mt-xs mb-sm">Talla ${escapeHtml(it.size)}</p>
                <p class="text-xs text-tertiary mb-sm">${formatCOP(unit)} <span class="text-secondary">c/u</span></p>
                <div class="d-flex justify-between align-center text-sm font-bold">
                    <div class="qty-controls d-flex align-center gap-sm bg-main rounded p-xs border-light" style="width: auto; padding: 2px 8px;">
                        <button type="button" class="cart-qty-minus text-secondary hover-text-primary border-none" aria-label="Menos"><i class="ph ph-minus"></i></button>
                        <span class="cart-qty-val" style="font-size: 0.8rem;">${qty}</span>
                        <button type="button" class="cart-qty-plus text-secondary hover-text-primary border-none" aria-label="Más"><i class="ph ph-plus"></i></button>
                    </div>
                    <span class="cart-line-total">${formatCOP(lineTotal)}</span>
                </div>
            </div>
        </div>`;
}

function renderCartUI() {
    const items = loadCart();
    const roots = document.querySelectorAll('#cart-items-root');
    const total = totalUnits(items);
    const sub = cartSubtotal(items);

    roots.forEach((root) => {
        if (items.length === 0) {
            root.innerHTML = '<p class="text-secondary text-sm text-center p-lg m-0">Tu carrito está vacío.</p>';
        } else {
            root.innerHTML = items.map((it) => cartItemHTML(it)).join('');
        }
    });

    document.querySelectorAll('.cart-count-label').forEach((el) => {
        el.textContent = String(total);
    });

    document.querySelectorAll('.cart-badge').forEach((el) => {
        el.textContent = String(total);
    });

    const money = formatCOP(sub);
    document.querySelectorAll('.js-cart-subtotal').forEach((el) => {
        el.textContent = money;
    });
    document.querySelectorAll('.js-cart-total').forEach((el) => {
        el.textContent = money;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (currentPage === 'cuenta.html' && !isAuthenticated()) {
        window.location.replace('login.html');
        return;
    }

    const accountLinks = document.querySelectorAll('a.auth-avatar, a[href="cuenta.html"]');
    accountLinks.forEach((link) => {
        link.setAttribute('href', isAuthenticated() ? 'cuenta.html' : 'login.html');
    });
    const avatarImgs = document.querySelectorAll('.auth-avatar img');
    avatarImgs.forEach((img) => {
        img.src = isAuthenticated() ? AUTH_AVATAR_SRC : GUEST_AVATAR_SRC;
        img.alt = isAuthenticated() ? 'Usuario autenticado' : 'Usuario no autenticado';
    });

    const doLogout = (e) => {
        if (e) e.preventDefault();
        localStorage.removeItem(AUTH_STORAGE_KEY);
        document.querySelectorAll('.auth-avatar img').forEach((img) => {
            img.src = GUEST_AVATAR_SRC;
            img.alt = 'Usuario no autenticado';
        });
        window.location.href = 'index.html';
    };

    const logoutLink = document.querySelector('.account-sidebar__logout');
    if (logoutLink) logoutLink.addEventListener('click', doLogout);
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', doLogout);

    const addressGrid = document.getElementById('account-address-grid');
    const addAddressBtn = document.getElementById('add-address-btn');
    if (addressGrid && addAddressBtn) {
        let addresses = loadAddresses();
        let editingAddressId = null;

        const form = document.getElementById('address-form');
        const formTitle = document.getElementById('address-form-title');
        const cancelBtn = document.getElementById('address-form-cancel');
        const cancelTopBtn = document.getElementById('address-form-cancel-top');
        const fieldLabel = document.getElementById('address-label');
        const fieldName = document.getElementById('address-name');
        const fieldLine1 = document.getElementById('address-line1');
        const fieldCity = document.getElementById('address-city');
        const fieldPhone = document.getElementById('address-phone');

        const addressCardHTML = (addr) => `
            <div class="bg-surface border-light rounded p-md js-address-card" data-address-id="${escapeAttr(addr.id)}">
                <div class="badge-status bg-elevated text-accent mb-sm d-inline-block" style="padding: 2px 8px; border-radius: 4px; font-size: 0.6rem; font-weight: 700;">${escapeHtml(addr.label)}</div>
                <div class="font-bold text-sm mb-xs">${escapeHtml(addr.name)}</div>
                <div class="text-xs text-secondary lh-lg mb-md">
                    ${escapeHtml(addr.line1)}<br>
                    ${escapeHtml(addr.city)}<br>
                    Tel: ${escapeHtml(addr.phone)}
                </div>
                <div class="d-flex gap-sm">
                    <button type="button" class="btn btn-outline flex-1 text-xs p-sm" data-address-action="edit">EDITAR</button>
                    <button type="button" class="btn btn-outline flex-1 text-xs p-sm" data-address-action="delete">ELIMINAR</button>
                </div>
            </div>`;

        const renderAddresses = () => {
            addressGrid.querySelectorAll('.js-address-card').forEach((card) => card.remove());
            addresses.forEach((addr) => {
                addAddressBtn.insertAdjacentHTML('beforebegin', addressCardHTML(addr));
            });
        };

        const closeAddressForm = () => {
            if (!form) return;
            form.style.display = 'none';
            editingAddressId = null;
            form.reset();
        };

        const openAddressForm = (initial = null) => {
            if (!form || !fieldLabel || !fieldName || !fieldLine1 || !fieldCity || !fieldPhone) return;
            form.style.display = 'block';
            if (initial) {
                editingAddressId = initial.id;
                if (formTitle) formTitle.textContent = 'Editar direccion';
                fieldLabel.value = initial.label || '';
                fieldName.value = initial.name || '';
                fieldLine1.value = initial.line1 || '';
                fieldCity.value = initial.city || '';
                fieldPhone.value = initial.phone || '';
            } else {
                editingAddressId = null;
                if (formTitle) formTitle.textContent = 'Nueva direccion';
                form.reset();
                fieldLabel.value = 'CASA';
            }
            fieldLabel.focus();
        };

        addAddressBtn.addEventListener('click', () => openAddressForm());

        if (cancelBtn) cancelBtn.addEventListener('click', closeAddressForm);
        if (cancelTopBtn) cancelTopBtn.addEventListener('click', closeAddressForm);

        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                if (!fieldLabel || !fieldName || !fieldLine1 || !fieldCity || !fieldPhone) return;
                const data = {
                    label: fieldLabel.value.trim().toUpperCase(),
                    name: fieldName.value.trim(),
                    line1: fieldLine1.value.trim(),
                    city: fieldCity.value.trim(),
                    phone: fieldPhone.value.trim(),
                };
                if (!data.label || !data.name || !data.line1 || !data.city || !data.phone) return;

                if (editingAddressId) {
                    const index = addresses.findIndex((a) => a.id === editingAddressId);
                    if (index >= 0) {
                        addresses[index] = { ...addresses[index], ...data };
                    }
                } else {
                    addresses.push({
                        id: 'addr-' + Date.now(),
                        ...data,
                    });
                }

                saveAddresses(addresses);
                renderAddresses();
                closeAddressForm();
            });
        }

        addressGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-address-action]');
            if (!btn) return;
            const card = btn.closest('.js-address-card');
            if (!card) return;
            const id = card.dataset.addressId;
            const index = addresses.findIndex((a) => a.id === id);
            if (index < 0) return;

            const action = btn.dataset.addressAction;
            if (action === 'edit') {
                openAddressForm(addresses[index]);
                return;
            }

            if (action === 'delete') {
                const ok = window.confirm('Eliminar esta direccion?');
                if (!ok) return;
                addresses.splice(index, 1);
                saveAddresses(addresses);
                renderAddresses();
            }
        });

        renderAddresses();
    }

    const detailEl = document.getElementById('product-detail');
    const pid = new URLSearchParams(location.search).get('id');
    if (detailEl && pid && window.ELITE_BOOTS_PRODUCTS) {
        const p = getProductsSafe().find((x) => x.id === pid);
        if (p) {
            detailEl.dataset.productId = p.id;
            detailEl.dataset.productName = p.name;
            detailEl.dataset.productPrice = String(p.price);
            detailEl.dataset.productImage = p.image;
            const h1 = document.querySelector('.pd-title');
            if (h1) h1.textContent = p.name.toUpperCase();
            const priceEl = document.querySelector('.pd-price');
            if (priceEl) priceEl.textContent = formatCOP(p.price) + ' COP';
            const mainImg = document.querySelector('.pd-main-img img');
            if (mainImg) {
                mainImg.src = p.image;
                mainImg.alt = p.name;
            }

            const thumbsRoot = document.getElementById('pd-thumbs');
            if (thumbsRoot && mainImg) {
                // Mantener consistencia: usar la misma imagen base definida en products-data.js
                const baseImage = p.image || '';
                const safeGallery = baseImage ? [baseImage, baseImage, baseImage, baseImage] : [];
                let activeIndex = 0;

                const setActive = (idx) => {
                    activeIndex = Math.max(0, Math.min(safeGallery.length - 1, idx));
                    const url = safeGallery[activeIndex];
                    mainImg.src = url;
                    mainImg.alt = p.name;
                    thumbsRoot.querySelectorAll('.thumb-item').forEach((el, i) => {
                        el.classList.toggle('active', i === activeIndex);
                    });
                };

                const thumbHTML = (url, i) => `
                    <button type="button" class="thumb-item bg-surface rounded ${i === 0 ? 'active' : ''}" data-thumb-index="${i}" style="border: 2px solid transparent;">
                        <img src="${escapeAttr(url)}" alt="Thumb" loading="lazy"
                             onerror="this.onerror=null; this.src='${escapeAttr(p.image || '')}';" />
                    </button>`;

                thumbsRoot.innerHTML = safeGallery.map(thumbHTML).join('');

                // asegurar tamaño correcto de thumbs
                thumbsRoot.querySelectorAll('img').forEach((img) => {
                    img.style.width = '80px';
                    img.style.height = '80px';
                    img.style.objectFit = 'cover';
                    img.style.borderRadius = '8px';
                });

                thumbsRoot.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-thumb-index]');
                    if (!btn) return;
                    const idx = Number(btn.dataset.thumbIndex);
                    if (Number.isNaN(idx)) return;
                    setActive(idx);
                });

                const nav = document.querySelectorAll('[data-thumb-nav]');
                nav.forEach((b) => {
                    b.addEventListener('click', () => {
                        const dir = b.dataset.thumbNav;
                        if (dir === 'prev') setActive(activeIndex - 1);
                        if (dir === 'next') setActive(activeIndex + 1);
                    });
                });

                setActive(0);
            }

            const detailsTitle = document.getElementById('tab-details-title');
            const detailsBody = document.getElementById('tab-details-body');
            const specsList = document.getElementById('tab-specs-list');
            if (detailsTitle && p.descriptionTitle) {
                detailsTitle.textContent = p.descriptionTitle;
            }
            if (detailsBody && p.descriptionBody) {
                detailsBody.textContent = p.descriptionBody;
            }
            if (specsList && Array.isArray(p.specs) && p.specs.length) {
                specsList.innerHTML = p.specs
                    .map(
                        (line) =>
                            `<li><i class="ph-fill ph-check-circle text-accent mr-sm"></i> ${escapeHtml(line)}</li>`
                    )
                    .join('');
            }

            const reviewsKey = `elite_boots_reviews_${p.id}`;
            const reviewsList = document.getElementById('reviews-list');
            const reviewForm = document.getElementById('review-form');
            const reviewName = document.getElementById('review-name');
            const reviewRating = document.getElementById('review-rating');
            const reviewText = document.getElementById('review-text');

            const loadReviews = () => {
                try {
                    const raw = localStorage.getItem(reviewsKey);
                    const parsed = raw ? JSON.parse(raw) : [];
                    return Array.isArray(parsed) ? parsed : [];
                } catch {
                    return [];
                }
            };

            const saveReviews = (items) => {
                try {
                    localStorage.setItem(reviewsKey, JSON.stringify(items));
                } catch {
                    // ignore
                }
            };

            const renderReviews = () => {
                if (!reviewsList) return;
                const items = loadReviews();
                if (!items.length) {
                    reviewsList.innerHTML =
                        '<p class="text-xs text-secondary">Aún no hay reseñas para este modelo. Sé el primero en opinar.</p>';
                    return;
                }
                reviewsList.innerHTML = items
                    .map((r) => {
                        const stars = '⭐'.repeat(Math.max(1, Math.min(5, Number(r.rating) || 0)));
                        const name = escapeHtml(r.name || 'Usuario');
                        const text = escapeHtml(r.text || '');
                        const date = escapeHtml(r.date || '');
                        return `
                            <div class="border-light rounded p-sm bg-main">
                                <div class="d-flex justify-between align-center mb-xs text-xs">
                                    <span class="font-bold">${name}</span>
                                    <span>${stars}</span>
                                </div>
                                <p class="text-xs text-secondary mb-xs">${text}</p>
                                <span class="text-xs text-tertiary">${date}</span>
                            </div>`;
                    })
                    .join('');
            };

            if (reviewForm && reviewName && reviewRating && reviewText) {
                reviewForm.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const name = reviewName.value.trim() || 'Usuario';
                    const rating = Number(reviewRating.value) || 5;
                    const text = reviewText.value.trim();
                    if (!text) return;
                    const now = new Date();
                    const date = now.toLocaleDateString('es-CO', {
                        year: 'numeric',
                        month: 'short',
                        day: '2-digit',
                    });
                    const items = loadReviews();
                    items.unshift({ name, rating, text, date });
                    saveReviews(items.slice(0, 30));
                    reviewText.value = '';
                    renderReviews();
                });
            }

            renderReviews();

            const relatedGrid = document.getElementById('related-products-grid');
            if (relatedGrid) {
                const related = getProductsSafe()
                    .filter((x) => x && x.id !== p.id)
                    .slice(0, 4);
                relatedGrid.innerHTML = related
                    .map((item) => {
                        const name = escapeHtml(item.name || 'Producto');
                        const price = formatCOP(item.price || 0) + ' COP';
                        const href = `producto.html?id=${encodeURIComponent(item.id)}`;
                        const img = escapeAttr(item.image || '');
                        const badge = escapeHtml(item.badgeSurface || 'FG');
                        return `
                            <div class="product-card">
                                <div class="product-img-wrapper" style="height: 250px;">
                                    <span class="product-surface-tag badge-surface">${badge}</span>
                                    <img src="${img}" alt="${name}" loading="lazy">
                                </div>
                                <div class="product-info">
                                    <h4 class="product-title">${name}</h4>
                                    <div class="product-price mb-sm text-accent" style="font-size: 1rem;">${escapeHtml(price)}</div>
                                    <a href="${href}" class="text-xs text-secondary d-flex align-center gap-xs">Ver Detalle <i class="ph ph-arrow-right"></i></a>
                                </div>
                            </div>`;
                    })
                    .join('');
            }
        }
    }

    const homeFeaturedGrid = document.getElementById('home-featured-grid');
    if (homeFeaturedGrid) {
        const products = getProductsSafe();
        const featured = products
            .filter((p) => p && (p.isNew || p.onSale))
            .slice(0, 4);
        const fallback = featured.length ? featured : products.slice(0, 4);
        homeFeaturedGrid.innerHTML = fallback.map(productCardHTML).join('');
    }

    renderCartUI();

    window.addEventListener('storage', (e) => {
        if (e.key === CART_STORAGE_KEY) renderCartUI();
    });

    const cartBtns = document.querySelectorAll('.cart-btn');
    const cartSidebar = document.getElementById('cart-sidebar');
    const closeCartBtn = document.getElementById('close-cart');

    const searchBars = document.querySelectorAll('.search-bar input');
    const searchModal = document.getElementById('search-modal');
    const closeSearchBtn = document.getElementById('close-search');
    const advancedSearchInput = document.getElementById('advanced-search-input');

    const overlay = document.getElementById('overlay-backdrop');

    const openOverlay = () => {
        if (overlay) overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    const closeOverlay = () => {
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = '';
        const cs = document.getElementById('cart-sidebar');
        if (cs) cs.classList.remove('open');
        if (searchModal) searchModal.classList.remove('open');
    };

    if (overlay) overlay.addEventListener('click', closeOverlay);

    if (cartSidebar && closeCartBtn) {
        cartBtns.forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openOverlay();
                cartSidebar.classList.add('open');
            });
        });
        closeCartBtn.addEventListener('click', closeOverlay);
    }

    if (searchModal && closeSearchBtn) {
        searchBars.forEach((bar) => {
            if (bar.id !== 'advanced-search-input') {
                bar.addEventListener('click', (e) => {
                    e.preventDefault();
                    openOverlay();
                    searchModal.classList.add('open');
                    if (advancedSearchInput) {
                        setTimeout(() => advancedSearchInput.focus(), 100);
                    }
                });
            }
        });
        closeSearchBtn.addEventListener('click', closeOverlay);
    }

    const suggestionsRoot = document.getElementById('search-suggestions');
    const recentsRoot = document.getElementById('search-recents');
    const skuRoot = document.getElementById('search-sku');

    const renderRecents = () => {
        if (!recentsRoot) return;
        const recents = loadSearchRecents().slice(0, 6);
        if (recents.length === 0) {
            recentsRoot.innerHTML = '<li class="text-secondary text-xs">Sin búsquedas recientes.</li>';
            return;
        }
        recentsRoot.innerHTML = recents
            .map(
                (q) => `
                <li class="d-flex align-center gap-sm cursor-pointer hover-text-primary" data-search-recent="${escapeAttr(q)}">
                    <i class="ph ph-clock text-accent"></i> ${escapeHtml(q)}
                </li>`
            )
            .join('');
    };

    const renderSkuMatch = (products, q) => {
        if (!skuRoot) return;
        const query = (q || '').trim().toLowerCase();
        if (!query) {
            skuRoot.style.display = 'none';
            return;
        }
        const hit = products.find((p) => String(p.id || '').toLowerCase() === query);
        if (!hit) {
            skuRoot.style.display = 'none';
            return;
        }
        skuRoot.style.display = '';
        skuRoot.querySelector('.text-accent.font-bold').textContent = `SKU: ${hit.id}`;
    };

    const suggestionItemHTML = (p) => {
        const href = `producto.html?id=${encodeURIComponent(p.id)}`;
        const img = escapeAttr(p.image || '');
        const name = escapeHtml(p.name || 'Producto');
        const meta = escapeHtml(`${(p.badgeSurface || '').toString()} • ${(p.tagBrand || '').toString()}`.replace(/^ • | • $/g, ''));
        const price = formatCOP(p.price) + ' COP';
        return `
            <a href="${href}" class="suggested-item d-flex align-center gap-md bg-surface p-sm rounded justify-between border-light">
                <div class="d-flex align-center gap-md">
                    <img src="${img}" alt="${name}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px; background:#111;">
                    <div style="min-width:0;">
                        <div class="text-primary font-bold text-sm" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${name}</div>
                        <div class="text-secondary text-xs" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${meta}</div>
                        <div class="text-primary font-bold text-sm mt-xs">${escapeHtml(price)}</div>
                    </div>
                </div>
                <i class="ph ph-arrow-right text-secondary"></i>
            </a>`;
    };

    const renderSuggestions = (q) => {
        if (!suggestionsRoot) return;
        const products = getProductsSafe();
        const query = (q || '').trim().toLowerCase();

        const results = query
            ? products.filter((p) => {
                  const hay = `${p.name || ''} ${p.tagBrand || ''} ${p.brand || ''} ${p.badgeSurface || ''} ${p.id || ''}`.toLowerCase();
                  return hay.includes(query);
              })
            : products.slice();

        const top = results.slice(0, 8);
        if (top.length === 0) {
            suggestionsRoot.innerHTML = '<div class="text-secondary text-sm">No se encontraron productos.</div>';
        } else {
            suggestionsRoot.innerHTML = top.map(suggestionItemHTML).join('');
        }

        renderSkuMatch(products, q);
        renderRecents();
    };

    if (advancedSearchInput) {
        const onSearchCommit = () => {
            const q = (advancedSearchInput.value || '').trim();
            if (!q) return;
            const recents = loadSearchRecents().filter((x) => x.toLowerCase() !== q.toLowerCase());
            recents.unshift(q);
            saveSearchRecents(recents.slice(0, 6));
            renderRecents();
        };

        advancedSearchInput.addEventListener('input', () => renderSuggestions(advancedSearchInput.value));
        advancedSearchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') onSearchCommit();
        });
        advancedSearchInput.addEventListener('blur', onSearchCommit);
    }

    if (recentsRoot) {
        recentsRoot.addEventListener('click', (e) => {
            const li = e.target.closest('[data-search-recent]');
            if (!li || !advancedSearchInput) return;
            const q = li.dataset.searchRecent || '';
            advancedSearchInput.value = q;
            renderSuggestions(q);
            setTimeout(() => advancedSearchInput.focus(), 0);
        });
    }

    // Primer render (cuando el modal aún no se abre, igual deja recents/sugeridos listos)
    renderSuggestions(advancedSearchInput ? advancedSearchInput.value : '');

    document.body.addEventListener('click', (e) => {
        const root = e.target.closest('#cart-items-root .cart-item');
        if (!root) return;

        const productId = root.dataset.cartProductId;
        const size = root.dataset.cartSize;
        if (productId == null || size == null) return;

        if (e.target.closest('.remove-item')) {
            e.preventDefault();
            removeLine(productId, size);
            return;
        }
        if (e.target.closest('.cart-qty-minus')) {
            e.preventDefault();
            changeLineQty(productId, size, -1);
            return;
        }
        if (e.target.closest('.cart-qty-plus')) {
            e.preventDefault();
            changeLineQty(productId, size, 1);
        }
    });

    const sizeBtns = document.querySelectorAll('#product-detail .size-grid .size-btn');
    sizeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            sizeBtns.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    const colorDots = document.querySelectorAll('#product-detail .color-list .color-dot');
    colorDots.forEach((dot) => {
        dot.addEventListener('click', () => {
            colorDots.forEach((d) => {
                d.classList.remove('active');
                d.style.boxShadow = d.style.border ? d.style.border : 'none';
            });
            dot.classList.add('active');
            const color = dot.style.backgroundColor;
            dot.style.boxShadow = `0 0 0 2px black, 0 0 0 4px ${color}`;
        });
    });

    const addToCartBtns = document.querySelectorAll('.pd-actions .btn-primary');
    const defaultAddHtml = '<i class="ph-bold ph-shopping-cart"></i> AÑADIR AL CARRITO';
    addToCartBtns.forEach((btn) => {
        if (!btn.closest('.pd-actions')) return;
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const detail = document.getElementById('product-detail');
            if (!detail) return;

            const productId = detail.dataset.productId;
            const name = detail.dataset.productName || 'Producto';
            const unitPrice = parseInt(detail.dataset.productPrice || '0', 10);
            const image = detail.dataset.productImage || '';
            const sizeEl = document.querySelector('.size-grid .size-btn.active');
            const size = sizeEl ? sizeEl.textContent.trim() : '—';

            addLineToCart({
                productId,
                name,
                size,
                unitPrice,
                image,
                qty: 1,
            });

            openOverlay();
            const cs = document.getElementById('cart-sidebar');
            if (cs) cs.classList.add('open');

            btn.innerHTML = '<i class="ph-bold ph-check"></i> AÑADIDO';
            setTimeout(() => {
                btn.innerHTML = defaultAddHtml;
            }, 2000);
        });
    });

    const tabBtns = document.querySelectorAll('.tabs-header .tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');
    tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            tabBtns.forEach((b) => {
                b.classList.remove('active', 'text-accent', 'font-bold');
                b.classList.add('text-secondary');
                b.style.borderBottom = 'none';
            });
            btn.classList.add('active', 'text-accent', 'font-bold');
            btn.classList.remove('text-secondary');
            btn.style.borderBottom = '2px solid var(--color-accent)';

            const target = btn.dataset.tab;
            if (target && tabPanels.length) {
                tabPanels.forEach((panel) => {
                    panel.style.display = panel.id === `tab-${target}` ? '' : 'none';
                });
            }
        });
    });

    const pageBtns = document.querySelectorAll('.pagination .page-btn');
    pageBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (!btn.innerHTML.includes('arrow')) {
                pageBtns.forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
            }
        });
    });

    const detailLinks = document.querySelectorAll('a[href="#"]');
    detailLinks.forEach((link) => {
        if (link.textContent.includes('Ver Detalle')) {
            link.href = 'producto.html';
        }
    });

    const textInputs = document.querySelectorAll('input[type="text"]');
    textInputs.forEach((input) => {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                window.location.href = 'catalogo.html';
            }
        });
    });
});

window.EliteBoots = {
    addLineToCart,
    formatCOP,
    renderCartUI,
};
