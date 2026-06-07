from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models
from ..utils.tools import get_current_user

router = APIRouter()

@router.get("/")
def get_cart(token: str, db: Session = Depends(get_db)):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    items = []
    total = 0
    for cart_item in db.query(models.Cart).filter(models.Cart.user_id == user.id).all():
        product = db.query(models.Product).filter(models.Product.id == cart_item.product_id).first()
        if product:
            price = product.price * (1 - product.discount / 100)
            items.append({
                "id": cart_item.id,
                "product_id": product.id,
                "name": product.name,
                "brand": product.brand or "",
                "price": price,
                "quantity": cart_item.quantity,
                "total": price * cart_item.quantity,
                "image_url": product.image_url,
                "is_available": product.stock > 0,
                "available_stock": product.stock
            })
            total += price * cart_item.quantity
    return {"items": items, "total": total}

@router.post("/add")
def add_to_cart(product_id: int, quantity: int = 1, token: str = None, db: Session = Depends(get_db)):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    if user.role == "admin":
        raise HTTPException(403, "Администратор не может совершать покупки")

    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(404, "Товар не найден")

    if product.stock <= 0:
        raise HTTPException(400, f"Товар '{product.name}' временно недоступен")

    if product.stock < quantity:
        raise HTTPException(400, f"Товара '{product.name}' недостаточно на складе. Доступно: {product.stock}")

    existing = db.query(models.Cart).filter(
        models.Cart.user_id == user.id,
        models.Cart.product_id == product_id
    ).first()

    if existing:
        if product.stock < existing.quantity + quantity:
            raise HTTPException(400, f"Нельзя добавить {quantity} шт. Доступно: {product.stock}")
        existing.quantity += quantity
    else:
        db.add(models.Cart(user_id=user.id, product_id=product_id, quantity=quantity))

    db.commit()
    return {"message": "Товар добавлен"}

@router.post("/remove")
def remove_from_cart(product_id: int, token: str = None, db: Session = Depends(get_db)):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    if user.role == "admin":
        raise HTTPException(403, "Администратор не может совершать покупки")

    cart_item = db.query(models.Cart).filter(
        models.Cart.user_id == user.id,
        models.Cart.product_id == product_id
    ).first()

    if not cart_item:
        raise HTTPException(404, "Товар не найден в корзине")

    db.delete(cart_item)
    db.commit()
    return {"message": "Товар удалён"}

@router.patch("/{cart_item_id}")
def update_cart_item_quantity(
        cart_item_id: int,
        quantity: int,
        token: str,
        db: Session = Depends(get_db)
):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    if user.role == "admin":
        raise HTTPException(403, "Администратор не может совершать покупки")

    cart_item = db.query(models.Cart).filter(
        models.Cart.id == cart_item_id,
        models.Cart.user_id == user.id
    ).first()

    if not cart_item:
        raise HTTPException(404, "Товар не найден в корзине")

    product = db.query(models.Product).filter(
        models.Product.id == cart_item.product_id
    ).first()

    if not product:
        raise HTTPException(404, "Товар не найден")

    if quantity > product.stock:
        raise HTTPException(400, detail=f"Доступно только {product.stock} шт. товара '{product.name}'")

    if quantity <= 0:
        db.delete(cart_item)
        db.commit()
        return {"message": "Товар удалён из корзины", "deleted": True}

    cart_item.quantity = quantity
    db.commit()

    return {
        "id": cart_item.id,
        "product_id": product.id,
        "quantity": cart_item.quantity,
        "max_allowed": product.stock
    }