// assets/js/order.js

let orderItems = [];
let source = 'cart';

function getOrderSource() {
    const urlParams = new URLSearchParams(window.location.search);
    source = urlParams.get('source') === 'product' ? 'product' : 'cart';
}

function saveGuestFormData() {
    const token = getToken();
    if (token) return;

    const formData = {
        full_name: document.getElementById('fullName')?.value || '',
        email: document.getElementById('email')?.value || '',
        phone: document.getElementById('phone')?.value || '',
        address: document.getElementById('address')?.value || '',
        comment: document.getElementById('comment')?.value || ''
    };
    localStorage.setItem('guest_form_data', JSON.stringify(formData));
}

function loadGuestFormData() {
    const saved = localStorage.getItem('guest_form_data');
    if (saved) {
        try {
            return JSON.parse(saved);
        } catch(e) {
            return null;
        }
    }
    return null;
}

function clearGuestFormData() {
    localStorage.removeItem('guest_form_data');
}

function attachFormSaveListeners() {
    const token = getToken();
    if (token) return;

    const inputs = ['fullName', 'email', 'phone', 'address', 'comment'];
    inputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', saveGuestFormData);
            el.addEventListener('change', saveGuestFormData);
        }
    });
}

async function loadOrderData() {
    let items = [];

    if (source === 'product') {
        const productId = localStorage.getItem('buyNowProductId');
        const quantity = parseInt(localStorage.getItem('buyNowQuantity')) || 1;

        if (!productId) {
            showNotification('Ошибка: товар не выбран', 'error');
            setTimeout(() => { window.location.href = 'Catalog.html'; }, 1500);
            return;
        }

        try {
            const response = await fetch(`${API_URL}/products/${productId}`);
            if (!response.ok) throw new Error('Товар не найден');
            const product = await response.json();

            if (quantity > product.stock) {
                showNotification(`Доступно только ${product.stock} шт. товара "${product.name}"`, 'error');
                setTimeout(() => { window.location.href = 'Catalog.html'; }, 2000);
                return;
            }

            items = [{
                product_id: product.id,
                name: product.name,
                brand: product.brand,
                price: product.current_price || product.price,
                quantity: quantity,
                image_url: product.image_url,
                total: (product.current_price || product.price) * quantity,
                max_stock: product.stock
            }];

            orderItems = items;
            displayOrderItems();
            updateTotals();
            return;
        } catch (error) {
            console.error('Ошибка загрузки товара:', error);
            showNotification('Ошибка загрузки товара', 'error');
            setTimeout(() => { window.location.href = 'Catalog.html'; }, 1500);
            return;
        }
    }

    const token = getToken();

    if (token) {
        try {
            const response = await fetch(`${API_URL}/cart/?token=${token}`);
            if (!response.ok) throw new Error('Ошибка загрузки корзины');
            const cart = await response.json();

            if (!cart.items || cart.items.length === 0) {
                showNotification('Корзина пуста', 'error');
                setTimeout(() => { window.location.href = 'cart.html'; }, 1500);
                return;
            }

            for (const item of cart.items) {
                if (item.quantity > item.available_stock) {
                    showNotification(`Внимание: в корзине ${item.quantity} шт. товара "${item.name}", а доступно только ${item.available_stock} шт.`, 'warning');
                }
            }

            items = cart.items.map(item => ({
                product_id: item.product_id,
                name: item.name,
                brand: item.brand,
                price: item.price,
                quantity: item.quantity,
                image_url: item.image_url,
                total: item.price * item.quantity,
                max_stock: item.available_stock
            }));

        } catch (error) {
            console.error('Ошибка загрузки корзины:', error);
            showNotification('Ошибка загрузки корзины', 'error');
            return;
        }
    } else {
        const guestCart = JSON.parse(localStorage.getItem('guest_cart') || '[]');

        if (guestCart.length === 0) {
            showNotification('Корзина пуста', 'error');
            setTimeout(() => { window.location.href = 'cart.html'; }, 1500);
            return;
        }

        for (const cartItem of guestCart) {
            try {
                const response = await fetch(`${API_URL}/products/${cartItem.product_id}`);
                if (response.ok) {
                    const product = await response.json();

                    if (cartItem.quantity > product.stock) {
                        showNotification(`Внимание: в корзине ${cartItem.quantity} шт. товара "${product.name}", а доступно только ${product.stock} шт.`, 'warning');
                    }

                    items.push({
                        product_id: product.id,
                        name: product.name,
                        brand: product.brand,
                        price: product.current_price || product.price,
                        quantity: Math.min(cartItem.quantity, product.stock),
                        image_url: product.image_url,
                        total: (product.current_price || product.price) * Math.min(cartItem.quantity, product.stock),
                        max_stock: product.stock
                    });
                }
            } catch (error) {
                console.error('Ошибка загрузки товара:', error);
            }
        }
    }

    orderItems = items;
    displayOrderItems();
    updateTotals();
}

