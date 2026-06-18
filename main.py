import math
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from database import engine, get_db
from datetime import datetime
import models
import auth

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

app.mount("/static", StaticFiles(directory="static"), name="static")

# ページ表示
@app.get("/")
def read_root():
    return FileResponse("templates/index.html")

@app.get("/restaurant/{restaurant_id}")
def restaurant_page(restaurant_id: int):
    return FileResponse("templates/restaurant.html")

@app.get("/auth")
def auth_page():
    return FileResponse("templates/auth.html")


# テスト用データ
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

# ユーザー登録
@app.post("/api/auth/register")
def register(email: str, password: str, db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.email == email).first():
        raise HTTPException(status_code=400, detail="このメールアドレスは既に登録されています")
    user = models.User(
        email=email,
        hashed_password=auth.hash_password(password)
    )
    db.add(user)
    db.commit()
    return {"message": "登録完了"}

# ログイン
@app.post("/api/auth/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form.username).first()
    if not user or not auth.verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="メールアドレスまたはパスワードが違います")
    token = auth.create_access_token({"sub": user.email})
    return {"access_token": token, "token_type": "bearer"}

# 店舗一覧API
@app.get("/api/restaurants")
def get_restaurants(category: str = None, db: Session = Depends(get_db)):
    query = db.query(models.Restaurant)
    if category and category != "all":
        query = query.filter(models.Restaurant.category == category)
    return query.all()

# 店舗詳細API
@app.get("/api/restaurants/{restaurant_id}")
def get_restaurant(restaurant_id: int, db: Session = Depends(get_db)):
    restaurant = db.query(models.Restaurant).filter(
        models.Restaurant.id == restaurant_id
    ).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="店舗が見つかりません")
    return restaurant

# 近隣店舗API
def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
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
                nearby.append({"id": r.id, "name": r.name, "distance": round(distance)})
    nearby.sort(key=lambda x: x["distance"])
    return nearby


# 口コミ一覧API
@app.get("/api/restaurants/{restaurant_id}/reviews")
def get_reviews(restaurant_id: int, db: Session = Depends(get_db)):
    reviews = db.query(models.Review).filter(
        models.Review.restaurant_id == restaurant_id
    ).all()
    return [
        {
            "id": r.id,
            "rating": r.rating,
            "comment": r.comment,
            "created_at": r.created_at,
            "updated_at": r.updated_at,
        }
        for r in reviews
    ]

# 自分の口コミを取得（ログイン中のみ）
@app.get("/api/restaurants/{restaurant_id}/my-review")
def get_my_review(
    restaurant_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_optional_user)
):
    if not current_user:
        return None
    review = db.query(models.Review).filter(
        models.Review.restaurant_id == restaurant_id,
        models.Review.user_id == current_user.id
    ).first()
    if not review:
        return None
    return {
        "id": review.id,
        "rating": review.rating,
        "comment": review.comment,
        "created_at": review.created_at,
        "updated_at": review.updated_at,
    }

# 口コミ投稿API
@app.post("/api/restaurants/{restaurant_id}/reviews")
def post_review(
    restaurant_id: int,
    rating: int,
    comment: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    existing = db.query(models.Review).filter(
        models.Review.restaurant_id == restaurant_id,
        models.Review.user_id == current_user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="すでに口コミを投稿しています。編集してください。")
    review = models.Review(
        restaurant_id=restaurant_id,
        user_id=current_user.id,
        rating=rating,
        comment=comment
    )
    db.add(review)
    db.commit()
    return {"message": "口コミを投稿しました"}

# 口コミ編集API
@app.put("/api/reviews/{review_id}")
def edit_review(
    review_id: int,
    rating: int,
    comment: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    review = db.query(models.Review).filter(
        models.Review.id == review_id,
        models.Review.user_id == current_user.id
    ).first()
    if not review:
        raise HTTPException(status_code=404, detail="口コミが見つかりません")

    # 編集前の内容を履歴に保存
    history = models.ReviewHistory(
        review_id=review.id,
        rating=review.rating,
        comment=review.comment,
        recorded_at=datetime.utcnow()
    )
    db.add(history)

    # 口コミを更新
    review.rating = rating
    review.comment = comment
    review.updated_at = datetime.utcnow()
    db.commit()
    return {"message": "口コミを更新しました"}

# 口コミ履歴API
@app.get("/api/reviews/{review_id}/history")
def get_review_history(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    review = db.query(models.Review).filter(
        models.Review.id == review_id,
        models.Review.user_id == current_user.id
    ).first()
    if not review:
        raise HTTPException(status_code=404, detail="口コミが見つかりません")
    histories = db.query(models.ReviewHistory).filter(
        models.ReviewHistory.review_id == review_id
    ).order_by(models.ReviewHistory.recorded_at.desc()).all()
    return [
        {
            "rating": h.rating,
            "comment": h.comment,
            "recorded_at": h.recorded_at,
        }
        for h in histories
    ]

# 口コミ削除API
@app.delete("/api/reviews/{review_id}")
def delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    review = db.query(models.Review).filter(
        models.Review.id == review_id,
        models.Review.user_id == current_user.id
    ).first()
    if not review:
        raise HTTPException(status_code=404, detail="口コミが見つかりません")

    # 関連する履歴も削除
    db.query(models.ReviewHistory).filter(
        models.ReviewHistory.review_id == review_id
    ).delete()

    db.delete(review)
    db.commit()
    return {"message": "口コミを削除しました"}