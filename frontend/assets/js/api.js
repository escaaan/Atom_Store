const API_URL = 'http://localhost:8000/api';

function getToken() {
    return localStorage.getItem('token');
}

// ========== ГОСТЕВАЯ КОРЗИНА ==========
function getGuestCart() {
    const saved = localStorage.getItem('guest_cart');
    if (saved) {
        try {
            return JSON.parse(saved);
        } catch(e) {
            return [];
        }
    }
    return [];
}

function saveGuestCart(cart) {
    localStorage.setItem('guest_cart', JSON.stringify(cart));
}

async function addToGuestCart(productId, quantity) {
    let cart = getGuestCart();
    const existingIndex = cart.findIndex(item => item.product_id === productId);

    try {
        const response = await fetch(`${API_URL}/products/${productId}`);
        if (response.ok) {
            const product = await response.json();
            const isAvailable = product.is_available !== undefined ? product.is_available : (product.stock > 0);

            if (!isAvailable) {
                showNotification('Товар временно недоступен', 'error');
                return false;
            }

            if (product.stock < quantity) {
                showNotification(`Доступно только ${product.stock} шт.`, 'error');
                return false;
            }

            const price = product.current_price || product.price;

            if (existingIndex !== -1) {
                const newTotal = cart[existingIndex].quantity + quantity;
                if (product.stock < newTotal) {
                    showNotification(`Нельзя добавить ${quantity} шт. Доступно: ${product.stock} шт`, 'error');
                    return false;
                }
                cart[existingIndex].quantity += quantity;
                cart[existingIndex].total = price * cart[existingIndex].quantity;
            } else {
                cart.push({
                    product_id: productId,
                    name: product.name,
                    brand: product.brand || '',
                    price: price,
                    quantity: quantity,
                    image_url: product.image_url,
                    total: price * quantity
                });
            }
            saveGuestCart(cart);
            updateCartCount();
            return true;
        }
    } catch (error) {
        console.error('Ошибка добавления в гостевую корзину:', error);
    }
    return false;
}

function rmGuestCart(productId) {
    let cart = getGuestCart();
    cart = cart.filter(item => item.product_id !== productId);
    saveGuestCart(cart);
    updateCartCount();
}

function updGuestQuanti(productId, delta) {
    let cart = getGuestCart();
    const index = cart.findIndex(item => item.product_id === productId);
    if (index !== -1) {
        const newQuantity = cart[index].quantity + delta;
        if (newQuantity <= 0) {
            cart.splice(index, 1);
        } else {
            cart[index].quantity = newQuantity;
            cart[index].total = cart[index].price * newQuantity;
        }
        saveGuestCart(cart);
    }
    updateCartCount();
    return cart;
}

function clearGuestCart() {
    localStorage.removeItem('guest_cart');
    updateCartCount();
}

function getGuestCartTotal() {
    const cart = getGuestCart();
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
}

async function syncGuestCartS(token) {
    const guestCart = getGuestCart();
    if (guestCart.length === 0) return;

    for (const item of guestCart) {
        try {
            await fetch(`${API_URL}/cart/add?token=${token}&product_id=${item.product_id}&quantity=${item.quantity}`, {
                method: 'POST'
            });
        } catch (error) {
            console.error('Ошибка переноса товара:', error);
        }
    }
    clearGuestCart();
}

