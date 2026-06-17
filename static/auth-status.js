// ヘッダーにログイン状態を表示
function renderAuthStatus() {
    const token = localStorage.getItem('token');
    const email = localStorage.getItem('email');
    const container = document.getElementById('auth-status');

    if (token && email) {
        container.innerHTML = `
            <span style="margin-right:0.8rem;">${email}</span>
            <button onclick="logout()">ログアウト</button>
        `;
    } else {
        container.innerHTML = `<a href="/auth">ログイン / 新規登録</a>`;
    }
}

// ログアウト
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('email');
    location.reload();
}

renderAuthStatus();