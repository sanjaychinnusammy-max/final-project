from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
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
    Notification,
    Order,
    OrderStatusHistory,
    Owner,
    Payment,
    PaymentQRCode,
    Product,
    ProductImage,
    ShopSettings,
)
from app.schemas import (
    BillUpdateInput,
    CustomerOut,
    DashboardOverviewOut,
    DeliveryUpdateInput,
    NotificationOut,
    OrderOut,
    OrderStatusUpdateInput,
    PaymentQROut,
    PaymentUpdateInput,
    ProductOut,
    ShopSettingsOut,
    ShopSettingsUpdate,
    VideoOut,
    VideoUpdate,
)
from app.security import get_current_owner
from app.services.notifications import build_whatsapp_link, send_whatsapp_cloud_message
from app.services.pdf_bill import generate_order_bill_pdf
from app.services.storage import delete_local_upload, save_upload

router = APIRouter(
    prefix="/api/owner",
    tags=["Owner Dashboard API"],
    dependencies=[Depends(get_current_owner)],
)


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


# ---------------------------------------------------------------------------
# Overview & Notifications
# ---------------------------------------------------------------------------
@router.get("/overview", response_model=DashboardOverviewOut)
def get_overview(db: Session = Depends(get_db)):
    total_products = db.query(Product).count()
    total_customers = db.query(Customer).count()
    new_orders = db.query(Order).filter(Order.status == "New Order").count()
    processing_orders = db.query(Order).filter(
        Order.status.in_(["Order Confirmed", "Stitching in Progress", "Ready for Delivery", "Shipped"])
    ).count()
    delivered_orders = db.query(Order).filter(Order.status == "Delivered").count()
    pending_payments = db.query(Payment).filter(Payment.status == "Pending").count()
    unread_notifications = db.query(Notification).filter(Notification.is_read == False).count()
    return DashboardOverviewOut(
        total_products=total_products,
        total_customers=total_customers,
        new_orders=new_orders,
        processing_orders=processing_orders,
        delivered_orders=delivered_orders,
        pending_payments=pending_payments,
        unread_notifications=unread_notifications,
    )


@router.get("/notifications", response_model=List[NotificationOut])
def list_notifications(db: Session = Depends(get_db)):
    return db.query(Notification).order_by(Notification.created_at.desc()).limit(50).all()


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == notif_id).first()
    if notif:
        notif.is_read = True
        db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.is_read == False).update({"is_read": True})
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Measurement Video Management
# ---------------------------------------------------------------------------
@router.get("/videos", response_model=List[VideoOut])
def list_videos(db: Session = Depends(get_db)):
    return db.query(MeasurementVideo).order_by(MeasurementVideo.updated_at.desc()).all()


