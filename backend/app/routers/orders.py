from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from pydantic import BaseModel
from typing import List, Optional
from ..database import get_db
from .. import models
from ..utils.tools import get_current_user

router = APIRouter()

class GuestOrderItem(BaseModel):
    product_id: int
    name: str
    quantity: int
    price: float

class GuestOrderCreate(BaseModel):
    full_name: str
    phone: str
    email: str
    delivery_address: str
    comment: Optional[str] = ""
    payment_method: str = "online"
    delivery_cost: float = 500
    total_amount: float
    items: List[GuestOrderItem]

@router.get("/available-payment-methods")
def get_available_payment_methods(db: Session = Depends(get_db)):
    settings = db.query(models.PaymentSettings).all()
    if not settings:
        return {"online": False, "cod": True}
    return {s.method_key: s.is_enabled for s in settings}

@router.get("/")
def get_user_orders(token: str, db: Session = Depends(get_db)):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    orders = db.query(models.Order).filter(models.Order.user_id == user.id).order_by(models.Order.created_at.desc()).all()

    result = []
    for order in orders:
        items = db.query(models.OrderItem).filter(models.OrderItem.order_id == order.id).all()
        result.append({
            "id": order.id,
            "order_number": order.order_number,
            "total_amount": order.total_amount,
            "status": order.status,
            "created_at": order.created_at.isoformat() if order.created_at else None,
            "delivery_address": order.delivery_address,
            "payment_method": order.payment_method,
            "delivery_cost": order.delivery_cost,
            "comment": order.comment,
            "full_name": order.full_name,
            "phone": order.phone,
            "email": order.email,
            "items": [{"name": item.product_name, "quantity": item.quantity, "price": item.price_at_time} for item in items]
        })
    return result

@router.post("/buy-now")
def buy_now(
        product_id: int,
        quantity: int = 1,
        full_name: str = None,
        phone: str = None,
        email: str = None,
        delivery_address: str = None,
        delivery_cost: float = 500,
        comment: str = None,
        payment_method: str = "online",
        token: str = None,
        db: Session = Depends(get_db)
):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(404, "Товар не найден")

    if product.stock < quantity:
        raise HTTPException(400, f"Товара '{product.name}' недостаточно на складе. Доступно: {product.stock}")

    price = product.price * (1 - product.discount / 100)
    total = price * quantity + delivery_cost
    today = datetime.now().strftime('%Y%d%m')

    final_full_name = full_name if full_name else user.full_name
    final_phone = phone if phone else user.phone
    final_email = email if email else user.email

    new_order = models.Order(
        order_number="",
        user_id=user.id,
        full_name=final_full_name,
        phone=final_phone,
        email=final_email,
        is_guest=False,
        total_amount=total,
        delivery_address=delivery_address,
        delivery_cost=delivery_cost,
        comment=comment,
        payment_method=payment_method,
        status="ожидает"
    )
    db.add(new_order)
    db.flush()

    new_order.order_number = f"ORD-{today}-{new_order.id:06d}"

    db.add(models.OrderItem(
        order_id=new_order.id,
        product_id=product.id,
        product_name=product.name,
        quantity=quantity,
        price_at_time=price
    ))

    product.stock -= quantity
    db.commit()

    return {"message": "Заказ создан", "order_number": new_order.order_number}

@router.post("/create")
def create_order(
        delivery_address: str,
        full_name: str = None,
        phone: str = None,
        email: str = None,
        delivery_cost: float = 0,
        comment: str = None,
        payment_method: str = "online",
        token: str = None,
        db: Session = Depends(get_db)
):
    user = get_current_user(token, db)
    if not user:
        raise HTTPException(401, "Не авторизован")

    cart_items = db.query(models.Cart).filter(models.Cart.user_id == user.id).all()
    if not cart_items:
        raise HTTPException(400, "Корзина пуста")

    total = delivery_cost
    order_items_data = []
    for item in cart_items:
        product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
        if product:
            if product.stock < item.quantity:
                raise HTTPException(400, f"Товара '{product.name}' недостаточно на складе. Доступно: {product.stock}")

            price = product.price * (1 - product.discount / 100)
            total += price * item.quantity
            order_items_data.append({
                "product_id": product.id,
                "product_name": product.name,
                "quantity": item.quantity,
                "price_at_time": price
            })

    today = datetime.now().strftime('%Y%d%m')

    final_full_name = full_name if full_name else user.full_name
    final_phone = phone if phone else user.phone
    final_email = email if email else user.email

    new_order = models.Order(
        order_number="",
        user_id=user.id,
        full_name=final_full_name,
        phone=final_phone,
        email=final_email,
        is_guest=False,
        total_amount=total,
        delivery_address=delivery_address,
        delivery_cost=delivery_cost,
        comment=comment,
        payment_method=payment_method
    )
    db.add(new_order)
    db.flush()

    new_order.order_number = f"ORD-{today}-{new_order.id:06d}"

    for item in order_items_data:
        db.add(models.OrderItem(order_id=new_order.id, **item))
        product = db.query(models.Product).filter(models.Product.id == item["product_id"]).first()
        if product:
            product.stock -= item["quantity"]

    db.query(models.Cart).filter(models.Cart.user_id == user.id).delete()
    db.commit()
    return {"message": "Заказ создан", "order_number": new_order.order_number}

