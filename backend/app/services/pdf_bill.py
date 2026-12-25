from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from app.models import Order, ShopSettings


def generate_order_bill_pdf(order: Order, shop_settings: ShopSettings | None = None) -> bytes:
    """Generate a downloadable PDF invoice/bill for a boutique order."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BoutiqueTitle",
        parent=styles["Heading1"],
        fontSize=16,
        textColor=colors.HexColor("#7A1C33"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "BoutiqueSubtitle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#555555"),
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading3"],
        fontSize=11,
        textColor=colors.HexColor("#2A1F24"),
        spaceBefore=8,
        spaceAfter=4,
    )

    shop_name = shop_settings.shop_name if shop_settings else "SANJAY AND PRIYA'S BOUTIQUE AND DESIGNING"
    elements = [
        Paragraph(shop_name, title_style),
        Paragraph("Official Order Bill & Tailoring Summary", subtitle_style),
    ]

    # Order & Customer info table
    cust = order.customer
    meta_data = [
        ["Order ID:", order.order_code, "Order Date:", order.created_at.strftime("%d-%m-%Y %H:%M")],
        ["Order Status:", order.status, "Customer:", cust.name],
        ["Phone:", cust.phone_number, "WhatsApp:", cust.whatsapp_number],
        ["Address:", f"{cust.full_address}, {cust.city}, {cust.state} - {cust.pincode}", "", ""],
    ]
    meta_table = Table(meta_data, colWidths=[28 * mm, 62 * mm, 26 * mm, 58 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("SPAN", (1, 3), (3, 3)),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8C7B8")),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FAF7F2")),
            ]
        )
    )
    elements.append(meta_table)
    elements.append(Spacer(1, 8))

    # Items Table
    elements.append(Paragraph("Order Items", section_style))
    item_rows = [["#", "Item / Design", "Category", "Qty", "Unit Price (INR)", "Line Total (INR)"]]
    for idx, item in enumerate(order.items, start=1):
        line_total = float(item.unit_price) * item.quantity
        item_rows.append(
            [
                str(idx),
                item.product_name,
                item.category_slug.replace("-", " ").title(),
                str(item.quantity),
                f"{float(item.unit_price):.2f}",
                f"{line_total:.2f}",
            ]
        )
    if len(order.items) == 0:
        item_rows.append(["-", "Custom Blouse Stitching / Measurement Order", "Blouse", "1", "0.00", "0.00"])

    items_table = Table(item_rows, colWidths=[10 * mm, 64 * mm, 36 * mm, 14 * mm, 25 * mm, 25 * mm])
    items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7A1C33")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (3, 1), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D8C7B8")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(items_table)
    elements.append(Spacer(1, 8))

    # Bill Summary
    bill = order.bill
    subtotal = float(bill.subtotal) if bill else 0.0
    extra = float(bill.additional_charges) if bill else 0.0
    discount = float(bill.discount) if bill else 0.0
    final_total = float(bill.final_total) if bill else 0.0
    pay_status = order.payment.status if order.payment else "Pending"

    bill_rows = [
        ["Subtotal:", f"INR {subtotal:.2f}"],
        ["Additional / Stitching Charges:", f"INR {extra:.2f}"],
        ["Discount:", f"- INR {discount:.2f}"],
        ["Final Total:", f"INR {final_total:.2f}"],
        ["Payment Status:", pay_status],
    ]
    bill_table = Table(bill_rows, colWidths=[124 * mm, 50 * mm])
    bill_table.setStyle(
        TableStyle(
            [
                ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                ("ALIGN", (0, 0), (0, -1), "RIGHT"),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("FONTNAME", (0, 3), (-1, 3), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, 3), (-1, 3), colors.HexColor("#7A1C33")),
                ("LINEABOVE", (0, 3), (-1, 3), 0.8, colors.HexColor("#7A1C33")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(bill_table)

    # Delivery Info
    if order.delivery and (order.delivery.delivery_date or order.delivery.delivery_time):
        elements.append(Spacer(1, 8))
        elements.append(Paragraph("Delivery Schedule", section_style))
        elements.append(
            Paragraph(
                f"Date: {order.delivery.delivery_date or 'Not set'} | "
                f"Time: {order.delivery.delivery_time or 'Not set'} | "
                f"Status: {order.delivery.delivery_status}",
                styles["Normal"],
            )
        )

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
