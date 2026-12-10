"""Cầu nối cho app di động (chạy trong Pyodide / WebAssembly).

Gom đúng pipeline của ``core/service.py`` trong repo luangiaibysun nhưng KHÔNG
phụ thuộc pydantic / FastAPI / cache, để có thể nạp trực tiếp trong trình duyệt
của điện thoại. Engine an sao (``tuvi_engine``) không bị sửa.

Pipeline:
    lap_la_so -> analyze_chart (Cách Cục) -> normalize_engine_chart
    -> calculate_chart (Đại vận, Tiểu vận, Lưu niên, Lưu nguyệt, Lưu nhật, Lưu thời)
    -> các view: tóm tắt, danh bạ sao, Cách Cục, bảng 10 năm, quan hệ cung.

Entry point duy nhất từ JS: ``tinh_la_so(payload_json) -> json``.
"""
from __future__ import annotations

import json
from datetime import date, timedelta
from functools import lru_cache
from typing import Any

from an_sao_doc import build_docs as build_an_sao_docs
from chart_sanitizer import normalize_engine_chart
from tu_vi_calculator import calculate_chart
from tuvi_engine._engine.AmDuong import canChiNgay, ngayThangNam
from tuvi_engine.engine.date_handler import normalize_birth_input
from tuvi_engine.rules.analysis import analyze_chart
from tuvi_engine.star_registry import star_catalog
from tuvi_lap_so_engine import lap_la_so

BRANCH_ORDER = ("Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi")
ELEMENT_LABEL = {"K": "Kim", "M": "Mộc", "T": "Thủy", "H": "Hỏa", "O": "Thổ"}
ELEMENT_KEY = {"K": "kim", "M": "moc", "T": "thuy", "H": "hoa", "O": "tho"}
DAC_TINH_LABEL = {"M": "Miếu", "V": "Vượng", "Đ": "Đắc", "B": "Bình", "H": "Hãm"}
TAM_HOP = (("Thân", "Tý", "Thìn"), ("Dần", "Ngọ", "Tuất"), ("Tỵ", "Dậu", "Sửu"), ("Hợi", "Mão", "Mùi"))
NHI_HOP = {"Tý": "Sửu", "Sửu": "Tý", "Dần": "Hợi", "Hợi": "Dần", "Mão": "Tuất", "Tuất": "Mão",
           "Thìn": "Dậu", "Dậu": "Thìn", "Tỵ": "Thân", "Thân": "Tỵ", "Ngọ": "Mùi", "Mùi": "Ngọ"}


class EngineError(ValueError):
    """Lỗi nghiệp vụ trả về cho giao diện."""


# ----------------------------------------------------------------- helpers

def as_list(value: Any) -> list[Any]:
    if isinstance(value, list):
        return value
    if isinstance(value, dict):
        return list(value.values())
    return []


def star_name(star: Any) -> str:
    if isinstance(star, dict):
        return str(star.get("ten") or star.get("name") or star.get("saoTen") or "").strip()
    return str(star or "").strip()


def element_label(raw: Any) -> str:
    key = str(raw or "").strip()
    return ELEMENT_LABEL.get(key, key or "—")


def element_key(raw: Any) -> str:
    return ELEMENT_KEY.get(str(raw or "").strip(), "")


def branch_of(palace: dict[str, Any]) -> str:
    for field in ("dia_chi", "branch", "chi"):
        value = str(palace.get(field) or "").strip()
        if value == "Tị":
            return "Tỵ"
        if value in BRANCH_ORDER:
            return value
    return ""


def palace_by_name(chart: dict[str, Any], name: str) -> dict[str, Any] | None:
    target = str(name or "").strip().casefold()
    for palace in as_list(chart.get("12_cung")):
        if str(palace.get("cung") or "").strip().casefold() == target:
            return palace
    return None


def cung_by_so(chart: dict[str, Any], number: Any) -> dict[str, Any] | None:
    """Cung theo số thứ tự Địa Chi (Tý = 1 … Hợi = 12) — engine trả về số này ở nhiều lớp hạn."""
    try:
        n = int(number)
    except (TypeError, ValueError):
        return None
    for palace in as_list(chart.get("12_cung")):
        if int(palace.get("cung_so") or 0) == n:
            return palace
    return None


CAN_NAMES = ("Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý")


def can_chi_of_year(year: int) -> str:
    return f"{CAN_NAMES[(int(year) - 4) % 10]} {BRANCH_ORDER[(int(year) - 4) % 12]}"


def cung_of_year(chart: dict[str, Any], year: int) -> dict[str, Any] | None:
    """Lưu niên năm: Chi của năm xem -> cung có cùng Địa Chi trên lá số (Tý = 2020 … )."""
    return cung_by_so(chart, (int(year) - 4) % 12 + 1)


def all_stars(palace: dict[str, Any]) -> list[dict[str, Any]]:
    out = list(as_list(palace.get("chinh_tinh"))) + list(as_list(palace.get("phu_tinh")))
    seen: set[str] = set()
    unique: list[dict[str, Any]] = []
    for star in out:
        key = star_name(star).casefold()
        if key and key not in seen:
            seen.add(key)
            unique.append(star)
    return unique


def star_kind(loai: Any) -> str:
    """Phân loại theo engine: 1 = chính tinh; < 10 = sao tốt; > 10 = hung tinh (sát/bại/ám/hình…)."""
    try:
        n = int(loai)
    except (TypeError, ValueError):
        return "tot"
    if n == 1:
        return "chinh"
    return "tot" if n < 10 else "hung"


def _star_view(star: Any, group: str) -> dict[str, Any]:
    dac = star.get("dac_tinh") or star.get("saoDacTinh") or ""
    return {
        "ten": star_name(star),
        "nhom": group,
        "kind": star_kind(star.get("loai") or star.get("saoLoai")),
        "ngu_hanh": element_label(star.get("ngu_hanh") or star.get("saoNguHanh")),
        "dac_tinh": DAC_TINH_LABEL.get(str(dac), ""),
    }


# ----------------------------------------------------------- Lưu nguyệt / nhật / thời
# Quy tắc (theo yêu cầu nghiệp vụ, KHÔNG dùng tiết khí của engine gốc):
#   Đấu quân năm sinh: lấy cung Địa Chi năm sinh (âm lịch) làm tháng Giêng, nghịch đếm
#   tới tháng sinh (âm), rồi thuận đếm tới giờ sinh thì dừng -> Đấu quân năm sinh.
#   Các năm sau: Đấu quân thuận bàn, mỗi năm một cung.
#   Lưu nguyệt: tháng Giêng tại Đấu quân, các tháng sau thuận bàn, mỗi tháng một cung.
#   Lưu nhật: mồng 1 tại cung Lưu nguyệt, thuận, mỗi ngày một cung.
#   Lưu thời: tại cung Lưu nhật, thuận, mỗi canh giờ một cung (Tý = cung Lưu nhật).

def solar_to_lunar(d: int, m: int, y: int, tz: float) -> tuple[int, int, int]:
    """Dương lịch -> âm lịch (ngày, tháng, năm) bằng lịch của engine."""
    ld, lm, ly = ngayThangNam(int(d), int(m), int(y), True, float(tz))[:3]
    return int(ld), int(lm), int(ly)


def _safe(getter: Any) -> str | None:
    """Chạy hàm phụ (Can Chi, lịch) — lỗi thì trả None, không làm hỏng lá số."""
    try:
        return str(getter())
    except Exception:      # noqa: BLE001 - thông tin phụ, không chặn lá số
        return None


