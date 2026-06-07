from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from jose import jwt, JWTError
from ..database import get_db
from .. import models
from pydantic import BaseModel
from typing import Optional, List
from ..utils.tools import SECRET_KEY, ALGORITHM, clean_phone, check_name
from ..utils.logger import log_admin_action

router = APIRouter()

class ProductCreate(BaseModel):
    name: str
    brand: str
    category: str
    price: float
    discount: int = 0
    stock: int = 0
    description: Optional[str] = None
    image_url: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    discount: Optional[int] = None
    stock: Optional[int] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None

def check_admin_access(token: str, db: Session, required_role: str = "admin"):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub"))
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            return None
        if required_role == "staff":
            if user.role in ["admin", "manager"]:
                return user
        elif required_role == "admin":
            if user.role == "admin":
                return user
        return None
    except JWTError:
        return None

def is_last_admin(db: Session, exclude_user_id: int = None) -> bool:
    query = db.query(models.User).filter(models.User.role == "admin")
    if exclude_user_id:
        query = query.filter(models.User.id != exclude_user_id)
    admin_count = query.count()
    return admin_count == 0

@router.get("/stats")
def get_admin_stats(token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    total_orders = db.query(models.Order).count()
    total_users = db.query(models.User).count()
    total_products = db.query(models.Product).filter(models.Product.is_active == True).count()
    total_revenue = db.query(func.sum(models.Order.total_amount)).scalar() or 0
    pending_orders = db.query(models.Order).filter(models.Order.status == "ожидает").count()
    completed_orders = db.query(models.Order).filter(models.Order.status == "доставлен").count()
    return {
        "total_orders": total_orders,
        "total_users": total_users,
        "total_products": total_products,
        "total_revenue": float(total_revenue),
        "pending_orders": pending_orders,
        "completed_orders": completed_orders
    }

@router.get("/orders")
def get_all_orders(token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    orders = db.query(models.Order).order_by(models.Order.created_at.desc()).all()
    result = []
    for order in orders:
        items = db.query(models.OrderItem).filter(models.OrderItem.order_id == order.id).all()
        result.append({
            "id": order.id,
            "order_number": order.order_number,
            "user_id": order.user_id,
            "total_amount": order.total_amount,
            "status": order.status,
            "created_at": order.created_at.isoformat() if order.created_at else None,
            "delivery_address": order.delivery_address,
            "payment_method": order.payment_method,
            "delivery_cost": order.delivery_cost,
            "full_name": order.full_name,
            "phone": order.phone,
            "email": order.email,
            "is_guest": order.is_guest,
            "comment": order.comment,
            "items": [
                {
                    "name": item.product_name,
                    "quantity": item.quantity,
                    "price": item.price_at_time
                } for item in items
            ]
        })
    return result

@router.put("/orders/{order_id}/status")
def update_order_status(order_id: int, status: str, token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(404, "Заказ не найден")
    old_status = order.status
    order.status = status
    db.commit()
    log_admin_action(
        admin_email=user.email,
        action="ИЗМЕНЕНИЕ СТАТУСА ЗАКАЗА",
        details=f"order_id={order_id}, {old_status} --> {status}"
    )
    return {"message": "Статус обновлён", "status": status}

@router.get("/products")
def get_all_products_admin(token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    products = db.query(models.Product).all()
    return [{
        "id": p.id,
        "name": p.name,
        "brand": p.brand,
        "category": p.category,
        "price": p.price,
        "discount": p.discount,
        "stock": p.stock,
        "current_price": p.price * (1 - p.discount / 100),
        "description": p.description,
        "image_url": p.image_url,
        "is_active": p.is_active
    } for p in products]

@router.post("/products")
def create_product(product: ProductCreate, token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    if product.price <= 0:
        raise HTTPException(400, "Цена должна быть больше 0")
    if product.discount < 0:
        raise HTTPException(400, "Скидка не может быть отрицательной")
    if product.discount > 100:
        raise HTTPException(400, "Скидка не может быть больше 100%")
    if product.stock < 0:
        raise HTTPException(400, "Количество на складе не может быть отрицательным")
    if not product.name or len(product.name.strip()) < 2:
        raise HTTPException(400, "Название товара должно содержать минимум 2 символа")
    new_product = models.Product(
        name=product.name,
        brand=product.brand,
        category=product.category,
        price=product.price,
        discount=product.discount,
        stock=product.stock,
        description=product.description,
        image_url=product.image_url
    )
    db.add(new_product)
    db.commit()
    db.refresh(new_product)
    log_admin_action(
        admin_email=user.email,
        action="СОЗДАНИЕ ТОВАРА",
        details=f"id={new_product.id}, name={product.name}, price={product.price}"
    )
    return {"message": "Товар создан", "product_id": new_product.id}

@router.put("/products/{product_id}")
def update_product(product_id: int, product: ProductUpdate, token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    db_product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not db_product:
        raise HTTPException(404, "Товар не найден")
    if product.price is not None and product.price <= 0:
        raise HTTPException(400, "Цена должна быть больше 0")
    if product.discount is not None:
        if product.discount < 0:
            raise HTTPException(400, "Скидка не может быть отрицательной")
        if product.discount > 100:
            raise HTTPException(400, "Скидка не может быть больше 100%")
    if product.stock is not None and product.stock < 0:
        raise HTTPException(400, "Количество на складе не может быть отрицательным")
    if product.name is not None and len(product.name.strip()) < 2:
        raise HTTPException(400, "Название товара должно содержать минимум 2 символа")
    changes = {}
    for key, value in product.dict(exclude_unset=True).items():
        if hasattr(db_product, key) and getattr(db_product, key) != value:
            changes[key] = value
        setattr(db_product, key, value)
    db.commit()
    if changes:
        log_admin_action(
            admin_email=user.email,
            action="ОБНОВЛЕНИЕ ТОВАРА",
            details=f"id={product_id}, name={db_product.name}, changes={changes}"
        )
    return {"message": "Товар обновлён"}

@router.delete("/products/{product_id}")
def delete_product(product_id: int, token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    db_product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not db_product:
        raise HTTPException(404, "Товар не найден")
    log_admin_action(
        admin_email=user.email,
        action="УДАЛЕНИЕ ТОВАРА",
        details=f"id={product_id}, name={db_product.name}"
    )
    db.delete(db_product)
    db.commit()
    return {"message": "Товар удалён"}

@router.get("/users")
def get_all_users(token: str, db: Session = Depends(get_db)):
    user = check_admin_access(token, db, "staff")
    if not user:
        raise HTTPException(403, "Доступ запрещён")
    users = db.query(models.User).all()
    return [{
        "id": u.id,
        "email": u.email,
        "full_name": u.full_name,
        "phone": u.phone,
        "address": u.address,
        "role": u.role,
        "created_at": u.created_at.isoformat() if u.created_at else None
    } for u in users]

@router.put("/users/{user_id}")
def update_user(
        user_id: int,
        user_data: UserUpdate,
        token: str,
        db: Session = Depends(get_db)
):
    current_user = check_admin_access(token, db, "staff")
    if not current_user:
        raise HTTPException(403, "Доступ запрещён")
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(404, "Пользователь не найден")
    if target_user.id == current_user.id:
        raise HTTPException(403, "Нельзя редактировать себя через админ-панель")
    if current_user.role == "manager":
        if target_user.role != "user":
            raise HTTPException(403, "Менеджер может редактировать только обычных пользователей")
    if current_user.role == "admin" and target_user.role == "admin":
        if is_last_admin(db, exclude_user_id=user_id):
            raise HTTPException(403, "Нельзя редактировать последнего администратора")
    changes = {}

    if user_data.full_name is not None:
        try:
            cleaned_name = check_name(user_data.full_name)
            if target_user.full_name != cleaned_name:
                changes["full_name"] = cleaned_name
            target_user.full_name = cleaned_name
        except ValueError as e:
            raise HTTPException(400, str(e))

    if user_data.phone is not None:
        if user_data.phone:
            try:
                cleaned_phone = clean_phone(user_data.phone)
                if target_user.phone != cleaned_phone:
                    changes["phone"] = cleaned_phone
                target_user.phone = cleaned_phone
            except ValueError as e:
                raise HTTPException(400, str(e))
        else:
            if target_user.phone is not None:
                changes["phone"] = None
            target_user.phone = None

    if user_data.address is not None:
        new_address = user_data.address.strip() if user_data.address else None
        if target_user.address != new_address:
            changes["address"] = new_address
        target_user.address = new_address

    db.commit()
    db.refresh(target_user)
    if changes:
        log_admin_action(
            admin_email=current_user.email,
            action="ОБНОВЛЕНИЕ ПОЛЬЗОВАТЕЛЯ",
            details=f"user_id={user_id}, email={target_user.email}, changes={changes}"
        )
    return {
        "id": target_user.id,
        "email": target_user.email,
        "full_name": target_user.full_name,
        "phone": target_user.phone,
        "address": target_user.address,
        "role": target_user.role,
        "created_at": target_user.created_at.isoformat() if target_user.created_at else None
    }

@router.put("/users/{user_id}/role")
def update_user_role(user_id: int, role: str, token: str, db: Session = Depends(get_db)):
    admin = check_admin_access(token, db, "admin")
    if not admin:
        raise HTTPException(403, "Доступ запрещён. Только для администратора.")
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(404, "Пользователь не найден")
    if target_user.id == admin.id:
        raise HTTPException(403, "Нельзя изменить свою собственную роль")
    if target_user.role == "admin" and role != "admin":
        remaining_admins = db.query(models.User).filter(
            models.User.role == "admin",
            models.User.id != user_id
        ).count()
        if remaining_admins == 0:
            raise HTTPException(403, "Нельзя понизить последнего администратора")
    old_role = target_user.role
    target_user.role = role
    db.commit()
    log_admin_action(
        admin_email=admin.email,
        action="ИЗМЕНЕНИЕ РОЛИ ПОЛЬЗОВАТЕЛЯ",
        details=f"user_id={user_id}, email={target_user.email}, {old_role} --> новая роль {role}"
    )
    return {"message": "Роль обновлена", "role": role}

@router.delete("/users/{user_id}")
def delete_user(user_id: int, token: str, db: Session = Depends(get_db)):
    current_user = check_admin_access(token, db, "staff")
    if not current_user:
        raise HTTPException(403, "Доступ запрещён")
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(404, "Пользователь не найден")
    if target_user.id == current_user.id:
        raise HTTPException(403, "Нельзя удалить самого себя")
    if current_user.role == "manager":
        if target_user.role != "user":
            raise HTTPException(403, "Менеджер может удалять только обычных пользователей")
    if current_user.role == "admin" and target_user.role == "admin":
        remaining_admins = db.query(models.User).filter(
            models.User.role == "admin",
            models.User.id != user_id
        ).count()
        if remaining_admins == 0:
            raise HTTPException(403, "Нельзя удалить последнего администратора")
    log_admin_action(
        admin_email=current_user.email,
        action="УДАЛЕНИЕ ПОЛЬЗОВАТЕЛЯ",
        details=f"user_id={user_id}, email={target_user.email}, role={target_user.role}"
    )
    db.delete(target_user)
    db.commit()
    return {"message": "Пользователь удалён"}

@router.get("/payment-settings")
def get_payment_settings(token: str, db: Session = Depends(get_db)):
    admin = check_admin_access(token, db, "admin")
    if not admin:
        raise HTTPException(403, "Доступ запрещён. Только для администратора.")
    settings = db.query(models.PaymentSettings).all()
    if not settings:
        default_settings = [
            models.PaymentSettings(method_key="online", is_enabled=False),
            models.PaymentSettings(method_key="cod", is_enabled=True),
        ]
        for s in default_settings:
            db.add(s)
        db.commit()
        settings = default_settings
    return {s.method_key: s.is_enabled for s in settings}

@router.put("/payment-settings/{method_key}")
def update_payment_settings(method_key: str, is_enabled: bool, token: str, db: Session = Depends(get_db)):
    admin = check_admin_access(token, db, "admin")
    if not admin:
        raise HTTPException(403, "Доступ запрещён. Только для администратора.")
    setting = db.query(models.PaymentSettings).filter(models.PaymentSettings.method_key == method_key).first()
    if not setting:
        setting = models.PaymentSettings(method_key=method_key, is_enabled=is_enabled)
        db.add(setting)
    else:
        setting.is_enabled = is_enabled
    db.commit()
    log_admin_action(
        admin_email=admin.email,
        action="ИЗМЕНЕНИЕ НАСТРОЕК ОПЛАТЫ",
        details=f"{method_key} --> {'включён' if is_enabled else 'отключён'}"
    )
    return {"message": f"Способ оплаты {method_key} {'включён' if is_enabled else 'отключён'}"}