@router.post("/guest")
def create_guest_order(order: GuestOrderCreate, db: Session = Depends(get_db)):
    today = datetime.now().strftime('%Y%d%m')

    new_order = models.Order(
        order_number="",
        user_id=None,
        full_name=order.full_name,
        phone=order.phone,
        email=order.email,
        is_guest=True,
        total_amount=order.total_amount,
        delivery_address=order.delivery_address,
        delivery_cost=order.delivery_cost,
        comment=order.comment,
        payment_method=order.payment_method,
        status="ожидает"
    )
    db.add(new_order)
    db.flush()

    new_order.order_number = f"GUEST-{today}-{new_order.id:06d}"

    for item in order.items:
        db.add(models.OrderItem(
            order_id=new_order.id,
            product_id=item.product_id,
            product_name=item.name,
            quantity=item.quantity,
            price_at_time=item.price
        ))

        product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
        if product:
            product.stock -= item.quantity

    db.commit()
    return {"message": "Заказ оформлен", "order_number": new_order.order_number}

# Генерация PDF чека — проблемы со шрифтами ( при запуске квадритики вместо символов), работает через раз
from fastapi.responses import Response
import io
from datetime import timedelta
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import os

class CustomDocTemplate(SimpleDocTemplate):
    def __init__(self, filename, order_number, **kwargs):
        super().__init__(filename, **kwargs)
        self.order_number = order_number

    def afterFlowable(self, flowable):
        if hasattr(self, 'canvas') and self.canvas:
            self.canvas.setTitle(f"ЧЕК {self.order_number}")
            self.canvas.setAuthor("АТОМ")
            self.canvas.setSubject("Электронный чек")
            self.canvas.setKeywords("чек, атом, покупка")

def register_russian_font():
    possible_fonts = [
        "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/Arial.ttf",
    ]
    for font_path in possible_fonts:
        if os.path.exists(font_path):
            try:
                pdfmetrics.registerFont(TTFont('RussianFont', font_path))
                print(f"Шрифт: {font_path}")
                return 'RussianFont'
            except Exception as e:
                print(f"Шрифт {font_path} не загрузился: {e}")
                continue
    print("Русский шрифт не найден, будет Helvetica")
    return 'Helvetica'

FONT_NAME = register_russian_font()

def get_status_text_ru(status):
    status_map = {'ожидает': 'Ожидает обработки', 'в обработке': 'В обработке',
                  'отправлен': 'Отправлен', 'доставлен': 'Доставлен', 'отменён': 'Отменён',
                  'pending': 'Ожидает обработки', 'processing': 'В обработке',
                  'shipped': 'Отправлен', 'delivered': 'Доставлен', 'cancelled': 'Отменён'}
    return status_map.get(status, status)

def format_price_rub(amount):
    return f"{int(amount):,} ₽".replace(',', ' ')

def format_phone_for_pdf(phone):
    if not phone:
        return '—'
    digits = ''.join(filter(str.isdigit, str(phone)))
    if len(digits) != 11:
        return phone
    return f"+7 ({digits[1:4]}) {digits[4:7]}-{digits[7:9]}-{digits[9:11]}"