def _lunar_to_solar(ld: int, lm: int, ly: int, tz: float) -> tuple[int, int, int]:
    """Âm lịch -> dương lịch (ngày, tháng, năm) bằng lịch của engine."""
    from tuvi_engine._engine.Lich_HND import L2S

    d, m, y = L2S(int(ld), int(lm), int(ly), 0, tZ=float(tz))[:3]
    if not (1 <= int(d) <= 31 and 1 <= int(m) <= 12):
        raise ValueError(f"Âm lịch {ld}/{lm}/{ly} không đổi được sang dương lịch")
    return int(d), int(m), int(y)


def dau_quan_nam_sinh(lunar_year: int, lunar_month: int, gio_idx: int) -> int:
    """Chỉ số Địa Chi (Tý=0) của Đấu quân năm sinh."""
    base = (int(lunar_year) - 4) % 12          # Địa Chi năm sinh = cung tháng Giêng
    return (base - (int(lunar_month) - 1) + (int(gio_idx) - 1)) % 12


def dau_quan_nam(dau_quan_sinh: int, birth_lunar_year: int, year: int) -> int:
    """Đấu quân năm `year` (âm): thuận bàn một cung mỗi năm kể từ năm sinh."""
    return (dau_quan_sinh + (int(year) - int(birth_lunar_year))) % 12


def _cung_at(chart: dict[str, Any], idx: int) -> dict[str, Any] | None:
    return cung_by_so(chart, (int(idx) % 12) + 1)


def _lunar_month_length(view: date, tz: float, ld: int, lm: int, ly: int) -> int:
    start = view - timedelta(days=ld - 1)   # dương lịch của mồng 1 âm
    count = 0
    for _ in range(31):
        cur = start + timedelta(days=count)
        l_d, l_m, l_y = solar_to_lunar(cur.day, cur.month, cur.year, tz)
        if (l_m, l_y) != (lm, ly):
            break
        count += 1
    return count


CAN_CHI_DAY_PREFIX = (("Giáp", "Ất"), ("Bính", "Đinh"), ("Mậu", "Kỷ"), ("Canh", "Tân"), ("Nhâm", "Quý"))


def can_chi_ngay(day: Any, tz: float = 7.0) -> str:
    """Can Chi của một ngày dương lịch (nhận ``date`` hoặc bộ ba ngày/tháng/năm)."""
    if isinstance(day, date):
        dd, mm, yy = day.day, day.month, day.year
    else:
        dd, mm, yy = day[0], day[1], day[2]
    can, chi = canChiNgay(int(dd), int(mm), int(yy), True, tz)
    return f"{CAN_NAMES[int(can) - 1]} {BRANCH_ORDER[int(chi) - 1]}"


def gio_info(gio_so: int, can_ngay: int) -> dict[str, Any]:
    """Tên giờ + Can giờ theo quy tắc Ngũ Thử Độn (giờ Tý lấy Can của ngày)."""
    can_gio = (int(can_ngay) - 1) * 2 + (int(gio_so) - 1)
    ten_gio = BRANCH_ORDER[int(gio_so) - 1]
    can = CAN_NAMES[can_gio % 10]
    return {"gio": ten_gio, "can_gio": can, "gio_label": f"{can} {ten_gio}"}


def luu_han_theo_quy_tac(
    chart: dict[str, Any],
    birth: dict[str, Any],
    view: date,
    gio_xem: int | None,
    tz: float,
) -> dict[str, Any]:
    """Đấu quân, Lưu nguyệt (12 tháng), Lưu nhật (các ngày tháng xem), Lưu thời (12 giờ)."""
    b_ld, b_lm, b_ly = birth["lunar"]
    gio_idx = birth["gio_idx"]
    dq_sinh = dau_quan_nam_sinh(b_ly, b_lm, gio_idx)

    ld, lm, ly = solar_to_lunar(view.day, view.month, view.year, tz)
    dq = dau_quan_nam(dq_sinh, b_ly, ly)
    month_start = (dq + lm - 1) % 12           # cung của mồng 1 tháng xem
    day_idx = (month_start + ld - 1) % 12      # cung của ngày xem

    def ten(idx: int) -> dict[str, Any]:
        pal = _cung_at(chart, idx)
        return {"cung_ten": pal.get("cung") if pal else None, "dia_chi": BRANCH_ORDER[idx % 12]}

    bang_thang = [{"thang_am": k, **ten((dq + k - 1) % 12)} for k in range(1, 13)]
    n_days = _lunar_month_length(view, tz, ld, lm, ly)
    bang_ngay = []
    for dd in range(1, n_days + 1):
        solar_d = view + timedelta(days=dd - ld)
        bang_ngay.append({"ngay_am": dd, "duong": solar_d.isoformat(),
                          **ten((month_start + dd - 1) % 12)})
    can_ngay_xem = int(canChiNgay(view.day, view.month, view.year, True, tz)[0])
    bang_gio = [{"gio": BRANCH_ORDER[h - 1], "gio_so": h, "can_gio": gio_info(h, can_ngay_xem)["can_gio"],
                 "gio_label": f"{gio_info(h, can_ngay_xem)['can_gio']} {BRANCH_ORDER[h - 1]}",
                 **ten((day_idx + h - 1) % 12)}
                for h in range(1, 13)]

    chosen_thang = {"thang_am": lm, **ten((dq + lm - 1) % 12)}
    nguyet = {
        "nam_am": ly, "thang_am": lm, "cung_ten": chosen_thang["cung_ten"],
        "dia_chi": chosen_thang["dia_chi"], "bang": bang_thang,
        "phuong_phap": "Đấu quân năm xem thuận bàn; tháng Giêng tại Đấu quân, mỗi tháng một cung.",
    }
    nhat = {
        "ngay_am": ld, "thang_am": lm, "duong": view.isoformat(),
        "can_chi": can_chi_ngay(view, tz),
        "cung_ten": ten(day_idx)["cung_ten"], "dia_chi": ten(day_idx)["dia_chi"],
        "bang": bang_ngay, "so_ngay_trong_thang": n_days,
        "phuong_phap": "Mồng 1 tại cung Lưu nguyệt, thuận, mỗi ngày một cung.",
    }
    thoi = {
        "gio_so": gio_xem,
        "gio": BRANCH_ORDER[gio_xem - 1] if gio_xem else None,
        "gio_label": gio_info(gio_xem, can_ngay_xem)["gio_label"] if gio_xem else None,
        "can_chi_ngay": can_chi_ngay(view, tz),
        "cung_ten": ten((day_idx + gio_xem - 1) % 12)["cung_ten"] if gio_xem else None,
        "bang": bang_gio,
        "phuong_phap": "Tại cung Lưu nhật, thuận, mỗi canh giờ một cung (Tý = cung Lưu nhật).",
    }
    pal_dq = ten(dq)
    # Các bước tính để giao diện giải thích "cách tính hạn giờ".
    chi_sinh = BRANCH_ORDER[dq_sinh % 12]
    chi_nam = BRANCH_ORDER[dq % 12]
    chi_thang = ten((dq + lm - 1) % 12)["dia_chi"]
    chi_ngay = ten(day_idx)["dia_chi"]
    chi_gio = ten((day_idx + gio_xem - 1) % 12)["dia_chi"] if gio_xem else None
    cach_tinh = [
        {"buoc": 1, "nhan": "Đấu quân năm sinh",
         "noi_dung": f"Địa Chi năm sinh {BRANCH_ORDER[(b_ly - 4) % 12]} làm tháng Giêng, nghịch đến tháng sinh "
                     f"{b_lm}, thuận đến giờ sinh {BRANCH_ORDER[gio_idx - 1]} → cung {chi_sinh}."},
        {"buoc": 2, "nhan": f"Đấu quân năm xem {ly}",
         "noi_dung": f"Từ Đấu quân năm sinh thuận mỗi năm một cung, năm {ly} (hơn năm sinh "
                     f"{ly - b_ly} năm) → cung {chi_nam}."},
        {"buoc": 3, "nhan": f"Lưu nguyệt tháng {lm}",
         "noi_dung": f"Tháng Giêng tại cung {chi_nam}, thuận mỗi tháng một cung; tháng {lm} → cung {chi_thang}."},
        {"buoc": 4, "nhan": f"Lưu nhật ngày {ld}",
         "noi_dung": f"Mồng 1 tại cung {chi_thang}, thuận mỗi ngày một cung; ngày {ld} → cung {chi_ngay}."},
        {"buoc": 5, "nhan": "Lưu thời (hạn giờ)",
         "noi_dung": (f"Tý tại cung {chi_ngay}, thuận mỗi canh giờ một cung; giờ "
                      f"{BRANCH_ORDER[gio_xem - 1]} → cung {chi_gio}." if gio_xem
                      else f"Tý tại cung {chi_ngay}, thuận mỗi canh giờ một cung. Chọn giờ xem để ra cung hạn giờ.")},
        {"buoc": 6, "nhan": "Can Chi ngày xem",
         "noi_dung": f"Ngày {view.isoformat()} là {can_chi_ngay(view, tz)}; Can ngày quyết định Can của 12 canh giờ "
                     f"(Ngũ Thử Độn): giờ Tý cùng Can với ngày."},
    ]
    dau_quan_info = {
        "nam_am": ly, "cung_ten": pal_dq["cung_ten"], "dia_chi": pal_dq["dia_chi"],
        "dau_quan_sinh_cung_ten": ten(dq_sinh)["cung_ten"], "dau_quan_sinh_dia_chi": ten(dq_sinh)["dia_chi"],
        "phuong_phap": "Đấu quân năm sinh: Địa Chi năm sinh làm tháng Giêng, nghịch đến tháng sinh (âm), "
                       "thuận đến giờ sinh. Các năm sau thuận bàn một cung mỗi năm.",
    }
    return {"dau_quan": dau_quan_info, "luu_nguyet": nguyet, "luu_nhat": nhat, "luu_thoi": thoi,
            "cach_tinh": cach_tinh}


