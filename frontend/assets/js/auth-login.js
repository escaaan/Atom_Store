function togglePassword(inputId, icon) {
    const input = document.getElementById(inputId);
    const type = input.type === 'password' ? 'text' : 'password';
    input.type = type;
    icon.classList.toggle('bi-eye-slash');
    icon.classList.toggle('bi-eye');
}

function showLoginForm() {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('registerForm').style.display = 'none';
    clearErrors();
}

function showRegisterForm() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('registerForm').style.display = 'block';
    clearErrors();
}

function clearErrors() {
    const loginError = document.getElementById('loginError');
    const registerError = document.getElementById('registerError');
    if (loginError) loginError.style.display = 'none';
    if (registerError) registerError.style.display = 'none';
}

function showError(elementId, message) {
    const errorEl = document.getElementById(elementId);
    if (errorEl) {
        errorEl.textContent = message;
        errorEl.style.display = 'block';
        setTimeout(() => {
            errorEl.style.display = 'none';
        }, 5000);
    }
}

async function handleLogin() {
    const email = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value;

    const emailCheck = validEmail(email);
    if (!emailCheck.valid) {
        showError('loginError', emailCheck.message);
        return;
    }

    const passCheck = validPass(password);
    if (!passCheck.valid) {
        showError('loginError', passCheck.message);
        return;
    }

    const btn = document.querySelector('#loginForm .btn-grad');
    const originalText = btn?.textContent;
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Вход...';
    }

    const result = await login(email, password);

    if (btn) {
        btn.disabled = false;
        btn.textContent = originalText;
    }

    if (!result.success) {
        showError('loginError', result.error || 'Неверный email или пароль');
    }
}

async function handleRegister() {
    const fullName = document.getElementById('regFullName')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim();
    let phone = document.getElementById('regPhone')?.value;
    const password = document.getElementById('regPassword')?.value;
    const address = document.getElementById('regAddress')?.value.trim();

    clearErrors();

    phone = unformatPhone(phone);

    const nameCheck = validName(fullName);
    if (!nameCheck.valid) {
        showError('registerError', nameCheck.message);
        return;
    }

    const emailCheck = validEmail(email);
    if (!emailCheck.valid) {
        showError('registerError', emailCheck.message);
        return;
    }

    const phoneCheck = validPhone(phone);
    if (!phoneCheck.valid) {
        showError('registerError', phoneCheck.message);
        return;
    }
    phone = phoneCheck.digits;

    const passCheck = validPass(password);
    if (!passCheck.valid) {
        showError('registerError', passCheck.message);
        return;
    }

    const addressCheck = validAddr(address, false);
    if (!addressCheck.valid) {
        showError('registerError', addressCheck.message);
        return;
    }

    const agreeTerms = document.getElementById('registerAgreeTerms');
    if (!agreeTerms || !agreeTerms.checked) {
        showError('registerError', 'Подтвердите согласие с условиями');
        return;
    }

    const btn = document.querySelector('#registerForm .btn-grad');
    const originalText = btn?.textContent;
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Регистрация...';
    }

    const result = await register(email, password, fullName, phone, address);

    if (btn) {
        btn.disabled = false;
        btn.textContent = originalText;
    }

    if (!result.success) {
        let errorMsg = result.error || 'Ошибка регистрации';

        if (errorMsg.includes('already exists') || errorMsg.includes('уже существует')) {
            errorMsg = 'Пользователь с таким email уже зарегистрирован';
        }

        showError('registerError', errorMsg);
    } else {
        const loginResult = await login(email, password);
        if (!loginResult.success) {
            showError('registerError', 'Регистрация успешна, но не удалось войти. Попробуйте войти вручную.');
            showLoginForm();
            document.getElementById('loginEmail').value = email;
        }
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const regPhone = document.getElementById('regPhone');
    if (regPhone) {
        initPhoneMask('#regPhone');
    }
});