@router.get("/receipt/{order_number}")
def generate_receipt(order_number: str, token: str = None, db: Session = Depends(get_db)):
    order = db.query(models.Order).filter(models.Order.order_number == order_number).first()
    if not order:
        raise HTTPException(404, "Заказ не найден")

    user = None
    if token:
        user = get_current_user(token, db)

    if token and user:
        if user.role not in ['admin', 'manager'] and order.user_id != user.id:
            raise HTTPException(403, "Нет доступа к этому чеку")
    elif not token and not order.is_guest:
        raise HTTPException(401, "Требуется авторизация")

    items = db.query(models.OrderItem).filter(models.OrderItem.order_id == order.id).all()
    buffer = io.BytesIO()
    doc = CustomDocTemplate(buffer, order_number=order_number, pagesize=A4,
                            rightMargin=15*mm, leftMargin=15*mm, topMargin=20*mm, bottomMargin=20*mm)

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle('TitleStyle', parent=styles['Normal'], fontName=FONT_NAME, fontSize=16,
                                 textColor=colors.black, alignment=0, spaceAfter=20, fontWeight='bold')
    header_style = ParagraphStyle('HeaderStyle', parent=styles['Normal'], fontName=FONT_NAME, fontSize=12,
                                  textColor=colors.black, spaceAfter=10, spaceBefore=10, fontWeight='bold')
    normal_style = ParagraphStyle('NormalStyle', parent=styles['Normal'], fontName=FONT_NAME, fontSize=10,
                                  textColor=colors.black, spaceAfter=4, alignment=0)
    line_style = ParagraphStyle('LineStyle', parent=styles['Normal'], fontName=FONT_NAME, fontSize=8,
                                textColor=colors.black, alignment=0)

    story = []
    story.append(Paragraph("АТОМ — КАССОВЫЙ ЧЕК", title_style))
    story.extend([Spacer(1, 5), Paragraph("-" * 60, line_style), Spacer(1, 5)])
    story.append(Paragraph(f"<b>Чек №:</b> {order.order_number}", normal_style))

    created_date = (order.created_at + timedelta(hours=3)).strftime('%d.%m.%Y %H:%M') if order.created_at else '—'
    story.append(Paragraph(f"<b>Дата:</b> {created_date}", normal_style))
    story.append(Paragraph(f"<b>Статус:</b> {get_status_text_ru(order.status)}", normal_style))
    story.extend([Spacer(1, 8), Paragraph("-" * 60, line_style), Spacer(1, 5)])
    story.append(Paragraph("ИНФОРМАЦИЯ О ПОКУПАТЕЛЕ", header_style))
    story.append(Paragraph(f"<b>Получатель:</b> {order.full_name or '—'}", normal_style))
    story.append(Paragraph(f"<b>Телефон:</b> {format_phone_for_pdf(order.phone)}", normal_style))
    story.append(Paragraph(f"<b>Email:</b> {order.email or '—'}", normal_style))
    story.append(Paragraph(f"<b>Адрес доставки:</b> {order.delivery_address or '—'}", normal_style))
    story.extend([Spacer(1, 8), Paragraph("-" * 60, line_style), Spacer(1, 5)])
    story.append(Paragraph("ТОВАРЫ", header_style))

    table_data = [["№", "Наименование", "Кол-во", "Цена", "Сумма"]]
    for idx, item in enumerate(items, 1):
        name = item.product_name if len(item.product_name) <= 35 else item.product_name[:32] + "..."
        table_data.append([str(idx), name, str(item.quantity),
                           format_price_rub(item.price_at_time),
                           format_price_rub(item.price_at_time * item.quantity)])
    table_data.append(["", "", "", "Итого:", format_price_rub(order.total_amount)])

    table = Table(table_data, colWidths=[25, 200, 45, 75, 75])
    table.hAlign = 'CENTER'
    table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), FONT_NAME), ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BACKGROUND', (0, 0), (-1, 0), colors.lightgrey), ('FONTWEIGHT', (0, 0), (-1, 0), 'BOLD'),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'), ('ALIGN', (0, 1), (-1, -2), 'CENTER'),
        ('ALIGN', (1, 1), (1, -2), 'LEFT'), ('ALIGN', (3, -1), (4, -1), 'RIGHT'),
        ('FONTWEIGHT', (3, -1), (4, -1), 'BOLD'), ('BACKGROUND', (3, -1), (4, -1), colors.lightgrey),
        ('GRID', (0, 0), (-1, -2), 0.5, colors.black), ('BOX', (0, -1), (-1, -1), 0.5, colors.black),
        ('SPAN', (0, -1), (2, -1))
    ]))
    story.append(table)
    story.extend([Spacer(1, 10), Paragraph("-" * 60, line_style), Spacer(1, 5)])
    story.append(Paragraph("ОПЛАТА И ДОСТАВКА", header_style))
    payment_text = 'Онлайн картой' if order.payment_method == 'online' else 'Наличными при получении'
    story.append(Paragraph(f"<b>Способ оплаты:</b> {payment_text}", normal_style))
    story.append(Paragraph(f"<b>Стоимость доставки:</b> {format_price_rub(order.delivery_cost)}", normal_style))

    if order.comment:
        story.extend([Paragraph("КОММЕНТАРИЙ", header_style), Paragraph(order.comment, normal_style), Spacer(1, 10)])

    story.extend([Paragraph("-" * 60, line_style), Spacer(1, 5)])
    footer_style = ParagraphStyle('FooterStyle', parent=styles['Normal'], fontName=FONT_NAME, fontSize=9, textColor=colors.black, alignment=0)
    story.extend([Paragraph("Спасибо за покупку!", footer_style), Paragraph("© 2026 АТОМ", footer_style)])

    doc.build(story)
    buffer.seek(0)

    return Response(content=buffer.getvalue(), media_type="application/pdf",
                    headers={"Content-Disposition": f"inline; filename=cheque_{order.order_number}.pdf",
                             "X-Content-Type-Options": "nosniff"})