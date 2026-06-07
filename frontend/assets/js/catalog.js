let currentSort = 'latest';

function sortItems(products, sortType) {
    const sorted = [...products];
    if (sortType === 'price_asc') {
        sorted.sort((a, b) => a.price - b.price);
    } else if (sortType === 'price_desc') {
        sorted.sort((a, b) => b.price - a.price);
    } else {
        sorted.sort((a, b) => b.id - a.id);
    }
    return sorted;
}

function collectFilters() {
    const brands = [];
    document.querySelectorAll('.brand-filter:checked').forEach(cb => brands.push(cb.value));

    const categories = [];
    document.querySelectorAll('.category-filter:checked').forEach(cb => categories.push(cb.value));

    let discount = null;
    const promoChecked = document.querySelector('.promo-filter:checked');
    if (promoChecked) discount = promoChecked.value;

    let priceRange = null;
    const priceChecked = document.querySelector('.price-filter:checked');
    if (priceChecked) {
        priceRange = {
            min: parseInt(priceChecked.getAttribute('data-min')) || 0,
            max: parseInt(priceChecked.getAttribute('data-max')) || Infinity
        };
    }

    return { brands, categories, discount, priceRange };
}

async function applyFilters() {
    const filters = collectFilters();
    const searchText = document.getElementById('searchInput')?.value || '';
    const container = document.getElementById('productsGrid');

    if (container) {
        container.innerHTML = '<div class="col-12 text-center text-muted">Загрузка товаров...</div>';
    }

    try {
        const params = new URLSearchParams();
        if (searchText) params.append('search', searchText);

        if (filters.brands.length > 0) {
            params.append('brand', filters.brands[0]);
        }
        if (filters.categories.length > 0) {
            params.append('category', filters.categories[0]);
        }

        let url = `${API_URL}/products/`;
        if (params.toString()) url += `?${params.toString()}`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        let products = await response.json();

        if (filters.brands.length > 1) {
            products = products.filter(p => filters.brands.includes(p.brand));
        }
        if (filters.categories.length > 1) {
            products = products.filter(p => filters.categories.includes(p.category));
        }

        if (filters.discount === 'flash' || filters.discount === '10') {
            products = products.filter(p => p.discount >= 10);
        } else if (filters.discount === '20') {
            products = products.filter(p => p.discount >= 20);
        }

        if (filters.priceRange) {
            products = products.filter(p => p.price >= filters.priceRange.min && p.price <= filters.priceRange.max);
        }

        products = sortItems(products, currentSort);

        if (typeof displayProducts === 'function') {
            displayProducts(products);
        } else if (container) {
            container.innerHTML = '<div class="col-12 text-center text-danger">Ошибка: displayProducts не определена</div>';
        }

    } catch (error) {
        console.error(error);
        if (container) {
            container.innerHTML = '<div class="col-12 text-center text-danger">Ошибка загрузки товаров</div>';
        }
    }
}

function resetAllFilters() {
    document.querySelectorAll('.brand-filter, .category-filter, .promo-filter, .price-filter').forEach(cb => {
        if (cb) cb.checked = false;
    });

    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.value = '';

    currentSort = 'latest';

    const sortLatest = document.getElementById('sortLatest');
    if (sortLatest) sortLatest.checked = true;

    applyFilters();
}

function getFiltersFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const brand = urlParams.get('brand');
    const category = urlParams.get('category');
    const search = urlParams.get('search');

    if (brand) {
        const brandCheckbox = document.querySelector(`.brand-filter[value="${brand}"]`);
        if (brandCheckbox) brandCheckbox.checked = true;
    }

    if (category) {
        const categoryCheckbox = document.querySelector(`.category-filter[value="${category}"]`);
        if (categoryCheckbox) categoryCheckbox.checked = true;
    }

    if (search) {
        const searchInput = document.getElementById('searchInput');
        if (searchInput) searchInput.value = search;
    }

    applyFilters();
}

document.addEventListener('DOMContentLoaded', () => {
    const applyBtn = document.getElementById('applyFiltersBtn');
    const resetBtn = document.getElementById('resetFiltersBtn');
    const searchForm = document.getElementById('searchForm');
    const sortLatest = document.getElementById('sortLatest');
    const sortPriceAsc = document.getElementById('sortPriceAsc');
    const sortPriceDesc = document.getElementById('sortPriceDesc');

    if (applyBtn) applyBtn.addEventListener('click', applyFilters);
    if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    if (searchForm) searchForm.addEventListener('submit', (e) => { e.preventDefault(); applyFilters(); });

    if (sortLatest) {
        sortLatest.addEventListener('change', function() {
            if (this.checked) {
                currentSort = 'latest';
                applyFilters();
            }
        });
    }

    if (sortPriceAsc) {
        sortPriceAsc.addEventListener('change', function() {
            if (this.checked) {
                currentSort = 'price_asc';
                applyFilters();
            }
        });
    }

    if (sortPriceDesc) {
        sortPriceDesc.addEventListener('change', function() {
            if (this.checked) {
                currentSort = 'price_desc';
                applyFilters();
            }
        });
    }

    getFiltersFromURL();
});