# ----------------------------------------------------------------- views

# Ý nghĩa ngắn của Lai nhân cung theo từng cung vị (phái Tứ Hóa).
LAI_NHAN_Y_NGHIA = {
    "Mệnh": "Bản thân là gốc: tự lập, tự chịu trách nhiệm, cảm xúc và ý chí chi phối mạnh số mệnh.",
    "Phụ mẫu": "Chịu ảnh hưởng từ cha mẹ, bề trên, thầy học; thành bại gắn với sự nâng đỡ của người khác.",
    "Phúc đức": "Trọng tâm ở đời sống nội tâm, tâm linh, họ hàng; phúc khí và cảm xúc dẫn dắt.",
    "Điền trạch": "Gắn với gia đình, tổ tiên, nhà cửa, bất động sản; hay biến động chỗ ở.",
    "Quan lộc": "Gắn với sự nghiệp, chức quyền, danh vọng; áp lực công việc lớn.",
    "Nô bộc": "Gắn với bạn bè, đồng nghiệp, cấp dưới; cần dựa vào quan hệ xã hội để thành công.",
    "Thiên di": "Gắn với đi lại, môi trường xã hội bên ngoài; tự lập, tự tạo cuộc sống.",
    "Tật ách": "Gắn với sức khỏe, học vấn, trạng thái tinh thần và môi trường sống.",
    "Tài bạch": "Gắn với cách kiếm tiền; tài lộc là trọng tâm chi phối.",
    "Tử tức": "Gắn với con cái, học trò, thế hệ sau.",
    "Phu thê": "Gắn với hôn nhân, người phối ngẫu; duyên nợ và thử thách lớn nằm ở tình cảm.",
    "Huynh đệ": "Gắn với anh chị em, bạn thân cùng lứa; anh em ảnh hưởng nhiều.",
}


def lai_nhan_cung(chart: dict[str, Any], can_nam: str) -> dict[str, Any]:
    """Lai nhân cung — cung có Thiên can trùng với Thiên can năm sinh.

    Thiên can của 12 cung được an cố định bằng Ngũ Hổ Độn từ Can năm sinh, nên trên mỗi
    lá số chỉ có đúng một cung mang Can trùng Can năm sinh; cung đó là Lai nhân cung.
    """
    can = str(can_nam or "").strip()
    for palace in as_list(chart.get("12_cung")):
        can_chi = str(palace.get("can_chi") or "").strip()
        if can and can_chi.startswith(can):
            return {
                "cung": palace.get("cung"),
                "dia_chi": branch_of(palace),
                "can": can,
                "can_chi": can_chi,
                "cung_so": int(palace.get("cung_so") or 0) or None,
                "y_nghia": LAI_NHAN_Y_NGHIA.get(str(palace.get("cung") or "")),
                "phuong_phap": f"Lai nhân cung là cung có Thiên can trùng Thiên can năm sinh ({can}). "
                               f"Can của 12 cung an theo Ngũ Hổ Độn từ Can năm sinh nên chỉ có một cung "
                               f"mang Can {can}, đó là {palace.get('cung')} ({can_chi}).",
            }
    return {"cung": None, "dia_chi": None, "can": can or None,
            "phuong_phap": "Không tìm thấy cung có Thiên can trùng Thiên can năm sinh."}


def chart_summary(chart: dict[str, Any]) -> dict[str, Any]:
    tb = chart.get("thien_ban") or {}
    lai_nhan = (chart.get("lai_nhan") or {}).get("cung")
    palaces = as_list(chart.get("12_cung"))
    menh = palace_by_name(chart, "Mệnh") or {}
    than = next((p for p in palaces if p.get("than_cu")), {})
    counts = {"kim": 0, "moc": 0, "thuy": 0, "hoa": 0, "tho": 0}
    for palace in palaces:
        key = element_key(palace.get("ngu_hanh"))
        if key in counts:
            counts[key] += 1
    return {
        "ten": tb.get("ten") or "—",
        "can_chi_nam": " ".join(x for x in (tb.get("can_nam"), tb.get("chi_nam")) if x) or "—",
        "ban_menh": tb.get("ban_menh") or "—",
        "ten_cuc": tb.get("ten_cuc") or "—",
        "menh_chu": tb.get("menh_chu") or "—",
        "than_chu": tb.get("than_chu") or "—",
        "am_duong_menh": tb.get("am_duong_menh") or "—",
        "sinh_khac": tb.get("sinh_khac") or "—",
        "cung_menh": branch_of(menh) or "—",
        "cung_than": than.get("cung") or "—",
        "so_sao": sum(len(all_stars(p)) for p in palaces),
        "so_cach_cuc": len(as_list((chart.get("cach_cuc_analysis") or {}).get("matched"))),
        "ngu_hanh_cung": counts,
        "am_duong_nam_sinh": am_duong_nam_sinh(tb.get("can_nam"), tb.get("nam_nu")),
        "ten_cuc": tb.get("ten_cuc") or "—",
        "menh_chu": tb.get("menh_chu") or "—",
        "than_chu": tb.get("than_chu") or "—",
        "can_luong": chart.get("can_luong", {}).get("text", "—"),
        "lai_nhan_cung": (chart.get("lai_nhan") or {}).get("cung") or "—",
        "lai_nhan_can": (chart.get("lai_nhan") or {}).get("can") or "—",
        "lai_nhan": chart.get("lai_nhan"),
    }


