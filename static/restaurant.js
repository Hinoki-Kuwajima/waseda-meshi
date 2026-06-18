// URLから店舗IDを取得
const restaurantId = window.location.pathname.split('/').pop();

// 営業状況を判定
function getStatus(opening, closing) {
    if (!opening || !closing) return '<span class="status closed">情報なし</span>';
    
    const now = new Date();
    const current = now.getHours() * 60 + now.getMinutes();
    
    const [openH, openM] = opening.split(':').map(Number);
    const [closeH, closeM] = closing.split(':').map(Number);
    
    const openMin = openH * 60 + openM;
    const closeMin = closeH * 60 + closeM;
    
    if (current < openMin || current >= closeMin) {
        return '<span class="status closed">営業時間外</span>';
    } else if (current >= closeMin - 30) {
        return '<span class="status closing-soon">まもなく閉店</span>';
    } else {
        return '<span class="status open">営業中</span>';
    }
}

// 店舗詳細を取得して表示
async function loadRestaurant() {
    const response = await fetch(`/api/restaurants/${restaurantId}`);
    if (!response.ok) {
        document.getElementById('restaurant-detail').innerHTML = '<p>店舗が見つかりません。</p>';
        return;
    }
    const r = await response.json();
    const status = getStatus(r.opening_time, r.closing_time);
    const photo = r.photo_url || 'https://via.placeholder.com/800x400?text=No+Image';
    const menuPhoto = r.menu_photo_url || 'https://via.placeholder.com/400x300?text=No+Menu+Image';

    document.getElementById('restaurant-detail').innerHTML = `
        <div class="detail-container">
            <div class="detail-header">
                <h2>${r.name}</h2>
                <p class="category">${r.category || '未分類'} ${r.is_chain ? '｜チェーン店' : ''}</p>
                ${status}
                <p class="hours">営業時間：${r.opening_time || '不明'} 〜 ${r.closing_time || '不明'}</p>
            </div>

            <div class="detail-photos">
                <img src="${photo}" alt="店舗写真" class="main-photo">
                <img src="${menuPhoto}" alt="メニュー写真" class="menu-photo">
            </div>

            <div class="detail-info">
                <p>📍 ${r.address || '住所不明'}</p>
                <a href="${r.google_maps_url}" target="_blank" class="maps-btn">
                    Google Mapsで見る
                </a>
            </div>

            <div class="nearby-section">
                <h3>📍 近くの店舗（50m以内）</h3>
                <div id="nearby-list">読み込み中...</div>
            </div>

            <div class="reviews-section">
                <h3>💬 口コミ</h3>
                <div id="review-form-area"></div>
                <div id="history-area" style="display:none;"></div>
                <div id="reviews-list">読み込み中...</div>
            </div>
        </div>
    `;

    loadNearby(r.latitude, r.longitude);
    loadReviews();
    loadReviewForm();
}

// 近くの店舗を取得
async function loadNearby(lat, lng) {
    if (!lat || !lng) {
        document.getElementById('nearby-list').innerHTML = '<p>位置情報がありません。</p>';
        return;
    }
    const response = await fetch(`/api/restaurants/${restaurantId}/nearby`);
    const nearby = await response.json();
    
    if (nearby.length === 0) {
        document.getElementById('nearby-list').innerHTML = '<p>50m以内に登録店舗はありません。</p>';
        return;
    }

    document.getElementById('nearby-list').innerHTML = nearby.map(n => `
        <div class="nearby-card" onclick="location.href='/restaurant/${n.id}'">
            <span>${n.name}</span>
            <span class="distance">${n.distance}m</span>
        </div>
    `).join('');
}

// 口コミ一覧を取得（全員分）
async function loadReviews() {
    const response = await fetch(`/api/restaurants/${restaurantId}/reviews`);
    const reviews = await response.json();

    if (reviews.length === 0) {
        document.getElementById('reviews-list').innerHTML = '<p>まだ口コミがありません。</p>';
        return;
    }

    document.getElementById('reviews-list').innerHTML = reviews.map(rv => `
        <div class="review-card">
            <span class="rating">${'⭐'.repeat(rv.rating)}</span>
            <p>${rv.comment}</p>
        </div>
    `).join('');
}

