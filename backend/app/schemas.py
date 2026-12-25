from datetime import datetime
from decimal import Decimal
import re
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


ORDER_STATUSES = [
    "New Order",
    "Order Confirmed",
    "Stitching in Progress",
    "Ready for Delivery",
    "Shipped",
    "Delivered",
    "Cancelled",
]

PAYMENT_STATUSES = ["Pending", "Paid", "Failed"]

PHONE_REGEX = re.compile(r"^[+]?[0-9\s\-]{8,18}$")


def validate_phone(value: Optional[str]) -> Optional[str]:
    if value is None or value == "":
        return value
    cleaned = value.strip()
    if not PHONE_REGEX.match(cleaned):
        raise ValueError("Phone number must be 8 to 18 digits (may include +, spaces, or -)")
    return cleaned


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    owner_name: str
    owner_email: str


class CategoryOut(BaseModel):
    id: int
    slug: str
    name: str
    name_ta: Optional[str] = None
    group_type: str
    description: Optional[str] = None
    display_order: int

    model_config = ConfigDict(from_attributes=True)


class ProductImageOut(BaseModel):
    id: int
    image_url: str
    is_primary: bool

    model_config = ConfigDict(from_attributes=True)


class ProductOut(BaseModel):
    id: int
    category_id: int
    category_slug: Optional[str] = None
    category_name: Optional[str] = None
    name: str
    description: Optional[str] = None
    price: Decimal
    is_published: bool
    customizable: bool
    images: List[ProductImageOut] = []
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    category_slug: str
    name: str = Field(min_length=2, max_length=180)
    description: Optional[str] = Field(default=None, max_length=2000)
    price: Decimal = Field(ge=0)
    is_published: bool = True
    customizable: bool = False


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    description: Optional[str] = Field(default=None, max_length=2000)
    price: Optional[Decimal] = Field(default=None, ge=0)
    is_published: Optional[bool] = None
    customizable: Optional[bool] = None


class VideoOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    video_url: str
    is_published: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VideoUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    is_published: Optional[bool] = None


class MeasurementInput(BaseModel):
    blouse_type: str = Field(min_length=2, max_length=80)
    selected_design_name: Optional[str] = Field(default=None, max_length=180)
    unit: str = Field(default="inches", max_length=20)
    shoulder: float = Field(gt=0, le=60)
    chest: float = Field(gt=0, le=100)
    bust: Optional[float] = Field(default=None, gt=0, le=100)
    waist: float = Field(gt=0, le=100)
    blouse_length: float = Field(gt=0, le=60)
    sleeve_length: float = Field(gt=0, le=50)
    sleeve_round: float = Field(gt=0, le=40)
    armhole: float = Field(gt=0, le=40)
    front_neck: float = Field(gt=0, le=30)
    back_neck: float = Field(gt=0, le=30)
    additional_measurements: Optional[str] = Field(default=None, max_length=1000)
    additional_instructions: Optional[str] = Field(default=None, max_length=1500)