def palace_relations(chart: dict[str, Any], name: str) -> dict[str, Any]:
    """Quan hệ cung suy từ Địa Chi (Tam Hợp / Xung Chiếu / Nhị Hợp / Giáp Cung)."""
    palace = palace_by_name(chart, name)
    if not palace:
        raise EngineError(f"Không tìm thấy cung '{name}'")
    branch = branch_of(palace)
    by_branch = {branch_of(p): p for p in as_list(chart.get("12_cung")) if branch_of(p)}
    index = BRANCH_ORDER.index(branch)
    group = next((g for g in TAM_HOP if branch in g), ())
    opposite = BRANCH_ORDER[(index + 6) % 12]
    neighbours = (BRANCH_ORDER[(index - 1) % 12], BRANCH_ORDER[(index + 1) % 12])

    def pack(branch_name: str, relation: str) -> dict[str, Any] | None:
        target = by_branch.get(branch_name)
        if not target:
            return None
        return {
            "quan_he": relation,
            "cung": target.get("cung"),
            "dia_chi": branch_name,
            "can_chi": target.get("can_chi"),
            "ngu_hanh": element_label(target.get("ngu_hanh")),
            "chinh_tinh": [star_name(s) for s in as_list(target.get("chinh_tinh"))],
        }

    return {
        "cung": palace.get("cung"),
        "dia_chi": branch,
        "tam_hop": [x for x in (pack(b, "Tam Hợp") for b in group if b != branch) if x],
        "xung_chieu": [x for x in [pack(opposite, "Xung Chiếu")] if x],
        "nhi_hop": [x for x in [pack(NHI_HOP.get(branch, ""), "Nhị Hợp")] if x],
        "giap_cung": [x for x in (pack(b, "Giáp Cung") for b in neighbours) if x],
    }


def star_directory(chart: dict[str, Any]) -> list[dict[str, Any]]:
    """Danh bạ sao: mỗi sao ở những cung nào."""
    registry = {str(item.get("ten") or "").casefold(): item for item in star_catalog()}
    bucket: dict[str, dict[str, Any]] = {}
    for palace in as_list(chart.get("12_cung")):
        palace_name = palace.get("cung") or f"Cung {palace.get('cung_so') or '?'}"
        branch = branch_of(palace) or "—"
        main_names = {star_name(s).casefold() for s in as_list(palace.get("chinh_tinh"))}
        for star in all_stars(palace):
            name = star_name(star)
            key = name.casefold()
            if not key:
                continue
            item = bucket.setdefault(key, {
                "ten": name,
                "ngu_hanh": element_label(star.get("ngu_hanh") or star.get("saoNguHanh")),
                "phuong_vi": star.get("phuong_vi") or star.get("saoPhuongVi") or "",
                "nhom": "Phụ tinh",
                "cung": [],
                "so_lan": 0,
            })
            item["so_lan"] += 1
            if key in main_names:
                item["nhom"] = "Chính tinh"
            item["cung"].append({
                "cung": palace_name,
                "dia_chi": branch,
                "dac_tinh": DAC_TINH_LABEL.get(str(star.get("dac_tinh") or star.get("saoDacTinh") or ""), ""),
            })
            if not item["phuong_vi"]:
                item["phuong_vi"] = str((registry.get(key) or {}).get("phuong_vi") or "")
    return sorted(bucket.values(), key=lambda x: (x["nhom"] != "Chính tinh", x["ten"]))


RELATION_LABEL = {
    "dong_cung": "Đồng cung",
    "tam_phuong_tu_chinh": "Tam phương tứ chính",
    "tam_hop": "Tam hợp",
    "xung_chieu": "Xung chiếu",
    "nhi_hop": "Nhị hợp",
    "giap_cung": "Giáp cung",
    "luc_hop": "Lục hợp",
}
CONDITION_LABEL = {
    "cung_menh": "Cung Mệnh",
    "cung_quan": "Cung Quan Lộc",
    "cung_tai": "Cung Tài Bạch",
    "cung_dien": "Cung Điền Trạch",
    "cung_ty": "Cung Tỵ",
    "cung_dau": "Cung Dậu",
    "luc_hop": "Lục hợp",
    "giap_cung_pairs": "Cặp giáp cung",
}
CONDITION_KEY_LABEL = {
    "stars_required": "cần",
    "stars_all": "phải có đủ",
    "stars_any": "một trong",
    "stars_none": "không có",
    "branches_in": "tại",
    "min_count": "tối thiểu",
}
ALIAS_LABEL = {
    "tam_phuong_tu_chinh_aux": "Tam phương tứ chính (phụ tinh)",
    "tam_phuong_tu_chinh_loc": "Tam phương tứ chính (Lộc)",
    "tam_phuong_sat": "Tam phương (sát tinh)",
    "tam_phuong_loc": "Tam phương (Lộc)",
    "tam_phuong_ma": "Tam phương (Mã)",
    "tam_phuong_tuong": "Tam phương (tướng tinh)",
}


@lru_cache(maxsize=1)
def _star_display_names() -> dict[str, str]:
    """Bảng tra: tên sao đã chuẩn hóa (không dấu, chữ thường) -> tên hiển thị đẹp."""
    from tuvi_engine.star_registry import normalize_star_name

    table: dict[str, str] = {}
    for item in star_catalog():
        name = str(item.get("ten") or "").strip()
        if name:
            table[normalize_star_name(name)] = name
    # Vài tên thường gặp trong rule mà catalog có thể ghi khác
    table.setdefault("ta phu", "Tả Phù")
    table.setdefault("huu bat", "Hữu Bật")
    table.setdefault("loc ton", "Lộc Tồn")
    return table


def _title_case(text: str) -> str:
    """Viết hoa đầu mỗi từ cho tên sao/cung: "hóa kỵ" -> "Hóa Kỵ"."""
    return " ".join(word[:1].upper() + word[1:] if word else word for word in str(text or "").split())


