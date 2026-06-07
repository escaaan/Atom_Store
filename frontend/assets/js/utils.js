function frmPrice(price) {
    if (price === undefined || price === null) return '0 ₽';
    return Math.round(price).toLocaleString('ru-RU') + ' ₽';
}

function fmtDate(dateString) {
    if (!dateString) return '—';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '—';
        return date.toLocaleDateString('ru-RU');
    } catch (e) {
        return '—';
    }
}

function formatDateTime(dateString) {
    if (!dateString) return '—';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '—';
        return date.toLocaleDateString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (e) {
        return '—';
    }
}

function declension(n, one = 'товар', two = 'товара', five = 'товаров') {
    n = Math.abs(n) % 100;
    if (n > 10 && n < 20) return five;
    n %= 10;
    if (n === 1) return one;
    if (n >= 2 && n <= 4) return two;
    return five;
}

function getStatusClass(status) {
    const map = {
        'ожидает': 'status-pending',
        'в обработке': 'status-processing',
        'отправлен': 'status-shipped',
        'доставлен': 'status-delivered',
        'отменён': 'status-cancelled',
        'pending': 'status-pending',
        'processing': 'status-processing',
        'shipped': 'status-shipped',
        'delivered': 'status-delivered',
        'cancelled': 'status-cancelled'
    };
    return map[status?.toLowerCase()] || 'status-pending';
}