class CustomerInput(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    whatsapp_number: str
    phone_number: str
    alternative_number: Optional[str] = None
    full_address: str = Field(min_length=4, max_length=1000)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    pincode: str = Field(min_length=4, max_length=15)
    location_url: Optional[str] = Field(default=None, max_length=500)
    additional_instructions: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("whatsapp_number", "phone_number")
    @classmethod
    def check_required_phone(cls, v: str) -> str:
        res = validate_phone(v)
        if not res:
            raise ValueError("Phone number is required")
        return res

    @field_validator("alternative_number")
    @classmethod
    def check_alt_phone(cls, v: Optional[str]) -> Optional[str]:
        return validate_phone(v)


class OrderItemInput(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=100)
    customization_notes: Optional[str] = Field(default=None, max_length=1000)


class OrderCreateInput(BaseModel):
    customer: CustomerInput
    items: List[OrderItemInput] = []
    measurement: Optional[MeasurementInput] = None
    notes: Optional[str] = Field(default=None, max_length=1500)


class OrderItemOut(BaseModel):
    id: int
    product_id: Optional[int]
    product_name: str
    category_slug: str
    unit_price: Decimal
    quantity: int
    customization_notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class MeasurementOut(BaseModel):
    id: int
    blouse_type: str
    selected_design_name: Optional[str] = None
    unit: str
    shoulder: Decimal
    chest: Decimal
    bust: Optional[Decimal] = None
    waist: Decimal
    blouse_length: Decimal
    sleeve_length: Decimal
    sleeve_round: Decimal
    armhole: Decimal
    front_neck: Decimal
    back_neck: Decimal
    additional_measurements: Optional[str] = None
    additional_instructions: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class BillOut(BaseModel):
    subtotal: Decimal
    additional_charges: Decimal
    discount: Decimal
    final_total: Decimal
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class BillUpdateInput(BaseModel):
    additional_charges: Decimal = Field(ge=0)
    discount: Decimal = Field(ge=0)
    notes: Optional[str] = Field(default=None, max_length=1000)


class PaymentQROut(BaseModel):
    id: int
    title: str
    qr_image_url: str
    payment_instructions: Optional[str] = None
    is_published: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PaymentOut(BaseModel):
    amount: Decimal
    status: str
    transaction_ref: Optional[str] = None
    verified_by_owner: bool
    qr_code: Optional[PaymentQROut] = None

    model_config = ConfigDict(from_attributes=True)


class PaymentUpdateInput(BaseModel):
    status: str
    transaction_ref: Optional[str] = Field(default=None, max_length=120)
    qr_code_id: Optional[int] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        if v not in PAYMENT_STATUSES:
            raise ValueError(f"Payment status must be one of {PAYMENT_STATUSES}")
        return v


class DeliveryOut(BaseModel):
    delivery_date: Optional[str] = None
    delivery_time: Optional[str] = None
    delivery_address: Optional[str] = None
    delivery_instructions: Optional[str] = None
    delivery_status: str
    whatsapp_notified: bool

    model_config = ConfigDict(from_attributes=True)


class DeliveryUpdateInput(BaseModel):
    delivery_date: str = Field(min_length=2, max_length=30)
    delivery_time: str = Field(min_length=2, max_length=40)
    delivery_address: Optional[str] = Field(default=None, max_length=1000)
    delivery_instructions: Optional[str] = Field(default=None, max_length=1000)
    delivery_status: str = Field(default="Scheduled", max_length=40)
    qr_code_id: Optional[int] = None
    send_whatsapp_api: bool = False


class OrderStatusUpdateInput(BaseModel):
    status: str
    note: Optional[str] = Field(default=None, max_length=500)

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str) -> str:
        if v not in ORDER_STATUSES:
            raise ValueError(f"Invalid order status. Allowed: {ORDER_STATUSES}")
        return v


class CustomerOut(BaseModel):
    id: int
    name: str
    whatsapp_number: str
    phone_number: str
    alternative_number: Optional[str] = None
    full_address: str
    city: str
    state: str
    pincode: str
    location_url: Optional[str] = None
    additional_instructions: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OrderStatusHistoryOut(BaseModel):
    status: str
    note: Optional[str] = None
    changed_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OrderOut(BaseModel):
    id: int
    order_code: str
    status: str
    is_new: bool
    notes: Optional[str] = None
    created_at: datetime
    customer: CustomerOut
    items: List[OrderItemOut] = []
    measurements: List[MeasurementOut] = []
    bill: Optional[BillOut] = None
    payment: Optional[PaymentOut] = None
    delivery: Optional[DeliveryOut] = None
    status_history: List[OrderStatusHistoryOut] = []

    model_config = ConfigDict(from_attributes=True)


class PublicOrderLookupOut(BaseModel):
    order_code: str
    customer_name: str
    status: str
    created_at: datetime
    items: List[OrderItemOut] = []
    bill: Optional[BillOut] = None
    payment: Optional[PaymentOut] = None
    delivery: Optional[DeliveryOut] = None
    published_qr: Optional[PaymentQROut] = None


class ShopSettingsOut(BaseModel):
    shop_name: str
    whatsapp_number: str
    call_number: str
    location_url: str
    shop_address: str

    model_config = ConfigDict(from_attributes=True)


class ShopSettingsUpdate(BaseModel):
    shop_name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    whatsapp_number: Optional[str] = None
    call_number: Optional[str] = None
    location_url: Optional[str] = Field(default=None, max_length=500)
    shop_address: Optional[str] = Field(default=None, max_length=1000)


class NotificationOut(BaseModel):
    id: int
    order_id: Optional[int] = None
    title: str
    message: str
    channel: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DashboardOverviewOut(BaseModel):
    total_products: int
    total_customers: int
    new_orders: int
    processing_orders: int
    delivered_orders: int
    pending_payments: int
    unread_notifications: int
