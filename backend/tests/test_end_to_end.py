from io import BytesIO
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings


def test_full_boutique_end_to_end_workflow():
    with TestClient(app) as client:
        # 1. Health check & unauthenticated owner protection
        assert client.get("/api/health").status_code == 200
        assert client.get("/api/owner/overview").status_code == 401

        # 2. Owner Login (reject invalid, accept valid)
        bad_login = client.post(
            "/api/auth/login",
            json={"email": settings.OWNER_EMAIL, "password": "wrong-password"},
        )
        assert bad_login.status_code == 401

        login_resp = client.post(
            "/api/auth/login",
            json={"email": settings.OWNER_EMAIL, "password": settings.OWNER_PASSWORD},
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. Owner uploads Measurement Video -> Customer sees it
        vid_resp = client.post(
            "/api/owner/videos",
            headers=headers,
            data={"title": "How to Measure Blouse", "description": "Step by step", "is_published": "true"},
            files={"file": ("guide.mp4", BytesIO(b"fake-mp4-data"), "video/mp4")},
        )
        assert vid_resp.status_code == 201
        pub_vid = client.get("/api/public/video")
        assert pub_vid.status_code == 200
        assert pub_vid.json()["title"] == "How to Measure Blouse"

        # 4. Owner uploads Saree & Marriage Blouse -> Customer sees both
        saree_resp = client.post(
            "/api/owner/products",
            headers=headers,
            data={
                "category_slug": "sarees",
                "name": "Kanchipuram Silk Saree",
                "description": "Pure mulberry silk",
                "price": "4500.00",
                "is_published": "true",
                "customizable": "false",
            },
            files={"image": ("saree.jpg", BytesIO(b"fake-jpg-bytes"), "image/jpeg")},
        )
        assert saree_resp.status_code == 201
        saree_id = saree_resp.json()["id"]

        blouse_resp = client.post(
            "/api/owner/products",
            headers=headers,
            data={
                "category_slug": "marriage-blouse",
                "name": "Bridal Aari Maggam Blouse",
                "description": "Handcrafted bridal embroidery",
                "price": "3200.00",
                "is_published": "true",
                "customizable": "true",
            },
            files={"image": ("blouse.png", BytesIO(b"fake-png-bytes"), "image/png")},
        )
        assert blouse_resp.status_code == 201
        blouse_id = blouse_resp.json()["id"]

        pub_sarees = client.get("/api/public/products?category_slug=sarees").json()
        assert any(p["id"] == saree_id for p in pub_sarees)

        # 5. Customer submits Order with Cart + Measurements + Contact Details
        order_payload = {
            "customer": {
                "name": "Anitha Ramesh",
                "whatsapp_number": "9876543210",
                "phone_number": "9876543210",
                "alternative_number": "9876500000",
                "full_address": "12, Temple Street",
                "city": "Chennai",
                "state": "Tamil Nadu",
                "pincode": "600001",
                "location_url": "https://maps.google.com/?q=13.08,80.27",
                "additional_instructions": "Call before delivery",
            },
            "items": [
                {"product_id": saree_id, "quantity": 1},
                {"product_id": blouse_id, "quantity": 1, "customization_notes": "Deep pot back neck"},
            ],
            "measurement": {
                "blouse_type": "Marriage Blouse",
                "selected_design_name": "Bridal Aari Maggam Blouse",
                "unit": "inches",
                "shoulder": 14.0,
                "chest": 36.0,
                "bust": 37.0,
                "waist": 30.0,
                "blouse_length": 14.5,
                "sleeve_length": 6.5,
                "sleeve_round": 12.0,
                "armhole": 15.0,
                "front_neck": 6.5,
                "back_neck": 9.5,
                "additional_measurements": "Boat neck 10",
                "additional_instructions": "Add padded cups",
            },
        }
        order_resp = client.post("/api/public/orders", json=order_payload)
        assert order_resp.status_code == 201
        order_data = order_resp.json()
        order_id = order_data["id"]
        order_code = order_data["order_code"]
        assert order_code.startswith("SPB-")
        assert float(order_data["bill"]["final_total"]) == 7700.00

        # 6. Owner changes product price -> Historical order price remains 4500.00!
        price_upd = client.put(
            f"/api/owner/products/{saree_id}",
            headers=headers,
            data={"price": "5200.00"},
        )
        assert price_upd.status_code == 200
        assert float(price_upd.json()["price"]) == 5200.00

        owner_order = client.get(f"/api/owner/orders/{order_id}", headers=headers).json()
        saree_item = [i for i in owner_order["items"] if i["product_id"] == saree_id][0]
        assert float(saree_item["unit_price"]) == 4500.00

        # 7. Owner uploads Payment QR, updates status, updates bill, verifies payment, downloads PDF
        qr_resp = client.post(
            "/api/owner/payment-qrs",
            headers=headers,
            data={"title": "Boutique GPay QR", "payment_instructions": "Scan & share screenshot", "is_published": "true"},
            files={"image": ("qr.png", BytesIO(b"fake-qr-png"), "image/png")},
        )
        assert qr_resp.status_code == 201
        qr_id = qr_resp.json()["id"]

        status_resp = client.patch(
            f"/api/owner/orders/{order_id}/status",
            headers=headers,
            json={"status": "Stitching in Progress", "note": "Started aari work"},
        )
        assert status_resp.status_code == 200
        assert status_resp.json()["status"] == "Stitching in Progress"

        bill_resp = client.put(
            f"/api/owner/orders/{order_id}/bill",
            headers=headers,
            json={"additional_charges": 300, "discount": 100, "notes": "Extra piping"},
        )
        assert bill_resp.status_code == 200
        assert float(bill_resp.json()["bill"]["final_total"]) == 7900.00

        pay_resp = client.put(
            f"/api/owner/orders/{order_id}/payment",
            headers=headers,
            json={"status": "Paid", "transaction_ref": "UPI123456", "qr_code_id": qr_id},
        )
        assert pay_resp.status_code == 200
        assert pay_resp.json()["payment"]["verified_by_owner"] is True

        pdf_resp = client.get(f"/api/owner/orders/{order_id}/bill/pdf", headers=headers)
        assert pdf_resp.status_code == 200
        assert pdf_resp.headers["content-type"] == "application/pdf"
        assert pdf_resp.content.startswith(b"%PDF")

        # 8. Owner sets Delivery Date & Time -> Customer looks up ONLY their own order
        del_resp = client.put(
            f"/api/owner/orders/{order_id}/delivery",
            headers=headers,
            json={
                "delivery_date": "2026-12-30",
                "delivery_time": "05:30 PM",
                "delivery_status": "Scheduled",
                "qr_code_id": qr_id,
            },
        )
        assert del_resp.status_code == 200
        assert "wa.me/919876543210" in del_resp.json()["whatsapp_link"]

        cust_lookup = client.get("/api/public/orders/lookup?phone_number=9876543210").json()
        assert len(cust_lookup) >= 1
        assert cust_lookup[0]["delivery"]["delivery_date"] == "2026-12-30"
        assert cust_lookup[0]["delivery"]["delivery_time"] == "05:30 PM"
        assert cust_lookup[0]["published_qr"]["title"] == "Boutique GPay QR"

        # Another customer phone number cannot see Anitha's order or download her PDF
        other_lookup = client.get("/api/public/orders/lookup?phone_number=9999988888").json()
        assert other_lookup == []
        forbidden_pdf = client.get(f"/api/public/orders/{order_code}/bill/pdf?phone_number=9999988888")
        assert forbidden_pdf.status_code == 403

        # 9. Owner updates Shop Settings
        set_resp = client.put(
            "/api/owner/settings",
            headers=headers,
            json={
                "whatsapp_number": "919111222333",
                "call_number": "+91 91112 22333",
                "location_url": "https://maps.google.com/?q=boutique",
                "shop_address": "45 Silk Bazaar, Chennai",
            },
        )
        assert set_resp.status_code == 200
        assert client.get("/api/public/settings").json()["whatsapp_number"] == "919111222333"
