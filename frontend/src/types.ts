export interface Category {
  id: number;
  slug: string;
  name: string;
  name_ta?: string | null;
  group_type: "collection" | "blouse";
  description?: string | null;
  display_order: number;
}

export interface ProductImage {
  id: number;
  image_url: string;
  is_primary: boolean;
}

export interface Product {
  id: number;
  category_id: number;
  category_slug?: string | null;
  category_name?: string | null;
  name: string;
  description?: string | null;
  price: number | string;
  is_published: boolean;
  customizable: boolean;
  images: ProductImage[];
  created_at: string;
}

export interface MeasurementVideo {
  id: number;
  title: string;
  description?: string | null;
  video_url: string;
  is_published: boolean;
  created_at: string;
}

export interface PaymentQRCode {
  id: number;
  title: string;
  qr_image_url: string;
  payment_instructions?: string | null;
  is_published: boolean;
  created_at: string;
}

export interface ShopSettings {
  shop_name: string;
  whatsapp_number: string;
  call_number: string;
  location_url: string;
  shop_address: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  customization_notes?: string;
}

export interface MeasurementPayload {
  blouse_type: string;
  selected_design_name?: string;
  unit: string;
  shoulder: number;
  chest: number;
  bust?: number;
  waist: number;
  blouse_length: number;
  sleeve_length: number;
  sleeve_round: number;
  armhole: number;
  front_neck: number;
  back_neck: number;
  additional_measurements?: string;
  additional_instructions?: string;
}

export interface CustomerPayload {
  name: string;
  whatsapp_number: string;
  phone_number: string;
  alternative_number?: string;
  full_address: string;
  city: string;
  state: string;
  pincode: string;
  location_url?: string;
  additional_instructions?: string;
}

export interface OrderItemOut {
  id: number;
  product_id?: number | null;
  product_name: string;
  category_slug: string;
  unit_price: number | string;
  quantity: number;
  customization_notes?: string | null;
}

export interface BillOut {
  subtotal: number | string;
  additional_charges: number | string;
  discount: number | string;
  final_total: number | string;
  notes?: string | null;
}

export interface PaymentOut {
  amount: number | string;
  status: string;
  transaction_ref?: string | null;
  verified_by_owner: boolean;
  qr_code?: PaymentQRCode | null;
}

export interface DeliveryOut {
  delivery_date?: string | null;
  delivery_time?: string | null;
  delivery_address?: string | null;
  delivery_instructions?: string | null;
  delivery_status: string;
  whatsapp_notified: boolean;
}

export interface PublicOrderLookup {
  order_code: string;
  customer_name: string;
  status: string;
  created_at: string;
  items: OrderItemOut[];
  bill?: BillOut | null;
  payment?: PaymentOut | null;
  delivery?: DeliveryOut | null;
  published_qr?: PaymentQRCode | null;
}

export interface OrderOut {
  id: number;
  order_code: string;
  status: string;
  is_new: boolean;
  notes?: string | null;
  created_at: string;
  customer: CustomerPayload & { id: number; created_at: string };
  items: OrderItemOut[];
  measurements: (MeasurementPayload & { id: number; created_at: string })[];
  bill?: BillOut | null;
  payment?: PaymentOut | null;
  delivery?: DeliveryOut | null;
  status_history: { status: string; note?: string | null; changed_at: string }[];
}

export interface DashboardOverview {
  total_products: number;
  total_customers: number;
  new_orders: number;
  processing_orders: number;
  delivered_orders: number;
  pending_payments: number;
  unread_notifications: number;
}

export interface NotificationItem {
  id: number;
  order_id?: number | null;
  title: string;
  message: string;
  channel: string;
  is_read: boolean;
  created_at: string;
}