function displayOrderItems() {
    const container = document.getElementById('orderItemsContainer');
    const badge = document.getElementById('itemCountBadge');

    if (!container) return;

    const totalQty = orderItems.reduce((sum, item) => sum + item.quantity, 0);
    if (badge) badge.textContent = `${totalQty} ${declension(totalQty)}`;

    if (orderItems.length === 0) {
        container.innerHTML = '<div class="text-center py-5 text-muted">Корзина пуста</div>';
        return;
    }

    container.innerHTML = orderItems.map((item, index) => {
        const isOverStock = item.quantity > item.max_stock;

        return `
        <div class="cart-item ${isOverStock ? 'border-danger' : ''}" data-index="${index}">
            <a href="/pages/single-product-view.html?id=${item.product_id}" target="_blank" style="display: block; width: 60px; height: 60px; border-radius: 12px; overflow: hidden;">
                <img src="${item.image_url || '../assets/images/thumb/16.png'}" class="cart-item-img" alt="${escapeHtml(item.name)}" style="width: 100%; height: 100%; object-fit: cover;">
            </a>
            <div class="cart-item-info">
                <div class="cart-item-title">
                    <a href="/pages/single-product-view.html?id=${item.product_id}" target="_blank" 
                       style="color: white; text-decoration: none; transition: color 0.2s;" 
                       onmouseover="this.style.color='#00fca8'" onmouseout="this.style.color='white'">
                        ${escapeHtml(item.name)}
                    </a>
                </div>
                <div class="small text-white-50">${escapeHtml(item.brand) || ''}</div>
                ${isOverStock ? `
                    <div class="text-warning small mt-1">
                        <i class="bi bi-exclamation-triangle"></i> В корзине ${item.quantity} шт., доступно ${item.max_stock} шт.
                    </div>
                ` : ''}
                <div class="d-flex justify-content-between align-items-center mt-2">
                    <span class="cart-item-price">${frmPrice(item.price)}</span>
                    <div class="d-flex gap-2 align-items-center">
                        <div class="qty-stepper">
                            <button type="button" class="qty-btn" onclick="changeQty(${index}, -1)">-</button>
                            <input type="text" class="qty-value" value="${item.quantity}" readonly style="width: 50px; text-align: center;">
                            <button type="button" class="qty-btn" onclick="changeQty(${index}, 1)">+</button>
                        </div>
                        <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="removeItem(${index})">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `}).join('');
}

async function changeQty(index, delta) {
    if (!orderItems[index]) return;

    const item = orderItems[index];
    let newQty = item.quantity + delta;

    if (newQty < 1) {
        if (confirm('Удалить товар из заказа?')) {
            orderItems.splice(index, 1);
            displayOrderItems();
            updateTotals();
            showNotification('Товар удалён из заказа', 'info');

            if (orderItems.length === 0) {
                setTimeout(() => {
                    window.location.href = 'cart.html';
                }, 1500);
            }
        }
        return;
    }

    if (delta > 0) {
        try {
            const response = await fetch(`${API_URL}/products/${item.product_id}`);
            if (!response.ok) throw new Error('Товар не найден');
            const product = await response.json();

            if (newQty > product.stock) {
                showNotification(`Доступно только ${product.stock} шт. товара "${item.name}"`, 'error');
                return;
            }

            item.max_stock = product.stock;
        } catch (error) {
            console.error('Ошибка проверки остатка:', error);
            showNotification('Ошибка проверки наличия товара', 'error');
            return;
        }
    }

    orderItems[index].quantity = newQty;
    orderItems[index].total = orderItems[index].price * newQty;

    displayOrderItems();
    updateTotals();
}

function removeItem(index) {
    if (!orderItems[index]) return;

    const item = orderItems[index];
    if (confirm(`Удалить товар "${item.name}" из заказа?`)) {
        orderItems.splice(index, 1);
        displayOrderItems();
        updateTotals();
        showNotification('Товар удалён из заказа', 'info');

        if (orderItems.length === 0) {
            setTimeout(() => {
                window.location.href = 'cart.html';
            }, 1500);
        }
    }
}

