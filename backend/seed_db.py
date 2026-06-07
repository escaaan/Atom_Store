import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal, engine, Base
from app import models
import bcrypt
from datetime import datetime

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def seed_database():
    print("=" * 50)
    print("   ЗАПОЛНЕНИЕ БАЗЫ ДАННЫХ ATOM")
    print("=" * 50)
    print()

# Удаление и пересоздание таблиц
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # ========== ПОЛЬЗОВАТЕЛИ ==========
        print("Добавляем пользователей...")

        users = [
            {
                "email": "admin@atom.ru",
                "password_hash": hash_password("admin123"),
                "full_name": "Администратор",
                "phone": "+7 (999) 111-22-33",
                "address": "г. Москва, ул. Административная, д. 1",
                "role": "admin"
            },
            {
                "email": "manager@atom.ru",
                "password_hash": hash_password("manager123"),
                "full_name": "Менеджер",
                "phone": "+7 (999) 555-66-77",
                "address": "г. Москва, ул. Менеджерская, д. 5",
                "role": "manager"
            },
            {
                "email": "user@atom.ru",
                "password_hash": hash_password("user123"),
                "full_name": "Иван Петров",
                "phone": "+7 (999) 222-33-44",
                "address": "г. Санкт-Петербург, ул. Примерная, д. 10",
                "role": "user"
            },
            {
                "email": "alena@atom.ru",
                "password_hash": hash_password("alena123"),
                "full_name": "Алена Смирнова",
                "phone": "+7 (999) 333-44-55",
                "address": "г. Новосибирск, ул. Ленина, д. 25",
                "role": "user"
            },
            {
                "email": "dmitry@atom.ru",
                "password_hash": hash_password("dmitry123"),
                "full_name": "Дмитрий Иванов",
                "phone": "+7 (999) 444-55-66",
                "address": "г. Екатеринбург, ул. Малышева, д. 50",
                "role": "user"
            },
        ]

        for user_data in users:
            user = models.User(**user_data)
            db.add(user)
            print(f"  Добавлен пользователь: {user_data['email']}")

        db.commit()
        print()

        # ========== ТОВАРЫ ==========
        print("Добавляем товары...")

        products = [
            # ==================== СМАРТФОНЫ ====================
            {
                "name": "Apple iPhone 15 Pro Max",
                "brand": "Apple",
                "category": "Mobile Phones",
                "price": 119990,
                "discount": 10,
                "stock": 15,
                "description": """Флагманский смартфон Apple с титановым корпусом, процессором A17 Pro и портом USB-C.

Характеристики:
- Дисплей: 6.7 дюймов Super Retina XDR, 120 Гц ProMotion
- Процессор: A17 Pro (3 нм)
- Память: 8 ГБ ОЗУ, от 256 ГБ до 1 ТБ ПЗУ
- Камеры: основная 48 МП + 12 МП (ультраширокоугольная) + 12 МП (телефото с 5-кратным оптическим зумом)
- Аккумулятор: до 29 часов воспроизведения видео
- USB-C порт, Dynamic Island, Always-On Display
- Защита: Ceramic Shield, водозащита IP68

В комплекте: телефон, кабель USB-C, документация.""",
                "image_url": "/assets/images/thumb/iphone-15-pro-max.jpg"
            },
            {
                "name": "Samsung Galaxy S24 Ultra",
                "brand": "Samsung",
                "category": "Mobile Phones",
                "price": 134990,
                "discount": 15,
                "stock": 12,
                "description": """Флагман Samsung с искусственным интеллектом Galaxy AI и встроенным стилусом S Pen.

Характеристики:
- Дисплей: 6.8 дюймов Dynamic AMOLED 2X, 120 Гц, 2600 нит
- Процессор: Snapdragon 8 Gen 3
- Память: 12 ГБ ОЗУ, от 256 ГБ до 1 ТБ ПЗУ
- Камеры: основная 200 МП + 50 МП (телефото 5x) + 10 МП (телефото 3x) + 12 МП (ультраширокоугольная)
- Аккумулятор: 5000 мАч, быстрая зарядка 45 Вт
- Встроенный стилус S Pen, титановый корпус
- Функции Galaxy AI: перевод в реальном времени, генерация изображений

В комплекте: телефон, кабель USB-C, стилус S Pen.""",
                "image_url": "/assets/images/thumb/samsung-s24-ultra.jpg"
            },
            {
                "name": "Google Pixel 9 Pro XL",
                "brand": "Google",
                "category": "Mobile Phones",
                "price": 99990,
                "discount": 5,
                "stock": 8,
                "description": """Смартфон Google с лучшей камерой для фото и чистым Android.

Характеристики:
- Дисплей: 6.8 дюймов Super Actua OLED, 120 Гц, 3000 нит
- Процессор: Google Tensor G4
- Память: 16 ГБ ОЗУ, от 128 ГБ до 512 ГБ ПЗУ
- Камеры: основная 50 МП + 48 МП (ультраширокоугольная) + 48 МП (телефото 5x)
- Аккумулятор: 5060 мАч, быстрая зарядка 37 Вт
- 7 лет обновлений Android, функции AI (Gemini, Magic Editor)

В комплекте: телефон, кабель USB-C, переходник USB-A.""",
                "image_url": "/assets/images/thumb/google-pixel-9pro-xl.jpeg"
            },
            {
                "name": "Nothing Phone (2a)",
                "brand": "Nothing",
                "category": "Mobile Phones",
                "price": 39990,
                "discount": 0,
                "stock": 25,
                "description": """Смартфон с прозрачным дизайном и Glyph-подсветкой.

Характеристики:
- Дисплей: 6.7 дюймов AMOLED, 120 Гц
- Процессор: MediaTek Dimensity 7200 Pro
- Память: 8/12 ГБ ОЗУ, 128/256 ГБ ПЗУ
- Камеры: основная 50 МП + 50 МП (ультраширокоугольная)
- Аккумулятор: 5000 мАч, быстрая зарядка 45 Вт
- Nothing OS 2.5, Glyph-интерфейс

В комплекте: телефон, кабель USB-C, документация.""",
                "image_url": "/assets/images/thumb/nothing-2a.jpeg"
            },
            {
                "name": "OnePlus 12",
                "brand": "OnePlus",
                "category": "Mobile Phones",
                "price": 79990,
                "discount": 10,
                "stock": 20,
                "description": """Флагман OnePlus с быстрой зарядкой и камерой Hasselblad.

Характеристики:
- Дисплей: 6.82 дюймов 2K AMOLED, 120 Гц, 4500 нит
- Процессор: Snapdragon 8 Gen 3
- Память: 12/16 ГБ ОЗУ, от 256 ГБ до 1 ТБ ПЗУ
- Камеры: основная 50 МП + 64 МП (телефото 3x) + 48 МП (ультраширокоугольная)
- Аккумулятор: 5400 мАч, быстрая зарядка 100 Вт (беспроводная 50 Вт)
- ОС: OxygenOS 14 (Android 14)

В комплекте: телефон, кабель USB-C, зарядное устройство 100 Вт.""",
                "image_url": "/assets/images/thumb/oneplus-12.jpg"
            },
            {
                "name": "Xiaomi 14 Ultra",
                "brand": "Xiaomi",
                "category": "Mobile Phones",
                "price": 109990,
                "discount": 10,
                "stock": 10,
                "description": """Флагманский смартфон Xiaomi с профессиональной камерой Leica.

Характеристики:
- Дисплей: 6.73 дюймов AMOLED, 120 Гц, 3000 нит
- Процессор: Snapdragon 8 Gen 3
- Память: 16 ГБ ОЗУ, 512 ГБ ПЗУ
- Камеры: основная 50 МП + 50 МП (ультраширокоугольная) + 50 МП (телефото 3.2x) + 50 МП (перископ 5x)
- Аккумулятор: 5300 мАч, быстрая зарядка 90 Вт, беспроводная 80 Вт
- HyperOS, сертификация IP68

В комплекте: телефон, кабель USB-C, зарядное устройство 90 Вт, чехол.""",
                "image_url": "/assets/images/thumb/xiaomi-14-ultra.jpg"
            },
            {
                "name": "Honor Magic6 Pro",
                "brand": "Honor",
                "category": "Mobile Phones",
                "price": 89990,
                "discount": 5,
                "stock": 15,
                "description": """Флагман Honor с мощной камерой и ёмким аккумулятором.

Характеристики:
- Дисплей: 6.8 дюймов OLED, 120 Гц, 5000 нит
- Процессор: Snapdragon 8 Gen 3
- Память: 12/16 ГБ ОЗУ, 256/512 ГБ ПЗУ
- Камеры: основная 50 МП + 50 МП (ультраширокоугольная) + 180 МП (перископ 2.5x)
- Аккумулятор: 5600 мАч, быстрая зарядка 80 Вт, беспроводная 66 Вт
- MagicOS 8.0, сертификация IP68

В комплекте: телефон, кабель USB-C, зарядное устройство.""",
                "image_url": "/assets/images/thumb/honor-magic6-pro.jpg"
            },
            {
                "name": "Nothing Phone (1)",
                "brand": "Nothing",
                "category": "Mobile Phones",
                "price": 34990,
                "discount": 20,
                "stock": 15,
                "description": """Первый смартфон Nothing с прозрачным дизайном.

Характеристики:
- Дисплей: 6.55 дюймов OLED, 120 Гц
- Процессор: Snapdragon 778G+
- Память: 8/12 ГБ ОЗУ, 128/256 ГБ ПЗУ
- Камеры: основная 50 МП + 50 МП (ультраширокоугольная)
- Аккумулятор: 4500 мАч, быстрая зарядка 33 Вт, беспроводная 15 Вт
- Glyph-подсветка на задней панели

В комплекте: телефон, кабель USB-C, документация.""",
                "image_url": "/assets/images/thumb/nothing.png"
            },
            {
                "name": "OnePlus 11",
                "brand": "OnePlus",
                "category": "Mobile Phones",
                "price": 59990,
                "discount": 25,
                "stock": 10,
                "description": """Флагман OnePlus прошлого года с отличной камерой Hasselblad.

Характеристики:
- Дисплей: 6.7 дюймов AMOLED, 120 Гц
- Процессор: Snapdragon 8 Gen 2
- Память: 8/16 ГБ ОЗУ, 128/256 ГБ ПЗУ
- Камеры: основная 50 МП + 48 МП (ультраширокоугольная) + 32 МП (телефото 2x)
- Аккумулятор: 5000 мАч, быстрая зарядка 100 Вт
- ОС: OxygenOS 13 (Android 13)

В комплекте: телефон, кабель USB-C, зарядное устройство.""",
                "image_url": "/assets/images/thumb/oneplus.png"
            },
            {
                "name": "Nubia Z50 Ultra",
                "brand": "ZTE",
                "category": "Mobile Phones",
                "price": 69990,
                "discount": 15,
                "stock": 7,
                "description": """Безрамочный смартфон с подэкранной камерой.

Характеристики:
- Дисплей: 6.8 дюймов AMOLED, 120 Гц
- Процессор: Snapdragon 8 Gen 2
- Память: 12 ГБ ОЗУ, 256/512 ГБ ПЗУ
- Камеры: основная 64 МП + 50 МП (ультраширокоугольная) + 85 МП (телефото)
- Аккумулятор: 5000 мАч, быстрая зарядка 80 Вт
- Полностью безрамочный дизайн

В комплекте: телефон, кабель USB-C, зарядное устройство.""",
                "image_url": "/assets/images/thumb/nubia.png"
            },
            {
                "name": "ZTE Nubia Neo",
                "brand": "ZTE",
                "category": "Mobile Phones",
                "price": 29990,
                "discount": 0,
                "stock": 30,
                "description": """Доступный игровой смартфон с ярким дизайном.

Характеристики:
- Дисплей: 6.6 дюймов 120 Гц
- Процессор: Unisoc T820
- Память: 8 ГБ ОЗУ, 256 ГБ ПЗУ
- Камеры: основная 50 МП + 2 МП (макро)
- Аккумулятор: 4500 мАч
- Игровые триггеры на корпусе, агрессивный дизайн

В комплекте: телефон, кабель USB-C, зарядное устройство.""",
                "image_url": "/assets/images/thumb/zte-nubia-neo.jpeg"
            },

            # ==================== НОУТБУКИ ====================
            {
                "name": "MacBook Pro 16 M3 Max",
                "brand": "Apple",
                "category": "Computer & Laptops",
                "price": 349990,
                "discount": 5,
                "stock": 5,
                "description": """Мощнейший ноутбук Apple для профессионалов.

Характеристики:
- Дисплей: 16.2 дюймов Liquid Retina XDR, 120 Гц
- Процессор: Apple M3 Max (16-ядерный ЦП, 40-ядерный ГП)
- Память: 48 ГБ ОЗУ, 1 ТБ ПЗУ
- Порты: 3 Thunderbolt 4, HDMI, слот для SDXC, MagSafe 3
- Аккумулятор: до 22 часов работы
- ОС: macOS Sonoma

В комплекте: ноутбук, кабель MagSafe 3, зарядное устройство 140 Вт.""",
                "image_url": "/assets/images/thumb/mac.png"
            },
            {
                "name": "MacBook Air 15 M2",
                "brand": "Apple",
                "category": "Computer & Laptops",
                "price": 129990,
                "discount": 10,
                "stock": 12,
                "description": """Лёгкий и тонкий ноутбук с большим экраном.

Характеристики:
- Дисплей: 15.3 дюймов Liquid Retina, 500 нит
- Процессор: Apple M2 (8-ядерный ЦП, 10-ядерный ГП)
- Память: 8 ГБ ОЗУ, 256 ГБ ПЗУ
- Порты: 2 Thunderbolt, MagSafe 3
- Аккумулятор: до 18 часов работы
- Толщина 11,5 мм, вес 1,5 кг

В комплекте: ноутбук, кабель MagSafe 3, зарядное устройство 35 Вт.""",
                "image_url": "/assets/images/thumb/mac1.png"
            },
            {
                "name": "ASUS ROG Zephyrus G16",
                "brand": "ASUS",
                "category": "Computer & Laptops",
                "price": 189990,
                "discount": 10,
                "stock": 8,
                "description": """Игровой ноутбук с мощной видеокартой и высокочастотным дисплеем.

Характеристики:
- Дисплей: 16 дюймов OLED, 240 Гц, 0.2 мс
- Процессор: Intel Core i9-14900HX
- Видеокарта: NVIDIA GeForce RTX 4080 (12 ГБ)
- Память: 32 ГБ ОЗУ DDR5, 1 ТБ SSD
- Охлаждение: технология ROG Intelligent Cooling
- ОС: Windows 11 Pro

В комплекте: ноутбук, зарядное устройство 240 Вт, документация.""",
                "image_url": "/assets/images/thumb/asus-rog-g16.jpg"
            },
            {
                "name": "Lenovo ThinkPad X1 Carbon",
                "brand": "Lenovo",
                "category": "Computer & Laptops",
                "price": 159990,
                "discount": 5,
                "stock": 10,
                "description": """Бизнес-ноутбук премиум-класса из углеродного волокна.

Характеристики:
- Дисплей: 14 дюймов 2.8K OLED, 120 Гц
- Процессор: Intel Core Ultra 7 155H
- Память: 32 ГБ ОЗУ LPDDR5x, 1 ТБ SSD
- Вес: 1.08 кг
- Защита: военный стандарт MIL-STD-810H
- Сканер отпечатка пальца, ИК-камера

В комплекте: ноутбук, зарядное устройство 65 Вт, документация.""",
                "image_url": "/assets/images/thumb/thinkpad-x1.jpg"
            },
            {
                "name": "Dell XPS 15",
                "brand": "Dell",
                "category": "Computer & Laptops",
                "price": 149990,
                "discount": 5,
                "stock": 8,
                "description": """Мощный ультрабук с безрамочным дисплеем InfinityEdge.

Характеристики:
- Дисплей: 15.6 дюймов OLED 3.5K, 60 Гц
- Процессор: Intel Core i7-13700H
- Видеокарта: NVIDIA GeForce RTX 4060 (8 ГБ)
- Память: 16 ГБ ОЗУ DDR5, 512 ГБ SSD
- Вес: 1.86 кг
- ОС: Windows 11 Pro

В комплекте: ноутбук, зарядное устройство 130 Вт, документация.""",
                "image_url": "/assets/images/thumb/dell-xps-15.jpg"
            },

            # ==================== НАУШНИКИ И АУДИО ====================
            {
                "name": "Nothing Ear (2)",
                "brand": "Nothing",
                "category": "Speakers & Headphones",
                "price": 11990,
                "discount": 0,
                "stock": 40,
                "description": """TWS-наушники с активным шумоподавлением и прозрачным дизайном.

Характеристики:
- Активное шумоподавление до 40 дБ
- Настраиваемый эквалайзер через приложение
- До 36 часов работы с кейсом
- Bluetooth 5.3, кодек LHDC 5.0
- Индивидуальная настройка звука
- Защита от воды IP54

В комплекте: наушники, зарядный кейс, кабель USB-C, сменные амбушюры.""",
                "image_url": "/assets/images/thumb/nothing1.png"
            },
            {
                "name": "JBL Charge 5",
                "brand": "JBL",
                "category": "Speakers & Headphones",
                "price": 14990,
                "discount": 10,
                "stock": 25,
                "description": """Портативная колонка с мощным звуком и функцией power bank.

Характеристики:
- Мощность: 40 Вт
- Аккумулятор: до 20 часов работы
- Защита от воды и пыли IP67
- Функция power bank для зарядки устройств
- Bluetooth 5.1, JBL PartyBoost
- Встроенный эквалайзер через приложение

В комплекте: колонка, кабель USB-C, документация.""",
                "image_url": "/assets/images/thumb/jbl.png"
            },
            {
                "name": "Sony WH-1000XM5",
                "brand": "Sony",
                "category": "Speakers & Headphones",
                "price": 29990,
                "discount": 10,
                "stock": 20,
                "description": """Флагманские наушники с лучшим шумоподавлением на рынке.

Характеристики:
- Активное шумоподавление HD Noise Cancelling Processor QN1
- До 30 часов работы с ANC, до 40 часов без ANC
- Быстрая зарядка: 3 минуты = 3 часа
- Bluetooth 5.2, кодек LDAC
- Поддержка 360 Reality Audio
- Складная конструкция, мягкие амбушюры из синтетической кожи

В комплекте: наушники, кейс для переноски, кабель USB-C, авиаадаптер.""",
                "image_url": "/assets/images/thumb/sony-wh-1000xm5.jpg"
            },
            {
                "name": "Apple AirPods Pro 2",
                "brand": "Apple",
                "category": "Speakers & Headphones",
                "price": 24990,
                "discount": 5,
                "stock": 30,
                "description": """TWS-наушники Apple с адаптивным шумоподавлением и чипом H2.

Характеристики:
- Активное шумоподавление (в 2 раза лучше)
- Адаптивный режим прозрачности
- Чип Apple H2
- До 30 часов работы с кейсом
- Защита от воды и пота IP54
- Поиск наушников с дополненной реальностью

В комплекте: наушники, зарядный кейс (MagSafe), кабель USB-C, сменные амбушюры.""",
                "image_url": "/assets/images/thumb/airpods-pro-2.jpg"
            },

            # ==================== АКСЕССУАРЫ ====================
            {
                "name": "Nothing Ear (stick)",
                "brand": "Nothing",
                "category": "Accessories",
                "price": 8990,
                "discount": 0,
                "stock": 35,
                "description": """TWS-наушники с уникальным кейсом-стиком и открытым дизайном.

Характеристики:
- Открытый дизайн, отсутствие силиконовых амбушюров
- До 29 часов работы с кейсом
- Быстрая зарядка — 10 минут = 2 часа музыки
- Bluetooth 5.2
- Защита от пота и брызг IP54
- Полупрозрачный кейс в виде стика

В комплекте: наушники, кейс-стик, кабель USB-C.""",
                "image_url": "/assets/images/thumb/Nothing-Ear.png"
            },
            {
                "name": "Органайзер для кабелей",
                "brand": "ATOM",
                "category": "Accessories",
                "price": 1290,
                "discount": 0,
                "stock": 50,
                "description": """Силиконовый органайзер для удобного хранения и транспортировки кабелей.

Характеристики:
- Подходит для USB-C, Lightning, HDMI и других типов кабелей
- Компактный размер, не занимает много места
- Материал: качественный силикон
- Защищает кабели от перегибов и повреждений

В комплекте: органайзер.""",
                "image_url": "/assets/images/thumb/cable-organizer.jpg"
            },
            {
                "name": "Подставка для телефона",
                "brand": "ATOM",
                "category": "Accessories",
                "price": 990,
                "discount": 0,
                "stock": 100,
                "description": """Универсальная подставка для смартфонов и планшетов.

Характеристики:
- Регулируемый угол наклона
- Складная конструкция для удобства транспортировки
- Подходит для всех моделей телефонов
- Материал: алюминий + силиконовые накладки
- Устойчивое основание, не царапает поверхности

В комплекте: подставка.""",
                "image_url": "/assets/images/thumb/phone-stand.jpg"
            },
            {
                "name": "Спрей для чистки мониторов",
                "brand": "ATOM",
                "category": "Accessories",
                "price": 590,
                "discount": 0,
                "stock": 80,
                "description": """Профессиональное средство для безопасной очистки экранов.

Характеристики:
- Не содержит спирт и агрессивные вещества
- Удаляет отпечатки пальцев, пыль и загрязнения
- Безопасно для антибликовых покрытий
- Объём: 250 мл
- В комплекте микрофибра для бережной очистки

В комплекте: спрей, салфетка из микрофибры.""",
                "image_url": "/assets/images/thumb/screen-cleaner.jpg"
            },
            {
                "name": "Чехол для жёсткого диска",
                "brand": "ATOM",
                "category": "Accessories",
                "price": 790,
                "discount": 0,
                "stock": 60,
                "description": """Защитный чехол для переносного жёсткого диска.

Характеристики:
- Мягкие стенки амортизируют удары
- Внутренний карман для кабеля
- Подходит для дисков 2.5 дюйма
- Застёжка-молния для надежного закрытия
- Компактный и лёгкий

В комплекте: чехол.""",
                "image_url": "/assets/images/thumb/hdd-case.jpg"
            },
            {
                "name": "Usb-hub",
                "brand": "ATOM",
                "category": "Accessories",
                "price": 1990,
                "discount": 5,
                "stock": 45,
                "description": """Многофункциональный переходник для MacBook и других ноутбуков с USB-C.

Характеристики:
- Порты: HDMI 4K, USB 3.0, USB-C для зарядки, SD/microSD картридер
- Алюминиевый корпус для отвода тепла
- Поддерживает передачу данных до 5 Гбит/с
- Совместимость: MacBook, Windows, Chromebook
- Компактный дизайн, удобно брать с собой

В комплекте: переходник.""",
                "image_url": "/assets/images/thumb/usb-hub.jpg"
            },
            {
                "name": "Держатель для проводов",
                "brand": "ATOM",
                "category": "Accessories",
                "price": 390,
                "discount": 0,
                "stock": 120,
                "description": """Набор силиконовых держателей для организации проводов на рабочем столе.

Характеристики:
- Самоклеящаяся основа для фиксации
- Помогают аккуратно закрепить кабели
- Предотвращают спутывание проводов
- Можно крепить на стол, стену, монитор
- Многоразовое использование

В комплекте: 10 держателей.""",
                "image_url": "/assets/images/thumb/cable-holder.jpg"
            },

            # ==================== УМНЫЕ ЧАСЫ ====================
            {
                "name": "Apple Watch Series 9",
                "brand": "Apple",
                "category": "Smart Watches",
                "price": 39990,
                "discount": 5,
                "stock": 20,
                "description": """Умные часы Apple с новым чипом S9 и жестом двойного касания.

Характеристики:
- Чип Apple S9
- Дисплей: Always-On Retina LTPO OLED
- Функции: ЭКГ, мониторинг кислорода в крови, отслеживание сна
- Датчик температуры, трекер цикла
- GPS, 50 метров водозащита
- Время работы: до 18 часов

В комплекте: часы, ремешок, кабель MagSafe.""",
                "image_url": "/assets/images/thumb/apple-watch-9.jpg"
            },
            {
                "name": "Samsung Galaxy Watch 6",
                "brand": "Samsung",
                "category": "Smart Watches",
                "price": 27990,
                "discount": 10,
                "stock": 20,
                "description": """Умные часы Samsung с вращающимся безелем и расширенным мониторингом здоровья.

Характеристики:
- Дисплей: Super AMOLED, 40/44/47 мм
- Процессор: Exynos W930
- Функции: ЭКГ, мониторинг артериального давления, отслеживание сна
- GPS, 5 ATM водозащита
- Время работы: до 40 часов
- ОС: Wear OS 4 (One UI Watch 5)

В комплекте: часы, ремешок, беспроводная зарядка.""",
                "image_url": "/assets/images/thumb/galaxy-watch-6.jpg"
            },

            # ==================== ФОТО И ВИДЕО ====================
            {
                "name": "DJI Osmo Mobile 6",
                "brand": "DJI",
                "category": "Photo & Videography",
                "price": 9990,
                "discount": 5,
                "stock": 15,
                "description": """Смартфонный стабилизатор для плавной видеосъёмки.

Характеристики:
- Складная конструкция, вес 309 г
- Встроенный удлинитель
- Функции: активный трекинг 5.0, gesture control
- Аккумулятор: до 6.5 часов работы
- Подходит для большинства смартфонов
- Управление через приложение DJI Mimo

В комплекте: стабилизатор, магнитный держатель, кабель USB-C, чехол.""",
                "image_url": "/assets/images/thumb/dji-osmo-6.jpg"
            },
        ]

        for product_data in products:
            product = models.Product(**product_data)
            db.add(product)
            print(f"  Добавлен товар: {product_data['name']}")

        db.commit()
        print()

        # ========== ЗАКАЗЫ ==========
        print("Добавляем заказы...")

        users_map = {}
        all_users = db.query(models.User).all()
        for u in all_users:
            users_map[u.email] = u.id

        orders = [
            {
                "order_number": f"ORD-{datetime.now().strftime('%Y%m%d%H%M%S')}-001",
                "user_id": users_map.get("user@atom.ru", 2),
                "full_name": None,
                "phone": None,
                "email": None,
                "is_guest": False,
                "total_amount": 119990 + 500,
                "delivery_address": "г. Санкт-Петербург, ул. Примерная, д. 10",
                "delivery_cost": 500,
                "comment": "Позвонить перед доставкой, лучше после 18:00",
                "payment_method": "online",
                "status": "доставлен"
            },
            {
                "order_number": f"ORD-{datetime.now().strftime('%Y%m%d%H%M%S')}-002",
                "user_id": users_map.get("user@atom.ru", 2),
                "full_name": None,
                "phone": None,
                "email": None,
                "is_guest": False,
                "total_amount": 34990 + 500,
                "delivery_address": "г. Санкт-Петербург, ул. Примерная, д. 10",
                "delivery_cost": 500,
                "comment": "Доставить в выходной день",
                "payment_method": "cod",
                "status": "в обработке"
            },
            {
                "order_number": f"ORD-{datetime.now().strftime('%Y%m%d%H%M%S')}-003",
                "user_id": users_map.get("alena@atom.ru", 3),
                "full_name": None,
                "phone": None,
                "email": None,
                "is_guest": False,
                "total_amount": 79990,
                "delivery_address": "г. Новосибирск, ул. Ленина, д. 25",
                "delivery_cost": 0,
                "comment": "Оставьте у двери, позвоню когда заберу",
                "payment_method": "online",
                "status": "отправлен"
            },
            {
                "order_number": f"GUEST-{datetime.now().strftime('%Y%m%d%H%M%S')}-004",
                "user_id": None,
                "full_name": "Тестовый Гость",
                "phone": "79161234567",
                "email": "guest@example.com",
                "is_guest": True,
                "total_amount": 14990 + 500,
                "delivery_address": "г. Москва, ул. Гостевая, д. 1",
                "delivery_cost": 500,
                "comment": "Гостевой заказ для теста функционала",
                "payment_method": "online",
                "status": "ожидает"
            },
        ]

        for order_data in orders:
            order = models.Order(**order_data)
            db.add(order)
            print(f"  Добавлен заказ: {order_data['order_number']}")

        db.commit()
        print()

        # ========== КОРЗИНА ==========
        print("Добавляем примеры корзины...")

        products_map = {}
        all_products = db.query(models.Product).all()
        for p in all_products:
            products_map[p.name] = p.id

        cart_items = [
            {"user_id": users_map.get("user@atom.ru", 2), "product_id": products_map.get("Apple iPhone 15 Pro Max"), "quantity": 1},
            {"user_id": users_map.get("user@atom.ru", 2), "product_id": products_map.get("Nothing Ear (2)"), "quantity": 2},
            {"user_id": users_map.get("alena@atom.ru", 3), "product_id": products_map.get("Google Pixel 9 Pro XL"), "quantity": 1},
        ]

        for item in cart_items:
            if item["product_id"]:
                cart = models.Cart(**item)
                db.add(cart)
                print(f"  Добавлен в корзину: user_id={item['user_id']}")

        db.commit()

        print()
        print("=" * 50)
        print("БАЗА ЗАПОЛНЕНА!")
        print("=" * 50)
        print()
        print("Тестовые данные для входа:")
        print("  Администратор: admin@atom.ru / admin123")
        print("  Менеджер: manager@atom.ru / manager123")
        print("  Пользователь: user@atom.ru / user123")
        print("  Пользователь: alena@atom.ru / alena123")
        print("  Пользователь: dmitry@atom.ru / dmitry123")
        print()
        print(f"Всего товаров: {len(products)}")
        print(f"Всего пользователей: {len(users)}")
        print(f"Всего заказов: {len(orders)} (включая 1 гостевой)")

    except Exception as e:
        print(f"Ошибка: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()