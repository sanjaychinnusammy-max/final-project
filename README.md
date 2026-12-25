# SANJAY AND PRIYA'S BOUTIQUE AND DESIGNING

Complete Full-Stack Boutique & Tailoring Management Web Application built with **React (TypeScript + Tailwind CSS)**, **Python FastAPI**, **SQLAlchemy + Alembic**, and **MySQL** (with SQLite fallback for instant local development).

---

## 1. Project Folder Structure

```text
d:\final project\
├── .env.example
├── README.md
├── backend\
│   ├── alembic.ini
│   ├── alembic\
│   │   ├── env.py
│   │   └── script.py.mako
│   ├── requirements.txt
│   ├── app\
│   │   ├── main.py              # FastAPI app, CORS, static uploads, startup seed
│   │   ├── config.py            # Environment settings (Pydantic)
│   │   ├── database.py          # SQLAlchemy engine & session
│   │   ├── models.py            # 16 normalized DB tables (15 core + shop_settings)
│   │   ├── schemas.py           # Strict Pydantic v2 validation schemas
│   │   ├── security.py          # bcrypt password hashing + JWT owner auth
│   │   ├── seed.py              # Seeds initial owner, 6 categories, shop settings
│   │   ├── routers\
│   │   │   ├── auth.py          # /api/auth/login, /api/auth/me
│   │   │   ├── public.py        # Customer storefront, order submission, lookup, PDF
│   │   │   └── owner.py         # Protected Owner Dashboard APIs
│   │   └── services\
│   │       ├── storage.py       # Local / Cloudinary image & video upload validation
│   │       ├── pdf_bill.py      # ReportLab downloadable PDF invoice generator
│   │       └── notifications.py # Dashboard alerts, SMTP email, WhatsApp links/API
│   └── tests\
│       └── test_end_to_end.py   # Full end-to-end pytest suite
└── frontend\
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vite.config.ts
    └── src\
        ├── App.tsx              # Routes: "/" (Customer) and "/owner" (Owner)
        ├── types.ts             # TypeScript interfaces
        ├── i18n.ts              # English & Tamil (EN / தமிழ்) toggle strings
        ├── api\client.ts        # Typed fetch client + JWT helper
        ├── utils\imageCompress.ts # Client-side image compression before upload
        ├── components\
        │   ├── CartDrawer.tsx
        │   └── OwnerCategoryManager.tsx
        └── pages\
            ├── CustomerHome.tsx # Video + 5 interactive boxes + Cart & Lookup
            └── OwnerDashboard.tsx # Login + Overview + 6 category managers + Orders/Billing/Delivery/QR
```

---

## 2. Database Schema (SQLAlchemy + MySQL)

Tables in `backend/app/models.py`:
1. `owners` — Owner credentials (`bcrypt` hash) and role
2. `customers` — Name, WhatsApp, phone, alternative phone, address, city, state, pincode, location URL
3. `categories` — 6 fixed categories (`sarees`, `chudidhars`, `nighties`, `normal-blouse`, `embroidering-blouse`, `marriage-blouse`)
4. `products` — Category FK, name, description, price, `is_published`, `customizable`
5. `product_images` — Product FK, `image_url`, `is_primary`
6. `measurement_videos` — Title, description, `video_url`, `is_published`
7. `orders` — Unique `order_code` (`SPB-YYYYMMDD-XXXXX`), customer FK, 7-step `status`, `is_new`
8. `order_items` — Order FK, product FK, historical `unit_price` snapshot, `quantity`, `customization_notes`
9. `measurements` — Order FK, customer FK, `blouse_type`, `selected_design_name`, `unit`, shoulder, chest, bust, waist, blouse_length, sleeve_length, sleeve_round, armhole, front_neck, back_neck, additional notes
10. `bills` — Subtotal, `additional_charges`, `discount`, `final_total`
11. `payment_qr_codes` — Title, `qr_image_url`, `payment_instructions`, `is_published`
12. `payments` — Order FK, QR FK, amount, `status` (`Pending`/`Paid`/`Failed`), `verified_by_owner`
13. `delivery_details` — Order FK, `delivery_date`, `delivery_time`, `delivery_address`, `delivery_instructions`, `delivery_status`, `whatsapp_notified`
14. `notifications` — Order FK, title, message, channel, `is_read`
15. `order_status_history` — Order FK, status, note, `changed_at`
16. `shop_settings` — Shop name, WhatsApp number, call number, Google Maps link, shop address

