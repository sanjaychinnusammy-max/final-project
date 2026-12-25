from sqlalchemy.orm import Session
from app.config import settings
from app.models import Category, Owner, ShopSettings
from app.security import hash_password

DEFAULT_CATEGORIES = [
    {
        "slug": "sarees",
        "name": "Sarees",
        "name_ta": "சேலைகள்",
        "group_type": "collection",
        "description": "Handpicked silk, cotton, and designer sarees.",
        "display_order": 1,
    },
    {
        "slug": "chudidhars",
        "name": "Chudidhars",
        "name_ta": "சுடிதார்",
        "group_type": "collection",
        "description": "Elegant daily wear and festive chudidhar sets.",
        "display_order": 2,
    },
    {
        "slug": "nighties",
        "name": "Nighties",
        "name_ta": "நைட்டிகள்",
        "group_type": "collection",
        "description": "Comfortable cotton and designer nighties.",
        "display_order": 3,
    },
    {
        "slug": "normal-blouse",
        "name": "Normal Blouse",
        "name_ta": "சாதாரண பிளவுஸ்",
        "group_type": "blouse",
        "description": "Classic, well-fitted everyday blouse stitching.",
        "display_order": 4,
    },
    {
        "slug": "embroidering-blouse",
        "name": "Embroidering Blouse",
        "name_ta": "எம்பிராய்டரி பிளவுஸ்",
        "group_type": "blouse",
        "description": "Intricate aari, zardosi, and custom embroidery designs.",
        "display_order": 5,
    },
    {
        "slug": "marriage-blouse",
        "name": "Marriage Blouse",
        "name_ta": "திருமண பிளவுஸ்",
        "group_type": "blouse",
        "description": "Grand bridal and muhurtham designer blouses.",
        "display_order": 6,
    },
]


def seed_initial_data(db: Session) -> None:
    # 1. Seed Owner if none exists
    existing_owner = db.query(Owner).first()
    if not existing_owner:
        owner = Owner(
            name=settings.OWNER_NAME,
            email=settings.OWNER_EMAIL,
            password_hash=hash_password(settings.OWNER_PASSWORD),
            role="owner",
            is_active=True,
        )
        db.add(owner)

    # 2. Seed 6 fixed categories
    for cat_data in DEFAULT_CATEGORIES:
        cat = db.query(Category).filter(Category.slug == cat_data["slug"]).first()
        if not cat:
            db.add(Category(**cat_data))

    # 3. Seed Shop Settings if none exists
    shop = db.query(ShopSettings).first()
    if not shop:
        db.add(
            ShopSettings(
                shop_name="SANJAY AND PRIYA'S BOUTIQUE AND DESIGNING",
                whatsapp_number="",
                call_number="",
                location_url="",
                shop_address="",
            )
        )

    db.commit()
