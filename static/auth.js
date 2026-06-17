// タブ切り替え
function showTab(tab) {
    document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
    document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
}

// ログイン
async function login() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const message = document.getElementById('login-message');

    if (!email || !password) {
        message.textContent = 'メールアドレスとパスワードを入力してください';
        message.className = 'message error';
        return;
    }

    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);

    const response = await fetch('/api/auth/login', {
        method: 'POST',
        body: formData
    });

    const data = await response.json();

    if (response.ok) {
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('email', email);
        message.textContent = 'ログイン成功！リダイレクトします...';
        message.className = 'message success';
        setTimeout(() => {
            location.href = sessionStorage.getItem('redirect') || '/';
        }, 1000);
    } else {
        message.textContent = data.detail || 'ログインに失敗しました';
        message.className = 'message error';
    }
}

// 新規登録
async function register() {
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const message = document.getElementById('register-message');

    if (!email || !password) {
        message.textContent = 'メールアドレスとパスワードを入力してください';
        message.className = 'message error';
        return;
    }

    if (password.length < 6) {
        message.textContent = 'パスワードは6文字以上にしてください';
        message.className = 'message error';
        return;
    }

    const response = await fetch(`/api/auth/register?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`, {
        method: 'POST'
    });

    const data = await response.json();

    if (response.ok) {
        message.textContent = '登録完了！ログインしてください';
        message.className = 'message success';
        setTimeout(() => showTab('login'), 1500);
    } else {
        message.textContent = data.detail || '登録に失敗しました';
        message.className = 'message error';
    }
}