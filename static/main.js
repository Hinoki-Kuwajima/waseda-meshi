// 店舗データをAPIから取得して表示
async function loadRestaurants(category = 'all') {
    const url = category === 'all' 
        ? '/api/restaurants' 
        : `/api/restaurants?category=${category}`;
    
    const response = await fetch(url);
    const restaurants = await response.json();
    
    const container = document.getElementById('cards-container');
    container.innerHTML = '';
    
    restaurants.forEach(r => {
        container.innerHTML += createCard(r);
    });
}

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

// カードのHTMLを生成
function createCard(r) {
    const status = getStatus(r.opening_time, r.closing_time);
    const photo = r.photo_url || 'https://via.placeholder.com/280x180?text=No+Image';
    
    return `
        <div class="card" onclick="location.href='/restaurant/${r.id}'">
            <img src="${photo}" alt="${r.name}">
            <div class="card-body">
                <h3>${r.name}</h3>
                <p class="category">${r.category || '未分類'} ${r.is_chain ? '｜チェーン店' : ''}</p>
                ${status}
            </div>
        </div>
    `;
}

// カテゴリフィルター
function filterCategory(category) {
    loadRestaurants(category);
}

// 初回読み込み
loadRestaurants();
