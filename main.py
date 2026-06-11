from fastapi import FastAPI, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from database import engine, get_db
import models

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
def read_root():
    return FileResponse("templates/index.html")

@app.get("/api/restaurants")
def get_restaurants(category: str = None, db: Session = Depends(get_db)):
    query = db.query(models.Restaurant)
    if category and category != "all":
        query = query.filter(models.Restaurant.category == category)
    return query.all()


#テストデータ↓
@app.on_event("startup")
def insert_test_data():
    db = next(get_db())
    if db.query(models.Restaurant).count() == 0:
        test_data = [
            models.Restaurant(
                name="早稲田らーめん",
                category="ラーメン",
                address="東京都新宿区西早稲田1-1-1",
                google_maps_url="https://maps.google.com",
                is_chain=False,
                latitude=35.7089,
                longitude=139.7197,
                opening_time="11:00",
                closing_time="22:00",
            ),
            models.Restaurant(
                name="松屋",
                category="定食",
                address="東京都新宿区西早稲田2-2-2",
                google_maps_url="https://maps.google.com",
                is_chain=True,
                latitude=35.7092,
                longitude=139.7201,
                opening_time="00:00",
                closing_time="23:59",
            ),
        ]
        db.add_all(test_data)
        db.commit()


import math
from fastapi.responses import FileResponse

# 店舗詳細ページを返す
@app.get("/restaurant/{restaurant_id}")
def restaurant_page(restaurant_id: int):
    return FileResponse("templates/restaurant.html")

# 店舗詳細データAPI
@app.get("/api/restaurants/{restaurant_id}")
def get_restaurant(restaurant_id: int, db: Session = Depends(get_db)):
    restaurant = db.query(models.Restaurant).filter(
        models.Restaurant.id == restaurant_id
    ).first()
    if not restaurant:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="店舗が見つかりません")
    return restaurant

# 近隣店舗API（50m以内）
def haversine(lat1, lon1, lat2, lon2):
    R = 6371000  # 地球の半径（メートル）
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

@app.get("/api/restaurants/{restaurant_id}/nearby")
def get_nearby(restaurant_id: int, db: Session = Depends(get_db)):
    target = db.query(models.Restaurant).filter(
        models.Restaurant.id == restaurant_id
    ).first()
    if not target or not target.latitude:
        return []
    
    all_restaurants = db.query(models.Restaurant).filter(
        models.Restaurant.id != restaurant_id
    ).all()
    
    nearby = []
    for r in all_restaurants:
        if r.latitude and r.longitude:
            distance = haversine(target.latitude, target.longitude, r.latitude, r.longitude)
            if distance <= 50:
                nearby.append({
                    "id": r.id,
                    "name": r.name,
                    "distance": round(distance)
                })
    
    nearby.sort(key=lambda x: x["distance"])
    return nearby

# 口コミ一覧API
@app.get("/api/restaurants/{restaurant_id}/reviews")
def get_reviews(restaurant_id: int, db: Session = Depends(get_db)):
    reviews = db.query(models.Review).filter(
        models.Review.restaurant_id == restaurant_id
    ).all()
    return reviews