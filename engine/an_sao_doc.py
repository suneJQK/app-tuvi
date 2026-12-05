# -*- coding: utf-8 -*-
"""Tài liệu an sao: giải thích cách an từng sao theo đúng quy tắc engine đang dùng.

Mỗi mục gồm: thuộc hệ/vòng nào, nguyên tắc an, công thức ngắn, ví dụ tính trên lá số
đang mở và vị trí thực tế của sao đó trên lá số.

Dùng bởi ``app_bridge.tinh_la_so`` (khóa ``an_sao`` trong kết quả) và giao diện web.
"""
from __future__ import annotations

from typing import Any

CHI = ("Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi")
CAN = ("Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý")

# ------------------------------------------------------------------ dữ liệu quy tắc
# (hệ, nguyên tắc, công thức) cho từng sao. Tên khớp với catalog của engine.
STAR_DOC: dict[str, tuple[str, str, str]] = {}


def _add(names: list[str] | tuple[str, ...], he: str, nguyen_tac: str, cong_thuc: str) -> None:
    for name in names:
        STAR_DOC[name] = (he, nguyen_tac, cong_thuc)


# --- Chính tinh: Tử Vi tinh hệ -------------------------------------------------
_add(
    ["Tử vi"],
    "Chính tinh · Tử Vi tinh hệ",
    "Tử Vi là sao chủ của lá số. Vị trí Tử Vi quyết định cả tinh hệ, nên phải an Tử Vi trước, "
    "rồi mới an 13 chính tinh còn lại.",
    "Cục số (Thủy nhị 2, Mộc tam 3, Kim tứ 4, Thổ ngũ 5, Hỏa lục 6) và ngày sinh âm lịch: "
    "khởi từ cung Dần, cứ mỗi một cục là một cung; tính tới khi tổng ≥ ngày sinh, phần dư lẻ thì lùi, dư chẵn thì tiến.",
)
_add(["Liêm trinh"], "Chính tinh · Tử Vi tinh hệ", "Đi cùng Tử Vi, cách Tử Vi 4 cung thuận.",
     "Liêm Trinh = Tử Vi + 4 cung (thuận).")
_add(["Thiên đồng"], "Chính tinh · Tử Vi tinh hệ", "Cách Tử Vi 7 cung thuận.",
     "Thiên Đồng = Tử Vi + 7 cung.")
_add(["Vũ khúc"], "Chính tinh · Tử Vi tinh hệ", "Cách Tử Vi 8 cung thuận.",
     "Vũ Khúc = Tử Vi + 8 cung.")
_add(["Thái Dương"], "Chính tinh · Tử Vi tinh hệ", "Cách Tử Vi 9 cung thuận.",
     "Thái Dương = Tử Vi + 9 cung.")
_add(["Thiên cơ"], "Chính tinh · Tử Vi tinh hệ", "Cách Tử Vi 11 cung thuận (tức lùi 1 cung).",
     "Thiên Cơ = Tử Vi + 11 cung.")
