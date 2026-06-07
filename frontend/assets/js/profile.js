let allOrders = [];
let currentUserData = null;

async function loadOrders() {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Загрузка заказов...<\/td><\/tr>';

    const orders = await loadUserOrders();
    allOrders = orders;
    displayOrders(orders);
}

function displayOrders(orders) {
    const tbody = document.getElementById('ordersTableBody');

    if (!orders || orders.length === 0) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">У вас пока нет заказов<\/td><\/tr>';
        const completedCount = document.getElementById('completedCount');
        const activeCount = document.getElementById('activeCount');
        if (completedCount) completedCount.textContent = '0';
        if (activeCount) activeCount.textContent = '0';
        return;
    }

    let completed = 0;
    let active = 0;

    if (tbody) {
        tbody.innerHTML = orders.map(order => {
            const isCompleted = order.status === 'доставлен' || order.status === 'completed' || order.status === 'delivered';
            const isActive = !isCompleted && order.status !== 'отменён' && order.status !== 'cancelled';

            if (isCompleted) completed++;
            if (isActive) active++;

            return `
                <tr>
                    <td class="fw-bold">${order.order_number || order.id}<\/td>
                    <td>${fmtDate(order.created_at)}<\/td>
                    <td class="fw-bold text-grad">${frmPrice(order.total_amount || order.total_price)}<\/td>
                    <td class="text-muted small">${escapeHtml(order.delivery_address) || '—'}<\/td>
                    <td><span class="badge ${getStatusClass(order.status)}">${getStatusText(order.status)}<\/span><\/td>
                    <td>
                        <button class="btn btn-sm btn-outline-dark rounded-pill" onclick="orderDetails('${order.order_number || order.id}')">
                            <i class="bi bi-eye"></i> Детали
                        </button>
                    <\/td>
                <\/tr>
            `;
        }).join('');
    }

    const completedCount = document.getElementById('completedCount');
    const activeCount = document.getElementById('activeCount');

    if (completedCount) completedCount.textContent = completed;
    if (activeCount) activeCount.textContent = active;
}

