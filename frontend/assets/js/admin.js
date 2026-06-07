let allAdminOrders = [];
let allAdminProducts = [];
let allAdminUsers = [];

function Role() {
    const user = getCurrentUser();
    return user?.role || 'user';
}

async function checkAdminAuth() {
    const token = getToken();
    const user = getCurrentUser();
    const adminNameSpan = document.getElementById('adminName');

    if (!user || (user.role !== 'admin' && user.role !== 'manager')) {
        window.location.href = '../index.html';
        return false;
    }

    if (adminNameSpan) {
        const roleText = user.role === 'admin' ? 'Администратор' : 'Менеджер';
        adminNameSpan.textContent = `${user.full_name || user.role} (${roleText})`;
    }
    return true;
}

async function loadStats() {
    try {
        const response = await fetch(`http://localhost:8000/api/admin/stats?token=${getToken()}`);
        if (!response.ok) throw new Error('Ошибка загрузки статистики');
        const stats = await response.json();

        const statOrders = document.getElementById('statOrders');
        const statUsers = document.getElementById('statUsers');
        const statProducts = document.getElementById('statProducts');
        const statRevenue = document.getElementById('statRevenue');
        const statPending = document.getElementById('statPending');
        const statCompleted = document.getElementById('statCompleted');

        if (statOrders) statOrders.textContent = stats.total_orders || 0;
        if (statRevenue) statRevenue.textContent = frmPrice(stats.total_revenue || 0);
        if (statPending) statPending.textContent = stats.pending_orders || 0;
        if (statCompleted) statCompleted.textContent = stats.completed_orders || 0;
        if (statUsers) statUsers.textContent = stats.total_users || 0;
        if (statProducts) statProducts.textContent = stats.total_products || 0;
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

async function loadOrders() {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Загрузка...</td></tr>';

    try {
        const response = await fetch(`http://localhost:8000/api/admin/orders?token=${getToken()}`);
        if (!response.ok) throw new Error('Ошибка загрузки заказов');
        const orders = await response.json();
        allAdminOrders = orders;
        displayOrdersTb(orders);
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

function displayOrdersTb(orders) {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Заказы не найдены</td></tr>';
        return;
    }

    tbody.innerHTML = orders.map(order => `
        <tr>
            <td class="fw-bold">${order.order_number || order.id}</td>
            <td>${order.user_id || 'Гость'}</td>
            <td>${frmPrice(order.total_amount || order.total_price)}</td>
            <td>${fmtDate(order.created_at)}</td>
            <td><span class="status-badge ${getStatusClass(order.status)}">${getStatusText(order.status)}</span></td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-sm btn-outline-info" onclick="showOrder('${order.order_number || order.id}')" title="Просмотр">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-primary" onclick="statusModal(${order.id}, '${order.status}')">
                        <i class="bi bi-pencil"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function searchOrders() {
    const searchInput = document.getElementById('orderSearchInput')?.value.toLowerCase().trim() || '';
    const statusSelect = document.getElementById('orderStatusSelect');
    const statusFilter = statusSelect?.value || '';

    const searchDigits = searchInput.replace(/\D/g, '');

    let filtered = [...allAdminOrders];

    if (searchInput) {
        filtered = filtered.filter(order => {
            const orderPhoneDigits = (order.phone || '').replace(/\D/g, '');

            return (
                (order.order_number && order.order_number.toLowerCase().includes(searchInput)) ||
                (order.full_name && order.full_name.toLowerCase().includes(searchInput)) ||
                (order.email && order.email.toLowerCase().includes(searchInput)) ||
                (order.phone && order.phone.toLowerCase().includes(searchInput)) ||
                (searchDigits && orderPhoneDigits.includes(searchDigits))
            );
        });
    }

    if (statusFilter) {
        filtered = filtered.filter(order => order.status === statusFilter);
    }

    displayOrdersTb(filtered);
}

function resetOrderFilt() {
    const searchInput = document.getElementById('orderSearchInput');
    const statusSelect = document.getElementById('orderStatusSelect');

    if (searchInput) searchInput.value = '';
    if (statusSelect) statusSelect.value = '';

    displayOrdersTb(allAdminOrders);
}

function showOrder(orderId) {
    const order = allAdminOrders.find(o => (o.order_number == orderId) || (o.id == orderId));
    if (!order) {
        showNotification('Заказ не найден', 'error');
        return;
    }

    const modalOrderNumber = document.getElementById('adminModalOrderNumber');
    const modalDate = document.getElementById('adminModalDate');
    const modalAmount = document.getElementById('adminModalAmount');
    const modalFullName = document.getElementById('adminModalFullName');
    const modalPhone = document.getElementById('adminModalPhone');
    const modalEmail = document.getElementById('adminModalEmail');
    const modalAddress = document.getElementById('adminModalAddress');
    const modalPayment = document.getElementById('adminModalPayment');
    const modalDelivery = document.getElementById('adminModalDelivery');
    const modalStatus = document.getElementById('adminModalStatus');
    const modalComment = document.getElementById('adminModalComment');
    const modalItems = document.getElementById('adminModalItems');

    if (modalOrderNumber) modalOrderNumber.textContent = order.order_number || order.id;
    if (modalDate) modalDate.textContent = fmtDate(order.created_at);
    if (modalAmount) modalAmount.textContent = frmPrice(order.total_amount || order.total_price);

    if (modalFullName) {
        const fullName = order.full_name || (order.user?.full_name) || '—';
        modalFullName.textContent = fullName;
    }
    if (modalPhone) {
        const phone = order.phone || (order.user?.phone) || '—';
        modalPhone.textContent = fmtPhone(phone);
    }
    if (modalEmail) {
        const email = order.email || (order.user?.email) || '—';
        modalEmail.textContent = email;
    }

    if (modalAddress) modalAddress.textContent = escapeHtml(order.delivery_address) || '—';
    if (modalPayment) modalPayment.textContent = order.payment_method === 'online' ? 'Онлайн картой' : 'Наличными при получении';
    if (modalDelivery) modalDelivery.textContent = frmPrice(order.delivery_cost || 500);
    if (modalComment) modalComment.textContent = order.comment || '—';

    if (modalStatus) {
        modalStatus.innerHTML = `<span class="badge ${getStatusClass(order.status)}">${getStatusText(order.status)}</span>`;
    }

    if (modalItems) {
        if (!order.items || order.items.length === 0) {
            modalItems.innerHTML = '<p class="text-muted">Нет информации о товарах</p>';
        } else {
            let itemsHtml = `
                <div class="table-responsive">
                    <table class="table table-sm table-dark" style="min-width: 400px;">
                        <thead>
                            <tr>
                                <th style="width: 45%; text-align: left;">Товар</th>
                                <th style="width: 15%; text-align: center;">Кол-во</th>
                                <th style="width: 20%; text-align: right;">Цена</th>
                                <th style="width: 20%; text-align: right;">Сумма</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            order.items.forEach(item => {
                itemsHtml += `
                    <tr>
                        <td style="text-align: left;">${escapeHtml(item.name)}</td>
                        <td style="text-align: center;">${item.quantity}</td>
                        <td style="text-align: right;">${frmPrice(item.price)}</td>
                        <td style="text-align: right;">${frmPrice(item.price * item.quantity)}</td>
                    </tr>
                `;
            });

            itemsHtml += `
                        </tbody>
                        <tfoot>
                            <tr class="table-active">
                                <td colspan="3" style="text-align: right; font-weight: bold; padding-right: 20px;">Итого:</td>
                                <td style="text-align: right; font-weight: bold; padding-left: 20px;">${frmPrice(order.total_amount || order.total_price)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            `;

            modalItems.innerHTML = itemsHtml;
        }
    }

    const modal = new bootstrap.Modal(document.getElementById('orderDetailsModal'));
    modal.show();
}

function statusModal(orderId, currentStatus) {
    const orderIdInput = document.getElementById('orderId');
    const orderStatusSelect = document.getElementById('orderStatus');

    if (orderIdInput) orderIdInput.value = orderId;
    if (orderStatusSelect) orderStatusSelect.value = currentStatus;

    const modal = new bootstrap.Modal(document.getElementById('orderStatusModal'));
    modal.show();
}

async function changeStatus() {
    const orderId = document.getElementById('orderId')?.value;
    const status = document.getElementById('orderStatus')?.value;

    if (!orderId) return;

    try {
        const response = await fetch(`http://localhost:8000/api/admin/orders/${orderId}/status?token=${getToken()}&status=${status}`, {
            method: 'PUT'
        });

        if (!response.ok) throw new Error('Ошибка обновления статуса');

        bootstrap.Modal.getInstance(document.getElementById('orderStatusModal'))?.hide();
        await loadOrders();
        await loadStats();
        showNotification('Статус заказа обновлён', 'success');
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка обновления статуса', 'error');
    }
}

async function loadProductsAdmin() {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Загрузка...</td></tr>';

    try {
        const response = await fetch(`http://localhost:8000/api/admin/products?token=${getToken()}`);
        if (!response.ok) throw new Error('Ошибка загрузки товаров');
        const products = await response.json();
        allAdminProducts = products;
        displayProductsTb(products);
    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

function displayProductsTb(products) {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    const userRole = Role();
    const canEditProducts = userRole === 'admin' || userRole === 'manager';

    if (!products || products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Товары не найдены</td></tr>';
        return;
    }

    tbody.innerHTML = products.map(product => `
        <tr>
            <td>${product.id}</td>
            <td><img src="${product.image_url || '../assets/images/thumb/16.png'}" class="product-img" onerror="this.src='../assets/images/thumb/16.png'"></td>
            <td>${escapeHtml(product.name)}</td>
            <td>${escapeHtml(product.brand) || '-'}</td>
            <td>${escapeHtml(product.category) || '-'}</td>
            <td>${frmPrice(product.price)}</td>
            <td>${product.discount || 0}%</td>
            <td>${product.stock || 0}</td>
            <td>
                <div class="table-actions">
                    ${canEditProducts ? `
                        <button class="btn btn-sm btn-outline-primary" onclick="editProduct(${product.id})">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-danger" onclick="delProduct(${product.id})">
                            <i class="bi bi-trash"></i>
                        </button>
                    ` : '<span class="text-muted small">Только просмотр</span>'}
                </div>
            </td>
        </tr>
    `).join('');
}

function searchProducts() {
    const searchInput = document.getElementById('productSearchInput')?.value.toLowerCase().trim() || '';
    const categorySelect = document.getElementById('productCategorySelect');
    const category = categorySelect?.value || '';

    let filtered = [...allAdminProducts];

    if (searchInput) {
        filtered = filtered.filter(product =>
            (product.name && product.name.toLowerCase().includes(searchInput)) ||
            (product.brand && product.brand.toLowerCase().includes(searchInput))
        );
    }

    if (category) {
        filtered = filtered.filter(product => product.category === category);
    }

    displayProductsTb(filtered);
}

function resetProductFilters() {
    const searchInput = document.getElementById('productSearchInput');
    const categorySelect = document.getElementById('productCategorySelect');

    if (searchInput) searchInput.value = '';
    if (categorySelect) categorySelect.value = '';

    displayProductsTb(allAdminProducts);
}

function showProductModal(productId = null) {
    const modalTitle = document.getElementById('productModalTitle');
    const editProductId = document.getElementById('editProductId');

    if (modalTitle) modalTitle.textContent = productId ? 'Редактировать товар' : 'Добавить товар';
    if (editProductId) editProductId.value = productId || '';

    if (productId) {
        loadEditProduct(productId);
    } else {
        clearProductForm();
    }

    const modal = new bootstrap.Modal(document.getElementById('productModal'));
    modal.show();
}

function clearProductForm() {
    const fields = ['productName', 'productBrand', 'productCategory', 'productPrice', 'productDiscount', 'productStock', 'productImage', 'productDescription'];
    fields.forEach(field => {
        const el = document.getElementById(field);
        if (el) el.value = field === 'productCategory' ? 'Mobile Phones' : field === 'productDiscount' ? '0' : field === 'productStock' ? '10' : '';
    });
}

async function loadEditProduct(productId) {
    try {
        const response = await fetch(`http://localhost:8000/api/admin/products?token=${getToken()}`);
        const products = await response.json();
        const product = products.find(p => p.id === productId);

        if (product) {
            const nameInput = document.getElementById('productName');
            const brandInput = document.getElementById('productBrand');
            const categorySelect = document.getElementById('productCategory');
            const priceInput = document.getElementById('productPrice');
            const discountInput = document.getElementById('productDiscount');
            const stockInput = document.getElementById('productStock');
            const imageInput = document.getElementById('productImage');
            const descTextarea = document.getElementById('productDescription');

            if (nameInput) nameInput.value = product.name || '';
            if (brandInput) brandInput.value = product.brand || '';
            if (categorySelect) categorySelect.value = product.category || 'Mobile Phones';
            if (priceInput) priceInput.value = product.price || '';
            if (discountInput) discountInput.value = product.discount || 0;
            if (stockInput) stockInput.value = product.stock || 0;
            if (imageInput) imageInput.value = product.image_url || '';
            if (descTextarea) descTextarea.value = product.description || '';
        }
    } catch (error) {
        console.error('Ошибка загрузки товара:', error);
        showNotification('Ошибка загрузки товара', 'error');
    }
}

function editProduct(productId) {
    showProductModal(productId);
}

async function saveProduct() {
    const productId = document.getElementById('editProductId')?.value;

    const name = document.getElementById('productName')?.value.trim();
    const brand = document.getElementById('productBrand')?.value.trim();
    const category = document.getElementById('productCategory')?.value;
    const price = parseFloat(document.getElementById('productPrice')?.value);
    const discount = parseInt(document.getElementById('productDiscount')?.value) || 0;
    const stock = parseInt(document.getElementById('productStock')?.value) || 0;
    const description = document.getElementById('productDescription')?.value || '';
    const imageUrl = document.getElementById('productImage')?.value || '';

    if (!name || name.length === 0) {
        showNotification('Поле "Название" обязательно для заполнения', 'error');
        document.getElementById('productName')?.focus();
        return;
    }
    if (name.length < 2) {
        showNotification('Название товара должно содержать минимум 2 символа', 'error');
        document.getElementById('productName')?.focus();
        return;
    }

    if (!brand || brand.length === 0) {
        showNotification('Поле "Бренд" обязательно для заполнения', 'error');
        document.getElementById('productBrand')?.focus();
        return;
    }

    if (!category) {
        showNotification('Поле "Категория" обязательно для заполнения', 'error');
        document.getElementById('productCategory')?.focus();
        return;
    }

    if (!price || isNaN(price)) {
        showNotification('Поле "Цена" обязательно для заполнения', 'error');
        document.getElementById('productPrice')?.focus();
        return;
    }
    if (price <= 0) {
        showNotification('Цена должна быть больше 0', 'error');
        document.getElementById('productPrice')?.focus();
        return;
    }

    if (discount < 0) {
        showNotification('Скидка не может быть отрицательной', 'error');
        document.getElementById('productDiscount')?.focus();
        return;
    }
    if (discount > 100) {
        showNotification('Скидка не может быть больше 100%', 'error');
        document.getElementById('productDiscount')?.focus();
        return;
    }

    if (isNaN(stock) || stock < 0) {
        showNotification('Количество на складе не может быть отрицательным', 'error');
        document.getElementById('productStock')?.focus();
        return;
    }

    const productData = {
        name: name,
        brand: brand,
        category: category,
        price: price,
        discount: discount,
        stock: stock,
        description: description,
        image_url: imageUrl
    };

    const saveBtn = document.querySelector('#productModal .btn-grad');
    const originalText = saveBtn?.textContent;
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Сохранение...';
    }

    try {
        let response;
        if (productId) {
            response = await fetch(`http://localhost:8000/api/admin/products/${productId}?token=${getToken()}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(productData)
            });
        } else {
            response = await fetch(`http://localhost:8000/api/admin/products?token=${getToken()}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(productData)
            });
        }

        if (!response.ok) {
            const errorData = await response.json();
            const errorMessage = errorData.detail || 'Ошибка сохранения товара';
            showNotification(errorMessage, 'error');
            return;
        }

        bootstrap.Modal.getInstance(document.getElementById('productModal'))?.hide();
        await loadProductsAdmin();
        await loadStats();
        showNotification(productId ? 'Товар обновлён' : 'Товар добавлен', 'success');

    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сохранения товара', 'error');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = originalText;
        }
    }
}

async function delProduct(productId) {
    if (!confirm('Удалить товар? Это действие нельзя отменить.')) return;

    try {
        const response = await fetch(`http://localhost:8000/api/admin/products/${productId}?token=${getToken()}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Ошибка удаления товара');

        await loadProductsAdmin();
        await loadStats();
        showNotification('Товар удалён', 'success');
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка удаления товара', 'error');
    }
}

async function loadUsersAdmin() {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Загрузка...</td></tr>';

    try {
        const response = await fetch(`http://localhost:8000/api/admin/users?token=${getToken()}`);
        if (!response.ok) throw new Error('Ошибка загрузки пользователей');
        const users = await response.json();
        allAdminUsers = users;
        displayUsersTb(users);
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

function displayUsersTb(users) {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    const currentUser = getCurrentUser();
    const userRole = Role();
    const isAdmin = userRole === 'admin';
    const isManager = userRole === 'manager';

    if (!users || users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Пользователи не найдены</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(user => {
        let roleText = '';
        let roleClass = 'status-pending';

        if (user.role === 'admin') {
            roleText = 'Админ';
            roleClass = 'status-delivered';
        } else if (user.role === 'manager') {
            roleText = 'Менеджер';
            roleClass = 'status-processing';
        } else {
            roleText = 'Пользователь';
            roleClass = 'status-pending';
        }

        let showDeleteButton = false;
        let showEditButton = false;

        if (isAdmin) {
            showDeleteButton = (user.id !== currentUser?.id);
            showEditButton = (user.id !== currentUser?.id);
        } else if (isManager) {
            showDeleteButton = (user.role === 'user') && (user.id !== currentUser?.id);
            showEditButton = (user.role === 'user') && (user.id !== currentUser?.id);
        }

        return `
            <tr>
                <td>${user.id}</td>
                <td>${escapeHtml(user.full_name) || '-'}</td>
                <td>${escapeHtml(user.email)}</td>
                <td>${user.phone || '-'}</td>
                <td><span class="status-badge ${roleClass}">${roleText}</span></td>
                <td>
                    <div class="table-actions">
                        ${showEditButton ? `
                            <button class="btn btn-sm btn-outline-info" onclick="editUserModal(${user.id})" title="Редактировать">
                                <i class="bi bi-pencil"></i>
                            </button>
                        ` : ''}
                        ${showDeleteButton ? `
                            <button class="btn btn-sm btn-outline-danger" onclick="delUser(${user.id})" title="Удалить">
                                <i class="bi bi-trash"></i>
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function searchUsers() {
    const searchInput = document.getElementById('userSearchInput')?.value.toLowerCase().trim() || '';
    const roleSelect = document.getElementById('userRoleSelect');
    const role = roleSelect?.value || '';

    let filtered = [...allAdminUsers];

    if (searchInput) {
        filtered = filtered.filter(user =>
            (user.full_name && user.full_name.toLowerCase().includes(searchInput)) ||
            (user.email && user.email.toLowerCase().includes(searchInput)) ||
            (user.phone && user.phone.toLowerCase().includes(searchInput))
        );
    }

    if (role) {
        filtered = filtered.filter(user => user.role === role);
    }

    displayUsersTb(filtered);
}

function resetUserFilters() {
    const searchInput = document.getElementById('userSearchInput');
    const roleSelect = document.getElementById('userRoleSelect');

    if (searchInput) searchInput.value = '';
    if (roleSelect) roleSelect.value = '';

    displayUsersTb(allAdminUsers);
}

async function delUser(userId) {
    if (!confirm('Удалить пользователя? Это действие нельзя отменить.')) return;

    try {
        const response = await fetch(`http://localhost:8000/api/admin/users/${userId}?token=${getToken()}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const error = await response.json();
            showNotification(error.detail || 'Ошибка удаления пользователя', 'error');
            return;
        }

        await loadUsersAdmin();
        await loadStats();
        showNotification('Пользователь удалён', 'success');
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка удаления пользователя', 'error');
    }
}

async function loadPaymentSet() {
    try {
        const response = await fetch(`http://localhost:8000/api/admin/payment-settings?token=${getToken()}`);
        if (!response.ok) throw new Error('Ошибка загрузки настроек');
        const settings = await response.json();

        const onlineCheckbox = document.getElementById('paymentOnline');
        const codCheckbox = document.getElementById('paymentCod');

        if (onlineCheckbox) onlineCheckbox.checked = settings.online === true;
        if (codCheckbox) codCheckbox.checked = settings.cod === true;
    } catch (error) {
        console.error('Ошибка загрузки настроек оплаты:', error);
    }
}

async function togglePay(methodKey, isEnabled) {
    try {
        const response = await fetch(`http://localhost:8000/api/admin/payment-settings/${methodKey}?token=${getToken()}&is_enabled=${isEnabled}`, {
            method: 'PUT'
        });

        if (!response.ok) throw new Error('Ошибка обновления');

        showNotification(`Способ оплаты ${isEnabled ? 'включён' : 'отключён'}`, 'success');
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка обновления настроек', 'error');
        const checkbox = document.getElementById(`payment${methodKey === 'online' ? 'Online' : 'Cod'}`);
        if (checkbox) checkbox.checked = !isEnabled;
    }
}

function logoutAdmin() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '../index.html';
}

function setupUIByRole() {
    const userRole = Role();
    const isAdmin = userRole === 'admin';

    if (!isAdmin) {
        const settingsTab = document.querySelector('#settings-tab');
        if (settingsTab) {
            const tabItem = settingsTab.closest('.nav-item');
            if (tabItem) tabItem.style.display = 'none';
        }
    }
}

async function initAdminP() {
    const isAuthorized = await checkAdminAuth();
    if (!isAuthorized) return;

    setupUIByRole();

    await loadStats();
    await loadOrders();
    await loadProductsAdmin();
    await loadUsersAdmin();

    if (Role() === 'admin') {
        await loadPaymentSet();
    }
}

async function editUserModal(userId) {
    try {
        const response = await fetch(`http://localhost:8000/api/admin/users?token=${getToken()}`);
        if (!response.ok) throw new Error('Ошибка загрузки данных');
        const users = await response.json();
        const user = users.find(u => u.id == userId);

        if (!user) {
            showNotification('Пользователь не найден', 'error');
            return;
        }

        const userRole = Role();
        const isAdmin = userRole === 'admin';

        document.getElementById('editUserId').value = user.id;
        document.getElementById('editUserEmail').value = user.email;
        document.getElementById('editUserFullName').value = user.full_name || '';
        document.getElementById('editUserPhone').value = fmtPhone(user.phone) || '';
        document.getElementById('editUserAddress').value = user.address || '';

        const roleContainer = document.getElementById('editUserRole')?.closest('.mb-3');
        if (roleContainer) {
            if (isAdmin) {
                roleContainer.style.display = 'block';
                document.getElementById('editUserRole').value = user.role;
            } else {
                roleContainer.style.display = 'none';
            }
        }


        const phoneInput = document.getElementById('editUserPhone');
        if (phoneInput) {
            phoneMask(phoneInput);
            // Добавляем обработчики для динамической маски при вводе
            initPhoneMask('#editUserPhone');
        }

        const modal = new bootstrap.Modal(document.getElementById('editUserModal'));
        modal.show();
    } catch (error) {
        console.error('Ошибка загрузки пользователя:', error);
        showNotification('Ошибка загрузки данных пользователя', 'error');
    }
}

async function saveUser() {
    const userId = document.getElementById('editUserId').value;
    const fullName = document.getElementById('editUserFullName').value.trim();
    let phone = document.getElementById('editUserPhone').value;
    const address = document.getElementById('editUserAddress').value.trim();

    const userRole = Role();
    const isAdmin = userRole === 'admin';

    let role = null;

    if (isAdmin) {
        role = document.getElementById('editUserRole').value;

    }

    phone = unformatPhone(phone);

    if (!fullName || fullName.length < 2) {
        showNotification('Имя должно содержать минимум 2 символа', 'error');
        return;
    }

    if (phone) {
        const phoneCheck = validPhone(phone);
        if (!phoneCheck.valid) {
            showNotification(phoneCheck.message, 'error');
            return;
        }
        phone = phoneCheck.digits;
    }


    const saveBtn = document.querySelector('#editUserModal .btn-grad');
    const originalText = saveBtn?.textContent;
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Сохранение...';
    }

    try {
        const userResponse = await fetch(`http://localhost:8000/api/admin/users/${userId}?token=${getToken()}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                full_name: fullName,
                phone: phone || null,
                address: address || null
            })
        });

        if (!userResponse.ok) {
            const error = await userResponse.json();
            throw new Error(error.detail || 'Ошибка обновления данных');
        }

        if (isAdmin && role) {
            const roleResponse = await fetch(`http://localhost:8000/api/admin/users/${userId}/role?token=${getToken()}&role=${role}`, {
                method: 'PUT'
            });
            if (!roleResponse.ok) {
                throw new Error('Ошибка обновления роли');
            }
        }


        bootstrap.Modal.getInstance(document.getElementById('editUserModal'))?.hide();
        await loadUsersAdmin();
        showNotification('Данные пользователя обновлены', 'success');

        if (document.getElementById('editUserPassword')) {
            document.getElementById('editUserPassword').value = '';
        }

    } catch (error) {
        console.error('Ошибка:', error);
        showNotification(error.message || 'Ошибка сохранения', 'error');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = originalText;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initAdminP();

    const tabs = document.querySelectorAll('#adminTabs button');
    tabs.forEach(tab => {
        tab.addEventListener('shown.bs.tab', (e) => {
            const targetId = e.target.getAttribute('data-bs-target');
            const userRole = Role();

            if (targetId === '#orders') loadOrders();
            else if (targetId === '#products') loadProductsAdmin();
            else if (targetId === '#users') loadUsersAdmin();
            else if (targetId === '#dashboard') loadStats();
            else if (targetId === '#settings' && userRole === 'admin') loadPaymentSet();
        });
    });
});