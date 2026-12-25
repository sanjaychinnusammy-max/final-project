import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Copy,
  Download,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  QrCode,
  Ruler,
  Settings,
  ShoppingBag,
  Trash2,
  Truck,
  Users,
  Video,
} from "lucide-react";
import { API_BASE, apiFetch, getOwnerToken, mediaUrl, setOwnerToken } from "../api/client";
import { OwnerCategoryManager } from "../components/OwnerCategoryManager";
import {
  DashboardOverview,
  MeasurementVideo,
  NotificationItem,
  OrderOut,
  PaymentQRCode,
  ShopSettings,
} from "../types";
import { compressImage } from "../utils/imageCompress";

type Section =
  | "overview"
  | "video"
  | "sarees"
  | "chudidhars"
  | "nighties"
  | "normal-blouse"
  | "embroidering-blouse"
  | "marriage-blouse"
  | "orders"
  | "measurements"
  | "customers"
  | "delivery"
  | "qr"
  | "settings";

const ORDER_STATUSES = [
  "New Order",
  "Order Confirmed",
  "Stitching in Progress",
  "Ready for Delivery",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export function OwnerDashboard() {
  const [token, setToken] = useState<string | null>(getOwnerToken());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [section, setSection] = useState<Section>("overview");
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [orders, setOrders] = useState<OrderOut[]>([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [videos, setVideos] = useState<MeasurementVideo[]>([]);
  const [qrs, setQrs] = useState<PaymentQRCode[]>([]);
  const [shopSettings, setShopSettings] = useState<ShopSettings>({
    shop_name: "SANJAY AND PRIYA'S BOUTIQUE AND DESIGNING",
    whatsapp_number: "",
    call_number: "",
    location_url: "",
    shop_address: "",
  });
  const [customers, setCustomers] = useState<any[]>([]);
  const [measurements, setMeasurements] = useState<any[]>([]);

  // Video form
  const [vidTitle, setVidTitle] = useState("");
  const [vidDesc, setVidDesc] = useState("");
  const [vidFile, setVidFile] = useState<File | null>(null);
  const [vidSaving, setVidSaving] = useState(false);

  // QR form
  const [qrTitle, setQrTitle] = useState("Shop UPI QR");
  const [qrInst, setQrInst] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);

  // Delivery form
  const [delOrderId, setDelOrderId] = useState<number | "">("");
  const [delDate, setDelDate] = useState("");
  const [delTime, setDelTime] = useState("");
  const [delAddr, setDelAddr] = useState("");
  const [delInst, setDelInst] = useState("");
  const [delQrId, setDelQrId] = useState<number | "">("");
  const [waResult, setWaResult] = useState<{ link: string; msg: string } | null>(null);

  const loadDashboardData = async () => {
    try {
      const [ov, notifs, ords, vids, qrList, shop, custs, meas] = await Promise.all([
        apiFetch<DashboardOverview>("/owner/overview", {}, true),
        apiFetch<NotificationItem[]>("/owner/notifications", {}, true),
        apiFetch<OrderOut[]>("/owner/orders", {}, true),
        apiFetch<MeasurementVideo[]>("/owner/videos", {}, true),
        apiFetch<PaymentQRCode[]>("/owner/payment-qrs", {}, true),
        apiFetch<ShopSettings>("/owner/settings", {}, true),
        apiFetch<any[]>("/owner/customers", {}, true),
        apiFetch<any[]>("/owner/measurements", {}, true),
      ]);
      setOverview(ov);
      setNotifications(notifs);
      setOrders(ords);
      setVideos(vids);
      setQrs(qrList);
      setShopSettings(shop);
      setCustomers(custs);
      setMeasurements(meas);
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) {
        handleLogout();
      }
    }
  };

  useEffect(() => {
    if (token) {
      loadDashboardData();
    }
  }, [token]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await apiFetch<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setOwnerToken(res.access_token);
      setToken(res.access_token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed");
    }
  };

  const handleLogout = () => {
    setOwnerToken(null);
    setToken(null);
  };

  const copyOrderDetails = (o: OrderOut) => {
    const m = o.measurements[0];
    const text = [
      `Order: ${o.order_code} (${o.status})`,
      `Customer: ${o.customer.name} | Phone: ${o.customer.phone_number} | WA: ${o.customer.whatsapp_number}`,
      `Address: ${o.customer.full_address}, ${o.customer.city} - ${o.customer.pincode}`,
      `Items: ${o.items.map((i) => `${i.product_name} x${i.quantity}`).join(", ") || "Blouse Stitching"}`,
      m
        ? `Measurements (${m.blouse_type}): Shoulder ${m.shoulder}, Chest ${m.chest}, Waist ${m.waist}, Length ${m.blouse_length}, Sleeve ${m.sleeve_length}, Round ${m.sleeve_round}, Armhole ${m.armhole}, F-Neck ${m.front_neck}, B-Neck ${m.back_neck}`
        : "",
      `Total: INR ${o.bill?.final_total || 0} (${o.payment?.status || "Pending"})`,
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard.writeText(text);
    alert("Order details copied!");
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory px-4">
        <div className="w-full max-w-md rounded-2xl border border-gold/40 bg-white p-7 shadow-lg">
          <h1 className="font-serif text-2xl font-bold text-maroon text-center">
            Owner Dashboard Login
          </h1>
          <p className="text-xs text-stone-500 text-center mt-1 mb-6">
            SANJAY AND PRIYA&apos;S BOUTIQUE AND DESIGNING
          </p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Owner Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
            {authError && <p className="text-xs text-red-600">{authError}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-maroon py-3 text-sm font-bold text-white hover:bg-maroon-dark"
            >
              Sign In to Dashboard
            </button>
          </form>
          <div className="mt-5 text-center">
            <Link to="/" className="text-xs text-maroon hover:underline">
              ← Back to Customer Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: Section; label: string; icon: any }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "video", label: "Measurement Video", icon: Video },
    { id: "sarees", label: "Sarees", icon: ShoppingBag },
    { id: "chudidhars", label: "Chudidhars", icon: ShoppingBag },
    { id: "nighties", label: "Nighties", icon: ShoppingBag },
    { id: "normal-blouse", label: "Normal Blouses", icon: Package },
    { id: "embroidering-blouse", label: "Embroidering Blouses", icon: Package },
    { id: "marriage-blouse", label: "Marriage Blouses", icon: Package },
    { id: "orders", label: "Orders & Billing", icon: ShoppingBag },
    { id: "measurements", label: "Measurements", icon: Ruler },
    { id: "customers", label: "Customers", icon: Users },
    { id: "delivery", label: "Delivery", icon: Truck },
    { id: "qr", label: "Payment QR", icon: QrCode },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const filteredOrders = orders.filter((o) => {
    if (!orderSearch.trim()) return true;
    const q = orderSearch.toLowerCase();
    return (
      o.order_code.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.phone_number.includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-ivory flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-r border-stone-200 p-4 flex flex-col">
        <div className="mb-4">
          <h1 className="font-serif text-base font-bold text-maroon">Boutique Owner</h1>
          <Link to="/" className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-maroon">
            View Customer Site <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
        <nav className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0 flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                section === item.id
                  ? "bg-maroon text-white"
                  : "text-charcoal hover:bg-ivory"
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </button>
          ))}
        </nav>
        <button
          onClick={handleLogout}
          className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-7 overflow-y-auto space-y-6">
        {section === "overview" && (
          <div className="space-y-6">
            <h2 className="font-serif text-2xl font-bold text-maroon">Dashboard Overview</h2>
            {overview && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Total Products", overview.total_products],
                  ["Total Customers", overview.total_customers],
                  ["New Orders", overview.new_orders],
                  ["Processing Orders", overview.processing_orders],
                  ["Delivered Orders", overview.delivered_orders],
                  ["Pending Payments", overview.pending_payments],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold text-stone-500">{label}</p>
                    <p className="mt-1 font-serif text-3xl font-bold text-maroon">{val}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-charcoal">
                  <Bell className="h-5 w-5 text-maroon" />
                  Notifications ({overview?.unread_notifications || 0} unread)
                </h3>
                <button
                  onClick={async () => {
                    await apiFetch("/owner/notifications/read-all", { method: "POST" }, true);
                    loadDashboardData();
                  }}
                  className="text-xs font-semibold text-maroon hover:underline"
                >
                  Mark all read
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-stone-500">No notifications yet.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-3 text-xs ${
                        n.is_read ? "bg-ivory/40 border-stone-200" : "bg-amber-50 border-gold"
                      }`}
                    >
                      <p className="font-bold text-charcoal">{n.title}</p>
                      <p className="text-stone-600">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {section === "video" && (
          <div className="space-y-6">
            <h2 className="font-serif text-2xl font-bold text-maroon">
              Basic Measurement Video Management
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!vidFile) return;
                setVidSaving(true);
                const form = new FormData();
                form.append("title", vidTitle);
                form.append("description", vidDesc);
                form.append("is_published", "true");
                form.append("file", vidFile);
                await apiFetch("/owner/videos", { method: "POST", body: form }, true);
                setVidTitle("");
                setVidDesc("");
                setVidFile(null);
                setVidSaving(false);
                loadDashboardData();
              }}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Video Title *"
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <input
                  type="file"
                  required
                  accept="video/*"
                  onChange={(e) => setVidFile(e.target.files?.[0] || null)}
                  className="text-xs pt-2"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Video Description"
                value={vidDesc}
                onChange={(e) => setVidDesc(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={vidSaving}
                className="rounded-xl bg-maroon px-6 py-2.5 text-sm font-semibold text-white"
              >
                {vidSaving ? "Uploading..." : "Upload & Publish Video"}
              </button>
            </form>

            <div className="grid gap-4 sm:grid-cols-2">
              {videos.map((v) => (
                <div key={v.id} className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2">
                  <video src={mediaUrl(v.video_url)} controls className="w-full rounded-xl aspect-video bg-black" />
                  <p className="font-bold text-sm">{v.title}</p>
                  <p className="text-xs text-stone-500">{v.description}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        const f = new FormData();
                        f.append("is_published", String(!v.is_published));
                        await apiFetch(`/owner/videos/${v.id}`, { method: "PUT", body: f }, true);
                        loadDashboardData();
                      }}
                      className="rounded-lg border border-stone-300 px-3 py-1 text-xs"
                    >
                      {v.is_published ? "Published (Click to Hide)" : "Publish"}
                    </button>
                    <button
                      onClick={async () => {
                        await apiFetch(`/owner/videos/${v.id}`, { method: "DELETE" }, true);
                        loadDashboardData();
                      }}
                      className="ml-auto text-red-600 text-xs inline-flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Six Independent Category Management Sections */}
        {section === "sarees" && <OwnerCategoryManager categorySlug="sarees" categoryTitle="Sarees" />}
        {section === "chudidhars" && (
          <OwnerCategoryManager categorySlug="chudidhars" categoryTitle="Chudidhars" />
        )}
        {section === "nighties" && <OwnerCategoryManager categorySlug="nighties" categoryTitle="Nighties" />}
        {section === "normal-blouse" && (
          <OwnerCategoryManager
            categorySlug="normal-blouse"
            categoryTitle="Normal Blouses"
            allowCustomizable
          />
        )}
        {section === "embroidering-blouse" && (
          <OwnerCategoryManager
            categorySlug="embroidering-blouse"
            categoryTitle="Embroidering Blouses"
            allowCustomizable
          />
        )}
        {section === "marriage-blouse" && (
          <OwnerCategoryManager
            categorySlug="marriage-blouse"
            categoryTitle="Marriage Blouses"
            allowCustomizable
          />
        )}

        {section === "orders" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-serif text-2xl font-bold text-maroon">Orders & Billing</h2>
              <input
                type="text"
                placeholder="Search Order ID, name, or phone..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm sm:w-72"
              />
            </div>

            {filteredOrders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-lg font-bold text-maroon">{o.order_code}</span>
                    {o.is_new && (
                      <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold text-charcoal">
                        NEW
                      </span>
                    )}
                    <span className="rounded-full bg-stone-100 px-3 py-0.5 text-xs font-semibold">
                      {o.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => copyOrderDetails(o)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold hover:bg-stone-50"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy details
                    </button>
                    <a
                      href={`${API_BASE}/owner/orders/${o.id}/bill/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        e.preventDefault();
                        fetch(`${API_BASE}/owner/orders/${o.id}/bill/pdf`, {
                          headers: { Authorization: `Bearer ${token}` },
                        })
                          .then((r) => r.blob())
                          .then((blob) => {
                            const url = URL.createObjectURL(blob);
                            window.open(url, "_blank");
                          });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-maroon px-3 py-1.5 text-xs font-semibold text-maroon hover:bg-maroon/5"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF Bill
                    </a>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 text-xs text-stone-700">
                  <div>
                    <p>
                      <strong>Customer:</strong> {o.customer.name} ({o.customer.phone_number})
                    </p>
                    <p>
                      <strong>WhatsApp:</strong> {o.customer.whatsapp_number}
                    </p>
                    <p>
                      <strong>Address:</strong> {o.customer.full_address}, {o.customer.city} -{" "}
                      {o.customer.pincode}
                    </p>
                  </div>
                  <div>
                    <p>
                      <strong>Total Bill:</strong> ₹{Number(o.bill?.final_total || 0).toFixed(2)}
                    </p>
                    <p>
                      <strong>Payment Status:</strong> {o.payment?.status || "Pending"}
                    </p>
                    <p>
                      <strong>Delivery:</strong>{" "}
                      {o.delivery?.delivery_date
                        ? `${o.delivery.delivery_date} at ${o.delivery.delivery_time}`
                        : "Not set yet"}
                    </p>
                  </div>
                </div>

                {/* Status & Payment Controls */}
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100">
                  <select
                    value={o.status}
                    onChange={async (e) => {
                      await apiFetch(
                        `/owner/orders/${o.id}/status`,
                        { method: "PATCH", body: JSON.stringify({ status: e.target.value }) },
                        true
                      );
                      loadDashboardData();
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <select
                    value={o.payment?.status || "Pending"}
                    onChange={async (e) => {
                      await apiFetch(
                        `/owner/orders/${o.id}/payment`,
                        { method: "PUT", body: JSON.stringify({ status: e.target.value }) },
                        true
                      );
                      loadDashboardData();
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="Pending">Payment: Pending</option>
                    <option value="Paid">Payment: Paid (Verified)</option>
                    <option value="Failed">Payment: Failed</option>
                  </select>

                  <button
                    onClick={() => {
                      setDelOrderId(o.id);
                      setDelDate(o.delivery?.delivery_date || "");
                      setDelTime(o.delivery?.delivery_time || "");
                      setDelAddr(o.delivery?.delivery_address || "");
                      setDelInst(o.delivery?.delivery_instructions || "");
                      setSection("delivery");
                    }}
                    className="rounded-lg bg-maroon/10 px-3 py-1.5 text-xs font-semibold text-maroon hover:bg-maroon/20"
                  >
                    Set Delivery Time →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === "measurements" && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold text-maroon">Customer Measurements</h2>
            {measurements.map((m) => (
              <div key={m.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm text-xs space-y-2">
                <div className="flex justify-between font-bold text-sm text-maroon">
                  <span>
                    {m.order_code} — {m.customer_name} ({m.phone_number})
                  </span>
                  <span>{m.blouse_type}</span>
                </div>
                {m.selected_design_name && <p>Design: {m.selected_design_name}</p>}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                  <div>Shoulder: {m.shoulder}&quot;</div>
                  <div>Chest: {m.chest}&quot;</div>
                  <div>Bust: {m.bust ?? "-"}&quot;</div>
                  <div>Waist: {m.waist}&quot;</div>
                  <div>Length: {m.blouse_length}&quot;</div>
                  <div>Sleeve Len: {m.sleeve_length}&quot;</div>
                  <div>Sleeve Round: {m.sleeve_round}&quot;</div>
                  <div>Armhole: {m.armhole}&quot;</div>
                  <div>Front Neck: {m.front_neck}&quot;</div>
                  <div>Back Neck: {m.back_neck}&quot;</div>
                </div>
                {m.additional_instructions && <p className="text-stone-600">Notes: {m.additional_instructions}</p>}
              </div>
            ))}
          </div>
        )}

        {section === "customers" && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold text-maroon">Customer Directory ({customers.length})</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {customers.map((c) => (
                <div key={c.id} className="rounded-2xl border border-stone-200 bg-white p-4 text-xs space-y-1">
                  <p className="font-bold text-sm text-maroon">{c.name}</p>
                  <p>Phone: {c.phone_number} | WhatsApp: {c.whatsapp_number}</p>
                  <p>{c.full_address}, {c.city}, {c.state} - {c.pincode}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "delivery" && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="font-serif text-2xl font-bold text-maroon">Delivery Management</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!delOrderId) return;
                const res = await apiFetch<{ whatsapp_link: string; whatsapp_message: string }>(
                  `/owner/orders/${delOrderId}/delivery`,
                  {
                    method: "PUT",
                    body: JSON.stringify({
                      delivery_date: delDate,
                      delivery_time: delTime,
                      delivery_address: delAddr || undefined,
                      delivery_instructions: delInst || undefined,
                      delivery_status: "Scheduled",
                      qr_code_id: delQrId || undefined,
                    }),
                  },
                  true
                );
                setWaResult({ link: res.whatsapp_link, msg: res.whatsapp_message });
                loadDashboardData();
              }}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Select Order *</label>
                <select
                  required
                  value={delOrderId}
                  onChange={(e) => setDelOrderId(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Choose Order --</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_code} — {o.customer.name} ({o.customer.phone_number})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Delivery Date *</label>
                  <input
                    type="date"
                    required
                    value={delDate}
                    onChange={(e) => setDelDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Delivery Time *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 5:30 PM"
                    value={delTime}
                    onChange={(e) => setDelTime(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Payment QR Code</label>
                <select
                  value={delQrId}
                  onChange={(e) => setDelQrId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="">Use Default Published QR</option>
                  {qrs.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Delivery Instructions (optional)"
                value={delInst}
                onChange={(e) => setDelInst(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-maroon px-6 py-2.5 text-sm font-semibold text-white"
              >
                Save Delivery Schedule
              </button>
            </form>

            {waResult && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                <p className="text-xs text-emerald-900">{waResult.msg}</p>
                <a
                  href={waResult.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" /> Send on WhatsApp
                </a>
              </div>
            )}
          </div>
        )}

        {section === "qr" && (
          <div className="space-y-6">
            <h2 className="font-serif text-2xl font-bold text-maroon">Payment QR Management</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!qrFile) return;
                const compressed = await compressImage(qrFile);
                const form = new FormData();
                form.append("title", qrTitle);
                form.append("payment_instructions", qrInst);
                form.append("is_published", "true");
                form.append("image", compressed);
                await apiFetch("/owner/payment-qrs", { method: "POST", body: form }, true);
                setQrFile(null);
                setQrInst("");
                loadDashboardData();
              }}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4 max-w-xl"
            >
              <input
                type="text"
                required
                value={qrTitle}
                onChange={(e) => setQrTitle(e.target.value)}
                placeholder="QR Title (e.g., GPay / PhonePe UPI)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={qrInst}
                onChange={(e) => setQrInst(e.target.value)}
                placeholder="Payment Instructions (optional)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="file"
                required
                accept="image/*"
                onChange={(e) => setQrFile(e.target.files?.[0] || null)}
                className="text-xs"
              />
              <button type="submit" className="rounded-xl bg-maroon px-6 py-2.5 text-sm font-semibold text-white">
                Upload & Publish QR
              </button>
            </form>

            <div className="grid gap-4 sm:grid-cols-3">
              {qrs.map((q) => (
                <div key={q.id} className="rounded-2xl border border-stone-200 bg-white p-4 text-center space-y-2">
                  <img src={mediaUrl(q.qr_image_url)} alt={q.title} className="mx-auto h-40 w-40 object-contain" />
                  <p className="font-bold text-sm">{q.title}</p>
                  <p className="text-xs text-stone-500">{q.is_published ? "Published" : "Hidden"}</p>
                  <button
                    onClick={async () => {
                      await apiFetch(`/owner/payment-qrs/${q.id}`, { method: "DELETE" }, true);
                      loadDashboardData();
                    }}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "settings" && (
          <div className="max-w-xl space-y-4">
            <h2 className="font-serif text-2xl font-bold text-maroon">Boutique Contact Settings</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(
                  "/owner/settings",
                  { method: "PUT", body: JSON.stringify(shopSettings) },
                  true
                );
                alert("Settings saved!");
              }}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={shopSettings.whatsapp_number}
                  onChange={(e) =>
                    setShopSettings({ ...shopSettings, whatsapp_number: e.target.value })
                  }
                  placeholder="e.g., 919876543210"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Call Number</label>
                <input
                  type="text"
                  value={shopSettings.call_number}
                  onChange={(e) => setShopSettings({ ...shopSettings, call_number: e.target.value })}
                  placeholder="e.g., +91 98765 43210"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Google Maps Location Link
                </label>
                <input
                  type="url"
                  value={shopSettings.location_url}
                  onChange={(e) => setShopSettings({ ...shopSettings, location_url: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Shop Address</label>
                <textarea
                  rows={2}
                  value={shopSettings.shop_address}
                  onChange={(e) => setShopSettings({ ...shopSettings, shop_address: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-maroon px-6 py-2.5 text-sm font-semibold text-white"
              >
                Save Settings
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
