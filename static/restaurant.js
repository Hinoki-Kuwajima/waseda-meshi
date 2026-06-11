// URLから店舗IDを取得
const restaurantId = window.location.pathname.split('/').pop();

// 営業状況を判定（main.jsと共通）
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
                <div id="reviews-list">読み込み中...</div>
            </div>
        </div>
    `;

    // 近くの店舗と口コミを読み込む
    loadNearby(r.latitude, r.longitude);
    loadReviews();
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

// 口コミを取得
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

loadRestaurant();