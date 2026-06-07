function showResults(products, searchQuery) {
    const container = document.getElementById('searchProductsGrid');
    const titleElement = document.getElementById('searchResultsTitle');
    const resultsSection = document.getElementById('searchResultsSection');

    if (!container || !resultsSection) return;

    if (!products || products.length === 0) {
        resultsSection.style.display = 'block';
        if (titleElement) titleElement.textContent = `Результаты поиска: "${searchQuery}"`;
        container.innerHTML = `<div class="col-12 text-center text-muted py-5">
            <i class="bi bi-search" style="font-size: 3rem;"></i>
            <h4 class="mt-3">Ничего не найдено</h4>
            <p>По запросу "${escapeHtml(searchQuery)}" ничего не найдено. Попробуйте изменить запрос.</p>
        </div>`;
        return;
    }

    resultsSection.style.display = 'block';
    if (titleElement) titleElement.textContent = `Результаты поиска: "${searchQuery}" (найдено ${products.length})`;

    container.innerHTML = `
        <div class="grid-container">
            ${products.map(product => `
                <div class="grid-item card bg-white" onclick="viewProduct(${product.id})">
                    <img src="${product.image_url || '../assets/images/thumb/16.png'}" 
                         class="card-img card-img-top object-fit-cover" 
                         style="aspect-ratio: 1/1; cursor: pointer;" 
                         alt="${escapeHtml(product.name)}">
                    <div class="card-btn-div d-flex flex-column position-absolute start-90 translate-end-x">
                        <span class="card-btn btn btn-danger" onclick="event.stopPropagation(); addToCart(${product.id})">
                            <img src="../assets/images/icon/main/cart.svg" alt="В корзину">
                        </span>
                    </div>
                    <div class="card-body" onclick="viewProduct(${product.id})">
                        <h5 class="card-title fw-bold mb-4">${escapeHtml(product.name)}</h5>
                        <p class="card-text fw-bold fs-5 mb-0 pt-3 text-center">
                            ${frmPrice(product.current_price)}
                        </p>
                        ${product.discount > 0 ? `
                            <p class="old-price card-text fs-8 fw-light text-center mb-4 text-decoration-line-through">
                                ${frmPrice(product.price)}
                            </p>
                            <p class="offer text-bg-danger rounded card-text fs-8 px-2 py-1" style="width: max-content;">
                                −${product.discount}%
                            </p>
                        ` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function hideSearchResults() {
    const resultsSection = document.getElementById('searchResultsSection');
    if (resultsSection) resultsSection.style.display = 'none';
    const container = document.getElementById('searchProductsGrid');
    if (container) container.innerHTML = '';
}

async function searchProducts(searchQuery) {
    if (!searchQuery || searchQuery.trim() === '') {
        hideSearchResults();
        return;
    }

    const container = document.getElementById('searchProductsGrid');
    const resultsSection = document.getElementById('searchResultsSection');

    if (container) container.innerHTML = '<div class="text-center text-muted py-5">Поиск товаров...</div>';
    if (resultsSection) resultsSection.style.display = 'block';

    try {
        const url = `${API_URL}/products/?search=${encodeURIComponent(searchQuery)}`;
        const response = await fetch(url);

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const products = await response.json();
        showResults(products, searchQuery);

    } catch (error) {
        if (container) {
            container.innerHTML = `<div class="col-12 text-center text-danger py-5">
                <i class="bi bi-exclamation-triangle" style="font-size: 3rem;"></i>
                <h4 class="mt-3">Ошибка загрузки</h4>
                <p>Не удалось загрузить товары. Проверьте подключение к серверу.</p>
            </div>`;
        }
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const heroSearchBtn = document.getElementById('heroSearchBtn');
    const heroSearchInput = document.getElementById('heroSearchInput');

    if (heroSearchBtn) {
        heroSearchBtn.addEventListener('click', function() {
            const searchQuery = heroSearchInput?.value.trim();
            if (searchQuery) searchProducts(searchQuery);
        });
    }

    if (heroSearchInput) {
        heroSearchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const searchQuery = this.value.trim();
                if (searchQuery) searchProducts(searchQuery);
            }
        });
    }

    const urlParams = new URLSearchParams(window.location.search);
    const searchQuery = urlParams.get('search');
    if (searchQuery && heroSearchInput) {
        heroSearchInput.value = searchQuery;
        searchProducts(searchQuery);
    }
});

function clearSearch() {
    const heroSearchInput = document.getElementById('heroSearchInput');
    if (heroSearchInput) {
        heroSearchInput.value = '';
    }
    hideSearchResults();

    const url = new URL(window.location);
    url.searchParams.delete('search');
    window.history.pushState({}, '', url);

    showNotification('Поиск сброшен', 'info');
}

window.clearSearch = clearSearch;