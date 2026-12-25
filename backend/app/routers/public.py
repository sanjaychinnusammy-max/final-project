from datetime import datetime, timezone
from decimal import Decimal
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    Bill,
    Category,
    Customer,
    DeliveryDetail,
    Measurement,
    MeasurementVideo,
    Order,
    OrderItem,
    OrderStatusHistory,
    Payment,
    PaymentQRCode,
    Product,
    ShopSettings,
)
from app.schemas import (
    CategoryOut,
    OrderCreateInput,
    OrderOut,
    PaymentQROut,
    ProductOut,
    PublicOrderLookupOut,
    ShopSettingsOut,
    VideoOut,
)
from app.services.notifications import create_dashboard_notification, send_owner_email_notification
from app.services.pdf_bill import generate_order_bill_pdf

router = APIRouter(prefix="/api/public", tags=["Public Customer API"])


def _normalize_phone(phone: str) -> str:
    return "".join(ch for ch in phone if ch.isdigit())


def _serialize_product(product: Product) -> ProductOut:
    return ProductOut(
        id=product.id,
        category_id=product.category_id,
        category_slug=product.category.slug if product.category else None,
        category_name=product.category.name if product.category else None,
        name=product.name,
        description=product.description,
        price=product.price,
        is_published=product.is_published,
        customizable=product.customizable,
        images=product.images,
        created_at=product.created_at,
    )


@router.get("/categories", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.display_order.asc()).all()


@router.get("/products", response_model=List[ProductOut])
def list_published_products(
    category_slug: Optional[str] = Query(default=None),
    group_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Product)
        .join(Category)
        .options(joinedload(Product.images), joinedload(Product.category))
        .filter(Product.is_published == True)
    )
    if category_slug:
        query = query.filter(Category.slug == category_slug)
    if group_type:
        query = query.filter(Category.group_type == group_type)

    products = query.order_by(Product.created_at.desc()).all()
    return [_serialize_product(p) for p in products]


@router.get("/video", response_model=Optional[VideoOut])
def get_published_video(db: Session = Depends(get_db)):
    return (
        db.query(MeasurementVideo)
        .filter(MeasurementVideo.is_published == True)
        .order_by(MeasurementVideo.updated_at.desc())
        .first()
    )


@router.get("/settings", response_model=ShopSettingsOut)
def get_shop_settings(db: Session = Depends(get_db)):
    shop = db.query(ShopSettings).first()
    if not shop:
        return ShopSettingsOut(
            shop_name="SANJAY AND PRIYA'S BOUTIQUE AND DESIGNING",
            whatsapp_number="",
            call_number="",
            location_url="",
            shop_address="",
        )
    return shop


