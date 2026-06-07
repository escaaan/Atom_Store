from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models

router = APIRouter()

# Кривой маппинг для поиска на русском, но рабочий
RUSSIAN_TO_ENGLISH = {
    "смартфон": "Mobile Phones",
    "смартфоны": "Mobile Phones",
    "телефон": "Mobile Phones",
    "телефоны": "Mobile Phones",
    "айфон": "Mobile Phones",
    "айфоны": "Mobile Phones",
    "самсунг": "Mobile Phones",
    "пиксель": "Mobile Phones",
    "ноутбук": "Computer & Laptops",
    "ноутбуки": "Computer & Laptops",
    "компьютер": "Computer & Laptops",
    "компьютеры": "Computer & Laptops",
    "macbook": "Computer & Laptops",
    "макбук": "Computer & Laptops",
    "наушник": "Speakers & Headphones",
    "наушники": "Speakers & Headphones",
    "колонка": "Speakers & Headphones",
    "колонки": "Speakers & Headphones",
    "jbl": "Speakers & Headphones",
    "сонь": "Speakers & Headphones",
    "аксессуар": "Accessories",
    "аксессуары": "Accessories",
    "чехол": "Accessories",
    "чехлы": "Accessories",
    "переходник": "Accessories",
    "переходники": "Accessories",
    "держатель": "Accessories",
    "органайзер": "Accessories",
    "часы": "Smart Watches",
    "умные часы": "Smart Watches",
    "apple watch": "Smart Watches",
    "galaxy watch": "Smart Watches",
    "фото": "Photo & Videography",
    "видео": "Photo & Videography",
    "стабилизатор": "Photo & Videography",
    "dji": "Photo & Videography",
    "осмо": "Photo & Videography"
}
@router.get("/")
def get_products(brand: str = None, category: str = None, search: str = None, db: Session = Depends(get_db)):
    query = db.query(models.Product).filter(models.Product.is_active == True)

    if brand:
        query = query.filter(models.Product.brand == brand)
    if category:
        query = query.filter(models.Product.category == category)

    if search:
        search_term = f"%{search}%"
        search_lower = search.lower().strip()

        mapped_category = None
        for ru_word, en_category in RUSSIAN_TO_ENGLISH.items():
            if ru_word in search_lower:
                mapped_category = en_category
                break

        if mapped_category:
            query = query.filter(
                models.Product.name.ilike(search_term) |
                models.Product.brand.ilike(search_term) |
                (models.Product.category == mapped_category)
            )
        else:
            query = query.filter(
                models.Product.name.ilike(search_term) |
                models.Product.brand.ilike(search_term)
            )

    products = query.all()
    return [{
        "id": p.id, "name": p.name, "brand": p.brand, "category": p.category,
        "price": p.price, "discount": p.discount,
        "current_price": p.price * (1 - p.discount / 100),
        "image_url": p.image_url, "stock": p.stock, "is_available": p.stock > 0
    } for p in products]

@router.get("/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")

    if not product.is_active:
        raise HTTPException(status_code=404, detail="Товар временно недоступен")

    return {
        "id": product.id, "name": product.name, "brand": product.brand, "category": product.category,
        "price": product.price, "discount": product.discount,
        "current_price": product.price * (1 - product.discount / 100),
        "description": product.description, "image_url": product.image_url,
        "stock": product.stock, "is_available": product.stock > 0
    }