---

## 3. Key API Endpoints

### Public Customer APIs (`/api/public`)
- `GET /api/public/categories` — List all 6 categories
- `GET /api/public/products?category_slug=&group_type=` — Published products only
- `GET /api/public/video` — Published measurement video
- `GET /api/public/settings` — Shop WhatsApp, call, and location info
- `GET /api/public/payment-qr` — Active published payment QR
- `POST /api/public/orders` — Submit cart items + measurements + customer contact details
- `GET /api/public/orders/lookup?phone_number=...&order_code=...` — Customer views **only their own** orders, delivery date/time, and QR code
- `GET /api/public/orders/{order_code}/bill/pdf?phone_number=...` — Download PDF bill (verified by phone number)

### Owner Dashboard APIs (`/api/owner`, JWT Bearer Required)
- `POST /api/auth/login` — Owner login returning JWT
- `GET /api/owner/overview` — Counts for products, customers, new/processing/delivered orders, pending payments
- `GET /api/owner/notifications`, `POST /api/owner/notifications/read-all`
- `GET/POST/PUT/DELETE /api/owner/videos` — Upload, replace, publish, delete measurement video
- `GET/POST/PUT/DELETE /api/owner/products` — Independent management per `category_slug`
- `GET /api/owner/orders`, `PATCH /api/owner/orders/{id}/status`, `PUT /api/owner/orders/{id}/bill`, `GET /api/owner/orders/{id}/bill/pdf`
- `PUT /api/owner/orders/{id}/payment` — Manual payment verification by owner
- `PUT /api/owner/orders/{id}/delivery` — Set delivery date/time & generate WhatsApp message link
- `GET /api/owner/customers`, `GET /api/owner/measurements`
- `GET/POST/PUT/DELETE /api/owner/payment-qrs`
- `GET/PUT /api/owner/settings`

---

## 4. Local Setup & Running

### Prerequisites
- Python 3.11+
- Node.js 18+ & npm
- MySQL 8+ (for production; SQLite works automatically for local testing)

### Step 1: Environment Variables
Copy `.env.example` to `.env` in the project root and update `SECRET_KEY`, `OWNER_EMAIL`, `OWNER_PASSWORD`, and `DATABASE_URL`.

### Step 2: Run Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### Step 3: Run MySQL Migrations (Production)
When using MySQL (`DATABASE_URL=mysql+pymysql://user:pass@host:3306/boutique_db`):
```powershell
cd backend
alembic revision --autogenerate -m "initial schema"
alembic upgrade head
```

### Step 4: Run Frontend
```powershell
cd frontend
npm install
npm run dev
```
- Customer Website: `http://localhost:5173/`
- Owner Dashboard: `http://localhost:5173/owner`

---

## 5. Production Deployment Guide

1. **Database**: Provision a managed MySQL 8 database (AWS RDS, Railway, or PlanetScale/DigitalOcean) and set `DATABASE_URL`.
2. **Storage**: Set `STORAGE_BACKEND=cloudinary` and add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` so uploaded product photos, videos, and QR codes persist across container restarts.
3. **Backend**: Deploy `backend/` to Render, Railway, or an Ubuntu VPS behind Nginx + HTTPS with `uvicorn app.main:app --host 0.0.0.0 --port 8000`.
4. **Frontend**: Build `frontend/` (`npm run build`) and deploy `frontend/dist/` to Vercel or Netlify, setting `VITE_API_BASE_URL=https://your-api-domain.com/api`.

---

## 6. Inputs Required From You Before Going Live
1. **Owner Login Email & Strong Password** (`OWNER_EMAIL`, `OWNER_PASSWORD` in `.env`)
2. **Shop Contact Details** (in Owner Dashboard → Settings):
   - Shop WhatsApp Number
   - Shop Call Number
   - Google Maps Location Link & Shop Address
3. **Payment QR Image** (upload in Owner Dashboard → Payment QR)
4. **Measurement Guide Video** (upload in Owner Dashboard → Measurement Video)
5. **Optional External Keys** (in `.env`):
   - `DATABASE_URL` (MySQL connection string)
   - `CLOUDINARY_*` keys (for cloud media storage)
   - `SMTP_*` keys (for email alerts on new orders)
   - `WHATSAPP_API_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` (if using automated WhatsApp Business Cloud API instead of click-to-chat)
#   f i n a l - p r o j e c t  
 