function updateTotals() {
    const subtotal = orderItems.reduce((sum, item) => sum + item.total, 0);
    const deliveryCost = 500;
    const total = subtotal + deliveryCost;

    const subtotalAmount = document.getElementById('subtotalAmount');
    const totalAmount = document.getElementById('totalAmount');
    const badge = document.getElementById('itemCountBadge');

    if (subtotalAmount) subtotalAmount.textContent = frmPrice(subtotal);
    if (totalAmount) totalAmount.textContent = frmPrice(total);

    if (badge) {
        const totalQty = orderItems.reduce((sum, item) => sum + item.quantity, 0);
        badge.textContent = `${totalQty} ${declension(totalQty)}`;
    }
}

function setupPayment() {
    const paymentOptions = document.querySelectorAll('.payment-option');
    const radioBtns = document.querySelectorAll('.payment-radio');

    function syncActivePayment() {
        const checkedVal = document.querySelector('input[name="paymentMethod"]:checked')?.value;
        paymentOptions.forEach(opt => {
            if (opt.getAttribute('data-method') === checkedVal) {
                opt.classList.add('active');
            } else {
                opt.classList.remove('active');
            }
        });
    }

    radioBtns.forEach(radio => {
        if (radio) radio.addEventListener('change', syncActivePayment);
    });

    syncActivePayment();

    paymentOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            const radio = opt.querySelector('.payment-radio');
            if (radio && !radio.checked) {
                radio.checked = true;
                radio.dispatchEvent(new Event('change'));
                syncActivePayment();
            }
        });
    });
}


async function PayMethods() {
    try {
        const response = await fetch(`${API_URL}/orders/available-payment-methods`);
        if (response.ok) {
            const methods = await response.json();

            const onlineOption = document.querySelector('.payment-option[data-method="online"]');
            const codOption = document.querySelector('.payment-option[data-method="cod"]');
            const onlineRadio = document.querySelector('#payOnline');
            const codRadio = document.querySelector('#payCod');
            const confirmBtn = document.getElementById('confirmOrderBtn');
            const paymentSection = document.querySelector('#paymentMethods');

            let availableCount = 0;

            if (onlineOption && methods.online === false) {
                onlineOption.classList.add('payment-disabled');
                onlineOption.style.opacity = '0.6';
                onlineOption.style.cursor = 'not-allowed';
                if (onlineRadio) onlineRadio.disabled = true;

                if (!onlineOption.querySelector('.disabled-message')) {
                    const disabledMsg = document.createElement('div');
                    disabledMsg.className = 'disabled-message small text-warning mt-1';
                    disabledMsg.innerHTML = '<i class="bi bi-exclamation-triangle"></i> Временно недоступен';
                    onlineOption.appendChild(disabledMsg);
                }
            } else if (onlineOption && methods.online === true) {
                onlineOption.classList.remove('payment-disabled');
                onlineOption.style.opacity = '1';
                onlineOption.style.cursor = 'pointer';
                if (onlineRadio) onlineRadio.disabled = false;
                const msg = onlineOption.querySelector('.disabled-message');
                if (msg) msg.remove();
                availableCount++;
            }

            if (codOption && methods.cod === false) {
                codOption.classList.add('payment-disabled');
                codOption.style.opacity = '0.6';
                codOption.style.cursor = 'not-allowed';
                if (codRadio) codRadio.disabled = true;

                if (!codOption.querySelector('.disabled-message')) {
                    const disabledMsg = document.createElement('div');
                    disabledMsg.className = 'disabled-message small text-warning mt-1';
                    disabledMsg.innerHTML = '<i class="bi bi-exclamation-triangle"></i> Временно недоступен';
                    codOption.appendChild(disabledMsg);
                }
            } else if (codOption && methods.cod === true) {
                codOption.classList.remove('payment-disabled');
                codOption.style.opacity = '1';
                codOption.style.cursor = 'pointer';
                if (codRadio) codRadio.disabled = false;
                const msg = codOption.querySelector('.disabled-message');
                if (msg) msg.remove();
                availableCount++;
            }


            if (availableCount === 0) {
                if (paymentSection && !paymentSection.querySelector('.no-payment-message')) {
                    const noPaymentMsg = document.createElement('div');
                    noPaymentMsg.className = 'alert alert-warning text-center mt-3 no-payment-message';
                    noPaymentMsg.innerHTML = `
                        <i class="bi bi-exclamation-triangle fs-4"></i>
                        <h6 class="mt-2 mb-1">Способы оплаты временно недоступны</h6>
                        <p class="mb-0 small">Ведутся технические работы. Пожалуйста, зайдите позже.</p>
                    `;
                    paymentSection.appendChild(noPaymentMsg);
                }
                if (confirmBtn) {
                    confirmBtn.disabled = true;
                    confirmBtn.style.opacity = '0.6';
                    confirmBtn.style.cursor = 'not-allowed';
                    confirmBtn.title = 'Способы оплаты временно недоступны';
                }
            } else {
                const noPaymentMsg = paymentSection?.querySelector('.no-payment-message');
                if (noPaymentMsg) noPaymentMsg.remove();

                if (confirmBtn) {
                    confirmBtn.disabled = false;
                    confirmBtn.style.opacity = '1';
                    confirmBtn.style.cursor = 'pointer';
                    confirmBtn.title = '';
                }
            }

            const activeRadio = document.querySelector('input[name="paymentMethod"]:checked');
            if (activeRadio && methods[activeRadio.value] === false) {
                const firstAvailable = document.querySelector('.payment-option:not(.payment-disabled) .payment-radio');
                if (firstAvailable) {
                    firstAvailable.checked = true;
                    firstAvailable.dispatchEvent(new Event('change'));
                    showNotification('Выбранный способ оплаты временно недоступен. Пожалуйста, выберите другой.', 'warning');
                }
            }
        }
    } catch (error) {
        console.error('Ошибка загрузки настроек оплаты:', error);
    }
}