function getStatusText(status) {
    const map = {
        'ожидает': 'Ожидает',
        'в обработке': 'В обработке',
        'отправлен': 'Отправлен',
        'доставлен': 'Доставлен',
        'отменён': 'Отменён',
        'pending': 'Ожидает',
        'processing': 'В обработке',
        'shipped': 'Отправлен',
        'delivered': 'Доставлен',
        'cancelled': 'Отменён'
    };
    return map[status?.toLowerCase()] || status || '—';
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

function isValidEmail(email) {
    const re = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
    return re.test(email);
}

function isValidPhone(phone) {
    const re = /^[\d\+\-\(\)\s]{10,}$/;
    return re.test(phone);
}

function getUrlParameter(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
}

function showNotification(message, type = 'success') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
        container.style.zIndex = '9999';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast align-items-center text-bg-${type === 'success' ? 'success' : type === 'error' ? 'danger' : 'info'} border-0 m-2`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    container.appendChild(toast);

    const bsToast = new bootstrap.Toast(toast, { delay: 3000 });
    bsToast.show();

    toast.addEventListener('hidden.bs.toast', () => toast.remove());
}

function debounce(func, delay) {
    let timeoutId;
    return function(...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
}

// ВаЛиДАЦИЯ  ФОРМ
function validName(fullName) {
    if (!fullName || fullName.trim().length === 0) {
        return { valid: false, message: 'Введите полное имя' };
    }
    if (fullName.trim().length < 2) {
        return { valid: false, message: 'Имя должно содержать минимум 2 символа' };
    }
    if (fullName.trim().length > 100) {
        return { valid: false, message: 'Имя не должно превышать 100 символов' };
    }
    if (/[<>{}[\]()]/.test(fullName)) {
        return { valid: false, message: 'Имя не должно содержать спецсимволы' };
    }
    return { valid: true, message: '' };
}

function validEmail(email) {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const noDoubleDots = /\.\./;

    if (!email || email.trim().length === 0) {
        return { valid: false, message: 'Введите email' };
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!emailRegex.test(cleanEmail)) {
        return { valid: false, message: 'Введите корректный email (пример: name@mail.ru)' };
    }

    if (noDoubleDots.test(cleanEmail)) {
        return { valid: false, message: 'Email не может содержать две точки подряд' };
    }

    if (cleanEmail.startsWith('.') || cleanEmail.endsWith('.')) {
        return { valid: false, message: 'Email не может начинаться или заканчиваться точкой' };
    }

    if (cleanEmail.length > 254) {
        return { valid: false, message: 'Email слишком длинный' };
    }

    const domain = cleanEmail.split('@')[1];
    const tld = domain.split('.').pop();

    if (/\d/.test(tld)) {
        return { valid: false, message: 'Доменная зона не может содержать цифры' };
    }

    const domainParts = domain.split('.');
    for (const part of domainParts) {
        if (part.length === 0) {
            return { valid: false, message: 'Некорректный домен (проверьте точки)' };
        }
    }

    return { valid: true, message: '' };
}

function validPhone(phone) {
    const digits = phone ? phone.replace(/\D/g, '') : '';

    if (!digits || digits.length === 0) {
        return { valid: false, message: 'Введите номер телефона', digits: '' };
    }
    if (digits.length !== 11) {
        return { valid: false, message: 'Номер телефона должен содержать 11 цифр', digits: digits };
    }
    if (!digits.startsWith('7') && !digits.startsWith('8')) {
        return { valid: false, message: 'Номер телефона должен начинаться с 7 или 8', digits: digits };
    }
    return { valid: true, message: '', digits: digits };
}

function validPass(password) {
    if (!password || password.length === 0) {
        return { valid: false, message: 'Введите пароль' };
    }
    if (password.length < 6) {
        return { valid: false, message: 'Пароль должен содержать минимум 6 символов' };
    }
    if (password.length > 100) {
        return { valid: false, message: 'Пароль не должен превышать 100 символов' };
    }
    return { valid: true, message: '' };
}

function validAddr(address, required = false) {
    if (!address || address.trim().length === 0) {
        if (required) {
            return { valid: false, message: 'Введите адрес доставки' };
        }
        return { valid: true, message: '' };
    }
    if (address.trim().length < 5) {
        return { valid: false, message: 'Адрес должен содержать минимум 5 символов' };
    }
    if (address.trim().length > 500) {
        return { valid: false, message: 'Адрес слишком длинный (максимум 500 символов)' };
    }
    return { valid: true, message: '' };
}

function cleanPhone(phone) {
    if (!phone) return '';
    return phone.replace(/\D/g, '');
}

function fmtPhone(phone) {
    if (!phone) return '';

    const digits = phone.toString().replace(/\D/g, '');

    if (digits.length !== 11) return phone;

    return `+7 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9, 11)}`;
}

function unformatPhone(phone) {
    if (!phone) return '';
    return phone.replace(/\D/g, '');
}

function phoneMask(input) {
    let digits = input.value.replace(/\D/g, '');

    if (digits.length > 11) {
        digits = digits.slice(0, 11);
    }

    if (digits.length === 0) {
        input.value = '';
        return;
    }

    let result = '+7';

    if (digits.length > 1) {
        result += ' (' + digits.slice(1, 4);
    }
    if (digits.length >= 4) {
        result += ') ' + digits.slice(4, 7);
    } else if (digits.length > 1) {
        result += ')';
    }
    if (digits.length >= 7) {
        result += '-' + digits.slice(7, 9);
    }
    if (digits.length >= 9) {
        result += '-' + digits.slice(9, 11);
    }

    input.value = result;
}

function initPhoneMask(selector) {
    const inputs = document.querySelectorAll(selector);
    inputs.forEach(input => {
        let isDeleting = false;

        input.addEventListener('keydown', function(e) {
            if (e.key === 'Backspace' || e.key === 'Delete') {
                isDeleting = true;

                if (e.key === 'Backspace' && this.selectionStart === 0 && this.selectionEnd === 0) {
                    e.preventDefault();
                    this.value = '';
                    isDeleting = false;
                }
            }
        });

        input.addEventListener('input', function(e) {
            if (isDeleting) {
                let digits = this.value.replace(/\D/g, '');
                if (digits.length > 11) {
                    digits = digits.slice(0, 11);
                    this.value = digits;
                }
                isDeleting = false;
            } else {
                const cursorPos = this.selectionStart;
                const oldLength = this.value.length;

                phoneMask(this);

                const newLength = this.value.length;
                if (newLength !== oldLength) {
                    const newCursorPos = cursorPos + (newLength - oldLength);
                    this.setSelectionRange(newCursorPos, newCursorPos);
                }
            }
        });

        if (input.value) {
            phoneMask(input);
        }
    });
}