// ========== ТОВАРЫ ==========
async function loadProducts() {
    const container = document.getElementById('productsGrid');
    if (!container) return;

    try {
        const response = await fetch(`${API_URL}/products/`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const products = await response.json();
        displayProducts(products);
    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
    }
}

function displayProducts(products) {
    const container = document.getElementById('productsGrid');
    if (!container) return;

    if (!products || products.length === 0) {
        container.innerHTML = '<div class="col-12 text-center text-muted">Товары временно отсутствуют</div>';
        return;
    }

    container.innerHTML = products.map(product => {
        const isAvailable = product.is_available !== undefined ? product.is_available : (product.stock > 0);

        return `
        <div class="grid-item card bg-white ${!isAvailable ? 'out-of-stock-product' : ''}" onclick="${isAvailable ? `singleProductView(${product.id})` : ''}">
            <img src="${product.image_url || '../assets/images/thumb/16.png'}" 
                 class="card-img card-img-top object-fit-cover" 
                 style="aspect-ratio: 1/1; cursor: ${isAvailable ? 'pointer' : 'default'}; opacity: ${isAvailable ? '1' : '0.6'};" 
                 alt="${escapeHtml(product.name)}">
            ${!isAvailable ? '<div class="out-of-stock-label">Нет в наличии</div>' : ''}
            <div class="card-btn-div d-flex flex-column position-absolute start-100 translate-end-x">
                <span class="card-btn btn btn-danger" onclick="event.stopPropagation(); ${isAvailable ? `addToCart(${product.id})` : 'showNotification(\'Товар временно недоступен\', \'error\')'}">
                    <img src="../assets/images/icon/main/cart.svg" alt="В корзину">
                </span>
            </div>
            <div class="card-body" onclick="${isAvailable ? `singleProductView(${product.id})` : ''}">
                <h5 class="card-title fw-bold mb-4">${escapeHtml(product.name)}</h5>
                <p class="card-text fw-bold fs-5 mb-0 pt-3 text-center">${frmPrice(product.current_price)}</p>
                ${product.discount > 0 ? `
                    <p class="old-price card-text fs-8 fw-light text-center mb-4 text-decoration-line-through">${frmPrice(product.price)}</p>
                    <p class="offer text-bg-danger rounded card-text fs-8 px-2 py-1" style="width: max-content;">-${product.discount}%</p>
                ` : ''}
            </div>
        </div>`;
    }).join('');
}

function viewProduct(productId) {
    window.location.href = `/pages/single-product-view.html?id=${productId}`;
}

// ========== КОРЗИНА ==========
async function addToCart(productId, quantity = 1) {
    const token = getToken();
    const user = getCurrentUser();

    if (user?.role === 'admin') {
        showNotification('Администратор не может совершать покупки', 'error');
        return;
    }

    let availableStock = 0;
    let productName = '';
    try {
        const productResponse = await fetch(`${API_URL}/products/${productId}`);
        if (productResponse.ok) {
            const product = await productResponse.json();
            availableStock = product.stock || 0;
            productName = product.name;
        } else {
            showNotification('Ошибка получения данных о товаре', 'error');
            return;
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка при добавлении в корзину', 'error');
        return;
    }

    let alreadyInCart = 0;

    if (!token) {
        // Гость из localStorage
        const guestCart = getGuestCart();
        const existingItem = guestCart.find(item => item.product_id === productId);
        alreadyInCart = existingItem ? existingItem.quantity : 0;
    } else {
        try {
            const cartResponse = await fetch(`${API_URL}/cart/?token=${token}`);
            if (cartResponse.ok) {
                const cart = await cartResponse.json();
                const existingItem = cart.items?.find(item => item.product_id === productId);
                alreadyInCart = existingItem ? existingItem.quantity : 0;
            }
        } catch (error) {
            console.error('Ошибка получения корзины:', error);
        }
    }

    const wouldBeTotal = alreadyInCart + quantity;

    if (wouldBeTotal > availableStock) {
        const remaining = availableStock - alreadyInCart;

        if (remaining <= 0) {
            showNotification(`Товар "${productName}" полностью разобран! Доступно: ${availableStock} шт.`, 'error');
        } else {
            showNotification(`Нельзя добавить ${quantity} шт. В корзине уже ${alreadyInCart} шт., доступно ещё ${remaining} шт.`, 'error');
        }

        window.currentProductQuantity = 1;
        const qtySpan = document.getElementById('qtyValue');
        if (qtySpan) qtySpan.textContent = '1';
        return;
    }

    if (!token) {
        const success = await addToGuestCart(productId, quantity);
        if (success) {
            showNotification(`Товар добавлен в корзину (${quantity} шт.)`, 'success');
            updateCartCount();
            // Сброс счётчика
            window.currentProductQuantity = 1;
            const qtySpan = document.getElementById('qtyValue');
            if (qtySpan) qtySpan.textContent = '1';

        }
        return;
    }

    try {
        const response = await fetch(`${API_URL}/cart/add?token=${token}&product_id=${productId}&quantity=${quantity}`, {
            method: 'POST'
        });

        if (response.ok) {
            showNotification(`Товар добавлен в корзину (${quantity} шт.)`, 'success');
            updateCartCount();
            window.currentProductQuantity = 1;
            const qtySpan = document.getElementById('qtyValue');
            if (qtySpan) qtySpan.textContent = '1';

        } else {
            const error = await response.json();
            showNotification(error.detail || 'Ошибка добавления', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка при добавлении в корзину', 'error');
    }
}

async function updateCartCount() {
    const token = getToken();
    const cartCountElements = document.querySelectorAll('.cart-count');

    if (!token) {
        const guestCart = getGuestCart();
        const totalItems = guestCart.reduce((sum, item) => sum + item.quantity, 0);
        cartCountElements.forEach(el => {
            if (totalItems > 0) {
                el.textContent = totalItems;
                el.style.display = 'inline';
            } else {
                el.style.display = 'none';
            }
        });
        return;
    }

    try {
        const response = await fetch(`${API_URL}/cart/?token=${token}`);
        const cart = await response.json();
        const totalItems = cart.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;

        cartCountElements.forEach(el => {
            if (totalItems > 0) {
                el.textContent = totalItems;
                el.style.display = 'inline';
            } else {
                el.style.display = 'none';
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки корзины:', error);
    }
}

async function loadCart() {
    const token = getToken();
    if (!token) {
        return { items: getGuestCart(), total: getGuestCartTotal() };
    }

    try {
        const response = await fetch(`${API_URL}/cart/?token=${token}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('Ошибка загрузки корзины:', error);
        return null;
    }
}

async function displayCart() {
    const container = document.querySelector('.cart-items-div');
    if (!container) return;

    const token = getToken();

    if (!token) {
        const guestCart = getGuestCart();
        if (guestCart.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <div class="mb-4">Корзина пуста</div>
                    <button class="btn btn-grad" onclick="window.location.href='Catalog.html'">
                        <i class="bi  me-2"></i>Перейти в каталог
                    </button>
                </div>
            `;
            updateCartTotals(0);
            return;
        }

        const cartCountSpan = document.getElementById('cartCount');
        if (cartCountSpan) cartCountSpan.textContent = `(${guestCart.length})`;

        container.innerHTML = guestCart.map(item => `
            <div class="cart-item card rounded-4 border-0 p-2 mb-2 mx-0" data-product-id="${item.product_id}">
                <div class="row">
                    <div class="col-4 col-md-3 col-lg-4 h-100" style="cursor: pointer;" onclick="viewProduct(${item.product_id})">
                        <img src="${item.image_url || '../assets/images/thumb/16.png'}" class="object-fit-cover mw-100 br-15" style="aspect-ratio: 1/1; width: 100%;" alt="${escapeHtml(item.name)}">
                    </div>
                    <div class="col-8">
                        <h6 class="card-title fw-bold" style="cursor: pointer;" onclick="viewProduct(${item.product_id})">${escapeHtml(item.name)}</h6>
                        <p class="card-text text-muted m-1 m-sm-2">${escapeHtml(item.brand) || ''}</p>
                        <div class="d-flex justify-content-between flex-column flex-sm-row">
                            <p class="fw-bold m-1 m-sm-2">${frmPrice(item.price)}</p>
                            <div class="d-flex gap-2">
                                <div class="btn-group" role="group">
                                    <button type="button" class="btn btn-light btn-sm rounded-start-pill px-3 py-2 py-sm-0 border-0" onclick="event.stopPropagation(); updateCartItem(${item.product_id}, -1)">-</button>
                                    <button type="button" class="btn btn-light btn-sm border-0" disabled>${item.quantity}</button>
                                    <button type="button" class="btn btn-light btn-sm rounded-end-pill px-3 border-0" onclick="event.stopPropagation(); updateCartItem(${item.product_id}, 1)">+</button>
                                </div>
                                <button class="btn btn-danger btn-sm rounded-pill border-0" onclick="event.stopPropagation(); removeItem(${item.product_id})">
                                    <i class="bi bi-trash"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');

        updateCartTotals(getGuestCartTotal());
        updateCartCount();
        return;
    }

    try {
        const response = await fetch(`${API_URL}/cart/?token=${token}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const cart = await response.json();

        if (!cart.items || cart.items.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <div class="mb-4">Корзина пуста</div>
                    <button class="btn btn-grad" onclick="window.location.href='Catalog.html'">
                        <i class="bi bi-grid me-2"></i>Перейти в каталог
                    </button>
                </div>
            `;
            updateCartTotals(0);
            return;
        }

        const cartCountSpan = document.getElementById('cartCount');
        if (cartCountSpan) cartCountSpan.textContent = `(${cart.items.length})`;

        container.innerHTML = cart.items.map(item => `
            <div class="cart-item card rounded-4 border-0 p-2 mb-2 mx-0 ${!item.is_available ? 'out-of-stock-item' : ''}" data-product-id="${item.product_id}">
                <div class="row">
                    <div class="col-4 col-md-3 col-lg-4 h-100" style="cursor: pointer;" onclick="viewProduct(${item.product_id})">
                        <img src="${item.image_url || '../assets/images/thumb/16.png'}" class="object-fit-cover mw-100 br-15" style="aspect-ratio: 1/1; width: 100%;" alt="${escapeHtml(item.name)}">
                    </div>
                    <div class="col-8">
                        <h6 class="card-title fw-bold" style="cursor: pointer;" onclick="viewProduct(${item.product_id})">${escapeHtml(item.name)}</h6>
                        <p class="card-text text-muted m-1 m-sm-2">${escapeHtml(item.brand) || ''}</p>
                        ${!item.is_available ? '<div class="alert alert-danger py-1 my-2"><i class="bi bi-exclamation-triangle"></i> Товар закончился. Рекомендуем удалить его из корзины.</div>' : ''}
                        <div class="d-flex justify-content-between flex-column flex-sm-row">
                            <p class="fw-bold m-1 m-sm-2">${frmPrice(item.price)}</p>
                            <div class="d-flex gap-2">
                                <div class="btn-group" role="group">
                                    <button type="button" class="btn btn-light btn-sm rounded-start-pill px-3 py-2 py-sm-0 border-0" onclick="updateCartItem(${item.product_id}, -1)" ${!item.is_available ? 'disabled style="opacity:0.5"' : ''}>-</button>
                                    <button type="button" class="btn btn-light btn-sm border-0" disabled>${item.quantity}</button>
                                    <button type="button" class="btn btn-light btn-sm rounded-end-pill px-3 border-0" onclick="updateCartItem(${item.product_id}, 1)" ${!item.is_available ? 'disabled style="opacity:0.5"' : ''}>+</button>
                                </div>
                                <button class="btn btn-danger btn-sm rounded-pill border-0" onclick="removeItem(${item.product_id})">
                                    <i class="bi bi-trash"></i>
                                </button>
                            </div>
                        </div>
                        ${item.is_available && item.quantity > item.available_stock ? `<div class="text-warning small mt-1"><i class="bi bi-info-circle"></i> Доступно только ${item.available_stock} шт.</div>` : ''}
                    </div>
                </div>
            </div>
        `).join('');

        updateCartTotals(cart.total);
        updateCartCount();

    } catch (error) {
        console.error('Ошибка загрузки корзины:', error);
        container.innerHTML = '<div class="text-center py-5 text-danger">Ошибка загрузки корзины</div>';
    }
}

function updateCartTotals(subtotal) {
    const deliveryCost = subtotal > 5000 ? 0 : 500;
    const total = subtotal + deliveryCost;

    const subtotalEl = document.getElementById('subtotal');
    const deliveryEl = document.getElementById('delivery');
    const totalEl = document.getElementById('total');

    if (subtotalEl) subtotalEl.textContent = frmPrice(subtotal);
    if (deliveryEl) deliveryEl.textContent = deliveryCost === 0 ? 'Бесплатно' : frmPrice(deliveryCost);
    if (totalEl) totalEl.textContent = frmPrice(total);
}

async function updateCartItem(productId, delta) {
    const token = getToken();
    const user = getCurrentUser();

    if (user?.role === 'admin') {
        showNotification('Администратор не может совершать покупки', 'error');
        return;
    }

    if (!token) {
        let cart = getGuestCart();
        const index = cart.findIndex(item => item.product_id === productId);

        if (index === -1) {
            showNotification('Товар не найден в корзине', 'error');
            return;
        }

        const currentQty = cart[index].quantity;
        const newQty = currentQty + delta;

        if (newQty < 1) {
            if (confirm('Удалить товар из корзины?')) {
                cart.splice(index, 1);
                saveGuestCart(cart);
                await displayCart();
                updateCartCount();
                showNotification('Товар удалён из корзины', 'success');
            }
            return;
        }

        if (delta > 0) {
            try {
                const response = await fetch(`${API_URL}/products/${productId}`);
                if (response.ok) {
                    const product = await response.json();
                    if (newQty > product.stock) {
                        showNotification(`Доступно только ${product.stock} шт.`, 'error');
                        return;
                    }
                }
            } catch (error) {
                console.error('Ошибка проверки остатка:', error);
            }
        }

        cart[index].quantity = newQty;
        cart[index].total = cart[index].price * newQty;
        saveGuestCart(cart);
        await displayCart();
        updateCartCount();
        return;
    }

    try {
        const cartResponse = await fetch(`${API_URL}/cart/?token=${token}`);
        if (!cartResponse.ok) throw new Error('Ошибка загрузки корзины');
        const cart = await cartResponse.json();

        const cartItem = cart.items.find(item => item.product_id === productId);
        if (!cartItem) {
            showNotification('Товар не найден в корзине', 'error');
            return;
        }

        const newQuantity = cartItem.quantity + delta;

        if (newQuantity < 1) {
            if (confirm('Удалить товар из корзины?')) {
                await removeItem(productId);
            }
            return;
        }

        const updateResponse = await fetch(
            `${API_URL}/cart/${cartItem.id}?token=${token}&quantity=${newQuantity}`,
            { method: 'PATCH' }
        );

        if (updateResponse.ok) {
            await displayCart();
            updateCartCount();
        } else {
            const error = await updateResponse.json();
            showNotification(error.detail || 'Ошибка обновления количества', 'error');
            await displayCart();
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка обновления количества', 'error');
    }
}

async function removeItem(productId) {
    const token = getToken();

    if (!token) {
        if (!confirm('Удалить товар из корзины?')) return;
        rmGuestCart(productId);
        await displayCart();
        updateCartCount();
        showNotification('Товар удалён из корзины', 'success');
        return;
    }

    if (!confirm('Удалить товар из корзины?')) return;

    try {
        const response = await fetch(`${API_URL}/cart/remove?token=${token}&product_id=${productId}`, {
            method: 'POST'
        });

        if (response.ok) {
            await displayCart();
            updateCartCount();
            showNotification('Товар удалён из корзины', 'success');
        } else {
            const error = await response.json();
            showNotification(error.detail || 'Ошибка удаления', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка удаления товара', 'error');
    }
}

// ========== ЗАКАЗЫ ==========
async function loadUserOrders() {
    const token = getToken();
    if (!token) return [];

    try {
        const response = await fetch(`${API_URL}/orders/?token=${token}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const orders = await response.json();
        const user = getCurrentUser();
        return orders.map(order => ({ ...order, user: user }));
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
        return [];
    }
}

// ========== ПРОФИЛЬ ==========
async function loadUserProfile() {
    const token = getToken();
    if (!token) return null;

    try {
        const response = await fetch(`${API_URL}/auth/me?token=${token}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const user = await response.json();
        localStorage.setItem('user', JSON.stringify(user));
        return user;
    } catch (error) {
        console.error('Ошибка загрузки профиля:', error);
        return null;
    }
}

async function updateUserProfile(fullName, phone, address) {
    const token = getToken();
    if (!token) {
        showNotification('Войдите в аккаунт', 'error');
        return null;
    }

    try {
        const params = new URLSearchParams();
        if (fullName) params.append('full_name', fullName);
        if (phone !== undefined) params.append('phone', phone);
        if (address !== undefined) params.append('address', address);

        const response = await fetch(`${API_URL}/auth/me?token=${token}&${params.toString()}`, {
            method: 'PUT'
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const user = await response.json();
        localStorage.setItem('user', JSON.stringify(user));
        updateAuthUI();
        return user;
    } catch (error) {
        console.error('Ошибка обновления профиля:', error);
        showNotification('Ошибка обновления профиля', 'error');
        return null;
    }
}


// ========== СТРАНИЦА ТОВАРА ==========
async function loadSingleProduct() {
    const productId = getUrlParameter('id');
    if (!productId) return;

    try {
        const response = await fetch(`${API_URL}/products/${productId}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const product = await response.json();
        showProduct(product);
    } catch (error) {
        console.error('Ошибка загрузки товара:', error);
    }
}

function showProduct(product) {
    const container = document.querySelector('.product-card');
    if (!container) return;

    const currentPrice = product.current_price || product.price;
    const isAvailable = product.is_available !== undefined ? product.is_available : (product.stock > 0);
    const stock = product.stock || 0;

    const descContainer = document.getElementById('productDescription');
    if (descContainer) {
        descContainer.innerHTML = (product.description || 'Описание отсутствует').replace(/\n/g, '<br>');
    }

    const breadcrumbSpan = document.getElementById('breadcrumbProduct');
    if (breadcrumbSpan && product.name) {
        breadcrumbSpan.textContent = product.name;
    }

    const productImage = document.getElementById('productImage');
    if (productImage) {
        productImage.src = product.image_url || '../assets/images/thumb/16.png';
    }

    const user = getCurrentUser();
    const isAdmin = user?.role === 'admin';

    if (isAdmin) {
        container.innerHTML = `
            <p class="product-name card-text fw-bold fs-4 text-dark mt-4">${escapeHtml(product.name)}</p>
            <h2 class="product-price card-title fw-bold">${frmPrice(currentPrice)}</h2>
            ${product.discount > 0 ? `
                <span class="d-flex align-items-center mt-1 gap-3">
                    <p class="product-price-old card-text fs-6 mb-0 fw-light text-decoration-line-through">${frmPrice(product.price)}</p>
                    <p class="product-offer text-bg-danger rounded card-text fs-8 px-2 py-1" style="width: max-content;">Скидка ${product.discount}%</p>
                </span>
            ` : ''}
            <div class="mt-4 p-3 bg-light rounded-3 text-center">
                <i class="bi bi-shield-lock fs-1 text-muted"></i>
                <p class="text-muted mt-2 mb-0">Режим администратора</p>
                <small class="text-muted">Вы не можете совершать покупки</small>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <p class="product-name card-text fw-bold fs-4 text-dark mt-4">${escapeHtml(product.name)}</p>
        <h2 class="product-price card-title fw-bold">${frmPrice(currentPrice)}</h2>
        ${product.discount > 0 ? `
            <span class="d-flex align-items-center mt-1 gap-3">
                <p class="product-price-old card-text fs-6 mb-0 fw-light text-decoration-line-through">${frmPrice(product.price)}</p>
                <p class="product-offer text-bg-danger rounded card-text fs-8 px-2 py-1" style="width: max-content;">Скидка ${product.discount}%</p>
            </span>
        ` : ''}
        ${!isAvailable ? `
            <div class="alert alert-danger mt-3">
                <i class="bi bi-exclamation-triangle"></i> Товар временно недоступен
                <hr class="my-2">
                <small class="d-block">К сожалению, товар закончился на складе. Ожидайте поступления или выберите другой товар.</small>
            </div>
        ` : stock < 5 ? `
            <div class="alert alert-warning mt-3">
                <i class="bi bi-exclamation-triangle"></i> Осталось всего ${stock} шт.!
                <small class="d-block">Торопитесь, товар заканчивается.</small>
            </div>
        ` : ''}
        <div class="btn-group col-3 col-md-4 col-lg-3 mt-lg-4 mb-3 mb-lg-4" role="group">
            <button type="button" class="btn btn-light btn-sm rounded-start-pill py-2 px-3 border-0" id="qtyMinus" ${!isAvailable ? 'disabled' : ''}>-</button>
            <button type="button" class="btn btn-light btn-sm border-0" id="qtyValue" disabled>1</button>
            <button type="button" class="btn btn-light btn-sm rounded-end-pill px-3 border-0" id="qtyPlus" ${!isAvailable ? 'disabled' : ''}>+</button>
        </div>
        <span class="d-flex align-items-center gap-2 mt-lg-4 mt-xl-5">
            <button type="button" class="btn btn-dark rounded-pill px-3 py-2" 
                onclick="${isAvailable ? `addToCart(${product.id}, window.currentProductQuantity || 1)` : 'showNotification(\'Товар временно недоступен\', \'error\')'}"
                ${!isAvailable ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
                <span class="d-none d-md-block">${isAvailable ? 'В корзину' : 'Нет в наличии'}</span>
                <img src="../assets/images/icon/main/cart.svg" class="d-md-none" style="height: 20px; filter: invert();" alt="">
            </button>
            <button type="button" class="btn-grad border-0 rounded-pill px-3 py-2" 
                onclick="${isAvailable ? `buyNow(${product.id})` : 'showNotification(\'Товар временно недоступен\', \'error\')'}"
                ${!isAvailable ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
                ${isAvailable ? 'Купить сейчас' : 'Нет в наличии'}
                <i class="bi bi-arrow-right d-md-none d-lg-inline-block"></i>
            </button>
        </span>
    `;


    let quantity = 1;
    window.currentProductQuantity = quantity;

    const qtyValue = document.getElementById('qtyValue');
    const minusBtn = document.getElementById('qtyMinus');
    const plusBtn = document.getElementById('qtyPlus');

    if (minusBtn && plusBtn && qtyValue && isAvailable) {

        // Функция для получения текущего количества в корзине
        async function getCurrentCartQuantity(productId) {
            const token = getToken();
            if (!token) {
                const guestCart = getGuestCart();
                const item = guestCart.find(i => i.product_id === productId);
                return item ? item.quantity : 0;
            }
            try {
                const response = await fetch(`${API_URL}/cart/?token=${token}`);
                if (response.ok) {
                    const cart = await response.json();
                    const item = cart.items?.find(i => i.product_id === productId);
                    return item ? item.quantity : 0;
                }
            } catch (error) {
                console.error('Ошибка получения корзины:', error);
            }
            return 0;
        }

        async function updatePlusButtonState() {
            const cartQuantity = await getCurrentCartQuantity(product.id);
            const maxSelectable = stock - cartQuantity;

            if (maxSelectable <= 0) {
                plusBtn.disabled = true;
                plusBtn.style.opacity = '0.5';
                plusBtn.style.cursor = 'not-allowed';
            } else {
                plusBtn.disabled = false;
                plusBtn.style.opacity = '1';
                plusBtn.style.cursor = 'pointer';
            }
        }

        minusBtn.addEventListener('click', () => {
            if (quantity > 1) {
                quantity--;
                qtyValue.textContent = quantity;
                window.currentProductQuantity = quantity;
                updatePlusButtonState();
            }
        });

        plusBtn.addEventListener('click', async () => {
            const cartQuantity = await getCurrentCartQuantity(product.id);
            const maxSelectable = stock - cartQuantity;

            if (quantity < maxSelectable) {
                quantity++;
                qtyValue.textContent = quantity;
                window.currentProductQuantity = quantity;
                updatePlusButtonState();
            }
        });
        (async () => {
            const cartQuantity = await getCurrentCartQuantity(product.id);
            const maxSelectable = stock - cartQuantity;

            await updatePlusButtonState();

            if (maxSelectable <= 0 && cartQuantity > 0) {
                const existingInfo = document.querySelector('.stock-limit-info');
                if (!existingInfo) {
                    const infoDiv = document.createElement('div');
                    infoDiv.className = 'alert alert-info mt-2 py-2 small stock-limit-info';
                    infoDiv.style.fontSize = '0.85rem';
                    infoDiv.style.borderRadius = '12px';
                    infoDiv.innerHTML = `
                        <i class="bi bi-info-circle me-1"></i>
                        Вы уже добавили максимальное количество этого товара (${cartQuantity} из ${stock})
                    `;
                    const btnGroup = document.querySelector('.btn-group');
                    if (btnGroup && btnGroup.parentNode) {
                        btnGroup.insertAdjacentElement('afterend', infoDiv);
                    }
                }
            }

            if (maxSelectable <= 0) {
                quantity = 1;
                window.currentProductQuantity = 1;
                qtyValue.textContent = '1';
                plusBtn.disabled = true;
                plusBtn.style.opacity = '0.5';
                plusBtn.style.cursor = 'not-allowed';
            }
        })();
    }
}

function buyNow(productId) {
    const quantity = window.currentProductQuantity || 1;
    localStorage.setItem('buyNowProductId', productId);
    localStorage.setItem('buyNowQuantity', quantity);
    window.currentProductQuantity = 1;
    const qtySpan = document.getElementById('qtyValue');
    if (qtySpan) qtySpan.textContent = '1';
    window.location.href = 'Order.html?source=product';
}

// ========== ФИЛЬТРЫ ==========
let currentFilters = {
    brand: null,
    category: null,
    discount: null,
    minPrice: null,
    maxPrice: null,
    search: null
};

async function loadFilteredItems() {
    const container = document.getElementById('productsGrid');
    if (container) {
        container.innerHTML = '<div class="col-12 text-center text-muted">Загрузка товаров...</div>';
    }

    try {
        const params = new URLSearchParams();
        if (currentFilters.brand) params.append('brand', currentFilters.brand);
        if (currentFilters.category) params.append('category', currentFilters.category);
        if (currentFilters.search) params.append('search', currentFilters.search);
        if (currentFilters.minPrice) params.append('min_price', currentFilters.minPrice);
        if (currentFilters.maxPrice) params.append('max_price', currentFilters.maxPrice);

        let url = `${API_URL}/products/`;
        if (params.toString()) url += `?${params.toString()}`;

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        let products = await response.json();

        if (currentFilters.discount) {
            const minDiscount = currentFilters.discount === 'flash' ? 10 :
                currentFilters.discount === '10' ? 10 :
                    currentFilters.discount === '20' ? 20 : 0;
            if (minDiscount > 0) {
                products = products.filter(p => (p.discount || 0) >= minDiscount);
            }
        }

        displayProducts(products);

    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
        if (container) {
            container.innerHTML = '<div class="col-12 text-center text-danger">Ошибка загрузки товаров</div>';
        }
    }
}

function applyFilters() {
    loadFilteredItems();
}

function resetFilters() {
    currentFilters = {
        brand: null,
        category: null,
        discount: null,
        minPrice: null,
        maxPrice: null,
        search: null
    };

    document.querySelectorAll('.filter-checkbox, .brand-filter, .category-filter, .promo-filter, .price-filter').forEach(cb => {
        if (cb) cb.checked = false;
    });

    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.value = '';

    loadFilteredItems();
}

function searchProducts(searchText) {
    currentFilters.search = searchText || null;
    applyFilters();
}

// ========== АВТОРИЗАЦИЯ ==========
async function login(email, password) {
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Ошибка входа');
        }

        const data = await response.json();
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('user', JSON.stringify(data.user));

        await syncGuestCartS(data.access_token);

        try {
            const profileResponse = await fetch(`${API_URL}/auth/me?token=${data.access_token}`);
            if (profileResponse.ok) {
                const fullUser = await profileResponse.json();
                localStorage.setItem('user', JSON.stringify(fullUser));
            }
        } catch (err) {
            console.error('Ошибка загрузки профиля:', err);
        }

        updateAuthUI();

        if (data.user.role === 'admin' || data.user.role === 'manager') {
            window.location.href = 'admin-panel.html';
        } else {
            window.location.href = '../index.html';
        }

        return { success: true, user: data.user };
    } catch (error) {
        console.error('Ошибка входа:', error);
        return { success: false, error: error.message };
    }
}

async function register(email, password, fullName, phone, address) {
    try {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: email,
                password: password,
                full_name: fullName,
                phone: phone || '',
                address: address || ''
            })
        });

        let data = {};
        try {
            data = await response.json();
        } catch (e) {
            console.error('Ошибка парсинга JSON:', e);
        }

        if (!response.ok) {
            let errorMessage = 'Ошибка регистрации';
            if (typeof data === 'string') {
                errorMessage = data;
            } else if (data.detail) {
                errorMessage = data.detail;
            } else if (data.message) {
                errorMessage = data.message;
            } else if (data.error) {
                errorMessage = data.error;
            }
            return { success: false, error: errorMessage };
        }

        const loginResult = await login(email, password);
        return loginResult;

    } catch (error) {
        console.error('Ошибка сети при регистрации:', error);
        return { success: false, error: 'Ошибка соединения с сервером.' };
    }
}

function updateAuthUI() {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    let user = null;

    try {
        if (userStr) user = JSON.parse(userStr);
    } catch(e) {}

    const isAuth = !!token && user !== null;
    const isAdminOnly = user?.role === 'admin';

    const loginBtn = document.getElementById('loginBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const profileBtn = document.getElementById('navProfileDesktop');

    const isInPages = window.location.pathname.includes('/pages/');

    if (isAuth && user) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'inline-block';

        if (profileBtn) {
            if (!isAdminOnly) {
                profileBtn.style.display = 'inline-block';
                profileBtn.innerHTML = `<img src="../assets/images/icon/main/profile.svg" alt="Профиль" height="20" style="filter: invert(1);" class="me-1"> ${user.full_name || 'Профиль'}`;
            } else {
                profileBtn.style.display = 'none';
            }
        }
    } else {
        if (loginBtn) {
            loginBtn.style.display = 'inline-block';
            loginBtn.href = isInPages ? 'login.html' : 'pages/login.html';
        }
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (profileBtn) profileBtn.style.display = 'none';
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    clearGuestCart();
    updateAuthUI();
    window.location.href = '../index.html';
}

function isAuthenticated() {
    return !!getToken();
}

function getCurrentUser() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
        try {
            return JSON.parse(userStr);
        } catch(e) { return null; }
    }
    return null;
}


async function clearCart() {
    const token = getToken();

    if (!token) {
        const guestCart = getGuestCart();
        if (guestCart.length === 0) {
            showNotification('Корзина уже пуста', 'info');
            return;
        }

        if (!confirm('Вы действительно хотите удалить все товары из корзины?')) return;

        clearGuestCart();
        await displayCart();
        showNotification('Корзина очищена', 'success');
        return;
    }

    try {
        const cart = await loadCart();

        if (!cart || !cart.items || cart.items.length === 0) {
            showNotification('Корзина уже пуста', 'info');
            return;
        }

        if (!confirm(`Вы действительно хотите удалить все товары из корзины (${cart.items.length} шт.)?`)) return;

        for (const item of cart.items) {
            await fetch(`${API_URL}/cart/remove?token=${token}&product_id=${item.product_id}`, {
                method: 'POST'
            });
        }

        await displayCart();
        updateCartCount();
        showNotification('Корзина очищена', 'success');
    } catch (error) {
        console.error('Ошибка очистки корзины:', error);
        showNotification('Ошибка очистки корзины', 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const currentPage = window.location.pathname;

    if (currentPage.includes('index.html') || currentPage === '/' || currentPage.endsWith('/') || currentPage.includes('frontend')) {
        loadProducts();
    } else if (currentPage.includes('single-product-view.html')) {
        loadSingleProduct();
    } else if (currentPage.includes('cart.html')) {
        displayCart();
    }

    updateCartCount();
});

window.clearCart = clearCart;