_add(
    ["Thiên phủ"],
    "Chính tinh · Thiên Phủ tinh hệ",
    "Thiên Phủ đối xứng với Tử Vi qua trục Dần–Thân, nên an Phủ trước rồi an 7 sao còn lại.",
    "Thiên Phủ = 3 cung (Dần) + (3 − Tử Vi), tức lấy trục Dần–Thân làm trục đối xứng.",
)
_add(["Thái âm"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 1 cung thuận.", "Thái Âm = Thiên Phủ + 1.")
_add(["Tham lang"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 2 cung thuận.", "Tham Lang = Thiên Phủ + 2.")
_add(["Cự môn"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 3 cung thuận.", "Cự Môn = Thiên Phủ + 3.")
_add(["Thiên tướng"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 4 cung thuận.", "Thiên Tướng = Thiên Phủ + 4.")
_add(["Thiên lương"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 5 cung thuận.", "Thiên Lương = Thiên Phủ + 5.")
_add(["Thất sát"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 6 cung thuận (đối chiếu).", "Thất Sát = Thiên Phủ + 6.")
_add(["Phá quân"], "Chính tinh · Thiên Phủ tinh hệ", "Cách Thiên Phủ 10 cung thuận (lùi 2).", "Phá Quân = Thiên Phủ + 10.")

# --- Vòng Thái Tuế -------------------------------------------------------------
THAI_TUE = [
    ("Thái tuế", 0), ("Thiếu dương", 1), ("Tang môn", 2), ("Thiếu âm", 3), ("Quan phù", 4),
    ("Tử phù", 5), ("Tuế phá", 6), ("Long đức", 7), ("Bạch hổ", 8), ("Phúc đức", 9),
    ("Điếu khách", 10), ("Trực phù", 11),
]
for _ten, _offset in THAI_TUE:
    _add(
        [_ten],
        "Vòng Thái Tuế (12 sao)",
        "Khởi Thái Tuế tại cung có Địa Chi trùng Chi năm sinh, rồi thuận mỗi cung một sao theo thứ tự: "
        "Thái Tuế, Thiếu Dương, Tang Môn, Thiếu Âm, Quan Phù, Tử Phù, Tuế Phá, Long Đức, Bạch Hổ, "
        "Phúc Đức, Điếu Khách, Trực Phù.",
        f"{_ten[:1].upper() + _ten[1:]} = Chi năm sinh + {_offset} cung (thuận).",
    )
_add(["Nguyệt đức"], "Vòng Thái Tuế (12 sao)", "Đồng cung với Tử Phù.",
     "Nguyệt Đức = Tử Phù (Chi năm sinh + 5).")
_add(["Thiên đức"], "Vòng Thái Tuế (12 sao)", "Đồng cung với Phúc Đức.",
     "Thiên Đức = Phúc Đức (Chi năm sinh + 9).")

# --- Vòng Lộc Tồn – Bác Sĩ -----------------------------------------------------
LOC_TON_CAN = {1: 3, 2: 4, 3: 6, 4: 7, 5: 6, 6: 7, 7: 9, 8: 10, 9: 12, 10: 1}
_add(["Lộc tồn"], "Vòng Lộc Tồn – Bác Sĩ (12 sao)",
     "Lộc Tồn an theo Can năm sinh, không theo Chi.",
     "Giáp Dần · Ất Mão · Bính Tỵ · Đinh Ngọ · Mậu Tỵ · Kỷ Ngọ · Canh Thân · Tân Dậu · Nhâm Hợi · Quý Tý.")
BAC_SI = [
    ("Bác sỹ", 0), ("Lực sĩ", 1), ("Thanh long", 2), ("Tiểu hao", 3), ("Tướng quân", 4),
    ("Tấu thư", 5), ("Phi liêm", 6), ("Hỷ thần", 7), ("Bệnh phù", 8), ("Đại hao", 9),
    ("Phục binh", 10),
]
for _ten, _offset in BAC_SI:
    _add(
        [_ten],
        "Vòng Lộc Tồn – Bác Sĩ (12 sao)",
        "Khởi Bác Sĩ đồng cung Lộc Tồn, rồi theo chiều Dương Nam / Âm Nữ thuận, Âm Nam / Dương Nữ nghịch: "
        "Bác Sĩ, Lực Sĩ, Thanh Long, Tiểu Hao, Tướng Quân, Tấu Thư, Phi Liêm, Hỷ Thần, Bệnh Phù, Đại Hao, "
        "Phục Binh, Quan Phù.",
        f"{_ten[:1].upper() + _ten[1:]} = Lộc Tồn {'(đồng cung)' if _offset == 0 else f'+ {_offset} cung'} theo chiều âm dương nam nữ.",
    )
_add(["Quan phù"], "Vòng Lộc Tồn – Bác Sĩ (12 sao)", "Có hai sao cùng tên: một ở vòng Thái Tuế, một ở vòng Lộc Tồn.",
     "Quan Phù (vòng Lộc Tồn) = Lộc Tồn + 11 cung theo chiều âm dương nam nữ.")

# --- Vòng Tràng Sinh -----------------------------------------------------------
TRANG_SINH = [
    ("Tràng sinh", 0), ("Mộc dục", 1), ("Quan đới", 2), ("Lâm quan", 3), ("Đế vượng", 4),
    ("Suy", 5), ("Bệnh", 6), ("Tử", 7), ("Mộ", 8), ("Tuyệt", 9),
]
for _ten, _offset in TRANG_SINH:
    _add(
        [_ten],
        "Vòng Tràng Sinh (12 sao)",
        "Tràng Sinh khởi ở Dần (Hỏa lục cục), Tỵ (Kim tứ cục), Thân (Thủy nhị & Thổ ngũ cục), "
        "Hợi (Mộc tam cục). Dương Nam / Âm Nữ đi thuận, Âm Nam / Dương Nữ đi nghịch. Thứ tự: "
        "Tràng Sinh, Mộc Dục, Quan Đới, Lâm Quan, Đế Vượng, Suy, Bệnh, Tử, Mộ, Tuyệt, Thai, Dưỡng.",
        f"{_ten[:1].upper() + _ten[1:]} = Tràng Sinh {'(đồng cung)' if _offset == 0 else f'+ {_offset} cung'} theo chiều âm dương nam nữ.",
    )
_add(["Thai"], "Vòng Tràng Sinh (12 sao)", "Sau Tuyệt một cung (tức lùi 1 so với Tràng Sinh).",
     "Thai = Tràng Sinh − 1 cung theo chiều âm dương nam nữ.")
_add(["Dưỡng"], "Vòng Tràng Sinh (12 sao)", "Sau Thai một cung (tức lùi 2 so với Tràng Sinh).",
     "Dưỡng = Tràng Sinh − 2 cung theo chiều âm dương nam nữ.")

# --- Tứ Hóa --------------------------------------------------------------------
_add(
    ["Hóa lộc", "Hóa quyền", "Hóa khoa", "Hóa kỵ"],
    "Tứ Hóa",
    "Tứ Hóa an theo Can năm sinh; mỗi Can hóa bốn sao khác nhau (Lộc – Quyền – Khoa – Kỵ).",
    "Giáp: Liêm Trinh–Phá Quân–Vũ Khúc–Thái Dương · Ất: Thiên Cơ–Thiên Lương–Tử Vi–Thái Âm · "
    "Bính: Thiên Đồng–Thiên Cơ–Văn Xương–Liêm Trinh · Đinh: Thái Âm–Thiên Đồng–Thiên Cơ–Cự Môn · "
    "Mậu: Tham Lang–Thái Âm–Hữu Bật–Thiên Cơ · Kỷ: Vũ Khúc–Tham Lang–Thiên Lương–Văn Khúc · "
    "Canh: Thái Dương–Vũ Khúc–Thiên Đồng–Thái Âm · Tân: Cự Môn–Thái Dương–Văn Khúc–Văn Xương · "
    "Nhâm: Thiên Lương–Tử Vi–Thiên Phủ–Vũ Khúc · Quý: Phá Quân–Cự Môn–Thái Âm–Tham Lang.",
)

# --- Sát tinh, lục sát ---------------------------------------------------------
_add(["Kình dương"], "Lục sát tinh", "Kình Dương đứng trước Lộc Tồn một cung (thuận).",
     "Kình Dương = Lộc Tồn + 1 cung.")
_add(["Đà la"], "Lục sát tinh", "Đà La đứng sau Lộc Tồn một cung (nghịch).",
     "Đà La = Lộc Tồn − 1 cung.")
_add(["Địa không"], "Lục sát tinh",
     "Khởi giờ Tý tại cung Hợi, đếm thuận tới giờ sinh được Địa Kiếp; Địa Không đối xứng với Kiếp qua trục Dần–Thân.",
     "Địa Kiếp = Hợi + (giờ sinh − 1) · Địa Không = Dần + (Dần − Địa Kiếp).")
_add(["Địa kiếp"], "Lục sát tinh",
     "Khởi giờ Tý tại cung Hợi, đếm thuận mỗi giờ một cung tới giờ sinh.",
     "Địa Kiếp = Hợi + (giờ sinh − 1) cung (thuận).")
_add(["Hỏa tinh"], "Lục sát tinh",
     "Theo nhóm Chi năm sinh để khởi cung Hỏa Tinh, rồi đếm theo giờ sinh và chiều âm dương nam nữ.",
     "Dần Ngọ Tuất: khởi Sửu · Thân Tý Thìn: khởi Dần · Tỵ Dậu Sửu: khởi Mão · Hợi Mão Mùi: khởi Dậu; "
     "Dương Nam / Âm Nữ đếm thuận, Âm Nam / Dương Nữ đếm nghịch từ giờ Tý.")
_add(["Linh tinh"], "Lục sát tinh",
     "Khởi cung Linh Tinh theo nhóm Chi năm sinh (khác Hỏa Tinh), rồi đếm theo giờ sinh và chiều âm dương nam nữ.",
     "Dần Ngọ Tuất: khởi Mão · Thân Tý Thìn: khởi Tuất · Tỵ Dậu Sửu: khởi Mão · Hợi Mão Mùi: khởi Tuất; "
     "chiều đếm ngược với Hỏa Tinh.")

# --- Sao theo Can năm ----------------------------------------------------------
_add(["Thiên khôi"], "Sao theo Can năm",
     "Thiên Khôi (quý nhân) an theo Can năm sinh.",
     "Giáp Tý · Ất Sửu · Bính Hợi · Đinh Dậu · Mậu Sửu · Kỷ Tý · Canh Ngọ · Tân Dần · Nhâm Mão · Quý Tỵ.")
_add(["Thiên việt"], "Sao theo Can năm", "Thiên Việt đối xứng với Thiên Khôi qua trục Dần–Thân.",
     "Thiên Việt = Dần + (Dần − Thiên Khôi).")
_add(["Thiên quan"], "Sao theo Can năm", "An theo Can năm sinh.",
     "Giáp Mùi · Ất Thìn · Bính Tỵ · Đinh Dần · Mậu Mão · Kỷ Dậu · Canh Hợi · Tân Dậu · Nhâm Tuất · Quý Ngọ.")
_add(["Thiên phúc"], "Sao theo Can năm", "An theo Can năm sinh.",
     "Giáp Dậu · Ất Thân · Bính Tý · Đinh Hợi · Mậu Mão · Kỷ Dần · Canh Ngọ · Tân Tỵ · Nhâm Ngọ · Quý Tỵ.")
_add(["Lưu hà"], "Sao theo Can năm", "An theo Can năm sinh.",
     "Giáp Dậu · Ất Tuất · Bính Mùi · Đinh Thìn · Mậu Tỵ · Kỷ Ngọ · Canh Thân · Tân Mão · Nhâm Hợi · Quý Dần.")
_add(["Thiên trù"], "Sao theo Can năm", "An theo Can năm sinh.",
     "Giáp Tỵ · Ất Ngọ · Bính Tý · Đinh Tỵ · Mậu Ngọ · Kỷ Thân · Canh Dần · Tân Ngọ · Nhâm Dậu · Quý Tuất.")

# --- Sao theo tháng sinh -------------------------------------------------------
_add(["Tả phù"], "Sao theo tháng sinh", "Khởi tháng Giêng tại cung Thìn, đếm thuận mỗi tháng một cung.",
     "Tả Phù = Thìn + (tháng sinh âm − 1).")
_add(["Hữu bật"], "Sao theo tháng sinh", "Khởi tháng Giêng tại cung Tuất, đếm nghịch mỗi tháng một cung.",
     "Hữu Bật = Tuất − (tháng sinh âm − 1).")
_add(["Thiên hình"], "Sao theo tháng sinh", "Khởi tháng Giêng tại cung Dậu, đếm thuận mỗi tháng một cung.",
     "Thiên Hình = Dậu + (tháng sinh âm − 1).")
_add(["Thiên riêu"], "Sao theo tháng sinh", "Cách Thiên Hình 4 cung thuận.", "Thiên Riêu = Thiên Hình + 4.")
_add(["Thiên y"], "Sao theo tháng sinh", "Đồng cung với Thiên Riêu.", "Thiên Y = Thiên Riêu.")
_add(["Thiên giải"], "Sao theo tháng sinh",
     "Khởi tháng Giêng tại cung Thân, đếm thuận mỗi tháng một cung.",
     "Thiên Giải = Thân + (tháng sinh âm − 1).")

# --- Sao theo giờ sinh ---------------------------------------------------------
_add(["Văn Khúc"], "Sao theo giờ sinh", "Khởi giờ Tý tại cung Thìn, đếm thuận mỗi giờ một cung.",
     "Văn Khúc = Thìn + (giờ sinh − 1).")
_add(["Văn xương"], "Sao theo giờ sinh", "Khởi giờ Tý tại cung Tuất, đếm nghịch mỗi giờ một cung.",
     "Văn Xương = Tuất − (giờ sinh − 1).")
_add(["Thai phụ"], "Sao theo giờ sinh", "Cách Văn Khúc 2 cung thuận.", "Thai Phụ = Văn Khúc + 2.")
_add(["Phong cáo"], "Sao theo giờ sinh", "Cách Văn Khúc 2 cung nghịch.", "Phong Cáo = Văn Khúc − 2.")

# --- Sao theo ngày sinh --------------------------------------------------------
_add(["Tam thai"], "Sao theo ngày sinh",
     "Khởi từ cung Thìn: (tháng sinh âm + ngày sinh âm − 2) cung thuận.",
     "Tam Thai = Thìn + (tháng + ngày − 2).")
_add(["Bát tọa"], "Sao theo ngày sinh", "Đối xứng với Tam Thai qua trục Dần–Thân.",
     "Bát Tọa = Dần + (Dần − Tam Thai).")
_add(["Ân quang"], "Sao theo ngày sinh", "Từ Văn Xương tiến (ngày sinh − 2) cung.",
     "Ân Quang = Văn Xương + (ngày sinh âm − 2).")
_add(["Thiên quý"], "Sao theo ngày sinh", "Đối xứng với Ân Quang qua trục Dần–Thân.",
     "Thiên Quý = Dần + (Dần − Ân Quang).")

# --- Sao theo Chi năm sinh -----------------------------------------------------
_add(["Thiên mã"], "Sao theo Chi năm sinh",
     "An theo nhóm tam hợp của Chi năm sinh (Tý Ngọ Mão Dậu…).",
     "Dần Ngọ Tuất → Thân · Thân Tý Thìn → Dần · Tỵ Dậu Sửu → Hợi · Hợi Mão Mùi → Tỵ.")
_add(["Hoa cái"], "Sao theo Chi năm sinh", "Cách Thiên Mã 2 cung thuận.", "Hoa Cái = Thiên Mã + 2.")
_add(["Kiếp sát"], "Sao theo Chi năm sinh", "Cách Thiên Mã 3 cung thuận.", "Kiếp Sát = Thiên Mã + 3.")
_add(["Đào hoa"], "Sao theo Chi năm sinh", "Cách Thiên Mã 7 cung thuận.",
     "Đào Hoa = Thiên Mã + 7 (Dần Ngọ Tuất → Mão · Thân Tý Thìn → Dậu · Tỵ Dậu Sửu → Ngọ · Hợi Mão Mùi → Tý).")
_add(["Hồng loan"], "Sao theo Chi năm sinh", "Khởi giờ Tý tại cung Mão, đếm nghịch theo Chi năm sinh.",
     "Hồng Loan = Mão − (Chi năm − 1).")
_add(["Thiên hỷ"], "Sao theo Chi năm sinh", "Đối chiếu Hồng Loan (cách 6 cung).", "Thiên Hỷ = Hồng Loan + 6.")
_add(["Long trì"], "Sao theo Chi năm sinh", "Khởi giờ Tý tại cung Thìn, đếm thuận theo Chi năm sinh.",
     "Long Trì = Thìn + (Chi năm − 1).")
_add(["Phượng các"], "Sao theo Chi năm sinh", "Đối xứng Long Trì qua trục Dần–Thân.",
     "Phượng Các = Dần + (Dần − Long Trì).")
_add(["Giải thần"], "Sao theo Chi năm sinh", "Đồng cung với Phượng Các.", "Giải Thần = Phượng Các.")
_add(["Thiên khốc"], "Sao theo Chi năm sinh", "Khởi giờ Tý tại cung Ngọ, đếm nghịch theo Chi năm sinh.",
     "Thiên Khốc = Ngọ − (Chi năm − 1).")
_add(["Thiên hư"], "Sao theo Chi năm sinh", "Khởi giờ Tý tại cung Ngọ, đếm thuận theo Chi năm sinh.",
     "Thiên Hư = Ngọ + (Chi năm − 1).")
_add(["Thiên tài"], "Sao theo Chi năm sinh", "Từ cung Mệnh đếm thuận theo Chi năm sinh.",
     "Thiên Tài = cung Mệnh + (Chi năm − 1).")
_add(["Thiên thọ"], "Sao theo Chi năm sinh", "Từ cung Thân đếm thuận theo Chi năm sinh.",
     "Thiên Thọ = cung Thân + (Chi năm − 1).")
_add(["Cô thần"], "Sao theo Chi năm sinh",
     "Theo nhóm Chi năm sinh: Tý Sửu Dần → Dần · Mão Thìn Tỵ → Tỵ · Ngọ Mùi Thân → Thân · Dậu Tuất Hợi → Hợi.",
     "Cô Thần = Dần / Tỵ / Thân / Hợi tùy nhóm Chi năm sinh.")
_add(["Quả tú"], "Sao theo Chi năm sinh", "Cách Cô Thần 4 cung nghịch.", "Quả Tú = Cô Thần − 4.")
_add(["Phá toái"], "Sao theo Chi năm sinh",
     "Theo nhóm Chi năm sinh: Tý Ngọ Mão Dậu → Tỵ · Dần Thân Tỵ Hợi → Dậu · Sửu Mùi Thìn Tuất → Sửu.",
     "Phá Toái = Tỵ / Dậu / Sửu tùy nhóm Chi năm sinh.")

# --- Sao cố định / theo cung ---------------------------------------------------
_add(["Thiên không"], "Sao theo Chi năm sinh",
     "Đồng cung với Thiếu Dương (Chi năm sinh + 1), cùng cặp với Địa Không – Thiên Không tạo thế 'không vong'.",
     "Thiên Không = Chi năm sinh + 1 cung.")
_add(["Thiên la"], "Sao cố định", "Luôn ở cung Thìn.", "Thiên La = Thìn.")
_add(["Địa võng"], "Sao cố định", "Luôn ở cung Tuất.", "Địa Võng = Tuất.")
_add(["Thiên thương"], "Sao theo cung", "Luôn an tại cung Nô Bộc.", "Thiên Thương = cung Nô Bộc.")
_add(["Thiên sứ"], "Sao theo cung", "Luôn an tại cung Tật Ách.", "Thiên Sứ = cung Tật Ách.")
_add(["LN. Văn tinh"], "Sao theo cung", "Cách Kình Dương 2 cung thuận.", "Lưu Văn Tinh = Kình Dương + 2.")
_add(["Đường phù"], "Sao theo cung", "Cách Lưu Văn Tinh 2 cung thuận.", "Đường Phù = Lưu Văn Tinh + 2.")
_add(["Quốc ấn"], "Sao theo cung", "Cách Đường Phù 3 cung thuận.", "Quốc Ấn = Đường Phù + 3.")
_add(["Địa giải"], "Sao theo cung", "Cách Tả Phù 3 cung thuận.", "Địa Giải = Tả Phù + 3.")
_add(["Đẩu quân"], "Sao theo Chi năm + tháng + giờ sinh",
     "Lấy Chi năm sinh làm tháng Giêng, đếm nghịch đến tháng sinh, rồi thuận đến giờ sinh.",
     "Đẩu Quân = Chi năm − (tháng sinh − 1) + (giờ sinh − 1).")

# ------------------------------------------------------------------ ví dụ & vị trí
HO_TEN_HE = {
    "Chính tinh · Tử Vi tinh hệ": "tuvi_he",
    "Chính tinh · Thiên Phủ tinh hệ": "thien_phu_he",
    "Vòng Thái Tuế (12 sao)": "thai_tue",
    "Vòng Lộc Tồn – Bác Sĩ (12 sao)": "loc_ton",
    "Vòng Tràng Sinh (12 sao)": "trang_sinh",
}


def _cung_name(chart_index: dict[int, str], branch: int) -> str:
    branch = ((int(branch) - 1) % 12) + 1
    return f"{CHI[branch - 1]}" + (f" · {chart_index[branch]}" if chart_index.get(branch) else "")


def build_docs(ctx: dict[str, Any], chart_index: dict[int, str], star_positions: dict[str, list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Dựng danh sách tài liệu an sao kèm ví dụ tính trên lá số hiện tại."""
    can = int(ctx.get("can") or 1)
    chi = int(ctx.get("chi") or 1)
    thang = int(ctx.get("thang") or 1)
    ngay = int(ctx.get("ngay") or 1)
    gio = int(ctx.get("gio") or 1)
    cuc = int(ctx.get("cuc") or 2)
    ten_tu_vi = ctx.get("tu_vi")
    vi_du_he = {
        "tuvi_he": f"Can {CAN[can - 1]}, Chi {CHI[chi - 1]}, cục {cuc}, ngày âm {ngay} → Tử Vi tại "
                    f"{_cung_name(chart_index, ten_tu_vi) if ten_tu_vi else '—'}.",
        "thien_phu_he": f"Từ Tử Vi suy ra Thiên Phủ (đối xứng qua trục Dần–Thân) → "
                        f"{_cung_name(chart_index, ctx.get('thien_phu') or 1)}.",
        "thai_tue": f"Chi năm sinh {CHI[chi - 1]} → Thái Tuế tại {_cung_name(chart_index, chi)}, "
                    f"các sao còn lại thuận mỗi cung một sao.",
        "loc_ton": f"Can năm sinh {CAN[can - 1]} → Lộc Tồn tại {_cung_name(chart_index, LOC_TON_CAN.get(can, 1))}, "
                   f"vòng Bác Sĩ đi {'thuận' if ctx.get('thuan') else 'nghịch'} theo âm dương nam nữ.",
        "trang_sinh": f"Cục {cuc} → Tràng Sinh tại {_cung_name(chart_index, ctx.get('trang_sinh') or 1)}, "
                      f"vòng đi {'thuận' if ctx.get('thuan') else 'nghịch'}.",
    }
    extra_gio = f"Giờ sinh {CHI[gio - 1]} (canh {gio})"
    extra_thang = f"Tháng sinh âm {thang}"
    extra_ngay = f"Ngày sinh âm {ngay}"
    extra_chi = f"Chi năm sinh {CHI[chi - 1]}"
    extra_can = f"Can năm sinh {CAN[can - 1]}"

    docs: list[dict[str, Any]] = []
    for name, (he, nguyen_tac, cong_thuc) in STAR_DOC.items():
        key = HO_TEN_HE.get(he)
        if key:
            vi_du = vi_du_he[key]
        elif he == "Tứ Hóa":
            vi_du = f"Can năm sinh {CAN[can - 1]} quyết định bốn sao Hóa của lá số này."
        elif "Can năm" in he:
            vi_du = extra_can
        elif "Chi năm" in he:
            vi_du = extra_chi
        elif "tháng sinh" in he:
            vi_du = extra_thang
        elif "giờ sinh" in he:
            vi_du = extra_gio
        elif "ngày sinh" in he:
            vi_du = extra_ngay
        elif he == "Lục sát tinh":
            vi_du = f"{extra_chi} · {extra_gio} · {'Dương' if ctx.get('thuan') else 'Âm'} theo nam nữ"
        elif "Chi năm + tháng" in he:
            vi_du = f"{extra_chi} · {extra_thang} · {extra_gio}"
        else:
            vi_du = ""
        from tuvi_engine.star_registry import normalize_star_name

        positions = star_positions.get(normalize_star_name(name), [])
        pos_text = " · ".join(f"{p['cung']} ({p['dia_chi']})" for p in positions) or "chưa có trên lá số"
        if vi_du and not vi_du.endswith("."):
            vi_du = f"{vi_du} → an tại {pos_text}."
        docs.append({
            "ten": name,
            "he": he,
            "nguyen_tac": nguyen_tac,
            "cong_thuc": cong_thuc,
            "vi_du": vi_du,
            "vi_tri": [{"cung": p["cung"], "dia_chi": p["dia_chi"]} for p in positions],
        "vi_tri_text": pos_text,
        })
    docs.sort(key=lambda d: (d["he"], d["ten"]))
    return docs


def missing_stars(known: list[str]) -> list[str]:
    """Sao có trong catalog engine nhưng chưa có tài liệu (để kiểm thử/bổ sung)."""
    return [name for name in known if name not in STAR_DOC]


__all__ = ["STAR_DOC", "build_docs", "missing_stars", "LOC_TON_CAN"]
