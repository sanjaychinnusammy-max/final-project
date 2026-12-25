import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  PlayCircle,
  Ruler,
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { API_BASE, apiFetch, mediaUrl } from "../api/client";
import { CartDrawer } from "../components/CartDrawer";
import { Lang, translations } from "../i18n";
import {
  CartItem,
  Category,
  CustomerPayload,
  MeasurementPayload,
  MeasurementVideo,
  OrderOut,
  Product,
  PublicOrderLookup,
  ShopSettings,
} from "../types";

const COLLECTION_TABS = [
  { slug: "sarees", label: "Sarees", labelTa: "சேலைகள்" },
  { slug: "chudidhars", label: "Chudidhars", labelTa: "சுடிதார்" },
  { slug: "nighties", label: "Nighties", labelTa: "நைட்டிகள்" },
];

const BLOUSE_TABS = [
  { slug: "normal-blouse", label: "Normal Blouse", labelTa: "சாதாரண பிளவுஸ்" },
  { slug: "embroidering-blouse", label: "Embroidering Blouse", labelTa: "எம்பிராய்டரி பிளவுஸ்" },
  { slug: "marriage-blouse", label: "Marriage Blouse", labelTa: "திருமண பிளவுஸ்" },
];

const EMPTY_MEASUREMENTS: MeasurementPayload = {
  blouse_type: "Normal Blouse",
  selected_design_name: "",
  unit: "inches",
  shoulder: 14,
  chest: 36,
  bust: 36,
  waist: 30,
  blouse_length: 14.5,
  sleeve_length: 6,
  sleeve_round: 12,
  armhole: 15,
  front_neck: 6.5,
  back_neck: 9,
  additional_measurements: "",
  additional_instructions: "",
};

const EMPTY_CUSTOMER: CustomerPayload = {
  name: "",
  whatsapp_number: "",
  phone_number: "",
  alternative_number: "",
  full_address: "",
  city: "",
  state: "Tamil Nadu",
  pincode: "",
  location_url: "",
  additional_instructions: "",
};