@router.post("/videos", response_model=VideoOut, status_code=status.HTTP_201_CREATED)
async def upload_video(
    title: str = Form(..., min_length=2, max_length=200),
    description: str = Form(""),
    is_published: bool = Form(True),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    video_url = await save_upload(file, folder="videos", kind="video")
    if is_published:
        db.query(MeasurementVideo).update({"is_published": False})
    video = MeasurementVideo(
        title=title.strip(),
        description=description.strip() or None,
        video_url=video_url,
        is_published=is_published,
    )
    db.add(video)
    db.commit()
    db.refresh(video)
    return video


@router.put("/videos/{video_id}", response_model=VideoOut)
async def update_video(
    video_id: int,
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    is_published: Optional[bool] = Form(None),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    video = db.query(MeasurementVideo).filter(MeasurementVideo.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    if file is not None and file.filename:
        old_url = video.video_url
        video.video_url = await save_upload(file, folder="videos", kind="video")
        delete_local_upload(old_url)

    if title is not None:
        video.title = title.strip()
    if description is not None:
        video.description = description.strip() or None
    if is_published is not None:
        if is_published:
            db.query(MeasurementVideo).filter(MeasurementVideo.id != video_id).update({"is_published": False})
        video.is_published = is_published

    db.commit()
    db.refresh(video)
    return video


@router.delete("/videos/{video_id}")
def delete_video(video_id: int, db: Session = Depends(get_db)):
    video = db.query(MeasurementVideo).filter(MeasurementVideo.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    delete_local_upload(video.video_url)
    db.delete(video)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Independent Category Product Management
# ---------------------------------------------------------------------------
@router.get("/products", response_model=List[ProductOut])
def list_owner_products(
    category_slug: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Product).join(Category).options(joinedload(Product.images), joinedload(Product.category))
    if category_slug:
        query = query.filter(Category.slug == category_slug)
    products = query.order_by(Product.created_at.desc()).all()
    return [_serialize_product(p) for p in products]


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
async def create_product(
    category_slug: str = Form(...),
    name: str = Form(..., min_length=2, max_length=180),
    description: str = Form(""),
    price: Decimal = Form(..., ge=0),
    is_published: bool = Form(True),
    customizable: bool = Form(False),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    category = db.query(Category).filter(Category.slug == category_slug).first()
    if not category:
        raise HTTPException(status_code=404, detail=f"Category '{category_slug}' not found")

    image_url = await save_upload(image, folder=f"products/{category_slug}", kind="image")
    product = Product(
        category_id=category.id,
        name=name.strip(),
        description=description.strip() or None,
        price=price,
        is_published=is_published,
        customizable=customizable,
    )
    db.add(product)
    db.flush()

    db.add(ProductImage(product_id=product.id, image_url=image_url, is_primary=True))
    db.commit()

    saved = (
        db.query(Product)
        .options(joinedload(Product.images), joinedload(Product.category))
        .filter(Product.id == product.id)
        .first()
    )
    return _serialize_product(saved)


@router.put("/products/{product_id}", response_model=ProductOut)
async def update_product(
    product_id: int,
    name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    price: Optional[Decimal] = Form(None),
    is_published: Optional[bool] = Form(None),
    customizable: Optional[bool] = Form(None),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    product = (
        db.query(Product)
        .options(joinedload(Product.images), joinedload(Product.category))
        .filter(Product.id == product_id)
        .first()
    )
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if name is not None:
        product.name = name.strip()
    if description is not None:
        product.description = description.strip() or None
    if price is not None:
        if price < 0:
            raise HTTPException(status_code=400, detail="Price cannot be negative")
        product.price = price
    if is_published is not None:
        product.is_published = is_published
    if customizable is not None:
        product.customizable = customizable

    if image is not None and image.filename:
        new_url = await save_upload(image, folder=f"products/{product.category.slug}", kind="image")
        for img in product.images:
            delete_local_upload(img.image_url)
            db.delete(img)
        db.add(ProductImage(product_id=product.id, image_url=new_url, is_primary=True))

    db.commit()
    db.refresh(product)
    saved = (
        db.query(Product)
        .options(joinedload(Product.images), joinedload(Product.category))
        .filter(Product.id == product.id)
        .first()
    )
    return _serialize_product(saved)


@router.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).options(joinedload(Product.images)).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    for img in product.images:
        delete_local_upload(img.image_url)
    db.delete(product)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Orders, Measurements, Customers, Billing, Delivery
# ---------------------------------------------------------------------------
@router.get("/orders", response_model=List[OrderOut])
def list_orders(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Order)
        .join(Customer)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items),
            joinedload(Order.measurements),
            joinedload(Order.bill),
            joinedload(Order.payment).joinedload(Payment.qr_code),
            joinedload(Order.delivery),
            joinedload(Order.status_history),
        )
    )
    if status_filter:
        query = query.filter(Order.status == status_filter)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Order.order_code.ilike(term),
                Customer.name.ilike(term),
                Customer.phone_number.ilike(term),
                Customer.whatsapp_number.ilike(term),
            )
        )
    return query.order_by(Order.created_at.desc()).all()


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order_detail(order_id: int, db: Session = Depends(get_db)):
    order = (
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
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.is_new:
        order.is_new = False
        db.commit()
    return order


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def update_order_status(order_id: int, payload: OrderStatusUpdateInput, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    order.status = payload.status
    order.is_new = False
    db.add(OrderStatusHistory(order_id=order.id, status=payload.status, note=payload.note))
    db.commit()
    return get_order_detail(order_id, db)


@router.put("/orders/{order_id}/bill", response_model=OrderOut)
def update_order_bill(order_id: int, payload: BillUpdateInput, db: Session = Depends(get_db)):
    order = db.query(Order).options(joinedload(Order.bill), joinedload(Order.payment)).filter(Order.id == order_id).first()
    if not order or not order.bill:
        raise HTTPException(status_code=404, detail="Order or bill not found")

    bill = order.bill
    bill.additional_charges = payload.additional_charges
    bill.discount = payload.discount
    bill.notes = payload.notes
    final_total = Decimal(bill.subtotal) + payload.additional_charges - payload.discount
    bill.final_total = max(final_total, Decimal("0.00"))
    if order.payment:
        order.payment.amount = bill.final_total
    db.commit()
    return get_order_detail(order_id, db)


@router.get("/orders/{order_id}/bill/pdf")
def download_owner_bill_pdf(order_id: int, db: Session = Depends(get_db)):
    order = get_order_detail(order_id, db)
    shop = db.query(ShopSettings).first()
    pdf_bytes = generate_order_bill_pdf(order, shop)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="Bill-{order.order_code}.pdf"'},
    )


@router.put("/orders/{order_id}/payment", response_model=OrderOut)
def update_order_payment(order_id: int, payload: PaymentUpdateInput, db: Session = Depends(get_db)):
    order = db.query(Order).options(joinedload(Order.payment)).filter(Order.id == order_id).first()
    if not order or not order.payment:
        raise HTTPException(status_code=404, detail="Order or payment not found")
    payment = order.payment
    payment.status = payload.status
    payment.transaction_ref = payload.transaction_ref
    if payload.qr_code_id is not None:
        payment.qr_code_id = payload.qr_code_id
    payment.verified_by_owner = payload.status == "Paid"
    payment.verified_at = datetime.now(timezone.utc) if payload.status == "Paid" else None
    db.commit()
    return get_order_detail(order_id, db)


@router.put("/orders/{order_id}/delivery")
def update_order_delivery(order_id: int, payload: DeliveryUpdateInput, db: Session = Depends(get_db)):
    order = (
        db.query(Order)
        .options(joinedload(Order.customer), joinedload(Order.delivery), joinedload(Order.payment))
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    delivery = order.delivery
    if not delivery:
        delivery = DeliveryDetail(order_id=order.id)
        db.add(delivery)

    delivery.delivery_date = payload.delivery_date
    delivery.delivery_time = payload.delivery_time
    if payload.delivery_address is not None:
        delivery.delivery_address = payload.delivery_address
    if payload.delivery_instructions is not None:
        delivery.delivery_instructions = payload.delivery_instructions
    delivery.delivery_status = payload.delivery_status

    if payload.qr_code_id is not None and order.payment:
        order.payment.qr_code_id = payload.qr_code_id

    msg = (
        f"Dear Customer, your order ({order.order_code}) from Sanjay and Priya's Boutique and Designing "
        f"is scheduled for delivery on {payload.delivery_date} at {payload.delivery_time}. Thank you for choosing us."
    )
    if payload.send_whatsapp_api:
        sent = send_whatsapp_cloud_message(order.customer.whatsapp_number, msg)
        delivery.whatsapp_notified = sent

    db.commit()
    whatsapp_link = build_whatsapp_link(order.customer.whatsapp_number, msg)
    return {
        "order": get_order_detail(order_id, db),
        "whatsapp_message": msg,
        "whatsapp_link": whatsapp_link,
    }


@router.get("/customers", response_model=List[CustomerOut])
def list_customers(search: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(Customer)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Customer.name.ilike(term),
                Customer.phone_number.ilike(term),
                Customer.whatsapp_number.ilike(term),
                Customer.pincode.ilike(term),
            )
        )
    return query.order_by(Customer.created_at.desc()).all()


@router.get("/measurements")
def list_measurements(db: Session = Depends(get_db)):
    rows = (
        db.query(Measurement)
        .options(joinedload(Measurement.customer), joinedload(Measurement.order))
        .order_by(Measurement.created_at.desc())
        .all()
    )
    return [
        {
            "id": m.id,
            "order_id": m.order_id,
            "order_code": m.order.order_code if m.order else "",
            "customer_name": m.customer.name if m.customer else "",
            "phone_number": m.customer.phone_number if m.customer else "",
            "blouse_type": m.blouse_type,
            "selected_design_name": m.selected_design_name,
            "unit": m.unit,
            "shoulder": float(m.shoulder),
            "chest": float(m.chest),
            "bust": float(m.bust) if m.bust is not None else None,
            "waist": float(m.waist),
            "blouse_length": float(m.blouse_length),
            "sleeve_length": float(m.sleeve_length),
            "sleeve_round": float(m.sleeve_round),
            "armhole": float(m.armhole),
            "front_neck": float(m.front_neck),
            "back_neck": float(m.back_neck),
            "additional_measurements": m.additional_measurements,
            "additional_instructions": m.additional_instructions,
            "created_at": m.created_at,
        }
        for m in rows
    ]


# ---------------------------------------------------------------------------
# Payment QR Management
# ---------------------------------------------------------------------------
@router.get("/payment-qrs", response_model=List[PaymentQROut])
def list_payment_qrs(db: Session = Depends(get_db)):
    return db.query(PaymentQRCode).order_by(PaymentQRCode.updated_at.desc()).all()


@router.post("/payment-qrs", response_model=PaymentQROut, status_code=status.HTTP_201_CREATED)
async def upload_payment_qr(
    title: str = Form("Shop UPI QR"),
    payment_instructions: str = Form(""),
    is_published: bool = Form(True),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    qr_url = await save_upload(image, folder="qr", kind="image")
    if is_published:
        db.query(PaymentQRCode).update({"is_published": False})
    qr = PaymentQRCode(
        title=title.strip(),
        qr_image_url=qr_url,
        payment_instructions=payment_instructions.strip() or None,
        is_published=is_published,
    )
    db.add(qr)
    db.commit()
    db.refresh(qr)
    return qr


@router.put("/payment-qrs/{qr_id}", response_model=PaymentQROut)
async def update_payment_qr(
    qr_id: int,
    title: Optional[str] = Form(None),
    payment_instructions: Optional[str] = Form(None),
    is_published: Optional[bool] = Form(None),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    qr = db.query(PaymentQRCode).filter(PaymentQRCode.id == qr_id).first()
    if not qr:
        raise HTTPException(status_code=404, detail="QR code not found")
    if image is not None and image.filename:
        old_url = qr.qr_image_url
        qr.qr_image_url = await save_upload(image, folder="qr", kind="image")
        delete_local_upload(old_url)
    if title is not None:
        qr.title = title.strip()
    if payment_instructions is not None:
        qr.payment_instructions = payment_instructions.strip() or None
    if is_published is not None:
        if is_published:
            db.query(PaymentQRCode).filter(PaymentQRCode.id != qr_id).update({"is_published": False})
        qr.is_published = is_published
    db.commit()
    db.refresh(qr)
    return qr


@router.delete("/payment-qrs/{qr_id}")
def delete_payment_qr(qr_id: int, db: Session = Depends(get_db)):
    qr = db.query(PaymentQRCode).filter(PaymentQRCode.id == qr_id).first()
    if not qr:
        raise HTTPException(status_code=404, detail="QR code not found")
    delete_local_upload(qr.qr_image_url)
    db.delete(qr)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Shop Settings Management
# ---------------------------------------------------------------------------
@router.get("/settings", response_model=ShopSettingsOut)
def get_owner_settings(db: Session = Depends(get_db)):
    shop = db.query(ShopSettings).first()
    if not shop:
        shop = ShopSettings()
        db.add(shop)
        db.commit()
        db.refresh(shop)
    return shop


@router.put("/settings", response_model=ShopSettingsOut)
def update_owner_settings(payload: ShopSettingsUpdate, db: Session = Depends(get_db)):
    shop = db.query(ShopSettings).first()
    if not shop:
        shop = ShopSettings()
        db.add(shop)
    if payload.shop_name is not None:
        shop.shop_name = payload.shop_name
    if payload.whatsapp_number is not None:
        shop.whatsapp_number = payload.whatsapp_number.strip()
    if payload.call_number is not None:
        shop.call_number = payload.call_number.strip()
    if payload.location_url is not None:
        shop.location_url = payload.location_url.strip()
    if payload.shop_address is not None:
        shop.shop_address = payload.shop_address.strip()
    db.commit()
    db.refresh(shop)
    return shop
