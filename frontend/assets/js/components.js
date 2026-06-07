async function loadComponent(elementId, componentPath, callback = null) {
    try {
        const response = await fetch(componentPath);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        const element = document.getElementById(elementId);
        if (element) {
            element.innerHTML = html;
            if (callback) callback();
        }
    } catch (error) {
        console.error(`Ошибка загрузки ${componentPath}:`, error);
    }
}

function setupNavbarPaths() {
    const currentPath = window.location.pathname;
    const isInPages = currentPath.includes('/pages/');

    const homePath = isInPages ? '../index.html' : 'index.html';
    const catalogPath = isInPages ? 'Catalog.html' : 'pages/Catalog.html';
    const cartPath = isInPages ? 'cart.html' : 'pages/cart.html';
    const profilePath = isInPages ? 'profile.html' : 'pages/profile.html';
    const loginPath = isInPages ? 'login.html' : 'pages/login.html';
    const infoPath = isInPages ? 'info.html' : 'pages/info.html';
    const adminPath = isInPages ? 'admin-panel.html' : 'pages/admin-panel.html';

    const logoPath = isInPages ? '../assets/images/icon/main/logo.png' : 'assets/images/icon/main/logo.png';
    const cartIconPath = isInPages ? '../assets/images/icon/main/cart.svg' : 'assets/images/icon/main/cart.svg';
    const profileIconPath = isInPages ? '../assets/images/icon/main/profile.svg' : 'assets/images/icon/main/profile.svg';

    const brandLink = document.getElementById('navbarBrandLink');
    if (brandLink) brandLink.href = homePath;

    const navHome = document.getElementById('navHome');
    if (navHome) navHome.href = homePath;

    const navCatalog = document.getElementById('navCatalog');
    if (navCatalog) navCatalog.href = catalogPath;

    const navCatalogDesktop = document.getElementById('navCatalogDesktop');
    if (navCatalogDesktop) navCatalogDesktop.href = catalogPath;

    const navCartMobile = document.getElementById('navCartMobile');
    if (navCartMobile) navCartMobile.href = cartPath;

    const navCartDesktop = document.getElementById('navCartDesktop');
    if (navCartDesktop) navCartDesktop.href = cartPath;

    const navProfileMobile = document.getElementById('navProfileMobile');
    if (navProfileMobile) navProfileMobile.href = profilePath;

    const navProfileDesktop = document.getElementById('navProfileDesktop');
    if (navProfileDesktop) navProfileDesktop.href = profilePath;

    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) loginBtn.href = loginPath;

    const navbarLogo = document.getElementById('navbarLogo');
    if (navbarLogo) {
        navbarLogo.src = logoPath;
        navbarLogo.style.display = 'inline';
    }

    const cartIcon = document.getElementById('cartIcon');
    if (cartIcon) cartIcon.src = cartIconPath;

    const profileIcon = document.getElementById('profileIcon');
    if (profileIcon) profileIcon.src = profileIconPath;

    if (typeof updateCartCount === 'function') {
        setTimeout(() => updateCartCount(), 100);
    }

    updateNavbarVisibility();
}

function updateNavbarVisibility() {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    let user = null;

    try {
        if (userStr) user = JSON.parse(userStr);
    } catch(e) {}

    const isAuth = !!token && user !== null;
    const isAdminOnly = user?.role === 'admin';

    const profileBtn = document.getElementById('navProfileDesktop');
    if (profileBtn) {
        if (isAuth && user && !isAdminOnly) {
            profileBtn.style.display = 'inline-block';
            profileBtn.innerHTML = `<img src="../assets/images/icon/main/profile.svg" alt="Профиль" height="20" style="filter: invert(1);" class="me-1"> ${user.full_name || 'Профиль'}`;
        } else {
            profileBtn.style.display = 'none';
        }
    }

    const cartBtn = document.getElementById('navCartDesktop');
    if (cartBtn) {
        if (!isAdminOnly) {
            cartBtn.classList.remove('d-none');
            cartBtn.style.display = 'inline-block';
        } else {
            cartBtn.classList.add('d-none');
            cartBtn.style.display = 'none';
        }
    }

    const cartMobile = document.getElementById('navCartMobile');
    if (cartMobile) {
        cartMobile.style.display = !isAdminOnly ? 'block' : 'none';
    }

    const profileMobile = document.getElementById('navProfileMobile');
    if (profileMobile) {
        profileMobile.style.display = (isAuth && user && !isAdminOnly) ? 'block' : 'none';
    }

    const loginBtn = document.getElementById('loginBtn');
    const logoutBtn = document.getElementById('logoutBtn');

    if (loginBtn) {
        loginBtn.style.display = isAuth ? 'none' : 'inline-block';
    }

    if (logoutBtn) {
        logoutBtn.style.display = isAuth ? 'inline-block' : 'none';
    }
}