@router.get("/payment-qr", response_model=Optional[PaymentQROut])
def get_published_qr(db: Session = Depends(get_db)):
    return (
        db.query(PaymentQRCode)
        .filter(PaymentQRCode.is_published == True)
        .order_by(PaymentQRCode.updated_at.desc())
        .first()
    )


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_customer_order(payload: OrderCreateInput, db: Session = Depends(get_db)):
    if not payload.items and not payload.measurement:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please add at least one product or submit blouse measurements.",
        )

    c_in = payload.customer
    norm_phone = _normalize_phone(c_in.phone_number)

    # Reuse existing customer record if phone matches, else create new
    customer = (
        db.query(Customer)
        .filter(or_(Customer.phone_number == c_in.phone_number, Customer.phone_number == norm_phone))
        .first()
    )
    if not customer:
        customer = Customer(
            name=c_in.name,
            whatsapp_number=c_in.whatsapp_number,
            phone_number=c_in.phone_number,
            alternative_number=c_in.alternative_number,
            full_address=c_in.full_address,
            city=c_in.city,
            state=c_in.state,
            pincode=c_in.pincode,
            location_url=c_in.location_url,
            additional_instructions=c_in.additional_instructions,
        )
        db.add(customer)
        db.flush()
    else:
        customer.name = c_in.name
        customer.whatsapp_number = c_in.whatsapp_number
        customer.alternative_number = c_in.alternative_number
        customer.full_address = c_in.full_address
        customer.city = c_in.city
        customer.state = c_in.state
        customer.pincode = c_in.pincode
        customer.location_url = c_in.location_url
        customer.additional_instructions = c_in.additional_instructions

    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    short_uid = uuid.uuid4().hex[:5].upper()
    order_code = f"SPB-{date_part}-{short_uid}"

    order = Order(
        order_code=order_code,
        customer_id=customer.id,
        status="New Order",
        is_new=True,
        notes=payload.notes,
    )
    db.add(order)
    db.flush()

    subtotal = Decimal("0.00")
    for item_in in payload.items:
        product = (
            db.query(Product)
            .options(joinedload(Product.category))
            .filter(Product.id == item_in.product_id, Product.is_published == True)
            .first()
        )
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product ID {item_in.product_id} not found or not published",
            )
        order_item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            product_name=product.name,
            category_slug=product.category.slug if product.category else "general",
            unit_price=product.price,  # Historical price snapshot
            quantity=item_in.quantity,
            customization_notes=item_in.customization_notes,
        )
        db.add(order_item)
        subtotal += Decimal(product.price) * item_in.quantity

    if payload.measurement:
        m = payload.measurement
        db.add(
            Measurement(
                order_id=order.id,
                customer_id=customer.id,
                blouse_type=m.blouse_type,
                selected_design_name=m.selected_design_name,
                unit=m.unit,
                shoulder=Decimal(str(m.shoulder)),
                chest=Decimal(str(m.chest)),
                bust=Decimal(str(m.bust)) if m.bust is not None else None,
                waist=Decimal(str(m.waist)),
                blouse_length=Decimal(str(m.blouse_length)),
                sleeve_length=Decimal(str(m.sleeve_length)),
                sleeve_round=Decimal(str(m.sleeve_round)),
                armhole=Decimal(str(m.armhole)),
                front_neck=Decimal(str(m.front_neck)),
                back_neck=Decimal(str(m.back_neck)),
                additional_measurements=m.additional_measurements,
                additional_instructions=m.additional_instructions,
            )
        )

    db.add(
        Bill(
            order_id=order.id,
            subtotal=subtotal,
            additional_charges=Decimal("0.00"),
            discount=Decimal("0.00"),
            final_total=subtotal,
        )
    )

    published_qr = (
        db.query(PaymentQRCode)
        .filter(PaymentQRCode.is_published == True)
        .order_by(PaymentQRCode.updated_at.desc())
        .first()
    )
    db.add(
        Payment(
            order_id=order.id,
            qr_code_id=published_qr.id if published_qr else None,
            amount=subtotal,
            status="Pending",
            verified_by_owner=False,
        )
    )
    db.add(
        DeliveryDetail(
            order_id=order.id,
            delivery_address=f"{c_in.full_address}, {c_in.city}, {c_in.state} - {c_in.pincode}",
            delivery_status="Not Set",
        )
    )
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            status="New Order",
            note="Order submitted by customer",
        )
    )
    db.commit()

    # Notify owner
    notif_title = f"New Order {order.order_code}"
    notif_msg = f"Customer {customer.name} ({customer.phone_number}) placed an order."
    create_dashboard_notification(db, title=notif_title, message=notif_msg, order_id=order.id)
    send_owner_email_notification(
        subject=f"[Sanjay & Priya's Boutique] {notif_title}",
        body=f"{notif_msg}\nTotal: INR {subtotal:.2f}\nLog in to the Owner Dashboard to view measurements and details.",
    )

    saved = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items),
            joinedload(Order.measurements),
            joinedload(Order.bill),
            joinedload(Order.payment).joinedload(Payment.qr_code),
            joinedload(Order.delivery),
            joinedload(Order.status_history),
        )
        .filter(Order.id == order.id)
        .first()
    )
    return saved


@router.get("/orders/lookup", response_model=List[PublicOrderLookupOut])
def lookup_customer_orders(
    phone_number: str = Query(..., min_length=6, max_length=20),
    order_code: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    """Customer looks up ONLY their own orders using their phone number."""
    target_digits = _normalize_phone(phone_number)
    if len(target_digits) < 6:
        raise HTTPException(status_code=400, detail="Please enter a valid phone number")

    orders = (
        db.query(Order)
        .join(Customer)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items),
            joinedload(Order.bill),
            joinedload(Order.payment).joinedload(Payment.qr_code),
            joinedload(Order.delivery),
        )
        .order_by(Order.created_at.desc())
        .all()
    )

    published_qr = (
        db.query(PaymentQRCode)
        .filter(PaymentQRCode.is_published == True)
        .order_by(PaymentQRCode.updated_at.desc())
        .first()
    )

    matched = []
    for o in orders:
        cust_phone = _normalize_phone(o.customer.phone_number)
        cust_wa = _normalize_phone(o.customer.whatsapp_number)
        if target_digits in (cust_phone, cust_wa) or cust_phone.endswith(target_digits[-10:]):
            if order_code and o.order_code.upper() != order_code.strip().upper():
                continue
            matched.append(
                PublicOrderLookupOut(
                    order_code=o.order_code,
                    customer_name=o.customer.name,
                    status=o.status,
                    created_at=o.created_at,
                    items=o.items,
                    bill=o.bill,
                    payment=o.payment,
                    delivery=o.delivery,
                    published_qr=(o.payment.qr_code if (o.payment and o.payment.qr_code) else published_qr),
                )
            )
    return matched


@router.get("/orders/{order_code}/bill/pdf")
def download_customer_bill_pdf(
    order_code: str,
    phone_number: str = Query(..., min_length=6, max_length=20),
    db: Session = Depends(get_db),
):
    order = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items),
            joinedload(Order.bill),
            joinedload(Order.payment),
            joinedload(Order.delivery),
        )
        .filter(Order.order_code == order_code.strip().upper())
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    target_digits = _normalize_phone(phone_number)
    cust_phone = _normalize_phone(order.customer.phone_number)
    cust_wa = _normalize_phone(order.customer.whatsapp_number)
    if target_digits not in (cust_phone, cust_wa) and not cust_phone.endswith(target_digits[-10:]):
        raise HTTPException(status_code=403, detail="Phone number does not match this order")

    shop = db.query(ShopSettings).first()
    pdf_bytes = generate_order_bill_pdf(order, shop)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="Bill-{order.order_code}.pdf"'},
    )