def _merge_positions(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Một sao có thể ở nhiều cung (Quan Phù 2 vòng, sao trùng tên): gộp theo cung để hiển thị gọn."""
    seen: dict[str, dict[str, Any]] = {}
    for item in items:
        key = f"{item.get('cung')}|{item.get('dia_chi')}"
        seen.setdefault(key, {"cung": item.get("cung"), "dia_chi": item.get("dia_chi")})
    return list(seen.values())


def star_display(value: Any) -> str:
    """Đưa tên sao trong rule (đã chuẩn hóa, không dấu) về tên tiếng Việt có dấu."""
    from tuvi_engine.star_registry import normalize_star_name

    raw = str(value or "").strip()
    if not raw:
        return ""
    key = normalize_star_name(raw)
    table = _star_display_names()
    return _title_case(table.get(key, raw))


def _palace_text(label: dict[str, Any]) -> str:
    cung = _title_case(str(label.get("cung") or label.get("cung_ten") or "?").strip())
    chi = str(label.get("dia_chi") or label.get("chi") or "").strip().replace("Tị", "Tỵ")
    return f"{cung} ({chi})" if chi else cung


def _condition_text(key: str, rule: Any) -> str:
    """Mô tả một điều kiện của rule thành câu tiếng Việt ngắn."""
    if not isinstance(rule, dict):
        return str(rule)
    parts: list[str] = []
    for field, label in CONDITION_KEY_LABEL.items():
        value = rule.get(field)
        if value is None:
            continue
        if isinstance(value, list):
            if field.startswith("stars"):
                parts.append(f"{label} {', '.join(star_display(x) for x in value)}")
            else:
                parts.append(f"{label} {', '.join(str(x) for x in value)}")
        elif field == "min_count":
            parts.append(f"{label} {value} sao")
        else:
            parts.append(f"{label} {value}")
    return "; ".join(parts) if parts else "điều kiện đã khớp"


def _evidence_groups(evidence: Any) -> list[dict[str, Any]]:
    """Chuyển evidence thô của engine thành các nhóm dễ đọc cho giao diện."""
    groups: list[dict[str, Any]] = []
    for branch in as_list(evidence):
        if not isinstance(branch, dict):
            continue
        detail = branch.get("evidence") if isinstance(branch.get("evidence"), dict) else {}
        condition = branch.get("condition") if isinstance(branch.get("condition"), dict) else {}

        # 1. Điều kiện gốc của nhánh rule
        cond_items: list[dict[str, Any]] = []
        for key, rule in condition.items():
            title = CONDITION_LABEL.get(key)
            if title is None:
                title = ALIAS_LABEL.get(key) or RELATION_LABEL.get(key) or key
            if key in ("cung_menh", "cung_quan", "cung_tai", "cung_dien", "cung_ty", "cung_dau"):
                target = (detail.get(key) or {}).get("palace") if isinstance(detail.get(key), dict) else None
                extra = f" → {_palace_text(target)}" if target else ""
                cond_items.append({"text": f"{title}: {_condition_text(key, rule)}{extra}", "tone": "info"})
            elif key in RELATION_LABEL or key in ALIAS_LABEL:
                cond_items.append({"text": f"{title}: {_condition_text(key, rule)}", "tone": "info"})
            else:
                cond_items.append({"text": f"{title}: {_condition_text(key, rule)}", "tone": "info"})
        if cond_items:
            groups.append({"title": "Điều kiện khớp", "items": cond_items})

        # 2. Bằng chứng theo từng quan hệ cung
        for rel in as_list(detail.get("relations")):
            if not isinstance(rel, dict):
                continue
            rel_key = str(rel.get("relation") or "")
            title = ALIAS_LABEL.get(str(rel.get("alias") or "")) or RELATION_LABEL.get(rel_key, rel_key)
            required = [star_display(x) for x in as_list(rel.get("required_stars"))]
            matched = int(rel.get("matched_count") or 0)
            need = rel.get("min_count")
            note = f"khớp {matched}/{need} sao yêu cầu" if need is not None else f"khớp {matched} sao"
            if required:
                note += f" · cần: {', '.join(required)}"
            items = []
            for palace in as_list(rel.get("palaces")):
                if not isinstance(palace, dict):
                    continue
                found = [star_display(x) for x in as_list(palace.get("matched_stars"))]
                if found:
                    items.append({"text": f"{_palace_text(palace)}: {', '.join(found)}", "tone": "ok"})
                else:
                    items.append({"text": f"{_palace_text(palace)}: không có sao yêu cầu", "tone": "muted"})
            groups.append({"title": title, "note": note, "items": items})

        # 3. Các trường hợp riêng
        pairs = detail.get("giap_cung_pairs")
        if isinstance(pairs, dict):
            groups.append({
                "title": "Cặp giáp cung",
                "note": f"cần: {', '.join(str(x) for x in as_list(pairs.get('required_pairs')))}",
                "items": [{"text": _palace_text(x), "tone": "info"} for x in as_list(pairs.get("palaces")) if isinstance(x, dict)],
            })
        target = detail.get("target_palace")
        if isinstance(target, dict) and not cond_items:
            groups.append({"title": "Cung xét", "items": [{"text": _palace_text(target), "tone": "info"}]})
    return groups


def _modifier_groups(item: dict[str, Any]) -> list[dict[str, Any]]:
    groups: list[dict[str, Any]] = []
    loc_palace = item.get("loc_palace") if isinstance(item.get("loc_palace"), dict) else None
    loc_stars = [star_display(x) for x in as_list(item.get("loc_stars"))]
    if loc_palace:
        groups.append({
            "title": "Nơi có Lộc",
            "items": [{"text": f"{_palace_text(loc_palace)}: {', '.join(loc_stars) or 'Lộc'}", "tone": "ok"}],
        })
    breaking = [x for x in as_list(item.get("breaking_evidence")) if isinstance(x, dict)]
    if breaking:
        groups.append({
            "title": "Yếu tố phá cách",
            "note": f"{len(breaking)} sao phá",
            "items": [{
                "text": f"{star_display(x.get('star'))} · {RELATION_LABEL.get(str(x.get('relation')), x.get('relation'))} · {_palace_text(x.get('palace') or {})}",
                "tone": "bad",
            } for x in breaking],
        })
    return groups


def cach_cuc_view(chart: dict[str, Any]) -> dict[str, Any]:
    analysis = chart.get("cach_cuc_analysis") or {}

    def evidence_of(item: dict[str, Any]) -> list[Any]:
        for field in ("matched_branches", "evidence", "breaking_evidence"):
            value = as_list(item.get(field))
            if value:
                return value
        return []

    def flat_text(groups: list[dict[str, Any]]) -> list[str]:
        out: list[str] = []
        for group in groups:
            for entry in group.get("items", []):
                out.append(f"{group['title']}: {entry['text']}")
        return out

    def normalize(item: dict[str, Any], kind: str) -> dict[str, Any]:
        interpretation = item.get("interpretation")
        co_ca = binh_chu = uu_khuyet = ai_instruction = ""
        if isinstance(interpretation, dict):
            co_ca = str(interpretation.get("co_ca") or "")
            binh_chu = str(interpretation.get("binh_chu") or "")
            uu_khuyet = str(interpretation.get("uu_khuyet_diem") or "")
        elif isinstance(interpretation, str):
            binh_chu = interpretation
        ai_instruction = str(item.get("ai_instruction") or "")
        if kind == "modifier":
            groups = _modifier_groups(item)
        else:
            groups = _evidence_groups(evidence_of(item))
        return {
            "rule_id": item.get("id") or "—",
            "name": item.get("name") or "Cách Cục",
            "kind": kind,
            "category": item.get("category") or "",
            "effect": item.get("effect") or "",
            "description": item.get("description") or item.get("reason") or "",
            "groups": groups,
            "evidence": flat_text(groups),
            "co_ca": co_ca.strip(),
            "binh_chu": binh_chu.strip(),
            "uu_khuyet": uu_khuyet.strip(),
            "ai_instruction": ai_instruction.strip(),
        }

    matched = [normalize(x, "cach_cuc") for x in as_list(analysis.get("matched")) if isinstance(x, dict)]
    modifiers = [normalize(x, "modifier") for x in as_list(analysis.get("modifiers")) if isinstance(x, dict)]
    return {"items": matched + modifiers, "matched_count": len(matched), "modifier_count": len(modifiers)}


def van_table(chart: dict[str, Any]) -> dict[str, Any]:
    """Bảng 10 năm: Đại vận, Lưu niên Đại vận, Tiểu vận, Lưu niên năm (lấy từ engine)."""
    van = chart.get("van") or {}
    dai_van = as_list(van.get("luu_nien_dai_van_10_nam"))
    tieu_van = as_list(van.get("tieu_van_10_nam"))
    luu_nien = as_list(van.get("luu_nien_nam_10_nam"))
    dv_block = (van.get("van_10_nam") or {}).get("dai_van") or {}
    rows: list[dict[str, Any]] = []
    for i in range(min(10, max(len(dai_van), len(tieu_van), len(luu_nien)))):
        a = dai_van[i] if i < len(dai_van) else {}
        b = tieu_van[i] if i < len(tieu_van) else {}
        c = luu_nien[i] if i < len(luu_nien) else {}
        year = a.get("nam") or b.get("nam") or c.get("nam")
        # Engine trả cung của Lưu niên năm = None (tra theo Chi kiểu int). Tính lại ở đây
        # từ năm để đảm bảo cùng quy tắc: Chi năm -> cung có cùng Địa Chi.
        palace_c = cung_of_year(chart, int(year)) if year else None
        c = {**c, "cung": (palace_c or {}).get("cung"), "dia_chi": branch_of(palace_c or {}),
             "can_chi": can_chi_of_year(year) if year else None,
             "cung_can_chi": (palace_c or {}).get("can_chi")}
        rows.append({
            "nam": year,
            "tuoi": a.get("tuoi") or b.get("tuoi") or c.get("tuoi"),
            "luu_nien_dai_van": {"cung": a.get("cung"), "dia_chi": a.get("dia_chi"), "can_chi": a.get("can_chi")},
            "tieu_van": {"cung": b.get("cung"), "dia_chi": b.get("dia_chi") or b.get("chi_ten"), "can_chi": b.get("can_chi")},
            "luu_nien_nam": {"cung": c.get("cung"), "dia_chi": c.get("dia_chi"), "can_chi": c.get("can_chi"),
                             "cung_can_chi": c.get("cung_can_chi")},
            "la_nam_dang_xem": bool(a.get("la_nam_dang_xem") or b.get("la_nam_dang_xem") or c.get("la_nam_dang_xem")),
        })
    dang_xet = (van.get("dai_van") or {}).get("dang_xet") or {}
    return {
        "tuoi": van.get("age"),
        "dai_van_hien_tai": {
            "cung_so": dv_block.get("cung_so") or dang_xet.get("cung_so"),
            "cung": dv_block.get("cung") or dang_xet.get("cung"),
            "tuoi_bat_dau": dv_block.get("tuoi_bat_dau") or dang_xet.get("tuoi_bat_dau"),
            "tuoi_ket_thuc": dv_block.get("tuoi_ket_thuc") or dang_xet.get("tuoi_ket_thuc"),
        } if (dv_block.get("cung_so") or dang_xet.get("cung_so")) else None,
        "huong_vong_van": dv_block.get("huong") or dang_xet.get("huong"),
        "rows": rows,
    }


def han_hien_tai(chart: dict[str, Any]) -> dict[str, Any]:
    """Các lớp hạn cho đúng ngày/tháng/giờ đang xem: Lưu nguyệt, Lưu nhật, Lưu thời."""
    van = chart.get("van") or {}

    def pick(key: str) -> dict[str, Any] | None:
        value = van.get(key)
        if not isinstance(value, dict):
            return None
        return {k: v for k, v in value.items() if k != "warning"} | (
            {"warning": value["warning"]} if value.get("warning") else {}
        )

    def named(block: dict[str, Any] | None, *fields: str) -> dict[str, Any] | None:
        """Gắn tên cung cho các trường số (cung_so) mà engine trả về."""
        if block is None:
            return None
        out = dict(block)
        for field in fields:
            pal = cung_by_so(chart, block.get(field))
            out[f"{field}_ten"] = pal.get("cung") if pal else None
            out[f"{field}_dia_chi"] = branch_of(pal) if pal else None
        return out

    year = (chart.get("viewing") or {}).get("year")
    luu_nien = named(van.get("luu_nien") if isinstance(van.get("luu_nien"), dict) else None,
                     "cung_nam", "cung_luu_nien_trong_dai_van")
    if luu_nien is not None:
        palace_year = cung_of_year(chart, int(year)) if year else None
        luu_nien["cung_nam_ten"] = (palace_year or {}).get("cung")
        luu_nien["cung_nam_dia_chi"] = branch_of(palace_year or {})
    return {
        "luu_nien": luu_nien,
        "tieu_van": van.get("tieu_van"),
        "dai_van": (van.get("dai_van") or {}).get("dang_xet") if isinstance(van.get("dai_van"), dict) else None,
        "luu_nien_dai_van": van.get("luu_nien_dai_van") if isinstance(van.get("luu_nien_dai_van"), dict) else None,
    }


# ----------------------------------------------------------------- lịch tháng xem
# Số ngày trong tháng (dương và âm) để giao diện dựng lịch chọn "ngày hạn".

def month_grid(year: int, month: int, tz: float) -> dict[str, Any]:
    """Lịch của một tháng dương lịch: 42 ô tuần, kèm ngày âm, Can Chi ngày, ngày trong tuần."""
    from calendar import Calendar, monthrange

    weeks: list[list[dict[str, Any] | None]] = []
    for week in Calendar(firstweekday=0).monthdatescalendar(int(year), int(month)):
        row: list[dict[str, Any] | None] = []
        for day in week:
            if day.month != int(month):
                row.append(None)
                continue
            ld, lm, ly = solar_to_lunar(day.day, day.month, day.year, tz)
            can_ngay = int(canChiNgay(day.day, day.month, day.year, True, tz)[0])
            del can_ngay
            row.append({
                "duong": day.isoformat(),
                "ngay": day.day,
                "thu": (day.weekday() + 1) % 7,          # 0 = Chủ nhật
                "am": ld, "thang_am": lm, "nam_am": ly,
                "can_chi": can_chi_ngay(day, tz),
                "le": ld == 1 or ld == 15,
                "tiet": ld == 1,
            })
        weeks.append(row)
    return {"nam": int(year), "thang": int(month), "so_ngay": monthrange(int(year), int(month))[1], "tuan": weeks}



# ----------------------------------------------------------------- thông tin lá số

CAN_CHI_HOUR_LABEL = ["23–01", "01–03", "03–05", "05–07", "07–09", "09–11", "11–13", "13–15", "15–17", "17–19", "19–21", "21–23"]
GIOI_TINH_CODE = {"Nam": "1", "Nữ": "0", "nam": "1", "nữ": "0", "nu": "0"}
AM_DUONG_LABEL = {"1": "Dương", "0": "Âm", "-1": "Âm", "D": "Dương", "A": "Âm"}


def am_duong_text(value: Any) -> str:
    """Chuẩn hóa cờ âm/dương của engine (1/-1, D/A, 0/1) thành chữ."""
    key = str(value if value is not None else "").strip()
    if key in AM_DUONG_LABEL:
        return AM_DUONG_LABEL[key]
    lowered = key.lower()
    if lowered.startswith("dương") or lowered == "duong":
        return "Dương"
    if lowered.startswith("âm") or lowered in ("am", "a"):
        return "Âm"
    return key or "—"


CAN_DUONG = frozenset(("Giáp", "Bính", "Mậu", "Canh", "Nhâm"))


def am_duong_nam_sinh(can_nam: Any, nam_nu: Any) -> str:
    """"Dương Nam" / "Âm Nữ" … theo Can năm sinh (Can dương: Giáp Bính Mậu Canh Nhâm)."""
    can = str(can_nam or "").strip().split(" ")[-1]
    gioi = "Nữ" if str(nam_nu or "").strip().lower().startswith(("n", "f", "0")) and str(nam_nu) != "Nam" else str(nam_nu or "").strip()
    if not can:
        return gioi or "—"
    duong = "Dương" if can in CAN_DUONG else "Âm"
    return f"{duong} {gioi}".strip()


# ---------------------------------------------------------------- Cân lương (Xưng cốt)
# Cân lương theo cổ pháp "xưng cốt": cộng cân lượng của NĂM (Can Chi) + THÁNG (âm) +
# NGÀY (âm) + GIỜ (Chi giờ). Đơn vị "chỉ"; 10 chỉ = 1 lạng. Ví dụ Canh Tuất + tháng 12
# + mùng 2 + giờ Ngọ = 0,9 + 0,5 + 1,0 + 1,0 = 3,4 → "3 lạng 4 chỉ".
CAN_LUONG_NAM = {
    "Giáp Tý": 12, "Ất Sửu": 9, "Bính Dần": 6, "Đinh Mão": 7, "Mậu Thìn": 12, "Kỷ Tỵ": 5,
    "Canh Ngọ": 9, "Tân Mùi": 8, "Nhâm Thân": 7, "Quý Dậu": 8,
    "Giáp Tuất": 15, "Ất Hợi": 9, "Bính Tý": 16, "Đinh Sửu": 8, "Mậu Dần": 8, "Kỷ Mão": 19,
    "Canh Thìn": 12, "Tân Tỵ": 6, "Nhâm Ngọ": 8, "Quý Mùi": 7,
    "Giáp Thân": 5, "Ất Dậu": 15, "Bính Tuất": 6, "Đinh Hợi": 16, "Mậu Tý": 15, "Kỷ Sửu": 7,
    "Canh Dần": 9, "Tân Mão": 12, "Nhâm Thìn": 10, "Quý Tỵ": 7,
    "Giáp Ngọ": 15, "Ất Mùi": 6, "Bính Thân": 5, "Đinh Dậu": 14, "Mậu Tuất": 14, "Kỷ Hợi": 9,
    "Canh Tý": 7, "Tân Sửu": 7, "Nhâm Dần": 9, "Quý Mão": 12,
    "Giáp Thìn": 8, "Ất Tỵ": 7, "Bính Ngọ": 13, "Đinh Mùi": 5, "Mậu Thân": 14, "Kỷ Dậu": 5,
    "Canh Tuất": 9, "Tân Hợi": 17, "Nhâm Tý": 5, "Quý Sửu": 7,
    "Giáp Dần": 12, "Ất Mão": 8, "Bính Thìn": 8, "Đinh Tỵ": 6, "Mậu Ngọ": 19, "Kỷ Mùi": 6,
    "Canh Thân": 8, "Tân Dậu": 16, "Nhâm Tuất": 10, "Quý Hợi": 6,
}
CAN_LUONG_THANG = (6, 7, 18, 9, 5, 16, 9, 15, 18, 8, 9, 5)          # tháng 1..12 (âm)
CAN_LUONG_NGAY = (5, 10, 8, 15, 16, 15, 8, 16, 8, 16,
                  9, 17, 8, 17, 10, 8, 9, 18, 5, 15,
                  10, 9, 8, 9, 15, 18, 7, 8, 16, 6)                   # mùng 1..30
CAN_LUONG_GIO = (16, 6, 7, 10, 9, 16, 10, 8, 8, 9, 6, 6)             # Tý..Hợi


def can_luong(can_chi_nam: Any, thang_am: Any, ngay_am: Any, gio: Any) -> dict[str, Any]:
    """Cân lương cổ pháp: tổng cân lượng năm + tháng + ngày + giờ (đơn vị chỉ)."""
    def only(value: Any) -> int:
        try:
            return int(value)
        except (TypeError, ValueError):
            return 0

    nam = CAN_LUONG_NAM.get(str(can_chi_nam or "").strip(), 0)
    thang = CAN_LUONG_THANG[only(thang_am) - 1] if 1 <= only(thang_am) <= 12 else 0
    ngay = CAN_LUONG_NGAY[only(ngay_am) - 1] if 1 <= only(ngay_am) <= 30 else 0
    gio_so = only(gio)
    gio_w = CAN_LUONG_GIO[gio_so - 1] if 1 <= gio_so <= 12 else 0
    total = nam + thang + ngay + gio_w
    if not total:
        return {"text": "—", "chi": 0, "lang": 0, "parts": []}
    lang, chi = divmod(total, 10)
    text = f"{lang} lạng {chi} chỉ" if lang else f"{chi} chỉ"
    return {
        "text": text,
        "chi": total,
        "lang": lang,
        "parts": [
            {"nhan": "Năm", "gia_tri": str(can_chi_nam or "—"), "chi": nam},
            {"nhan": "Tháng", "gia_tri": f"tháng {only(thang_am)} âm", "chi": thang},
            {"nhan": "Ngày", "gia_tri": f"mùng {only(ngay_am)} âm", "chi": ngay},
            {"nhan": "Giờ", "gia_tri": BRANCH_ORDER[gio_so - 1] if 1 <= gio_so <= 12 else "—", "chi": gio_w},
        ],
    }


def palace_stars(palace: dict[str, Any]) -> dict[str, Any]:
    """Sao của một cung chia 4 nhóm như lá số mẫu: sao chính, sao tốt, sao xấu, vòng Tràng Sinh."""
    chinh = [_star_view(s, "Chính tinh") for s in as_list(palace.get("chinh_tinh"))]
    tot: list[dict[str, Any]] = []
    hung: list[dict[str, Any]] = []
    for star in as_list(palace.get("phu_tinh")):
        item = _star_view(star, "Phụ tinh")
        (hung if item["kind"] == "hung" else tot).append(item)
    trang_sinh = str(palace.get("vong_trang_sinh") or palace.get("trang_sinh") or "").strip()
    return {"chinh": chinh, "tot": tot, "hung": hung, "trang_sinh": trang_sinh,
            "has_chinh": any(s["kind"] == "chinh" for s in chinh)}


# ----------------------------------------------------------------- entry

def tinh_la_so(payload: str) -> str:
    """Lập lá số + vận hạn cho ngày xem. Trả về JSON chuỗi.

    payload keys: ten, ngay, thang, nam, gio_sinh (1..12 hoặc tên Chi), gioi_tinh (Nam/Nữ),
    duong_lich (bool), time_zone (float), nam_xem, thang_xem, ngay_xem, gio_xem (1..12 hoặc null).
    """
    try:
        p = json.loads(payload)
        ngay, thang, nam = int(p["ngay"]), int(p["thang"]), int(p["nam"])
        duong = bool(p.get("duong_lich", True))
        tz = float(p.get("time_zone", 7.0))
        try:
            raw = lap_la_so(ngay, thang, nam, p["gio_sinh"], p["gioi_tinh"], str(p.get("ten") or ""), duong, tz)
        except ValueError as exc:
            raise EngineError(str(exc)) from exc
        if len(raw.get("12_cung") or {}) != 12:
            raise EngineError("Engine không tạo đủ 12 cung")

        analyzed = analyze_chart(raw)
        analyzed.setdefault("input", {})["lich"] = "Dương lịch" if duong else "Âm lịch"
        chart = normalize_engine_chart(analyzed)

        nam_xem = int(p.get("nam_xem") or nam)
        thang_xem = p.get("thang_xem")
        ngay_xem = p.get("ngay_xem")
        gio_xem = p.get("gio_xem")
        thang_xem = int(thang_xem) if thang_xem else None
        ngay_xem = int(ngay_xem) if ngay_xem else None
        gio_xem = int(gio_xem) if gio_xem else None
        try:
            calc = calculate_chart(chart, year=nam_xem, month=thang_xem, day=ngay_xem, hour=gio_xem)
        except ValueError as exc:
            raise EngineError(str(exc)) from exc
        chart["van"] = calc.get("van", {})
        chart["viewing"] = {"year": nam_xem, "month": thang_xem, "day": ngay_xem, "hour": gio_xem}
        chart.pop("ai_context", None)

        # Lịch của tháng đang xem (để giao diện có bảng chọn "ngày hạn").
        lich_thang = None
        lich_req = p.get("thang_lich")
        if isinstance(lich_req, dict) and lich_req.get("nam") and lich_req.get("thang"):
            try:
                lich_thang = month_grid(int(lich_req["nam"]), int(lich_req["thang"]), tz)
            except Exception:      # lịch chỉ để tham khảo, không được làm hỏng lá số
                lich_thang = None

        norm = normalize_birth_input(ngay, thang, nam, p["gio_sinh"], p["gioi_tinh"], "", duong, tz)
        birth_lunar = solar_to_lunar(ngay, thang, nam, tz) if duong else (ngay, thang, nam)
        birth_solar_date = (ngay, thang, nam) if duong else _lunar_to_solar(ngay, thang, nam, tz)
        han_moi: dict[str, Any] = {}
        if thang_xem and ngay_xem:
            han_moi = luu_han_theo_quy_tac(
                chart,
                {"lunar": birth_lunar, "gio_idx": norm.hour},
                date(nam_xem, thang_xem, ngay_xem),
                gio_xem,
                tz,
            )

        palaces = as_list(chart.get("12_cung"))

        # ---- Cân lương (xưng cốt) + Lai nhân cung
        tb_info = chart.get("thien_ban") or {}
        chart["can_luong"] = can_luong(
            " ".join(x for x in (tb_info.get("can_nam"), tb_info.get("chi_nam")) if x),
            birth_lunar[1], birth_lunar[0], norm.hour,
        )
        chart["lai_nhan"] = lai_nhan_cung(chart, str(tb_info.get("can_nam") or ""))
        # Tứ trụ (Can Chi Năm – Tháng – Ngày – Giờ) để hiển thị và đối chiếu Cân lương
        chart["bat_tu"] = {
            "nam": " ".join(x for x in (tb_info.get("can_nam"), tb_info.get("chi_nam")) if x),
            "thang": " ".join(x for x in (tb_info.get("can_thang"), tb_info.get("chi_thang")) if x),
            "ngay": " ".join(x for x in (tb_info.get("can_ngay"), tb_info.get("chi_ngay")) if x),
            "gio": gio_info(norm.hour, int(canChiNgay(*birth_solar_date, True, tz)[0]))["gio_label"]
            if 1 <= norm.hour <= 12 else "",
        }

        # ---- Tài liệu an sao: vị trí thực tế của từng sao + cách an (kèm ví dụ trên lá số này)
        chart_index = {int(pl.get("cung_so") or 0): str(pl.get("cung") or "") for pl in palaces}
        from tuvi_engine.star_registry import normalize_star_name

        def _norm(text: Any) -> str:
            return normalize_star_name(text)

        star_positions: dict[str, list[dict[str, Any]]] = {}
        for pl in palaces:
            for star in all_stars(pl):
                name = _norm(star_name(star))
                if not name:
                    continue
                star_positions.setdefault(name, []).append({"cung": pl.get("cung"), "dia_chi": branch_of(pl)})
        tb = chart.get("thien_ban") or {}
        trang_sinh_pos = next(
            (int(pl.get("cung_so") or 0) for pl in palaces
             if any(_norm(star_name(x)) == "trang sinh" for x in all_stars(pl))), 0)
        tu_vi_pos = next(
            (int(pl.get("cung_so") or 0) for pl in palaces
             if any(_norm(star_name(x)) == "tu vi" for x in all_stars(pl))), 0)
        thien_phu_pos = next(
            (int(pl.get("cung_so") or 0) for pl in palaces
             if any(_norm(star_name(x)) == "thien phu" for x in all_stars(pl))), 0)
        can_nam_idx = CAN_NAMES.index(tb.get("can_nam")) + 1 if tb.get("can_nam") in CAN_NAMES else 1
        chi_nam_idx = BRANCH_ORDER.index(tb.get("chi_nam")) + 1 if tb.get("chi_nam") in BRANCH_ORDER else 1
        cuc_so = 2
        for label, number in (("nhị", 2), ("tam", 3), ("tứ", 4), ("ngũ", 5), ("lục", 6)):
            if label in str(tb.get("ten_cuc") or "").lower():
                cuc_so = number
                break
        am_duong_chi = chi_nam_idx % 2 == 1
        la_duong = str(tb.get("can_nam") or "") in ("Giáp", "Bính", "Mậu", "Canh", "Nhâm")
        la_nam = str(tb.get("nam_nu") or "").lower().startswith("n") and str(tb.get("nam_nu")) == "Nam"
        # Dương Nam / Âm Nữ đi thuận; Âm Nam / Dương Nữ đi nghịch
        thuan = (la_duong and la_nam) or (not la_duong and not la_nam)
        an_sao = build_an_sao_docs(
            {
                "can": can_nam_idx, "chi": chi_nam_idx, "cuc": cuc_so,
                "thang": int(birth_lunar[1]), "ngay": int(birth_lunar[0]), "gio": int(norm.hour),
                "tu_vi": tu_vi_pos, "thien_phu": thien_phu_pos, "trang_sinh": trang_sinh_pos,
                "thuan": thuan,
            },
            chart_index,
            star_positions,
        )
        for doc in an_sao:
            doc["vi_tri"] = _merge_positions(doc["vi_tri"])
            doc["vi_tri_text"] = " · ".join(f"{x['cung']} ({x['dia_chi']})" for x in doc["vi_tri"]) or "—"

        result = {
            "chart": chart,
            "summary": chart_summary(chart),
            "cach_cuc": cach_cuc_view(chart),
            "sao": star_directory(chart),
            "van": van_table(chart),
            "han": {**han_hien_tai(chart), **han_moi, "lich_thang": lich_thang},
            "an_sao": an_sao,
            "can_luong": chart.get("can_luong"),
            "lai_nhan": chart.get("lai_nhan"),
            "bat_tu": chart.get("bat_tu"),
            "birth": {
                "duong_lich": bool(duong),
                "ngay": ngay, "thang": thang, "nam": nam,
                "gio_sinh_so": norm.hour,
                "gio_sinh_khoang": CAN_CHI_HOUR_LABEL[norm.hour - 1] if 1 <= norm.hour <= 12 else "",
                "gioi_tinh": p.get("gioi_tinh"),
                "can_chi_nam": " ".join(x for x in (chart_summary(chart).get("can_chi_nam"),) if x),
                "can_chi_ngay": _safe(lambda: can_chi_ngay(birth_solar_date, tz)),
                "can_chi_thang": " ".join(x for x in (
                    (chart.get("thien_ban") or {}).get("can_thang"),
                    (chart.get("thien_ban") or {}).get("chi_thang")) if x),
                "am_duong_nam_sinh": am_duong_nam_sinh(chart.get("thien_ban", {}).get("can_nam"), chart.get("thien_ban", {}).get("nam_nu")),
                "am_lich": {"ngay": birth_lunar[0], "thang": birth_lunar[1], "nam": birth_lunar[2]},
                "am_lich_text": f"{birth_lunar[0]}/{birth_lunar[1]}/{birth_lunar[2]}",
                "gio_sinh": BRANCH_ORDER[norm.hour - 1] if 1 <= norm.hour <= 12 else None,
                "can_chi_ngay_sinh": _safe(lambda: can_chi_ngay(birth_solar_date, tz)),
            },
            "relations": {str(pl.get("cung")): palace_relations(chart, str(pl.get("cung"))) for pl in palaces},
            "palaces": [
                {
                    "cung": pl.get("cung"),
                    "cung_so": pl.get("cung_so"),
                    "dia_chi": branch_of(pl),
                    "can_chi": pl.get("can_chi"),
                    "ngu_hanh": element_label(pl.get("ngu_hanh")),
                    "am_duong": pl.get("am_duong"),
                    "than_cu": bool(pl.get("than_cu")),
                    "tuan": bool(pl.get("tuan")),
                    "triet": bool(pl.get("triet")),
                    "trang_sinh": pl.get("vong_trang_sinh"),
                    "dai_van": (pl.get("dai_van") or {}).get("tuoi_bat_dau"),
                    "tieu_van_chi": (pl.get("tieu_van") or {}).get("chi"),
                    "vi_tri": pl.get("vi_tri"),
                    "chinh_tinh": [_star_view(s, "Chính tinh") for s in as_list(pl.get("chinh_tinh"))],
                    "phu_tinh": [_star_view(s, "Phụ tinh") for s in as_list(pl.get("phu_tinh"))],
                    "sao": palace_stars(pl),
                    "am_duong_text": am_duong_text(pl.get("am_duong")),
                }
                for pl in palaces
            ],
        }
        return json.dumps(result, ensure_ascii=False, default=str)
    except EngineError as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)
    except (KeyError, TypeError, ValueError) as exc:
        return json.dumps({"error": f"Dữ liệu đầu vào không hợp lệ: {exc}"}, ensure_ascii=False)