function setupFooterPaths() {
    const currentPath = window.location.pathname;
    const isInPages = currentPath.includes('/pages/');

    const visaPath = isInPages ? '../assets/images/payment/visa.svg' : 'assets/images/payment/visa.svg';
    const mirPath = isInPages ? '../assets/images/payment/mir.png' : 'assets/images/payment/mir.png';

    const visaIcon = document.getElementById('visaIcon');
    if (visaIcon) visaIcon.src = visaPath;

    const mirIcon = document.getElementById('mirIcon');
    if (mirIcon) mirIcon.src = mirPath;

    const agreementLink = document.querySelector('a[href="/pages/agreement.html"], a[href="../pages/agreement.html"]');
    const privacyLink = document.querySelector('a[href="/pages/privacy.html"], a[href="../pages/privacy.html"]');

    if (agreementLink) {
        agreementLink.href = isInPages ? 'agreement.html' : '../pages/agreement.html';
    }
    if (privacyLink) {
        privacyLink.href = isInPages ? 'privacy.html' : '../pages/privacy.html';
    }

    const adminFooterLink = document.getElementById('adminFooterLink');
    if (adminFooterLink) {
        const user = getCurrentUser ? getCurrentUser() : null;
        if (user && (user.role === 'admin' || user.role === 'manager')) {
            adminFooterLink.style.display = 'inline';
        } else {
            adminFooterLink.style.display = 'none';
        }
    }
}

async function loadAllComponents() {
    const currentPath = window.location.pathname;
    const isInPages = currentPath.includes('/pages/');

    const navbarPath = isInPages ? '../assets/components/navbar.html' : 'assets/components/navbar.html';
    const footerPath = isInPages ? '../assets/components/footer.html' : 'assets/components/footer.html';

    await loadComponent('navbar-placeholder', navbarPath, () => {
        setupNavbarPaths();
    });

    await loadComponent('footer-placeholder', footerPath, () => {
        setupFooterPaths();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    loadAllComponents();
});

const socialData = {
    telegram: {
        title: 'Telegram',
        icon: 'bi-telegram',
        content: 'Присоединяйтесь к нашему Telegram-каналу!',
        link: 'https://t.me/atom_shop',
        linkText: 'Перейти в Telegram'
    }
};

window.showSocialModal = function(type) {
    const data = socialData[type];
    if (!data) return;

    const modalTitle = document.getElementById('modalTitle');
    if (modalTitle) {
        modalTitle.innerHTML = `<i class="bi ${data.icon} me-2"></i>${data.title}`;
    }

    const modalBody = document.getElementById('modalBody');
    if (modalBody) {
        modalBody.innerHTML = `
            <p class="fs-5 mb-3">${data.content}</p>
            <div class="alert alert-info bg-dark text-white border-info">
                ${data.link === 'mailto:ATOMhelp@mail.ru' ? 'ATOMhelp@mail.ru' : data.link}
            </div>
        `;
    }

    const actionBtn = document.getElementById('modalActionBtn');
    if (actionBtn) {
        actionBtn.innerHTML = `<i class="bi ${data.icon} me-2"></i>${data.linkText}`;
        actionBtn.onclick = function() {
            window.open(data.link, '_blank');
        };
    }

    const modal = new bootstrap.Modal(document.getElementById('socialModal'));
    modal.show();
};

window.goToAgreement = function() {
    const isInPages = window.location.pathname.includes('/pages/');
    window.location.href = isInPages ? 'agreement.html' : '../pages/agreement.html';
};

window.goToPrivacy = function() {
    const isInPages = window.location.pathname.includes('/pages/');
    window.location.href = isInPages ? 'privacy.html' : '../pages/privacy.html';
};