export function CustomerHome() {
  const [lang, setLang] = useState<Lang>("en");
  const t = translations[lang];

  const [video, setVideo] = useState<MeasurementVideo | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);

  const [activeCollectionTab, setActiveCollectionTab] = useState("sarees");
  const [activeBlouseTab, setActiveBlouseTab] = useState("normal-blouse");
  const [qtyMap, setQtyMap] = useState<Record<number, number>>({});
  const [customNoteMap, setCustomNoteMap] = useState<Record<number, string>>({});

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [includeMeasurements, setIncludeMeasurements] = useState(true);
  const [measurements, setMeasurements] = useState<MeasurementPayload>(EMPTY_MEASUREMENTS);
  const [customer, setCustomer] = useState<CustomerPayload>(EMPTY_CUSTOMER);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<OrderOut | null>(null);

  // Box 5: Lookup
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupOrderCode, setLookupOrderCode] = useState("");
  const [lookupResults, setLookupResults] = useState<PublicOrderLookup[] | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<Category[]>("/public/categories").catch(() => []),
      apiFetch<Product[]>("/public/products").catch(() => []),
      apiFetch<MeasurementVideo | null>("/public/video").catch(() => null),
      apiFetch<ShopSettings>("/public/settings").catch(() => null),
    ]).then(([cats, prods, vid, shop]) => {
      setCategories(cats);
      setProducts(prods);
      setVideo(vid);
      if (shop) setSettings(shop);
    });
  }, []);

  const addToCart = (product: Product) => {
    const qty = qtyMap[product.id] || 1;
    const note = customNoteMap[product.id] || "";
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: i.quantity + qty, customization_notes: note || i.customization_notes }
            : i
        );
      }
      return [...prev, { product, quantity: qty, customization_notes: note }];
    });
    setCartOpen(true);
  };

  const selectBlouseForMeasurements = (product: Product) => {
    const catName =
      categories.find((c) => c.slug === product.category_slug)?.name ||
      BLOUSE_TABS.find((b) => b.slug === product.category_slug)?.label ||
      "Normal Blouse";
    setIncludeMeasurements(true);
    setMeasurements((prev) => ({
      ...prev,
      blouse_type: catName,
      selected_design_name: product.name,
    }));
    addToCart(product);
    setCartOpen(false);
    document.getElementById("box-3")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleOrderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setCreatedOrder(null);

    if (cart.length === 0 && !includeMeasurements) {
      setSubmitError("Please add at least one product to cart or enable blouse measurements.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer,
        items: cart.map((c) => ({
          product_id: c.product.id,
          quantity: c.quantity,
          customization_notes: c.customization_notes || undefined,
        })),
        measurement: includeMeasurements ? measurements : null,
      };
      const order = await apiFetch<OrderOut>("/public/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setCreatedOrder(order);
      setCart([]);
      setLookupPhone(customer.phone_number);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit order");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError("");
    setLookupLoading(true);
    try {
      const params = new URLSearchParams({ phone_number: lookupPhone.trim() });
      if (lookupOrderCode.trim()) params.set("order_code", lookupOrderCode.trim());
      const res = await apiFetch<PublicOrderLookup[]>(`/public/orders/lookup?${params.toString()}`);
      setLookupResults(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLookupLoading(false);
    }
  };

  const collectionProducts = products.filter((p) => p.category_slug === activeCollectionTab);
  const blouseProducts = products.filter((p) => p.category_slug === activeBlouseTab);

  const waHref = settings?.whatsapp_number
    ? `https://wa.me/${settings.whatsapp_number.replace(/\D/g, "")}`
    : "#";
  const callHref = settings?.call_number ? `tel:${settings.call_number}` : "#";

  return (
    <div className="min-h-screen bg-ivory text-charcoal">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-gold/30 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="font-serif text-lg sm:text-xl font-bold tracking-wide text-maroon">
              {t.shopName}
            </h1>
            <p className="text-xs text-stone-500">{t.tagline}</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setLang(lang === "en" ? "ta" : "en")}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-100"
            >
              <Globe className="h-3.5 w-3.5 text-maroon" />
              {lang === "en" ? "தமிழ்" : "English"}
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-full bg-maroon px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-maroon-dark"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{t.cart}</span>
              {cart.length > 0 && (
                <span className="ml-0.5 rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-bold text-charcoal">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </span>
              )}
            </button>
            <Link
              to="/owner"
              className="inline-flex items-center gap-1 rounded-full border border-maroon/30 px-3 py-1.5 text-xs font-medium text-maroon hover:bg-maroon/5"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.ownerLogin}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-10">
        {/* Basic Video for Measurements */}
        <section className="rounded-2xl border border-gold/30 bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex items-center gap-2.5 mb-3">
            <PlayCircle className="h-6 w-6 text-maroon" />
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon">
              {t.videoTitle}
            </h2>
          </div>
          {video ? (
            <div className="grid gap-5 md:grid-cols-3 items-center">
              <div className="md:col-span-2 overflow-hidden rounded-xl bg-black aspect-video">
                <video
                  src={mediaUrl(video.video_url)}
                  controls
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-lg font-semibold text-charcoal">{video.title}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {video.description || "Watch this quick guide before taking your blouse measurements."}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-stone-300 bg-ivory p-8 text-center text-sm text-stone-500">
              {t.noVideo}
            </div>
          )}
        </section>

        {/* Quick Navigation Strip for the 5 Boxes */}
        <nav className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { id: "#box-1", label: "1. Collections", icon: Sparkles },
            { id: "#box-2", label: "2. Blouses", icon: Sparkles },
            { id: "#box-3", label: "3. Measurements", icon: Ruler },
            { id: "#box-4", label: "4. Contact & Order", icon: Phone },
            { id: "#box-5", label: "5. Delivery & QR", icon: Truck },
          ].map((item) => (
            <a
              key={item.id}
              href={item.id}
              className="flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-white px-3 py-3 text-xs sm:text-sm font-semibold text-maroon shadow-sm transition hover:bg-maroon hover:text-white"
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        {/* BOX 1: Collections (Sarees, Chudidhars, Nighties) */}
        <section id="box-1" className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon">{t.box1Title}</h2>
              <p className="text-sm text-stone-500">{t.box1Sub}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {COLLECTION_TABS.map((tab) => (
                <button
                  key={tab.slug}
                  onClick={() => setActiveCollectionTab(tab.slug)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    activeCollectionTab === tab.slug
                      ? "bg-maroon text-white shadow"
                      : "bg-ivory text-charcoal border border-stone-200 hover:border-maroon"
                  }`}
                >
                  {lang === "ta" ? tab.labelTa : tab.label}
                </button>
              ))}
            </div>
          </div>

          {collectionProducts.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-500">
              No items published in this category yet.
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {collectionProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-ivory/40 transition hover:shadow-md"
                >
                  <img
                    src={
                      mediaUrl(product.images[0]?.image_url) ||
                      "https://placehold.co/600x450?text=Boutique+Collection"
                    }
                    alt={product.name}
                    className="h-56 w-full object-cover"
                  />
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-serif text-lg font-semibold text-charcoal">{product.name}</h3>
                    {product.description && (
                      <p className="mt-1 text-xs text-stone-600 line-clamp-2">{product.description}</p>
                    )}
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-lg font-bold text-maroon">
                        ₹{Number(product.price).toFixed(2)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs text-stone-500">Qty:</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={qtyMap[product.id] || 1}
                          onChange={(e) =>
                            setQtyMap({ ...qtyMap, [product.id]: Math.max(1, Number(e.target.value)) })
                          }
                          className="w-14 rounded-lg border border-stone-300 px-2 py-1 text-xs text-center"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => addToCart(product)}
                      className="mt-4 w-full rounded-xl bg-maroon py-2.5 text-sm font-semibold text-white hover:bg-maroon-dark"
                    >
                      {t.addToCart}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* BOX 2: Blouse Stitching & Designing */}
        <section id="box-2" className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon">{t.box2Title}</h2>
              <p className="text-sm text-stone-500">{t.box2Sub}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {BLOUSE_TABS.map((tab) => (
                <button
                  key={tab.slug}
                  onClick={() => setActiveBlouseTab(tab.slug)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    activeBlouseTab === tab.slug
                      ? "bg-maroon text-white shadow"
                      : "bg-ivory text-charcoal border border-stone-200 hover:border-maroon"
                  }`}
                >
                  {lang === "ta" ? tab.labelTa : tab.label}
                </button>
              ))}
            </div>
          </div>

          {blouseProducts.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-500">
              No blouse designs published in this category yet.
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {blouseProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-ivory/40 transition hover:shadow-md"
                >
                  <img
                    src={
                      mediaUrl(product.images[0]?.image_url) ||
                      "https://placehold.co/600x450?text=Blouse+Design"
                    }
                    alt={product.name}
                    className="h-56 w-full object-cover"
                  />
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-serif text-lg font-semibold text-charcoal">{product.name}</h3>
                    {product.description && (
                      <p className="mt-1 text-xs text-stone-600 line-clamp-2">{product.description}</p>
                    )}
                    <p className="mt-2 text-lg font-bold text-maroon">
                      ₹{Number(product.price).toFixed(2)}
                    </p>
                    <input
                      type="text"
                      placeholder="Custom neck/sleeve note (optional)"
                      value={customNoteMap[product.id] || ""}
                      onChange={(e) =>
                        setCustomNoteMap({ ...customNoteMap, [product.id]: e.target.value })
                      }
                      className="mt-3 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                    />
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        onClick={() => addToCart(product)}
                        className="rounded-xl border border-maroon py-2 text-xs font-semibold text-maroon hover:bg-maroon/5"
                      >
                        {t.addToCart}
                      </button>
                      <button
                        onClick={() => selectBlouseForMeasurements(product)}
                        className="rounded-xl bg-maroon py-2 text-xs font-semibold text-white hover:bg-maroon-dark"
                      >
                        {t.selectBlouse}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* BOX 3 & BOX 4: Blouse Measurements + Customer Contact & Order Submit */}
        <form onSubmit={handleOrderSubmit} className="space-y-10">
          {/* BOX 3 */}
          <section id="box-3" className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon">{t.box3Title}</h2>
                <p className="text-sm text-stone-500">{t.box3Sub}</p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-charcoal cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMeasurements}
                  onChange={(e) => setIncludeMeasurements(e.target.checked)}
                  className="h-4 w-4 accent-maroon"
                />
                Include Blouse Measurements with Order
              </label>
            </div>

            {includeMeasurements && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Blouse Category *
                  </label>
                  <select
                    value={measurements.blouse_type}
                    onChange={(e) => setMeasurements({ ...measurements, blouse_type: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="Normal Blouse">Normal Blouse</option>
                    <option value="Embroidering Blouse">Embroidering Blouse</option>
                    <option value="Marriage Blouse">Marriage Blouse</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Selected Design Name (optional)
                  </label>
                  <input
                    type="text"
                    value={measurements.selected_design_name || ""}
                    onChange={(e) =>
                      setMeasurements({ ...measurements, selected_design_name: e.target.value })
                    }
                    placeholder="e.g., Bridal Aari Maggam Work"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>

                {(
                  [
                    ["shoulder", "Shoulder (inches) *"],
                    ["chest", "Chest (inches) *"],
                    ["bust", "Bust (inches)"],
                    ["waist", "Waist (inches) *"],
                    ["blouse_length", "Blouse Length (inches) *"],
                    ["sleeve_length", "Sleeve Length (inches) *"],
                    ["sleeve_round", "Sleeve Round (inches) *"],
                    ["armhole", "Armhole (inches) *"],
                    ["front_neck", "Front Neck Depth (inches) *"],
                    ["back_neck", "Back Neck Depth (inches) *"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">{label}</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="100"
                      required={field !== "bust"}
                      value={measurements[field] ?? ""}
                      onChange={(e) =>
                        setMeasurements({
                          ...measurements,
                          [field]: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                ))}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Additional Measurements
                  </label>
                  <input
                    type="text"
                    value={measurements.additional_measurements || ""}
                    onChange={(e) =>
                      setMeasurements({ ...measurements, additional_measurements: e.target.value })
                    }
                    placeholder="e.g., Apex point, boat neck width"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Additional Stitching Instructions
                  </label>
                  <input
                    type="text"
                    value={measurements.additional_instructions || ""}
                    onChange={(e) =>
                      setMeasurements({ ...measurements, additional_instructions: e.target.value })
                    }
                    placeholder="e.g., Pad needed, back hook, tassels"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </section>

          {/* BOX 4: Boutique Contact + Customer Contact Details */}
          <section id="box-4" className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon mb-1">{t.box4Title}</h2>
            <p className="text-sm text-stone-500 mb-6">{t.box4Sub}</p>

            {/* Boutique Direct Contact Strip */}
            <div className="mb-7 grid gap-3 sm:grid-cols-3 rounded-xl border border-gold/40 bg-ivory p-4">
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-5 w-5" />
                <div>
                  <div>{t.whatsappUs}</div>
                  <div className="text-xs font-normal opacity-90">
                    {settings?.whatsapp_number || "Not configured yet"}
                  </div>
                </div>
              </a>
              <a
                href={callHref}
                className="flex items-center gap-3 rounded-lg bg-maroon px-4 py-3 text-sm font-semibold text-white hover:bg-maroon-dark"
              >
                <Phone className="h-5 w-5" />
                <div>
                  <div>{t.callUs}</div>
                  <div className="text-xs font-normal opacity-90">
                    {settings?.call_number || "Not configured yet"}
                  </div>
                </div>
              </a>
              <a
                href={settings?.location_url || "#"}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-lg border border-maroon/30 bg-white px-4 py-3 text-sm font-semibold text-maroon hover:bg-maroon/5"
              >
                <MapPin className="h-5 w-5 shrink-0" />
                <div className="truncate">
                  <div>{t.viewMap}</div>
                  <div className="text-xs font-normal text-stone-500 truncate">
                    {settings?.shop_address || "View on Google Maps"}
                  </div>
                </div>
              </a>
            </div>

            {/* Customer Details Form */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  WhatsApp Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customer.whatsapp_number}
                  onChange={(e) => setCustomer({ ...customer, whatsapp_number: e.target.value })}
                  placeholder="e.g., 9876543210"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Call Confirmation Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={customer.phone_number}
                  onChange={(e) => setCustomer({ ...customer, phone_number: e.target.value })}
                  placeholder="e.g., 9876543210"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Alternative Number (optional)
                </label>
                <input
                  type="tel"
                  value={customer.alternative_number || ""}
                  onChange={(e) => setCustomer({ ...customer, alternative_number: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Full Address *
                </label>
                <input
                  type="text"
                  required
                  value={customer.full_address}
                  onChange={(e) => setCustomer({ ...customer, full_address: e.target.value })}
                  placeholder="Door No, Street, Area"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={customer.city}
                  onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={customer.state}
                  onChange={(e) => setCustomer({ ...customer, state: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  value={customer.pincode}
                  onChange={(e) => setCustomer({ ...customer, pincode: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Location / Landmark
                </label>
                <input
                  type="text"
                  value={customer.location_url || ""}
                  onChange={(e) => setCustomer({ ...customer, location_url: e.target.value })}
                  placeholder="Google Maps link or landmark"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Additional Instructions
                </label>
                <input
                  type="text"
                  value={customer.additional_instructions || ""}
                  onChange={(e) =>
                    setCustomer({ ...customer, additional_instructions: e.target.value })
                  }
                  placeholder="Preferred call time or delivery notes"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {submitError && (
              <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                {submitError}
              </div>
            )}

            {createdOrder && (
              <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Order Submitted Successfully! Your Order ID is: {createdOrder.order_code}
                  </p>
                  <p className="text-xs mt-1">
                    Save this Order ID or use your phone number in Box 5 below to check your delivery
                    date, time, PDF bill, and payment QR code.
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 w-full sm:w-auto rounded-xl bg-maroon px-8 py-3.5 text-sm font-bold text-white shadow-md hover:bg-maroon-dark disabled:opacity-50"
            >
              {submitting ? "Submitting..." : t.submitOrder}
            </button>
          </section>
        </form>

        {/* BOX 5: Delivery Time & Payment Details */}
        <section id="box-5" className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon mb-1">{t.box5Title}</h2>
          <p className="text-sm text-stone-500 mb-5">{t.box5Sub}</p>

          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3 mb-6">
            <input
              type="tel"
              required
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="Enter your phone number (e.g., 9876543210)"
              className="flex-1 rounded-xl border border-stone-300 px-4 py-2.5 text-sm"
            />
            <input
              type="text"
              value={lookupOrderCode}
              onChange={(e) => setLookupOrderCode(e.target.value)}
              placeholder="Order ID (optional)"
              className="sm:w-52 rounded-xl border border-stone-300 px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-maroon px-6 py-2.5 text-sm font-semibold text-white hover:bg-maroon-dark"
            >
              <Search className="h-4 w-4" />
              {lookupLoading ? "Checking..." : t.lookupBtn}
            </button>
          </form>

          {lookupError && (
            <p className="text-sm text-red-600 mb-4">{lookupError}</p>
          )}

          {lookupResults && lookupResults.length === 0 && (
            <p className="rounded-xl bg-ivory p-6 text-center text-sm text-stone-500">
              No orders found for this phone number.
            </p>
          )}

          {lookupResults && lookupResults.length > 0 && (
            <div className="space-y-5">
              {lookupResults.map((order) => {
                const hasDelivery = Boolean(order.delivery?.delivery_date || order.delivery?.delivery_time);
                const qr = order.published_qr;
                return (
                  <div
                    key={order.order_code}
                    className="rounded-xl border border-gold/40 bg-ivory/60 p-5 grid gap-5 md:grid-cols-3"
                  >
                    <div className="md:col-span-2 space-y-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-lg font-bold text-maroon">
                          {order.order_code}
                        </span>
                        <span className="rounded-full bg-maroon/10 px-3 py-0.5 text-xs font-semibold text-maroon">
                          {order.status}
                        </span>
                        <span className="rounded-full bg-stone-200 px-3 py-0.5 text-xs font-semibold">
                          Payment: {order.payment?.status || "Pending"}
                        </span>
                      </div>

                      <p>
                        <strong>Estimated Delivery Date:</strong>{" "}
                        {hasDelivery ? order.delivery?.delivery_date : t.notSetYet}
                      </p>
                      <p>
                        <strong>Delivery Time:</strong>{" "}
                        {hasDelivery ? order.delivery?.delivery_time : t.notSetYet}
                      </p>
                      <p>
                        <strong>Delivery Address:</strong>{" "}
                        {order.delivery?.delivery_address || "On file"}
                      </p>
                      {order.delivery?.delivery_instructions && (
                        <p>
                          <strong>Delivery Instructions:</strong>{" "}
                          {order.delivery.delivery_instructions}
                        </p>
                      )}
                      <p className="text-base font-bold text-maroon pt-1">
                        Total Bill: ₹{Number(order.bill?.final_total || 0).toFixed(2)}
                      </p>

                      <a
                        href={`${API_BASE}/public/orders/${order.order_code}/bill/pdf?phone_number=${encodeURIComponent(
                          lookupPhone
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-maroon px-4 py-2 text-xs font-semibold text-maroon hover:bg-maroon hover:text-white mt-2"
                      >
                        <Download className="h-4 w-4" />
                        {t.downloadBill}
                      </a>
                    </div>

                    <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white p-4 text-center">
                      {qr ? (
                        <>
                          <p className="text-xs font-bold text-maroon mb-2">{qr.title}</p>
                          <img
                            src={mediaUrl(qr.qr_image_url)}
                            alt="Payment QR"
                            className="h-40 w-40 object-contain rounded-lg border border-stone-200"
                          />
                          {qr.payment_instructions && (
                            <p className="mt-2 text-[11px] text-stone-500">
                              {qr.payment_instructions}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-stone-400">Payment QR not set yet</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white py-6 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} SANJAY AND PRIYA&apos;S BOUTIQUE AND DESIGNING. All rights reserved.
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={(id, qty) =>
          setCart((prev) => prev.map((i) => (i.product.id === id ? { ...i, quantity: qty } : i)))
        }
        onRemove={(id) => setCart((prev) => prev.filter((i) => i.product.id !== id))}
        onProceedToCheckout={() =>
          document.getElementById("box-4")?.scrollIntoView({ behavior: "smooth" })
        }
      />
    </div>
  );
}
