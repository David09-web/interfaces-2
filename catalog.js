/**
 * Catálogo: filtros, orden, vista, persistencia localStorage y rejilla dinámica.
 */
(function () {
    const STORAGE_KEY = 'elite_boots_catalog_filters_v1';
    const STEP = 10000;
    const PAGE_SIZE = 6;

    function getProducts() {
        return window.ELITE_BOOTS_PRODUCTS || [];
    }

    function computePriceBounds() {
        const all = getProducts();
        const fallbackMin = 200000;
        const fallbackMax = 1200000;
        if (!all.length) return { min: fallbackMin, max: fallbackMax };
        const prices = all
            .map((p) => Number(p.price) || 0)
            .filter((n) => Number.isFinite(n) && n > 0);
        if (!prices.length) return { min: fallbackMin, max: fallbackMax };
        const minRaw = Math.min(...prices);
        const maxRaw = Math.max(...prices);
        const min = Math.min(fallbackMin, Math.floor(minRaw / STEP) * STEP);
        const max = Math.max(Math.ceil(maxRaw / STEP) * STEP, min + STEP);
        return { min, max };
    }

    const { min: PRICE_MIN, max: PRICE_MAX } = computePriceBounds();

    function defaultState() {
        return {
            minPrice: PRICE_MIN,
            maxPrice: PRICE_MAX,
            surfaces: [],
            brands: [],
            size: null,
            colors: [],
            sort: 'recommended',
            view: 'grid',
            displayLimit: PAGE_SIZE,
        };
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultState();
            const o = JSON.parse(raw);
            const d = defaultState();
            let minPrice = Number(o.minPrice) || d.minPrice;
            let maxPrice = Number(o.maxPrice) || d.maxPrice;
            minPrice = Math.min(Math.max(minPrice, PRICE_MIN), PRICE_MAX);
            maxPrice = Math.min(Math.max(maxPrice, PRICE_MIN), PRICE_MAX);
            if (minPrice > maxPrice) {
                const t = minPrice;
                minPrice = maxPrice;
                maxPrice = t;
            }
            return {
                minPrice,
                maxPrice,
                surfaces: Array.isArray(o.surfaces) ? o.surfaces : [],
                brands: Array.isArray(o.brands) ? o.brands : [],
                size: o.size != null ? Number(o.size) : null,
                colors: Array.isArray(o.colors) ? o.colors : [],
                sort: o.sort || d.sort,
                view: o.view === 'list' ? 'list' : 'grid',
                displayLimit: Number(o.displayLimit) || PAGE_SIZE,
            };
        } catch {
            return defaultState();
        }
    }

    let state = loadState();

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.warn('Catálogo: no se pudo guardar estado', e);
        }
    }

    function escapeHtml(str) {
        const d = document.createElement('div');
        d.textContent = str == null ? '' : String(str);
        return d.innerHTML;
    }

    function parseUrlMode() {
        const v = new URLSearchParams(window.location.search).get('v');
        if (v === 'novedades') return 'novedades';
        if (v === 'ofertas') return 'ofertas';
        return null;
    }

    function productMatches(p) {
        if (p.price < state.minPrice || p.price > state.maxPrice) return false;

        const mode = parseUrlMode();
        if (mode === 'novedades' && !p.isNew) return false;
        if (mode === 'ofertas' && !p.onSale) return false;

        if (state.surfaces.length) {
            const ok = state.surfaces.some((s) => p.surfaces.includes(s));
            if (!ok) return false;
        }

        if (state.brands.length && !state.brands.includes(p.brand)) return false;

        if (state.size != null && !p.sizes.includes(state.size)) return false;

        if (state.colors.length) {
            const ok = state.colors.some((c) => p.colors.includes(c));
            if (!ok) return false;
        }

        return true;
    }

    function sortList(list) {
        const out = list.slice();
        switch (state.sort) {
            case 'price-asc':
                return out.sort((a, b) => a.price - b.price);
            case 'price-desc':
                return out.sort((a, b) => b.price - a.price);
            case 'new':
                return out.sort((a, b) => (b.isNew === a.isNew ? 0 : b.isNew ? 1 : -1));
            default:
                return out;
        }
    }

    function filterProducts() {
        const all = getProducts();
        return sortList(all.filter(productMatches));
    }

    function cardHtml(p) {
        const name = escapeHtml(p.name);
        const priceStr =
            window.EliteBoots && window.EliteBoots.formatCOP
                ? window.EliteBoots.formatCOP(p.price)
                : '$' + p.price.toLocaleString('es-CO');
        const href = `producto.html?id=${encodeURIComponent(p.id)}`;
        const brand = escapeHtml(p.tagBrand);
        const badge = escapeHtml(p.badgeSurface);
        const img = escapeHtml(p.image);
        return `
            <div class="product-card" data-product-id="${escapeHtml(p.id)}">
                <div class="product-img-wrapper">
                    <span class="product-surface-tag badge-surface">${badge}</span>
                    <span class="product-brand-tag" style="left:auto; right: 1rem; top: 1rem;">${brand}</span>
                    <img src="${img}" alt="${name}" loading="lazy">
                </div>
                <div class="product-info">
                    <h4 class="product-title">${name}</h4>
                    <div class="product-price mb-sm">${priceStr} <span class="text-xs text-secondary font-normal">COP</span></div>
                    <div class="d-flex justify-between align-center flex-wrap gap-xs">
                        <div class="product-status d-flex align-center gap-xs text-success text-xs font-bold">
                            <div class="status-dot"></div> STOCK DISPONIBLE
                        </div>
                        <div class="d-flex align-center gap-xs">
                            <button type="button" class="catalog-quick-add btn btn-outline text-xs" style="padding: 4px 10px;" title="Añadir al carrito" aria-label="Añadir al carrito"><i class="ph ph-shopping-cart"></i></button>
                            <a href="${href}" class="btn btn-outline text-xs" style="padding: 4px 10px;">VER DETALLE</a>
                        </div>
                    </div>
                </div>
            </div>`;
    }

    function updateToolbar(totalFiltered, shown) {
        const el = document.getElementById('catalog-toolbar-stats');
        if (!el) return;
        if (totalFiltered === 0) {
            el.innerHTML = '<span class="text-secondary text-sm">Sin resultados con los filtros actuales.</span>';
            return;
        }
        const hi = Math.min(shown, totalFiltered);
        el.innerHTML = `Mostrando <strong class="text-primary">1–${hi}</strong> de <strong class="text-primary">${totalFiltered}</strong> resultados`;
    }

    function render() {
        const grid = document.getElementById('catalog-products-grid');
        if (!grid) return;

        const filtered = filterProducts();
        const total = filtered.length;
        const slice = filtered.slice(0, state.displayLimit);
        grid.innerHTML = slice.map(cardHtml).join('');
        grid.classList.toggle('catalog-view-list', state.view === 'list');

        updateToolbar(total, slice.length);

        const loadMore = document.getElementById('catalog-load-more');
        if (loadMore) {
            if (total === 0) {
                loadMore.style.display = 'none';
            } else if (slice.length < total) {
                loadMore.style.display = '';
                loadMore.disabled = false;
            } else {
                loadMore.style.display = 'none';
            }
        }

        syncPriceLabels();
    }

    function syncPriceLabels() {
        const a = document.getElementById('catalog-price-label-min');
        const b = document.getElementById('catalog-price-label-max');
        const fmt = (n) =>
            '$' +
            Number(n).toLocaleString('es-CO', {
                maximumFractionDigits: 0,
            });
        if (a) a.textContent = fmt(state.minPrice);
        if (b) b.textContent = fmt(state.maxPrice);

        const progress = document.getElementById('catalog-range-progress');
        const tL = document.getElementById('catalog-thumb-min');
        const tR = document.getElementById('catalog-thumb-max');
        const pct = (v) => ((v - PRICE_MIN) / (PRICE_MAX - PRICE_MIN)) * 100;
        const p0 = pct(state.minPrice);
        const p1 = pct(state.maxPrice);
        if (progress) {
            progress.style.left = p0 + '%';
            progress.style.width = Math.max(0, p1 - p0) + '%';
            progress.style.right = 'auto';
        }
        if (tL) tL.style.left = `calc(${p0}% - 7px)`;
        if (tR) {
            tR.style.right = 'auto';
            tR.style.left = `calc(${p1}% - 7px)`;
        }
    }

    function readCheckboxes() {
        state.surfaces = [];
        document.querySelectorAll('[data-catalog-surface]:checked').forEach((el) => {
            state.surfaces.push(el.value);
        });
        state.brands = [];
        document.querySelectorAll('[data-catalog-brand]:checked').forEach((el) => {
            state.brands.push(el.value);
        });
    }

    function applyCheckboxState() {
        document.querySelectorAll('[data-catalog-surface]').forEach((el) => {
            el.checked = state.surfaces.includes(el.value);
        });
        document.querySelectorAll('[data-catalog-brand]').forEach((el) => {
            el.checked = state.brands.includes(el.value);
        });
    }

    function applySizeUI() {
        document.querySelectorAll('[data-catalog-size]').forEach((btn) => {
            const n = Number(btn.dataset.catalogSize);
            btn.classList.toggle('active', state.size === n);
        });
    }

    function applyColorUI() {
        document.querySelectorAll('[data-catalog-color]').forEach((btn) => {
            const c = btn.dataset.catalogColor;
            const on = state.colors.includes(c);
            btn.classList.toggle('active', on);
            if (on) {
                const col = btn.style.backgroundColor || 'var(--color-accent)';
                btn.style.boxShadow = `0 0 0 2px black, 0 0 0 4px ${col}`;
            } else {
                btn.style.boxShadow = '';
            }
        });
    }

    function applySortUI() {
        const sel = document.getElementById('catalog-sort-select');
        if (sel) sel.value = state.sort;
    }

    function applyViewUI() {
        document.querySelectorAll('[data-catalog-view]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.catalogView === state.view);
        });
    }

    function syncInputsFromState() {
        const minEl = document.getElementById('catalog-input-min');
        const maxEl = document.getElementById('catalog-input-max');
        if (minEl) minEl.value = String(state.minPrice);
        if (maxEl) maxEl.value = String(state.maxPrice);
    }

    function bindUI() {
        const minEl = document.getElementById('catalog-input-min');
        const maxEl = document.getElementById('catalog-input-max');
        const onPrice = () => {
            let min = parseInt(minEl.value, 10);
            let max = parseInt(maxEl.value, 10);
            if (min > max) {
                const t = min;
                min = max;
                max = t;
                minEl.value = String(min);
                maxEl.value = String(max);
            }
            state.minPrice = min;
            state.maxPrice = max;
            state.displayLimit = PAGE_SIZE;
            saveState();
            render();
        };
        if (minEl) minEl.addEventListener('input', onPrice);
        if (maxEl) maxEl.addEventListener('input', onPrice);

        document.querySelectorAll('[data-catalog-surface]').forEach((el) => {
            el.addEventListener('change', () => {
                readCheckboxes();
                state.displayLimit = PAGE_SIZE;
                saveState();
                render();
            });
        });

        document.querySelectorAll('[data-catalog-brand]').forEach((el) => {
            el.addEventListener('change', () => {
                readCheckboxes();
                state.displayLimit = PAGE_SIZE;
                saveState();
                render();
            });
        });

        document.querySelectorAll('[data-catalog-size]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const n = Number(btn.dataset.catalogSize);
                state.size = state.size === n ? null : n;
                applySizeUI();
                state.displayLimit = PAGE_SIZE;
                saveState();
                render();
            });
        });

        document.querySelectorAll('[data-catalog-color]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const c = btn.dataset.catalogColor;
                const i = state.colors.indexOf(c);
                if (i >= 0) state.colors.splice(i, 1);
                else state.colors.push(c);
                applyColorUI();
                state.displayLimit = PAGE_SIZE;
                saveState();
                render();
            });
        });

        const sortSel = document.getElementById('catalog-sort-select');
        if (sortSel) {
            sortSel.addEventListener('change', () => {
                state.sort = sortSel.value;
                saveState();
                render();
            });
        }

        document.querySelectorAll('[data-catalog-view]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                state.view = btn.dataset.catalogView;
                applyViewUI();
                saveState();
                render();
            });
        });

        const clearBtn = document.getElementById('catalog-clear-filters');
        if (clearBtn) {
            clearBtn.addEventListener('click', (e) => {
                e.preventDefault();
                state = defaultState();
                applyCheckboxState();
                syncInputsFromState();
                applySizeUI();
                state.colors = [];
                applyColorUI();
                applySortUI();
                applyViewUI();
                saveState();
                render();
            });
        }

        const loadMore = document.getElementById('catalog-load-more');
        if (loadMore) {
            loadMore.addEventListener('click', () => {
                state.displayLimit += PAGE_SIZE;
                saveState();
                render();
            });
        }

        const grid = document.getElementById('catalog-products-grid');
        if (grid) {
            grid.addEventListener('click', (e) => {
                const quick = e.target.closest('.catalog-quick-add');
                if (!quick) return;
                e.preventDefault();
                const card = quick.closest('.product-card');
                const id = card && card.dataset.productId;
                if (!id || !window.EliteBoots || !window.EliteBoots.addLineToCart) return;
                const p = getProducts().find((x) => x.id === id);
                if (!p) return;
                const size =
                    state.size != null && p.sizes.includes(state.size)
                        ? state.size
                        : p.sizes[Math.floor(p.sizes.length / 2)] || 42;
                window.EliteBoots.addLineToCart({
                    productId: p.id,
                    name: p.name,
                    size: String(size),
                    unitPrice: p.price,
                    image: p.image,
                    qty: 1,
                });
            });
        }
    }

    function init() {
        const grid = document.getElementById('catalog-products-grid');
        if (!grid) return;

        const minEl = document.getElementById('catalog-input-min');
        const maxEl = document.getElementById('catalog-input-max');
        if (minEl && maxEl) {
            minEl.min = String(PRICE_MIN);
            minEl.max = String(PRICE_MAX);
            maxEl.min = String(PRICE_MIN);
            maxEl.max = String(PRICE_MAX);
        }

        // Si vienes por URL en modo ofertas/novedades, evita que filtros viejos oculten resultados.
        if (parseUrlMode()) {
            state.minPrice = PRICE_MIN;
            state.maxPrice = PRICE_MAX;
            state.surfaces = [];
            state.brands = [];
            state.size = null;
            state.colors = [];
            state.displayLimit = PAGE_SIZE;
            saveState();
        }

        applyCheckboxState();
        syncInputsFromState();
        applySizeUI();
        applyColorUI();
        applySortUI();
        applyViewUI();

        bindUI();
        render();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