// 自分の口コミ状況を確認し、投稿フォームか編集フォームを表示
async function loadReviewForm() {
    const token = localStorage.getItem('token');
    const formArea = document.getElementById('review-form-area');

    if (!token) {
        formArea.innerHTML = `<p class="login-prompt"><a href="/auth">ログイン</a>すると口コミを投稿できます。</p>`;
        return;
    }

    const response = await fetch(`/api/restaurants/${restaurantId}/my-review`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const myReview = await response.json();

    if (!myReview) {
        // 投稿フォーム
        formArea.innerHTML = `
            <div class="review-form">
                <h4>口コミを投稿する</h4>
                <select id="review-rating">
                    <option value="5">⭐⭐⭐⭐⭐</option>
                    <option value="4">⭐⭐⭐⭐</option>
                    <option value="3">⭐⭐⭐</option>
                    <option value="2">⭐⭐</option>
                    <option value="1">⭐</option>
                </select>
                <textarea id="review-comment" placeholder="感想を書いてください"></textarea>
                <button onclick="submitReview()" class="submit-btn">投稿する</button>
                <p id="review-message" class="message"></p>
            </div>
        `;
    } else {
        // 編集フォーム（既に投稿済み）
        formArea.innerHTML = `
            <div class="review-form">
                <h4>あなたの口コミ（編集できます）</h4>
                <select id="review-rating">
                    <option value="5" ${myReview.rating === 5 ? 'selected' : ''}>⭐⭐⭐⭐⭐</option>
                    <option value="4" ${myReview.rating === 4 ? 'selected' : ''}>⭐⭐⭐⭐</option>
                    <option value="3" ${myReview.rating === 3 ? 'selected' : ''}>⭐⭐⭐</option>
                    <option value="2" ${myReview.rating === 2 ? 'selected' : ''}>⭐⭐</option>
                    <option value="1" ${myReview.rating === 1 ? 'selected' : ''}>⭐</option>
                </select>
                <textarea id="review-comment">${myReview.comment}</textarea>
                <button onclick="updateReview(${myReview.id})" class="submit-btn">更新する</button>
                <button onclick="toggleHistory(${myReview.id})" class="history-btn">履歴を見る</button>
                <button onclick="deleteReview(${myReview.id})" class="delete-btn">削除する</button>
                <p id="review-message" class="message"></p>
            </div>
        `;
    }
}

// 新規投稿
async function submitReview() {
    const token = localStorage.getItem('token');
    const rating = document.getElementById('review-rating').value;
    const comment = document.getElementById('review-comment').value;
    const message = document.getElementById('review-message');

    const response = await fetch(`/api/restaurants/${restaurantId}/reviews?rating=${rating}&comment=${encodeURIComponent(comment)}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
        message.textContent = '投稿しました！';
        message.className = 'message success';
        loadReviews();
        loadReviewForm();
    } else {
        const data = await response.json();
        message.textContent = data.detail || '投稿に失敗しました';
        message.className = 'message error';
    }
}

// 編集
async function updateReview(reviewId) {
    const token = localStorage.getItem('token');
    const rating = document.getElementById('review-rating').value;
    const comment = document.getElementById('review-comment').value;
    const message = document.getElementById('review-message');

    const response = await fetch(`/api/reviews/${reviewId}?rating=${rating}&comment=${encodeURIComponent(comment)}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
        message.textContent = '更新しました！';
        message.className = 'message success';
        loadReviews();
        loadReviewForm();
        document.getElementById('history-area').style.display = 'none';
    } else {
        const data = await response.json();
        message.textContent = data.detail || '更新に失敗しました';
        message.className = 'message error';
    }
}

// 履歴の表示・非表示を切り替え
async function toggleHistory(reviewId) {
    const token = localStorage.getItem('token');
    const area = document.getElementById('history-area');

    if (area.style.display === 'block') {
        area.style.display = 'none';
        return;
    }

    const response = await fetch(`/api/reviews/${reviewId}/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const histories = await response.json();

    if (histories.length === 0) {
        area.innerHTML = '<p class="no-history">編集履歴はまだありません。</p>';
    } else {
        area.innerHTML = `
            <h4>編集履歴</h4>
            ${histories.map(h => `
                <div class="history-card">
                    <span class="rating">${'⭐'.repeat(h.rating)}</span>
                    <p>${h.comment}</p>
                    <p class="history-date">${new Date(h.recorded_at).toLocaleString('ja-JP')}</p>
                </div>
            `).join('')}
        `;
    }
    area.style.display = 'block';
}

// 削除
async function deleteReview(reviewId) {
    const confirmed = confirm('本当に削除しますか？この操作は取り消せません。');
    if (!confirmed) return;

    const token = localStorage.getItem('token');
    const response = await fetch(`/api/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (response.ok) {
        loadReviews();
        loadReviewForm();
        document.getElementById('history-area').style.display = 'none';
    } else {
        alert('削除に失敗しました');
    }
}

loadRestaurant();