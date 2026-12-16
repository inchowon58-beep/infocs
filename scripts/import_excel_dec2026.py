"""Import Dec 2026 Excel data into genipet seed JSON (AppData format)."""
from __future__ import annotations

import io
import json
import re
import uuid
from datetime import datetime
from pathlib import Path

import msoffcrypto
import pandas as pd

PWD = "0620"
BASE = Path(r"c:\Users\USER\Documents\카카오톡 받은 파일")
OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "imported-dec2026.json"

FILES = {
    "sales": BASE / "2026-12매출.xlsx",
    "hotel": BASE / "2026-12호텔.xlsx",
    "surrender": BASE / "2026-12파양.xlsx",
}


def load_workbook(path: Path) -> pd.ExcelFile:
    dec = io.BytesIO()
    with path.open("rb") as f:
        office = msoffcrypto.OfficeFile(f)
        office.load_key(password=PWD)
        office.decrypt(dec)
    dec.seek(0)
    return pd.ExcelFile(dec)


def read_orders(xl: pd.ExcelFile) -> pd.DataFrame:
    raw = pd.read_excel(xl, sheet_name="주문일자", header=None)
    header = [
        str(h).strip() if not pd.isna(h) else f"col{i}"
        for i, h in enumerate(raw.iloc[0])
    ]
    df = raw.iloc[1:].copy()
    df.columns = header
    name_col = "성명" if "성명" in df.columns else "이름"
    df = df[df["판매"].notna() & df[name_col].notna()]
    df["_customerName"] = df[name_col]
    return df


def to_date(val) -> str:
    if pd.isna(val):
        return datetime.now().strftime("%Y-%m-%d")
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    s = str(val).strip()
    if " " in s:
        s = s.split(" ")[0]
    return s[:10]


def to_num(val) -> float:
    if pd.isna(val):
        return 0.0
    try:
        return float(val)
    except (TypeError, ValueError):
        return 0.0


def payment_method(row) -> str | None:
    cash = to_num(row.get("현금"))
    card = to_num(row.get("카드"))
    transfer = to_num(row.get("무통장"))
    if card > 0:
        return "card"
    if transfer > 0:
        return "transfer"
    if cash > 0:
        return "cash"
    return "transfer"


def species_from_breed(breed: str) -> str:
    b = breed or ""
    if "묘" in b or "코숏" in b or "페르시안" in b or "렉돌" in b:
        return "cat"
    return "dog"


EMPLOYEES_SEED = [
    {"username": "in1", "name": "김판매"},
    {"username": "in2", "name": "이호텔"},
    {"username": "in3", "name": "박파양"},
]


def map_consultant(consultant: str) -> str | None:
    if not consultant:
        return None
    for e in EMPLOYEES_SEED:
        if consultant in e["name"] or e["name"] in consultant:
            return e["username"]
    alias = {
        "박시연": "in1",
        "박진우": "in2",
        "이규진": "in3",
    }
    return alias.get(consultant)


def adoptions_from_sales(df: pd.DataFrame) -> list[dict]:
    records = []
    for i, row in df.iterrows():
        breed = str(row.get("견종") or "").strip()
        if "강아지" in breed and "마리" in breed:
            notes_extra = breed
            breed = "믹스견(다수)"
        else:
            notes_extra = ""
        pet_name = str(row.get("강아지이름") or "").strip()
        consultant = str(row.get("상담자") or "").strip()
        sale_date = to_date(row["판매"])
        amount = to_num(row.get("판매금액"))
        cost = to_num(row.get("원가"))
        safe_amount = to_num(row.get("안심sv"))
        product_sales = to_num(row.get("용품금액"))
        species = species_from_breed(breed)
        prefix = "DOG" if species == "dog" else "CAT"
        ymd = sale_date.replace("-", "")[:6]
        mgmt = f"{prefix}-{ymd}-{len(records) + 1:03d}"
        code_no = str(row.get("코드번호") or "").strip()
        region = str(row.get("지역") or "").strip()
        records.append(
            {
                "id": str(uuid.uuid4()),
                "species": species,
                "managementNo": code_no or mgmt,
                "breed": breed or "미상",
                "gender": str(row.get("성별") or "").strip(),
                "intakeDate": sale_date,
                "source": str(row.get("업체명") or "").strip(),
                "kennelLocation": str(row.get("색상") or "").strip(),
                "costAmount": cost,
                "saleAmount": amount,
                "safeMedicalAmount": safe_amount,
                "safeMedicalCost": 0,
                "productSalesAmount": product_sales,
                "productCost": 0,
                "consultantName": consultant,
                "saleDate": sale_date,
                "sellerUsername": map_consultant(consultant),
                "sellerPhone": "",
                "customerName": str(row.get("_customerName") or "").strip(),
                "customerPhone": str(row.get("연락처1") or "").strip(),
                "customerAddress": region,
                "paymentMethod": payment_method(row),
                "notes": " ".join(
                    filter(
                        None,
                        [
                            f"상담자: {consultant}" if consultant else "",
                            f"반려동물명: {pet_name}" if pet_name else "",
                            f"나이: {row.get('나이')}" if not pd.isna(row.get("나이")) else "",
                            notes_extra,
                            f"등록번호: {row.get('동물등록번호')}"
                            if not pd.isna(row.get("동물등록번호"))
                            else "",
                            "엑셀 2026-12 매출 import",
                        ],
                    )
                ),
            }
        )
    return records