function orderDetails(orderId) {
    const order = allOrders.find(o => (o.order_number == orderId) || (o.id == orderId));
    if (!order) {
        showNotification('Заказ не найден', 'error');
        return;
    }

    const modalOrderNumber = document.getElementById('modalOrderNumber');
    const modalDate = document.getElementById('modalDate');
    const modalAmount = document.getElementById('modalAmount');
    const modalFullName = document.getElementById('modalFullName');
    const modalPhone = document.getElementById('modalPhone');
    const modalEmail = document.getElementById('modalEmail');
    const modalAddress = document.getElementById('modalAddress');
    const modalPayment = document.getElementById('modalPayment');
    const modalDelivery = document.getElementById('modalDelivery');
    const modalStatus = document.getElementById('modalStatus');
    const modalComment = document.getElementById('modalComment');
    const modalItems = document.getElementById('modalItems');

    if (modalOrderNumber) modalOrderNumber.textContent = order.order_number || order.id;
    if (modalDate) modalDate.textContent = fmtDate(order.created_at);
    if (modalAmount) modalAmount.textContent = frmPrice(order.total_amount || order.total_price);

    const fullName = order.full_name || (order.user?.full_name) || '—';
    if (modalFullName) modalFullName.textContent = fullName;

    const phone = order.phone || (order.user?.phone) || '—';
    if (modalPhone) modalPhone.textContent = fmtPhone(phone);

    const email = order.email || (order.user?.email) || '—';
    if (modalEmail) modalEmail.textContent = email;

    if (modalAddress) modalAddress.textContent = escapeHtml(order.delivery_address) || '—';
    if (modalPayment) modalPayment.textContent = order.payment_method === 'online' ? 'Онлайн картой' : 'Наличными при получении';
    if (modalDelivery) modalDelivery.textContent = frmPrice(order.delivery_cost || 500);
    if (modalComment) modalComment.textContent = order.comment || '—';

    if (modalStatus) {
        modalStatus.innerHTML = `<span class="badge ${getStatusClass(order.status)}">${getStatusText(order.status)}<\/span>`;
    }

    if (modalItems) {
        if (!order.items || order.items.length === 0) {
            modalItems.innerHTML = '<p class="text-white-50">Нет информации о товарах</p>';
        } else {
            let itemsHtml = `
                <div class="table-responsive">
                    <table class="table table-sm table-dark items-table">
                        <thead>
                            <tr>
                                <th>Товар</th>
                                <th class="text-center">Кол-во</th>
                                <th class="text-end">Цена</th>
                                <th class="text-end">Сумма</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            order.items.forEach(item => {
                itemsHtml += `
                    <tr>
                        <td>${escapeHtml(item.name)}<\/td>
                        <td class="text-center">${item.quantity}<\/td>
                        <td class="text-end">${frmPrice(item.price)}<\/td>
                        <td class="text-end">${frmPrice(item.price * item.quantity)}<\/td>
                    </tr>
                `;
            });

            itemsHtml += `
                        </tbody>
                        <tfoot>
                            <tr class="table-active">
                                <td colspan="3" class="text-end fw-bold">Итого:<\/td>
                                <td class="text-end fw-bold">${frmPrice(order.total_amount || order.total_price)}<\/td>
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

function enableEditMode() {
    const viewMode = document.getElementById('viewMode');
    const editMode = document.getElementById('editMode');

    if (viewMode) viewMode.style.display = 'none';
    if (editMode) editMode.style.display = 'block';

    const editName = document.getElementById('editName');
    const editEmail = document.getElementById('editEmail');
    const editPhone = document.getElementById('editPhone');
    const editAddress = document.getElementById('editAddress');

    if (editName) editName.value = currentUserData?.full_name || '';
    if (editEmail) editEmail.value = currentUserData?.email || '';
    if (editPhone) editPhone.value = fmtPhone(currentUserData?.phone) || ''; phoneMask(editPhone);
    if (editAddress) editAddress.value = currentUserData?.address || '';
}

function disableEditMode() {
    const viewMode = document.getElementById('viewMode');
    const editMode = document.getElementById('editMode');

    if (viewMode) viewMode.style.display = 'block';
    if (editMode) editMode.style.display = 'none';
}

async function saveProfile() {
    const fullName = document.getElementById('editName')?.value.trim();
    let phone = document.getElementById('editPhone')?.value;
    const address = document.getElementById('editAddress')?.value.trim();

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

    const addressCheck = validAddr(address, false);
    if (!addressCheck.valid) {
        showNotification(addressCheck.message, 'error');
        return;
    }

    const updatedUser = await updateUserProfile(fullName, phone, address);
    if (updatedUser) {
        currentUserData = updatedUser;
        displayProfileData();
        disableEditMode();
        showNotification('Профиль успешно обновлён!', 'success');
    }
}

function displayProfileData() {
    if (!currentUserData) return;

    const profileName = document.getElementById('profileName');
    const profileEmail = document.getElementById('profileEmail');
    const profilePhone = document.getElementById('profilePhone');
    const profileAddress = document.getElementById('profileAddress');

    if (profileName) profileName.textContent = currentUserData.full_name || 'Пользователь';
    if (profileEmail) profileEmail.textContent = currentUserData.email || '';
    if (profilePhone) profilePhone.textContent = fmtPhone(currentUserData.phone) || '+7 (___) ___-__-__';
    if (profileAddress) profileAddress.textContent = currentUserData.address || 'Адрес не указан';
}

async function loadProfileData() {
    const user = await loadUserProfile();
    if (user) {
        currentUserData = user;
        displayProfileData();
    }
}

function logoutUser() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '../index.html';
}

function downloadReceipt(orderNumber) {
    const token = getToken();
    const url = `${API_URL}/orders/receipt/${orderNumber}?token=${token || ''}`;
    window.open(url, '_blank');
}

document.addEventListener('DOMContentLoaded', async () => {
    const user = getCurrentUser();
    if (user && user.role === 'admin') {
        window.location.href = '../index.html';
        return;
    }

    if (!isAuthenticated()) {
        window.location.href = 'login.html';
        return;
    }

    initPhoneMask('#editPhone');

    await loadProfileData();
    await loadOrders();
});

window.viewOrderDetails = orderDetails;
window.enableEditMode = enableEditMode;
window.disableEditMode = disableEditMode;
window.saveProfile = saveProfile;
window.logoutUser = logoutUser;
window.downloadReceipt = downloadReceipt;