async function submitOrder() {
    const fullName = document.getElementById('fullName')?.value.trim();
    let phone = document.getElementById('phone')?.value;
    const email = document.getElementById('email')?.value.trim();
    const address = document.getElementById('address')?.value.trim();
    const comment = document.getElementById('comment')?.value;
    const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked')?.value;

    const selectedOption = document.querySelector(`.payment-option[data-method="${paymentMethod}"]`);
    if (selectedOption && selectedOption.classList.contains('payment-disabled')) {
        showNotification('Выбранный способ оплаты временно недоступен. Пожалуйста, выберите другой.', 'error');
        return;
    }

    const availableOptions = document.querySelectorAll('.payment-option:not(.payment-disabled)');
    if (availableOptions.length === 0) {
        showNotification('Способы оплаты временно недоступны. Пожалуйста, зайдите позже.', 'error');
        return;
    }
    phone = unformatPhone(phone);

    const nameCheck = validName(fullName);
    if (!nameCheck.valid) {
        showNotification(nameCheck.message, 'error');
        return;
    }

    const phoneCheck = validPhone(phone);
    if (!phoneCheck.valid) {
        showNotification(phoneCheck.message, 'error');
        return;
    }
    phone = phoneCheck.digits;

    const emailCheck = validEmail(email);
    if (!emailCheck.valid) {
        showNotification(emailCheck.message, 'error');
        return;
    }

    const addressCheck = validAddr(address, true);
    if (!addressCheck.valid) {
        showNotification(addressCheck.message, 'error');
        return;
    }

    const agreeTerms = document.getElementById('agreeTerms');
    if (!agreeTerms || !agreeTerms.checked) {
        showNotification('Подтвердите согласие с условиями', 'error');
        return;
    }

    // Финальная проверка остатков перед оформлением
    for (const item of orderItems) {
        try {
            const response = await fetch(`${API_URL}/products/${item.product_id}`);
            if (!response.ok) throw new Error('Товар не найден');
            const product = await response.json();

            if (item.quantity > product.stock) {
                showNotification(`Товара "${item.name}" недостаточно на складе. Доступно: ${product.stock} шт.`, 'error');
                return;
            }
        } catch (error) {
            console.error('Ошибка проверки остатка:', error);
            showNotification(`Ошибка проверки наличия товара "${item.name}"`, 'error');
            return;
        }
    }

    const confirmBtn = document.getElementById('confirmOrderBtn');
    if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = 'Оформление... <span class="spinner-border spinner-border-sm"></span>';
    }

    try {
        const token = getToken();

        const subtotal = orderItems.reduce((sum, item) => sum + item.total, 0);
        const totalAmount = subtotal + 500;

        if (token) {
            let url;

            if (source === 'product') {
                const productId = orderItems[0]?.product_id;
                const quantity = orderItems[0]?.quantity;

                url = `${API_URL}/orders/buy-now?token=${token}&product_id=${productId}&quantity=${quantity}&full_name=${encodeURIComponent(fullName)}&phone=${encodeURIComponent(phone)}&email=${encodeURIComponent(email)}&delivery_address=${encodeURIComponent(address)}&delivery_cost=500&comment=${encodeURIComponent(comment || '')}&payment_method=${paymentMethod || 'online'}`;
            } else {
                url = `${API_URL}/orders/create?token=${token}&full_name=${encodeURIComponent(fullName)}&phone=${encodeURIComponent(phone)}&email=${encodeURIComponent(email)}&delivery_address=${encodeURIComponent(address)}&delivery_cost=500&comment=${encodeURIComponent(comment || '')}&payment_method=${paymentMethod || 'online'}`;
            }

            const response = await fetch(url, { method: 'POST' });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Ошибка создания заказа');
            }

            const result = await response.json();
            showNotification(`Заказ №${result.order_number} успешно оформлен!`, 'success');

            const receiptUrl = `${API_URL}/orders/receipt/${result.order_number}?token=${token}`;
            window.open(receiptUrl, '_blank');

            if (source === 'product') {
                localStorage.removeItem('buyNowProductId');
                localStorage.removeItem('buyNowQuantity');
            }
        } else {
            const orderData = {
                full_name: fullName,
                phone: phone,
                email: email,
                delivery_address: address,
                comment: comment || '',
                payment_method: paymentMethod || 'online',
                delivery_cost: 500,
                total_amount: totalAmount,
                items: orderItems.map(item => ({
                    product_id: item.product_id,
                    name: item.name,
                    quantity: item.quantity,
                    price: item.price
                }))
            };

            const response = await fetch(`${API_URL}/orders/guest`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(orderData)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Ошибка создания заказа');
            }

            const result = await response.json();
            showNotification(`Заказ №${result.order_number} успешно оформлен!`, 'success');

            const receiptUrl = `${API_URL}/orders/receipt/${result.order_number}`;
            window.open(receiptUrl, '_blank');

            localStorage.removeItem('guest_cart');
            localStorage.removeItem('buyNowProductId');
            localStorage.removeItem('buyNowQuantity');
            clearGuestFormData();
        }

        setTimeout(() => {
            window.location.href = '../index.html';
        }, 2000);

    } catch (error) {
        console.error('Ошибка оформления заказа:', error);
        showNotification(`Ошибка: ${error.message}`, 'error');
        if (confirmBtn) {
            confirmBtn.disabled = false;
            confirmBtn.innerHTML = '<i class="bi bi-check2-circle me-2"></i>Подтвердить заказ<i class="bi bi-arrow-right ms-2"></i>';
        }
    }
}