def hotels_from_orders(df: pd.DataFrame) -> list[dict]:
    records = []
    for _, row in df.iterrows():
        amount = to_num(row.get("판매금액"))
        if amount <= 0:
            continue
        check_in = to_date(row["판매"])
        breed = str(row.get("견종") or "").strip()
        pet = str(row.get("강아지이름") or breed or "미상").strip()
        records.append(
            {
                "id": str(uuid.uuid4()),
                "checkIn": check_in,
                "checkOut": check_in,
                "petName": pet,
                "species": species_from_breed(breed),
                "breed": breed,
                "gender": str(row.get("성별") or "").strip(),
                "weightKg": None,
                "guardianName": str(row.get("_customerName") or "").strip(),
                "guardianPhone": str(row.get("연락처1") or "").strip(),
                "guardianAddress": "",
                "roomNo": "",
                "nightlyRate": amount,
                "extraCharges": 0,
                "totalAmount": amount,
                "staffUsername": None,
                "paymentMethod": payment_method(row),
                "notes": f"엑셀 호텔 import · 업체: {row.get('업체명')}",
            }
        )
    return records


def surrenders_from_orders(df: pd.DataFrame) -> list[dict]:
    records = []
    for _, row in df.iterrows():
        amount = to_num(row.get("판매금액"))
        if amount <= 0 and pd.isna(row.get("_customerName")):
            continue
        intake = to_date(row["판매"])
        breed = str(row.get("견종") or "").strip()
        pet = str(row.get("강아지이름") or "").strip() or breed or "미상"
        records.append(
            {
                "id": str(uuid.uuid4()),
                "intakeDate": intake,
                "petName": pet,
                "species": species_from_breed(breed),
                "breed": breed or "미상",
                "gender": str(row.get("성별") or "").strip(),
                "age": str(row.get("나이") or "").strip(),
                "prevGuardianName": str(row.get("_customerName") or "").strip(),
                "prevGuardianPhone": str(row.get("연락처1") or "").strip(),
                "prevGuardianAddress": "",
                "reason": "엑셀 파양 접수",
                "healthStatus": "",
                "managementFee": amount,
                "extraCost": 0,
                "staffUsername": None,
                "status": "보호중",
                "notes": f"결제: {payment_method(row)} · 업체: {row.get('업체명')}",
            }
        )
    return records


def expenses_from_sheet(xl: pd.ExcelFile) -> list[dict]:
    raw = pd.read_excel(xl, sheet_name="지출", header=None)
    if len(raw) < 2:
        return []
    hdr = [str(h).strip() if not pd.isna(h) else "" for h in raw.iloc[0].tolist()]
    if "날짜" not in hdr:
        return []
    df = raw.iloc[1:].copy()
    df.columns = hdr
    records = []
    for _, row in df.iterrows():
        if pd.isna(row.get("날짜")) or pd.isna(row.get("금액")):
            continue
        amount = to_num(row.get("금액"))
        if amount <= 0:
            continue
        desc = str(row.get("내역") or "지출")
        detail = str(row.get("상세내역") or "")
        records.append(
            {
                "id": str(uuid.uuid4()),
                "expenseDate": to_date(row.get("날짜")),
                "category": "기타",
                "description": f"{desc} {detail}".strip(),
                "amount": amount,
                "paymentType": "",
                "notes": "엑셀 지출 import",
            }
        )
    return records


def main() -> None:
    sales_xl = load_workbook(FILES["sales"])
    hotel_xl = load_workbook(FILES["hotel"])
    surrender_xl = load_workbook(FILES["surrender"])

    sales_orders = read_orders(sales_xl)
    hotel_orders = read_orders(hotel_xl)
    surrender_orders = read_orders(surrender_xl)

    adoptions = adoptions_from_sales(sales_orders)
    hotels = hotels_from_orders(hotel_orders)
    surrenders = surrenders_from_orders(surrender_orders)
    expenses = expenses_from_sheet(sales_xl)  # empty if sheet has no rows

    # merge with createSeedData defaults - use node to export or hardcode employees
    app_data = {
        "employees": [],  # filled below
        "adoptions": adoptions,
        "hotels": hotels,
        "surrenders": surrenders,
        "expenses": expenses,
        "adjustments": [],
        "settings": {
            "vatRate": 10,
            "purchaseVatDeductible": True,
            "corporateTaxRate": 9,
            "incentivePolicy": {
                "adoptionOnMarginPercent": 5,
                "productOnMarginPercent": 10,
                "safeMedicalOnAmountPercent": 10,
            },
        },
    }

    # default employees from seed
    app_data["employees"] = [
        {
            "id": "in1",
            "username": "in1",
            "password": "in1",
            "role": "employee",
            "name": "김판매",
            "title": "분양 담당",
            "phone": "010-1111-0001",
            "hireDate": "2024-03-01",
            "baseSalary": 2500000,
            "incentiveType": "margin_percent",
            "incentiveConfig": {"marginPercent": 10},
            "isActive": True,
        },
        {
            "id": "in2",
            "username": "in2",
            "password": "in2",
            "role": "employee",
            "name": "이호텔",
            "title": "호텔 담당",
            "phone": "010-2222-0002",
            "hireDate": "2024-06-15",
            "baseSalary": 2300000,
            "incentiveType": "per_sale",
            "incentiveConfig": {"amountPerSale": 50000},
            "isActive": True,
        },
        {
            "id": "in3",
            "username": "in3",
            "password": "in3",
            "role": "employee",
            "name": "박파양",
            "title": "파양·상담",
            "phone": "010-3333-0003",
            "hireDate": "2025-01-10",
            "baseSalary": 2200000,
            "incentiveType": "tiered_revenue",
            "incentiveConfig": {
                "tiers": [
                    {"minRevenue": 20000000, "percent": 8},
                    {"minRevenue": 10000000, "percent": 5},
                ]
            },
            "isActive": True,
        },
    ]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(app_data, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "adoptions": len(adoptions),
                "hotels": len(hotels),
                "surrenders": len(surrenders),
                "expenses": len(expenses),
                "out": str(OUT),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()