function fillUserForm() {
    const user = getCurrentUser();
    const savedData = loadGuestFormData();

    const fullNameInput = document.getElementById('fullName');
    const emailInput = document.getElementById('email');
    const phoneInput = document.getElementById('phone');
    const addressInput = document.getElementById('address');
    const commentInput = document.getElementById('comment');

    if (user) {
        if (fullNameInput) fullNameInput.value = user.full_name || '';
        if (emailInput) emailInput.value = user.email || '';
        if (phoneInput) phoneInput.value = fmtPhone(user.phone) || '';
        if (addressInput) addressInput.value = user.address || '';phoneMask(phoneInput)
    } else if (savedData) {
        if (fullNameInput) fullNameInput.value = savedData.full_name || '';
        if (emailInput) emailInput.value = savedData.email || '';
        if (phoneInput) phoneInput.value = savedData.phone || '';phoneMask(phoneInput)
        if (addressInput) addressInput.value = savedData.address || '';
        if (commentInput) commentInput.value = savedData.comment || '';
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    getOrderSource();
    setupPayment();

    initPhoneMask('#phone');
    await PayMethods();

    fillUserForm();
    await loadOrderData();

    attachFormSaveListeners();

    const confirmBtn = document.getElementById('confirmOrderBtn');
    if (confirmBtn) confirmBtn.addEventListener('click', submitOrder);
});

window.changeQty = changeQty;
window.removeOrderItem = removeItem;
window.submitOrder = submitOrder;