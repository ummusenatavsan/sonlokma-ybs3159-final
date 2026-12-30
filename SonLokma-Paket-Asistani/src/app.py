"""
SonLokma Paket Asistanı - Ana Uygulama Arayüzü
Bandırma 17 Eylül Üniversitesi öğrencileri için gün sonu gıda kurtarma asistanı.
"""

import sys
import os
import random
import threading
import queue
import tkinter as tk
from tkinter import ttk
from typing import Dict, List, Optional, Tuple, Any
from PIL import Image, ImageTk

from models import SAMPLE_PACKAGES, Package
import bridge
connected = '--demo' in sys.argv
if connected:
    SAMPLE_PACKAGES = bridge.catalog()
    print('Web listesinin ilk paketi:', SAMPLE_PACKAGES[0].name)
from filter_engine import filter_packages, parse_time_to_minutes
from mock_assistant import get_mock_recommendation
from config_manager import load_api_key, save_api_key
from gemini_service import call_gemini_api
import theme
import ctypes

try:
    ctypes.windll.shcore.SetProcessDpiAwareness(1)
except Exception:
    pass


def get_asset_path(filename: str) -> str:
    """Assets klasöründeki dosyanın mutlak yolunu döner (hem geliştirme hem .exe uyumlu)."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        base_dir = sys._MEIPASS
    else:
        base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    return os.path.join(base_dir, "assets", filename)


def resolve_mascot_path() -> Optional[str]:
    """Projedeki maskot görselini bulur."""
    for candidate in ["lokma-dostu.png", "png logo.png", "logomaskot.png"]:
        path = get_asset_path(candidate)
        if os.path.exists(path):
            return path
    return None


def format_count_text(eligible_count: int, total_count: int) -> str:
    """Türkçe ses uyumuna uygun paket uygunluk metni üretir."""
    last_digit = eligible_count % 10
    if eligible_count == 0:
        ek = "0'ı"
    elif last_digit in (1, 5, 8):
        ek = f"{eligible_count}'i"
    elif last_digit in (2, 7):
        ek = f"{eligible_count}'si"
    elif last_digit in (3, 4):
        ek = f"{eligible_count}'ü"
    elif last_digit == 6:
        ek = f"{eligible_count}'sı"
    elif last_digit == 9:
        ek = f"{eligible_count}'u"
    else:
        tens = (eligible_count // 10) % 10
        ek = f"{eligible_count}'u" if tens in (1, 3) else f"{eligible_count}'i"
    return f"✓ {total_count} paketten {ek} kriterlerinize uygun"


class SonLokmaApp(tk.Tk):
    """SonLokma 'Lokma Dostu' Masaüstü Uygulaması Ana Penceresi"""

    def __init__(self):
        super().__init__()

        self.title("SonLokma | Paket Asistanı")
        self.configure(bg=theme.KREM)

        # Giriş Değişkenleri (Açılışta tamamen boş)
        self.budget_var = tk.StringVar(value="")
        self.time_options = [
            "08:30", "09:00", "10:00",
            "12:30", "13:30",
            "15:30", "17:00",
            "18:45", "19:15", "20:00", "20:30"
        ]
        self.selected_time_var = tk.StringVar(value="")
        self.preference_var = tk.StringVar(value="")

        # API Anahtarı
        saved_key = '' if connected else load_api_key()
        self.api_key_var = tk.StringVar(value=saved_key)
        self.show_key_var = tk.BooleanVar(value=False)

        # Durum & Animasyon Değişkenleri
        self._settings_visible = False
        self.header_mascot_photo = None
        self.card_mascot_photo = None

        self._gemini_cache: Dict[Tuple[float, str, str], Dict[str, Any]] = {}
        self._active_request_id = 0
        self._is_request_running = False
        self._btn_is_ready = False
        self._response_queue = queue.Queue()

        self._typing_after_id: Optional[str] = None
        self._loading_after_id: Optional[str] = None
        self._btn_reset_after_id: Optional[str] = None
        self._loading_step = 0
        self._progress_pos = 0.0
        self._progress_dir = 1

        # Öneri & Seçim Durumu
        self._current_recommended_pkg: Optional[Package] = None
        self._current_eligible_list: List[Package] = []
        self._alt_index = 0
        self._reserved_pkg_id: Optional[str] = None

        # Bileşen Referans Sözlükleri
        self.card_widgets: Dict[str, Dict[str, Any]] = {}
        self.budget_chip_buttons: Dict[str, tk.Button] = {}
        self.time_chip_buttons: Dict[str, tk.Button] = {}
        self.pref_chip_buttons: Dict[str, tk.Button] = {}

        self._setup_window_geometry()
        self._build_header()
        self._build_settings_drawer()
        self._build_main_desktop_layout()

        # Dinleyiciler
        self.budget_var.trace_add("write", lambda *args: self._on_budget_or_time_changed())
        self.selected_time_var.trace_add("write", lambda *args: self._on_budget_or_time_changed())
        self.preference_var.trace_add("write", lambda *args: self._sync_pref_chips())

        self.on_filter_changed()

        self.lift()
        self.attributes("-topmost", True)
        self.after(200, lambda: self.attributes("-topmost", False))
        self.focus_force()

    def _setup_window_geometry(self):
        self.update_idletasks()
        screen_w = self.winfo_screenwidth()
        screen_h = self.winfo_screenheight()

        target_w = min(1180, max(1000, int(screen_w * 0.85)))
        target_h = min(750, max(640, int(screen_h * 0.88)))

        pos_x = max(0, (screen_w - target_w) // 2)
        pos_y = max(0, (screen_h - target_h) // 2)

        self.geometry(f"{target_w}x{target_h}+{pos_x}+{pos_y}")
        self.minsize(980, 620)

    # ----------------- 1. ÜST BAŞLIK (SOL ÜST MASKOTLU) & AYARLAR -----------------

    def _build_header(self):
        self.header_frame = tk.Frame(self, bg=theme.MURDUM, height=58)
        self.header_frame.pack(fill="x", padx=14, pady=(8, 2))
        self.header_frame.pack_propagate(False)

        # Sol Üst Köşe: Maskot Rozeti
        mascot_path = resolve_mascot_path()
        if mascot_path:
            try:
                raw_img = Image.open(mascot_path)
                # Pencere ikonu olarak da ayarla
                icon_img = raw_img.copy()
                icon_img.thumbnail((32, 32), Image.Resampling.LANCZOS)
                self._win_icon = ImageTk.PhotoImage(icon_img)
                self.iconphoto(False, self._win_icon)

                # Sol üst başlık maskotu
                header_img = raw_img.copy()
                header_img.thumbnail((38, 38), Image.Resampling.LANCZOS)
                self.header_mascot_photo = ImageTk.PhotoImage(header_img)

                mascot_badge = tk.Frame(self.header_frame, bg=theme.KREM, padx=4, pady=2)
                mascot_badge.pack(side="left", padx=(14, 10), pady=8)
                tk.Label(mascot_badge, image=self.header_mascot_photo, bg=theme.KREM).pack()
            except Exception:
                pass

        # Başlık & Alt Başlık
        title_box = tk.Frame(self.header_frame, bg=theme.MURDUM)
        title_box.pack(side="left", pady=8)

        tk.Label(
            title_box,
            text="SonLokma | Paket Asistanı",
            font=("Segoe UI", 14, "bold"),
            fg=theme.KREM,
            bg=theme.MURDUM
        ).pack(side="left")

        tk.Label(
            title_box,
            text="  •  Bandırma Öğrenci Gün Sonu Kurtarma Platformu",
            font=("Segoe UI", 9),
            fg="#E6D5DF",
            bg=theme.MURDUM
        ).pack(side="left", pady=(3, 0))

        # Sağ Üst: Ayarlar Düğmesi
        self.settings_btn = tk.Button(
            self.header_frame,
            text="⚙️ Ayarlar",
            command=self.toggle_settings_drawer,
            font=("Segoe UI", 9, "bold"),
            bg=theme.MURDUM,
            fg=theme.KREM,
            activebackground=theme.TURUNCU,
            activeforeground=theme.MURDUM,
            relief="flat",
            cursor="hand2",
            padx=12,
            pady=4,
            bd=1,
            highlightbackground=theme.TURUNCU,
            highlightthickness=1
        )
        self.settings_btn.pack(side="right", padx=16, pady=12)

    def _build_settings_drawer(self):
        self.settings_drawer = tk.Frame(
            self,
            bg=theme.BEYAZ,
            highlightbackground=theme.TURUNCU,
            highlightthickness=2,
            padx=16,
            pady=10
        )

        header_row = tk.Frame(self.settings_drawer, bg=theme.BEYAZ)
        header_row.pack(fill="x", pady=(0, 6))

        tk.Label(
            header_row,
            text="⚙️ Gemini API Ayarları (Yerel & Güvenli)",
            font=("Segoe UI", 11, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        ).pack(side="left")

        tk.Button(
            header_row,
            text="✕ Kapat",
            command=self.toggle_settings_drawer,
            font=("Segoe UI", 9, "bold"),
            bg=theme.ACIK_GRI,
            fg=theme.MURDUM,
            relief="flat",
            cursor="hand2",
            padx=8,
            pady=1
        ).pack(side="right")

        tk.Label(
            self.settings_drawer,
            text="Canlı asistan için Gemini API anahtarınızı giriniz. Anahtarınız %LOCALAPPDATA% altında saklanır ve depoya aktarılmaz.",
            font=("Segoe UI", 9),
            fg=theme.METIN_MUTED,
            bg=theme.BEYAZ
        ).pack(anchor="w", pady=(0, 6))

        input_row = tk.Frame(self.settings_drawer, bg=theme.BEYAZ)
        input_row.pack(fill="x", pady=(0, 4))

        self.api_key_entry = tk.Entry(
            input_row,
            textvariable=self.api_key_var,
            show="*",
            font=("Segoe UI", 10),
            relief="solid",
            bd=1
        )
        self.api_key_entry.pack(side="left", fill="x", expand=True, padx=(0, 8))

        tk.Button(
            input_row,
            text="Kaydet",
            command=self.save_api_key_action,
            font=("Segoe UI", 9, "bold"),
            bg=theme.TURUNCU,
            fg=theme.MURDUM,
            relief="flat",
            cursor="hand2",
            padx=12,
            pady=3
        ).pack(side="right")

        options_row = tk.Frame(self.settings_drawer, bg=theme.BEYAZ)
        options_row.pack(fill="x")

        tk.Checkbutton(
            options_row,
            text="Anahtarı göster",
            variable=self.show_key_var,
            command=self._toggle_key_visibility,
            font=("Segoe UI", 8),
            bg=theme.BEYAZ,
            activebackground=theme.BEYAZ
        ).pack(side="left")

        has_key = bool(self.api_key_var.get())
        status_text = "✓ API Anahtarı Kayıtlı (Canlı Mod)" if has_key else "⚠️ Anahtar girilmedi (Örnek Yanıt Modu)"
        status_color = theme.YESIL if has_key else theme.TURUNCU

        self.api_status_label = tk.Label(
            options_row,
            text=status_text,
            font=("Segoe UI", 9, "bold"),
            fg=status_color,
            bg=theme.BEYAZ
        )
        self.api_status_label.pack(side="right")

    def toggle_settings_drawer(self):
        if self._settings_visible:
            self.settings_drawer.pack_forget()
            self._settings_visible = False
            self.settings_btn.configure(text="⚙️ Ayarlar", bg=theme.MURDUM, fg=theme.KREM)
        else:
            self.settings_drawer.pack(fill="x", padx=14, pady=(2, 6), before=self.main_content_frame)
            self._settings_visible = True
            self.settings_btn.configure(text="✕ Ayarları Kapat", bg=theme.TURUNCU, fg=theme.MURDUM)

    # ----------------- 2. ANA İKİ SÜTUNLU DÜZEN -----------------

    def _build_main_desktop_layout(self):
        self.main_content_frame = tk.Frame(self, bg=theme.KREM)
        self.main_content_frame.pack(fill="both", expand=True, padx=14, pady=(4, 10))

        self._build_left_filter_column(self.main_content_frame)
        self._build_right_results_column(self.main_content_frame)

    def _build_left_filter_column(self, parent):
        """Sol Sütun: Hizalı Hızlı Seçim Çipleri + Efektif AI Butonu"""
        left_container = tk.Frame(
            parent,
            bg=theme.BEYAZ,
            highlightbackground=theme.ACIK_GRI,
            highlightthickness=1,
            padx=15,
            pady=14,
            width=345
        )
        left_container.pack(side="left", fill="y", padx=(0, 10))
        left_container.pack_propagate(False)

        header_line = tk.Frame(left_container, bg=theme.BEYAZ)
        header_line.pack(fill="x", pady=(0, 10))

        tk.Label(
            header_line,
            text="Filtreleme ve Tercihler",
            font=("Segoe UI", 12, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        ).pack(side="left")

        reset_btn = tk.Button(
            header_line,
            text="↺ Temizle",
            command=self._reset_all_filters,
            font=("Segoe UI", 8, "bold"),
            bg=theme.KREM,
            fg=theme.MURDUM,
            activebackground=theme.SARI,
            relief="flat",
            cursor="hand2",
            padx=8,
            pady=2
        )
        reset_btn.pack(side="right")

        # --- 1. BÜTÇE ALANI + 4 EŞİT SÜTUNLU BUTONLAR ---
        tk.Label(
            left_container,
            text="Maksimum Bütçe (TL):",
            font=("Segoe UI", 10, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        ).pack(anchor="w", pady=(2, 3))

        self.budget_entry = tk.Entry(
            left_container,
            textvariable=self.budget_var,
            font=("Segoe UI", 11),
            relief="solid",
            bd=1,
            highlightthickness=1,
            highlightcolor=theme.TURUNCU
        )
        self.budget_entry.pack(fill="x", pady=(0, 6))

        budget_grid = tk.Frame(left_container, bg=theme.BEYAZ)
        budget_grid.pack(fill="x", pady=(0, 11))

        budget_presets = [("55", "55 TL"), ("75", "75 TL"), ("90", "90 TL"), ("120", "120 TL")]
        for col_idx, (val, label) in enumerate(budget_presets):
            budget_grid.columnconfigure(col_idx, weight=1, uniform="bchip")
            pad_r = 4 if col_idx < len(budget_presets) - 1 else 0
            btn = tk.Button(
                budget_grid,
                text=label,
                command=lambda v=val: self.budget_var.set(v),
                font=("Segoe UI", 8, "bold"),
                bg=theme.KREM,
                fg=theme.MURDUM,
                activebackground=theme.SARI,
                relief="flat",
                cursor="hand2",
                pady=4
            )
            btn.grid(row=0, column=col_idx, sticky="ew", padx=(0, pad_r))
            self.budget_chip_buttons[val] = btn

        # --- 2. TESLİM SAATİ + 4 EŞİT SÜTUNLU BUTONLAR (KESİLME YOK) ---
        tk.Label(
            left_container,
            text="Teslim Saati (00:00 - 23:59):",
            font=("Segoe UI", 10, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        ).pack(anchor="w", pady=(2, 3))

        self.time_combo = ttk.Combobox(
            left_container,
            values=self.time_options,
            textvariable=self.selected_time_var,
            font=("Segoe UI", 10)
        )
        self.time_combo.pack(fill="x", pady=(0, 6))

        time_grid = tk.Frame(left_container, bg=theme.BEYAZ)
        time_grid.pack(fill="x", pady=(0, 11))

        time_presets = ["09:00", "12:30", "18:45", "20:30"]
        for col_idx, t_val in enumerate(time_presets):
            time_grid.columnconfigure(col_idx, weight=1, uniform="tchip")
            pad_r = 4 if col_idx < len(time_presets) - 1 else 0
            btn = tk.Button(
                time_grid,
                text=t_val,
                command=lambda t=t_val: self.selected_time_var.set(t),
                font=("Segoe UI", 8, "bold"),
                bg=theme.KREM,
                fg=theme.MURDUM,
                activebackground=theme.SARI,
                relief="flat",
                cursor="hand2",
                pady=4
            )
            btn.grid(row=0, column=col_idx, sticky="ew", padx=(0, pad_r))
            self.time_chip_buttons[t_val] = btn

        # --- 3. ÖZEL TERCİH + 3x2 EŞİT SÜTUNLU ETİKET BUTONLARI ---
        tk.Label(
            left_container,
            text="Özel Tercih (İsteğe bağlı):",
            font=("Segoe UI", 10, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        ).pack(anchor="w", pady=(2, 3))

        self.preference_entry = tk.Entry(
            left_container,
            textvariable=self.preference_var,
            font=("Segoe UI", 10),
            relief="solid",
            bd=1
        )
        self.preference_entry.pack(fill="x", pady=(0, 6))

        pref_grid = tk.Frame(left_container, bg=theme.BEYAZ)
        pref_grid.pack(fill="x", pady=(0, 12))

        for c in range(3):
            pref_grid.columnconfigure(c, weight=1, uniform="pchip")

        chip_items = [
            ("İçecekli", "🥤 İçecekli"),
            ("Poğaça", "🥐 Poğaça"),
            ("Tatlı", "🍰 Tatlı"),
            ("Sandviç", "🥪 Sandviç"),
            ("Sıcak yemek", "🍲 Sıcak"),
            ("Hafif", "🥗 Hafif")
        ]
        for idx, (pref_val, chip_text) in enumerate(chip_items):
            r, c = divmod(idx, 3)
            pad_r = 4 if c < 2 else 0
            pad_b = 5 if r == 0 else 0
            chip_btn = tk.Button(
                pref_grid,
                text=chip_text,
                command=lambda pv=pref_val: self._toggle_preference_chip(pv),
                font=("Segoe UI", 8, "bold"),
                bg=theme.KREM,
                fg=theme.MURDUM,
                relief="flat",
                cursor="hand2",
                pady=4
            )
            chip_btn.grid(row=r, column=c, sticky="ew", padx=(0, pad_r), pady=(0, pad_b))
            self.pref_chip_buttons[pref_val] = chip_btn

        # --- DURUM BİLGİSİ ---
        self.status_label = tk.Label(
            left_container,
            text="Lütfen bütçe ve teslim saati giriniz",
            font=("Segoe UI", 9, "bold"),
            fg=theme.METIN_MUTED,
            bg=theme.BEYAZ,
            wraplength=310,
            justify="left",
            anchor="w"
        )
        self.status_label.pack(fill="x", pady=(2, 10))

        # --- EFEKTİF AI BUTONU + GÖMÜLÜ İLERLEME ÇUBUĞU ---
        self.ask_btn_wrapper = tk.Frame(left_container, bg="#D6CCC6", padx=1, pady=1)
        self.ask_btn_wrapper.pack(fill="x", pady=(2, 4))

        self.ask_btn = tk.Button(
            self.ask_btn_wrapper,
            text="🔒 Önce Bütçe & Saat Seçin",
            command=self.ask_lokma_dostu,
            font=("Segoe UI", 10, "bold"),
            bg="#ECE6E2",
            fg="#7A6872",
            activebackground=theme.TURUNCU,
            activeforeground=theme.BEYAZ,
            disabledforeground="#7A6872",
            relief="flat",
            cursor="arrow",
            pady=11,
            state="disabled"
        )
        self.ask_btn.pack(fill="x")

        # Butonun alt kenarında ince, animasyonlu ilerleme çubuğu (4px)
        self.ask_progress_canvas = tk.Canvas(
            self.ask_btn_wrapper,
            height=4,
            bg="#E2D9D3",
            highlightthickness=0
        )
        self.ask_progress_canvas.pack(fill="x")
        self.ask_progress_bar = self.ask_progress_canvas.create_rectangle(
            0, 0, 0, 4, fill=theme.TURUNCU, outline=""
        )

        # Hover efektleri
        self.ask_btn.bind("<Enter>", self._on_ask_btn_enter)
        self.ask_btn.bind("<Leave>", self._on_ask_btn_leave)

    def _on_ask_btn_enter(self, _event):
        if self._btn_is_ready and not self._is_request_running:
            self.ask_btn.configure(bg=theme.TURUNCU)
            self.ask_btn_wrapper.configure(bg=theme.MURDUM)

    def _on_ask_btn_leave(self, _event):
        if self._btn_is_ready and not self._is_request_running:
            self.ask_btn.configure(bg=theme.MERCAN)
            self.ask_btn_wrapper.configure(bg="#B83B24")

    def _set_ask_button_state(self, mode: str, custom_text: str = ""):
        """
        Butonu 4 net görsel durum arasında geçirir:
        - 'disabled': Eksik/hatalı bilgi (kilitli görünüm)
        - 'ready': Sorguya hazır (canlı mercan + hover)
        - 'thinking': AI analiz animasyonu (koyu mürdüm + sarı vurgu + kayan bar)
        - 'done': Kısa süreli yeşil onay geri bildirimi
        """
        if self._btn_reset_after_id:
            try:
                self.after_cancel(self._btn_reset_after_id)
            except Exception:
                pass
            self._btn_reset_after_id = None

        if mode == "disabled":
            self._btn_is_ready = False
            self.ask_btn.configure(
                state="disabled",
                text=custom_text or "🔒 Önce Bütçe & Saat Seçin",
                bg="#ECE6E2",
                fg="#7A6872",
                disabledforeground="#7A6872",
                cursor="arrow"
            )
            self.ask_btn_wrapper.configure(bg="#D6CCC6")
            self.ask_progress_canvas.coords(self.ask_progress_bar, 0, 0, 0, 4)

        elif mode == "ready":
            self._btn_is_ready = True
            self.ask_btn.configure(
                state="normal",
                text=custom_text or "✨ Lokma Dostu'na Sor",
                bg=theme.MERCAN,
                fg=theme.BEYAZ,
                cursor="hand2"
            )
            self.ask_btn_wrapper.configure(bg="#B83B24")
            self.ask_progress_canvas.coords(self.ask_progress_bar, 0, 0, 0, 4)

        elif mode == "thinking":
            self._btn_is_ready = False
            self.ask_btn.configure(
                state="disabled",
                text=custom_text or "◐ Paketler taranıyor...",
                bg=theme.MURDUM,
                fg=theme.SARI,
                disabledforeground=theme.SARI,
                cursor="watch"
            )
            self.ask_btn_wrapper.configure(bg=theme.TURUNCU)

        elif mode == "done":
            self._btn_is_ready = True
            self.ask_btn.configure(
                state="normal",
                text="✅ Öneri Hazırlandı!",
                bg="#2E7D32",
                fg=theme.BEYAZ,
                cursor="hand2"
            )
            self.ask_btn_wrapper.configure(bg="#1B5E20")
            w = self.ask_progress_canvas.winfo_width() or 310
            self.ask_progress_canvas.coords(self.ask_progress_bar, 0, 0, w, 4)
            self.ask_progress_canvas.itemconfig(self.ask_progress_bar, fill="#4CAF50")
            self._btn_reset_after_id = self.after(
                1400,
                lambda: self._restore_ready_button()
            )

    def _restore_ready_button(self):
        self.ask_progress_canvas.itemconfig(self.ask_progress_bar, fill=theme.TURUNCU)
        if not self._is_request_running and self._btn_is_ready:
            self._set_ask_button_state("ready", "🔄 Yeniden Sor")

    def _on_budget_or_time_changed(self):
        self._sync_preset_chips()
        self.on_filter_changed()

    def _sync_preset_chips(self):
        """Seçili bütçe ve saat çiplerini vurgular."""
        cur_b = self.budget_var.get().strip()
        for val, btn in self.budget_chip_buttons.items():
            if cur_b == val:
                btn.configure(bg=theme.SARI, fg=theme.MURDUM)
            else:
                btn.configure(bg=theme.KREM, fg=theme.MURDUM)

        cur_t = self.selected_time_var.get().strip()
        for t_val, btn in self.time_chip_buttons.items():
            if cur_t == t_val:
                btn.configure(bg=theme.SARI, fg=theme.MURDUM)
            else:
                btn.configure(bg=theme.KREM, fg=theme.MURDUM)

    def _toggle_preference_chip(self, pref_val: str):
        current = self.preference_var.get().strip()
        if current.lower() == pref_val.lower():
            self.preference_var.set("")
        else:
            self.preference_var.set(pref_val)

    def _sync_pref_chips(self):
        current = self.preference_var.get().strip().lower()
        for pref_val, btn in self.pref_chip_buttons.items():
            if current == pref_val.lower():
                btn.configure(bg=theme.TURUNCU, fg=theme.BEYAZ)
            else:
                btn.configure(bg=theme.KREM, fg=theme.MURDUM)

    def _reset_all_filters(self):
        self._reserved_pkg_id = None
        self.budget_var.set("")
        self.selected_time_var.set("")
        self.preference_var.set("")
        self.on_filter_changed()

    # ----------------- 3. SAĞ SÜTUN: ÜSTTE LİSTE + ALTTA PROFESYONEL AI KARTI -----------------

    def _build_right_results_column(self, parent):
        right_container = tk.Frame(parent, bg=theme.KREM)
        right_container.pack(side="right", fill="both", expand=True)

        # ================= EN ALTTA SABİT PROFESYONEL AI PANELİ =================
        self.rec_outer = tk.Frame(
            right_container,
            bg=theme.TURUNCU,
            padx=2,
            pady=2
        )
        self.rec_outer.pack(side="bottom", fill="x", pady=(8, 0))

        self.rec_frame = tk.Frame(
            self.rec_outer,
            bg=theme.BEYAZ,
            padx=14,
            pady=11
        )
        self.rec_frame.pack(fill="both", expand=True)

        # Sol: Maskot Rozet Alanı
        avatar_box = tk.Frame(self.rec_frame, bg="#FFF6EE", padx=8, pady=8)
        avatar_box.pack(side="left", padx=(0, 14), anchor="n")

        mascot_path = resolve_mascot_path()
        if mascot_path:
            try:
                m_img = Image.open(mascot_path)
                m_img.thumbnail((68, 68), Image.Resampling.LANCZOS)
                self.card_mascot_photo = ImageTk.PhotoImage(m_img)
                tk.Label(avatar_box, image=self.card_mascot_photo, bg="#FFF6EE").pack()
            except Exception:
                tk.Label(avatar_box, text="🥐", font=("Segoe UI", 26), bg="#FFF6EE").pack()
        else:
            tk.Label(avatar_box, text="🥐", font=("Segoe UI", 26), bg="#FFF6EE").pack()

        # Sağ: Yapılandırılmış AI İçerik Kolonu
        rec_content_col = tk.Frame(self.rec_frame, bg=theme.BEYAZ)
        rec_content_col.pack(side="left", fill="both", expand=True)

        # Üst Başlık Satırı
        rec_header = tk.Frame(rec_content_col, bg=theme.BEYAZ)
        rec_header.pack(fill="x", pady=(0, 6))

        tk.Label(
            rec_header,
            text="Lokma Dostu AI",
            font=("Segoe UI", 12, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        ).pack(side="left")

        tk.Label(
            rec_header,
            text="• Akıllı Paket Eşleştirici",
            font=("Segoe UI", 9),
            fg=theme.METIN_MUTED,
            bg=theme.BEYAZ
        ).pack(side="left", padx=(6, 0))

        self.mock_badge = tk.Label(
            rec_header,
            text="🧭 Hazır",
            font=("Segoe UI", 9, "bold"),
            bg=theme.ACIK_GRI,
            fg=theme.MURDUM,
            padx=10,
            pady=2
        )
        self.mock_badge.pack(side="right", padx=(6, 2))

        # Orta Dinamik Alan
        self.rec_dynamic_area = tk.Frame(rec_content_col, bg=theme.BEYAZ)
        self.rec_dynamic_area.pack(fill="x")

        # --- DURUM A: KARŞILAMA / BEKLEME GÖRÜNÜMÜ ---
        self.welcome_panel = tk.Frame(self.rec_dynamic_area, bg="#FFF9F3", padx=12, pady=10)
        self.welcome_panel.pack(fill="x")

        self.welcome_msg_label = tk.Label(
            self.welcome_panel,
            text="Sol taraftan bütçeni ve teslim saatini seç; senin için en uygun gün sonu paketini analiz edeyim.",
            font=("Segoe UI", 10),
            fg=theme.METIN_KOYU,
            bg="#FFF9F3",
            anchor="w",
            justify="left"
        )
        self.welcome_msg_label.pack(fill="x", pady=(0, 7))

        steps_row = tk.Frame(self.welcome_panel, bg="#FFF9F3")
        steps_row.pack(fill="x")
        for step_txt in ["1 · Bütçe & Saat Seç", "2 · Tercih İşaretle", "3 · Yapay Zekâya Sor"]:
            tk.Label(
                steps_row,
                text=step_txt,
                font=("Segoe UI", 8, "bold"),
                bg=theme.BEYAZ,
                fg=theme.MURDUM,
                padx=9,
                pady=3
            ).pack(side="left", padx=(0, 8))

        # --- DURUM B: YAPAY ZEKÂ ÖNERİ SONUÇ GÖRÜNÜMÜ ---
        self.result_panel = tk.Frame(self.rec_dynamic_area, bg=theme.BEYAZ)

        pkg_banner = tk.Frame(self.result_panel, bg=theme.BEYAZ)
        pkg_banner.pack(fill="x", pady=(0, 5))

        self.res_pkg_name = tk.Label(
            pkg_banner,
            text="",
            font=("Segoe UI", 12, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ,
            anchor="w"
        )
        self.res_pkg_name.pack(side="left")

        self.res_price_pill = tk.Label(
            pkg_banner,
            text="",
            font=("Segoe UI", 10, "bold"),
            bg=theme.SARI,
            fg=theme.MURDUM,
            padx=9,
            pady=2
        )
        self.res_price_pill.pack(side="left", padx=(10, 6))

        self.res_time_pill = tk.Label(
            pkg_banner,
            text="",
            font=("Segoe UI", 9, "bold"),
            bg="#F3EBF0",
            fg=theme.MURDUM,
            padx=8,
            pady=2
        )
        self.res_time_pill.pack(side="left")

        self.res_contents_lbl = tk.Label(
            self.result_panel,
            text="",
            font=("Segoe UI", 9, "bold"),
            fg=theme.METIN_KOYU,
            bg=theme.BEYAZ,
            anchor="w",
            justify="left"
        )
        self.res_contents_lbl.pack(fill="x", pady=(0, 6))

        rationale_wrapper = tk.Frame(self.result_panel, bg=theme.TURUNCU, padx=3)
        rationale_wrapper.pack(fill="x", pady=(0, 8))

        rationale_inner = tk.Frame(rationale_wrapper, bg="#FFF7F0", padx=10, pady=7)
        rationale_inner.pack(fill="x")

        self.res_rationale_lbl = tk.Label(
            rationale_inner,
            text="",
            font=("Segoe UI", 9),
            fg=theme.METIN_KOYU,
            bg="#FFF7F0",
            anchor="w",
            justify="left",
            wraplength=600
        )
        self.res_rationale_lbl.pack(fill="x")
        rationale_inner.bind(
            "<Configure>",
            lambda e: self.res_rationale_lbl.configure(wraplength=max(320, e.width - 22))
        )

        # Alt Aksiyon / Seçme Butonları Şeridi
        action_bar = tk.Frame(self.result_panel, bg=theme.BEYAZ)
        action_bar.pack(fill="x")

        self.select_pkg_btn = tk.Button(
            action_bar,
            text="✓ Bu Paketi Seç",
            command=self._confirm_select_recommended,
            font=("Segoe UI", 9, "bold"),
            bg="#2E7D32",
            fg=theme.BEYAZ,
            activebackground="#1B5E20",
            activeforeground=theme.BEYAZ,
            relief="flat",
            cursor="hand2",
            padx=11,
            pady=4
        )
        self.select_pkg_btn.pack(side="left", padx=(0, 6))

        self.alt_pkg_btn = tk.Button(
            action_bar,
            text="🔄 Alternatif",
            command=self._show_next_alternative,
            font=("Segoe UI", 9, "bold"),
            bg=theme.KREM,
            fg=theme.MURDUM,
            activebackground=theme.SARI,
            relief="flat",
            cursor="hand2",
            padx=10,
            pady=4
        )
        self.alt_pkg_btn.pack(side="left", padx=(0, 6))

        self.locate_pkg_btn = tk.Button(
            action_bar,
            text="📍 Listede Bul",
            command=self._scroll_to_recommended_card,
            font=("Segoe UI", 9),
            bg=theme.ACIK_GRI,
            fg=theme.MURDUM,
            relief="flat",
            cursor="hand2",
            padx=9,
            pady=4
        )
        self.locate_pkg_btn.pack(side="left")

        self.selection_feedback_lbl = tk.Label(
            action_bar,
            text="",
            font=("Segoe UI", 9, "bold"),
            fg="#2E7D32",
            bg=theme.BEYAZ,
            anchor="e"
        )
        self.selection_feedback_lbl.pack(side="right", padx=(4, 2))

        # ================= ÜSTTE KAYDIRILABİLİR PAKET LİSTESİ =================
        packages_section = tk.Frame(right_container, bg=theme.KREM)
        packages_section.pack(side="top", fill="both", expand=True)

        list_header = tk.Frame(packages_section, bg=theme.KREM)
        list_header.pack(fill="x", pady=(0, 4))

        tk.Label(
            list_header,
            text="Günün Kurtarılmayı Bekleyen Paketleri",
            font=("Segoe UI", 11, "bold"),
            fg=theme.MURDUM,
            bg=theme.KREM
        ).pack(side="left")

        tk.Label(
            list_header,
            text=f"Toplam {len(SAMPLE_PACKAGES)} Paket • Listeyi kaydırabilirsiniz",
            font=("Segoe UI", 8),
            fg=theme.METIN_MUTED,
            bg=theme.KREM
        ).pack(side="right")

        canvas_container = tk.Frame(packages_section, bg=theme.KREM)
        canvas_container.pack(fill="both", expand=True)

        self.pkg_canvas = tk.Canvas(canvas_container, bg=theme.KREM, highlightthickness=0)
        self.pkg_scrollbar = ttk.Scrollbar(canvas_container, orient="vertical", command=self.pkg_canvas.yview)

        self.scrollable_cards = tk.Frame(self.pkg_canvas, bg=theme.KREM)
        self.scrollable_cards.bind(
            "<Configure>",
            lambda e: self.pkg_canvas.configure(scrollregion=self.pkg_canvas.bbox("all"))
        )

        self.pkg_canvas_win = self.pkg_canvas.create_window((0, 0), window=self.scrollable_cards, anchor="nw")
        self.pkg_canvas.configure(yscrollcommand=self.pkg_scrollbar.set)

        self.pkg_canvas.bind(
            "<Configure>",
            lambda event: self.pkg_canvas.itemconfig(self.pkg_canvas_win, width=event.width)
        )
        self.pkg_canvas.bind_all("<MouseWheel>", self._on_pkg_mousewheel)

        self.pkg_canvas.pack(side="left", fill="both", expand=True)
        self.pkg_scrollbar.pack(side="right", fill="y")

        for pkg in SAMPLE_PACKAGES:
            card = self._create_compact_package_card(self.scrollable_cards, pkg)
            card.pack(fill="x", pady=3, padx=2)

    def _on_pkg_mousewheel(self, event):
        if hasattr(self, "pkg_canvas") and self.pkg_canvas.winfo_exists():
            self.pkg_canvas.yview_scroll(int(-1 * (event.delta / 120)), "units")

    def _create_compact_package_card(self, parent, pkg: Package) -> tk.Frame:
        frame = tk.Frame(
            parent,
            bg=theme.BEYAZ,
            highlightbackground=theme.ACIK_GRI,
            highlightthickness=1,
            padx=12,
            pady=7
        )

        top_row = tk.Frame(frame, bg=theme.BEYAZ)
        top_row.pack(fill="x", pady=(0, 2))

        name_label = tk.Label(
            top_row,
            text=pkg.name,
            font=("Segoe UI", 10, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        )
        name_label.pack(side="left")

        cat_label = tk.Label(
            top_row,
            text=f"• {pkg.category}",
            font=("Segoe UI", 9),
            fg=theme.METIN_MUTED,
            bg=theme.BEYAZ
        )
        cat_label.pack(side="left", padx=6)

        price_badge = tk.Label(
            top_row,
            text=f"{pkg.price:.0f} TL",
            font=("Segoe UI", 10, "bold"),
            fg=theme.MURDUM,
            bg=theme.SARI,
            padx=8,
            pady=1
        )
        price_badge.pack(side="right")

        content_label = tk.Label(
            frame,
            text=f"İçerik: {pkg.contents}",
            font=("Segoe UI", 9),
            fg=theme.METIN_KOYU,
            bg=theme.BEYAZ,
            anchor="w"
        )
        content_label.pack(fill="x", pady=1)

        bottom_row = tk.Frame(frame, bg=theme.BEYAZ)
        bottom_row.pack(fill="x", pady=(2, 0))

        time_label = tk.Label(
            bottom_row,
            text=f"⏰ {pkg.start_time} - {pkg.end_time}",
            font=("Segoe UI", 9, "bold"),
            fg=theme.MURDUM,
            bg=theme.BEYAZ
        )
        time_label.pack(side="left")

        allergen_text = getattr(pkg, "allergens", "")
        allergen_label = tk.Label(
            bottom_row,
            text=f"  |  ⚠️ Alerjen: {allergen_text}" if allergen_text else "",
            font=("Segoe UI", 8),
            fg=theme.METIN_MUTED,
            bg=theme.BEYAZ
        )
        allergen_label.pack(side="left", padx=(4, 0))

        status_badge = tk.Label(
            bottom_row,
            text="",
            font=("Segoe UI", 8, "bold"),
            bg=theme.BEYAZ,
            fg=theme.METIN_MUTED,
            padx=7,
            pady=1
        )
        status_badge.pack(side="right")

        self.card_widgets[pkg.id] = {
            "frame": frame,
            "pkg": pkg,
            "status_badge": status_badge,
            "name_label": name_label,
            "top_row": top_row,
            "bottom_row": bottom_row,
            "content_label": content_label,
            "cat_label": cat_label,
            "time_label": time_label,
            "allergen_label": allergen_label
        }
        return frame

    # ----------------- 4. ANİMASYON & ETKİLEŞİM YARDIMCILARI -----------------

    def _cancel_animations(self):
        if self._typing_after_id:
            try:
                self.after_cancel(self._typing_after_id)
            except Exception:
                pass
            self._typing_after_id = None

        if self._loading_after_id:
            try:
                self.after_cancel(self._loading_after_id)
            except Exception:
                pass
            self._loading_after_id = None

    def _start_loading_animation(self):
        self._cancel_animations()
        self._loading_step = 0
        self._progress_pos = 0.0
        self._progress_dir = 1
        self.ask_progress_canvas.itemconfig(self.ask_progress_bar, fill=theme.TURUNCU)

        stages = [
            ("◐ Paketler taranıyor...", "⏳ Analiz ●○○"),
            ("◓ Bütçe & saat eşleşiyor...", "⏳ Analiz ○●○"),
            ("◑ Gemini AI en iyisini seçiyor...", "⏳ Analiz ○○●")
        ]

        def tick():
            if not self._is_request_running:
                return

            # Her 14 karede (~560ms) aşama mesajını değiştir
            stage_idx = (self._loading_step // 14) % len(stages)
            btn_txt, badge_txt = stages[stage_idx]
            self.ask_btn.configure(text=btn_txt)
            self.mock_badge.configure(text=badge_txt, bg=theme.SARI, fg=theme.MURDUM)

            # Akıcı kayan ilerleme çubuğu (40ms kare hızı)
            canvas_w = self.ask_progress_canvas.winfo_width() or 310
            bar_w = max(70, int(canvas_w * 0.34))
            max_x = max(1, canvas_w - bar_w)

            self._progress_pos += self._progress_dir * (max_x / 18.0)
            if self._progress_pos >= max_x:
                self._progress_pos = float(max_x)
                self._progress_dir = -1
            elif self._progress_pos <= 0:
                self._progress_pos = 0.0
                self._progress_dir = 1

            self.ask_progress_canvas.coords(
                self.ask_progress_bar,
                self._progress_pos, 0, self._progress_pos + bar_w, 4
            )

            self._loading_step += 1
            self._loading_after_id = self.after(40, tick)

        tick()

    def _animate_typewriter(self, label: tk.Label, full_text: str, index: int = 0):
        """Gerekçe metnini akıcı şekilde ekrana yazar."""
        if index <= len(full_text):
            label.configure(text=full_text[:index])
            self._typing_after_id = self.after(10, lambda: self._animate_typewriter(label, full_text, index + 4))
        else:
            label.configure(text=full_text)
            self._typing_after_id = None

    def _pulse_ai_border(self):
        colors = [theme.MERCAN, theme.SARI, theme.TURUNCU]
        for idx, col in enumerate(colors):
            self.after(idx * 130, lambda c=col: self.rec_outer.configure(bg=c) if self.rec_outer.winfo_exists() else None)

    def _show_welcome_state(self, message: str, badge_text: str = "🧭 Hazır"):
        self._cancel_animations()
        self.result_panel.pack_forget()
        self.welcome_panel.pack(fill="x")
        self.welcome_msg_label.configure(text=message)
        self.mock_badge.configure(text=badge_text, bg=theme.ACIK_GRI, fg=theme.MURDUM)

    def _show_result_state(self):
        self.welcome_panel.pack_forget()
        self.result_panel.pack(fill="x")

    # ----------------- 5. FİLTRELEME & YAPAY ZEKÂ MANTIĞI -----------------

    def _toggle_key_visibility(self):
        self.api_key_entry.configure(show="" if self.show_key_var.get() else "*")

    def save_api_key_action(self):
        key = self.api_key_var.get().strip()
        if not key:
            self.api_status_label.configure(text="⚠️ Anahtar boş bırakılamaz", fg=theme.KIRMIZI)
            return

        self.api_key_var.set(key)
        if connected:
            self.api_status_label.configure(text="Anahtar yalnız bu oturumda kullanılacak", fg=theme.YESIL)
            self.show_key_var.set(False)
            self.api_key_entry.configure(show="*")
            return
        success, err_msg = save_api_key(key)
        if success:
            self.api_status_label.configure(text="✓ API Anahtarı Kaydedildi (Canlı Mod)", fg=theme.YESIL)
            self.show_key_var.set(False)
            self.api_key_entry.configure(show="*")
        else:
            self.api_status_label.configure(text=f"❌ Kayıt hatası: {err_msg}", fg=theme.KIRMIZI)

    def on_filter_changed(self):
        self._active_request_id += 1
        self._is_request_running = False
        self._current_recommended_pkg = None
        self._alt_index = 0

        raw_budget = self.budget_var.get().strip()
        selected_time = self.selected_time_var.get().strip()

        if not raw_budget or not selected_time:
            self._set_ask_button_state("disabled", "🔒 Önce Bütçe & Saat Seçin")
            self.status_label.configure(text="Lütfen bütçe ve teslim saati giriniz", fg=theme.METIN_MUTED)
            self._show_welcome_state(
                "Sol taraftan bütçeni ve teslim saatini seç; senin için en uygun gün sonu paketini analiz edeyim.",
                "🧭 Hazır"
            )
            self._refresh_cards_style(eligible_ids=None, budget=0.0)
            return

        try:
            budget = float(raw_budget.replace(",", "."))
            if budget < 0:
                raise ValueError()
        except ValueError:
            self._set_ask_button_state("disabled", "⚠️ Geçersiz Bütçe")
            self.status_label.configure(text="⚠️ Lütfen geçerli bir bütçe giriniz (Örn: 90)", fg=theme.KIRMIZI)
            self._refresh_cards_style(eligible_ids=None, budget=0.0)
            return

        if parse_time_to_minutes(selected_time) == -1:
            self._set_ask_button_state("disabled", "⚠️ Geçersiz Saat")
            self.status_label.configure(text="⚠️ Lütfen geçerli bir saat giriniz (00:00 - 23:59)", fg=theme.KIRMIZI)
            self._refresh_cards_style(eligible_ids=None, budget=0.0)
            return

        eligible_packages, _ = filter_packages(SAMPLE_PACKAGES, budget, selected_time)
        self._current_eligible_list = eligible_packages
        count_eligible = len(eligible_packages)

        if count_eligible > 0:
            self._set_ask_button_state("ready", "✨ Lokma Dostu'na Sor")
            self.status_label.configure(
                text=format_count_text(count_eligible, len(SAMPLE_PACKAGES)),
                fg=theme.YESIL
            )
            self._show_welcome_state(
                f"Kriterlerine uyan {count_eligible} paket bulundu. Yapay zekâ önerisini görmek için 'Lokma Dostu'na Sor' düğmesine bas!",
                "✨ Sorguya Hazır"
            )
        else:
            self._set_ask_button_state("disabled", "✕ Uygun Paket Yok")
            self.status_label.configure(text="✕ Kriterlerinize uygun paket bulunamadı", fg=theme.KIRMIZI)
            self._show_welcome_state(
                "Bu bütçe ve saat aralığında uygun paket görünmüyor. Bütçeyi artırmayı veya farklı saat seçmeyi dene.",
                "⚠️ Eşleşme Yok"
            )

        eligible_ids = {p.id for p in eligible_packages}
        self._refresh_cards_style(eligible_ids=eligible_ids, budget=budget, ordered_eligible=eligible_packages)

    def _refresh_cards_style(
        self,
        eligible_ids: Optional[set],
        budget: float,
        ordered_eligible: Optional[List[Package]] = None
    ):
        for widget_data in self.card_widgets.values():
            widget_data["frame"].pack_forget()

        if eligible_ids is None:
            for pkg in SAMPLE_PACKAGES:
                w = self.card_widgets[pkg.id]
                w["frame"].configure(highlightbackground=theme.ACIK_GRI, highlightthickness=1, bg=theme.BEYAZ)
                w["status_badge"].configure(text="", bg=theme.BEYAZ, fg=theme.METIN_MUTED)
                self._update_card_inner_bg(w, theme.BEYAZ)
                w["frame"].pack(fill="x", pady=3, padx=2)
            self._scroll_list_to_top()
            return

        for pkg in (ordered_eligible or []):
            self.card_widgets[pkg.id]["frame"].pack(fill="x", pady=3, padx=2)
        for pkg in SAMPLE_PACKAGES:
            if pkg.id not in eligible_ids:
                self.card_widgets[pkg.id]["frame"].pack(fill="x", pady=3, padx=2)

        for pkg_id, w in self.card_widgets.items():
            pkg = w["pkg"]
            is_reserved = (self._reserved_pkg_id == pkg_id)

            if is_reserved:
                w["frame"].configure(highlightbackground="#2E7D32", highlightthickness=2, bg="#F1F8E9")
                w["status_badge"].configure(text="⭐ Seçildi", bg="#2E7D32", fg=theme.BEYAZ)
                self._update_card_inner_bg(w, "#F1F8E9")
            elif pkg_id in eligible_ids:
                w["frame"].configure(highlightbackground=theme.MERCAN, highlightthickness=1, bg=theme.BEYAZ)
                w["status_badge"].configure(text="✓ Uygun", bg="#E8F5E9", fg="#2E7D32")
                self._update_card_inner_bg(w, theme.BEYAZ)
            else:
                w["frame"].configure(highlightbackground=theme.ACIK_GRI, highlightthickness=1, bg=theme.SOLUK_KART)
                if pkg.price > budget:
                    diff = int(pkg.price - budget)
                    reason_text = f"Bütçeyi {diff} TL aşıyor"
                else:
                    reason_text = "Teslim aralığı dışında"
                w["status_badge"].configure(text=f"✕ {reason_text}", bg=theme.ACIK_GRI, fg=theme.METIN_MUTED)
                self._update_card_inner_bg(w, theme.SOLUK_KART)

        self._scroll_list_to_top()

    def _scroll_list_to_top(self):
        if hasattr(self, "pkg_canvas"):
            self.update_idletasks()
            self.pkg_canvas.yview_moveto(0)

    def _update_card_inner_bg(self, widget_data: Dict[str, Any], bg_color: str):
        for key in ["top_row", "bottom_row", "name_label", "content_label", "cat_label", "time_label", "allergen_label"]:
            if key in widget_data and widget_data[key].winfo_exists():
                widget_data[key].configure(bg=bg_color)

    def ask_lokma_dostu(self):
        raw_budget = self.budget_var.get().strip()
        selected_time = self.selected_time_var.get().strip()
        user_preference = self.preference_var.get().strip()
        api_key = self.api_key_var.get().strip()

        try:
            budget = float(raw_budget.replace(",", "."))
        except ValueError:
            return

        if parse_time_to_minutes(selected_time) == -1:
            return

        eligible_packages, _ = filter_packages(SAMPLE_PACKAGES, budget, selected_time)
        self._current_eligible_list = eligible_packages
        self._alt_index = 0

        if not eligible_packages:
            self._show_welcome_state(
                "❌ Girdiğiniz bütçe ve teslim saatine uyan gün sonu paketi bulunamadı. Bütçeyi artırmayı veya saati değiştirmeyi deneyin.",
                "⚠️ Uygun Paket Yok"
            )
            return

        cache_key = (round(budget, 2), selected_time, user_preference.strip().lower())
        if cache_key in self._gemini_cache:
            self._set_ask_button_state("done")
            self._render_recommendation(self._gemini_cache[cache_key], is_gemini=True)
            return

        if api_key:
            self._is_request_running = True
            self._set_ask_button_state("thinking", "◐ Paketler taranıyor...")
            self._start_loading_animation()

            self._active_request_id += 1
            request_id = self._active_request_id

            def background_worker():
                success, gemini_result, err_msg = call_gemini_api(
                    eligible_packages=eligible_packages,
                    budget=budget,
                    selected_time=selected_time,
                    user_preference=user_preference,
                    api_key=api_key
                )
                self._response_queue.put((
                    request_id, cache_key, success, gemini_result, err_msg,
                    eligible_packages, budget, selected_time, user_preference
                ))

            threading.Thread(target=background_worker, daemon=True).start()
            self._check_response_queue()
            return

        self._set_ask_button_state("done")
        self._display_mock_fallback(eligible_packages, user_preference, selected_time, warning_note="")

    def _check_response_queue(self):
        try:
            while True:
                data = self._response_queue.get_nowait()
                self._on_gemini_response_received(*data)
        except queue.Empty:
            if self._is_request_running:
                self.after(40, self._check_response_queue)

    def _on_gemini_response_received(
        self,
        request_id: int,
        cache_key: Tuple[float, str, str],
        success: bool,
        gemini_result: Dict[str, Any],
        err_msg: str,
        eligible_packages: List[Package],
        budget: float,
        selected_time: str,
        user_preference: str
    ):
        self._is_request_running = False
        self._cancel_animations()

        if request_id != self._active_request_id:
            self._set_ask_button_state("ready")
            return

        self._set_ask_button_state("done")

        if success:
            self._gemini_cache[cache_key] = gemini_result
            self._render_recommendation(gemini_result, is_gemini=True)
        else:
            warning_note = f"⚠️ Çevrimdışı yedek mod ({err_msg}): "
            self._display_mock_fallback(eligible_packages, user_preference, selected_time, warning_note=warning_note)

    def _match_package_by_name(self, pkg_name: str, candidates: List[Package]) -> Optional[Package]:
        target = pkg_name.strip().lower()
        for p in candidates:
            if p.name.lower() in target or target in p.name.lower():
                return p
        return candidates[0] if candidates else None

    def _render_recommendation(self, result: Dict[str, Any], is_gemini: bool, warning_note: str = ""):
        self._cancel_animations()
        self._show_result_state()

        if is_gemini:
            self.mock_badge.configure(text="✨ Gemini Yanıtı", bg=theme.MERCAN, fg=theme.BEYAZ)
        else:
            self.mock_badge.configure(text="⚡ Örnek Yanıt", bg=theme.SARI, fg=theme.MURDUM)

        pkg_name = result.get("onerilen_paket", "")
        fiyat = result.get("fiyat", "")
        icerik = result.get("paket_icerigi", "")
        gerekce = result.get("gerekce", "")
        teslim = result.get("teslim_bilgisi", "")

        matched_pkg = self._match_package_by_name(pkg_name, self._current_eligible_list or SAMPLE_PACKAGES)
        self._current_recommended_pkg = matched_pkg
        if connected and matched_pkg:
            threading.Thread(target=bridge.report, args=(matched_pkg,), daemon=True).start()

        self.res_pkg_name.configure(text=f"🌟 {pkg_name}")
        self.res_price_pill.configure(text=fiyat)
        self.res_time_pill.configure(text=f"⏰ {teslim}")
        self.res_contents_lbl.configure(text=f"📦 İçerik: {icerik}")

        if len(self._current_eligible_list) > 1:
            self.alt_pkg_btn.configure(state="normal", text=f"🔄 Alternatif ({len(self._current_eligible_list)})")
        else:
            self.alt_pkg_btn.configure(state="disabled", text="🔄 Tek Seçenek")

        if matched_pkg and self._reserved_pkg_id == matched_pkg.id:
            self.select_pkg_btn.configure(text="✓ Seçildi", bg="#1B5E20")
        else:
            self.select_pkg_btn.configure(text="✓ Bu Paketi Seç", bg="#2E7D32")
            self.selection_feedback_lbl.configure(text="")

        full_rationale = f"{warning_note}💬 {gerekce}"
        self._pulse_ai_border()
        self._animate_typewriter(self.res_rationale_lbl, full_rationale)

    def _display_mock_fallback(
        self,
        eligible_packages: List[Package],
        user_preference: str,
        selected_time: str,
        warning_note: str = ""
    ):
        result = get_mock_recommendation(
            eligible_packages=eligible_packages,
            user_preference=user_preference,
            selected_time=selected_time
        )
        self._render_recommendation(result, is_gemini=False, warning_note=warning_note)

    # ----------------- 6. AI KARTI İÇİ SEÇME & ALTERNATİF BUTONLARI -----------------

    def _confirm_select_recommended(self):
        if not self._current_recommended_pkg:
            return

        pkg = self._current_recommended_pkg
        self._reserved_pkg_id = pkg.id
        pickup_code = f"SL-{random.randint(1000, 9999)}"

        self.select_pkg_btn.configure(text="✓ Paket Seçildi", bg="#1B5E20")
        self.selection_feedback_lbl.configure(text=f"🎉 Ayırtıldı! Kod: {pickup_code}")

        try:
            budget = float(self.budget_var.get().strip().replace(",", "."))
        except ValueError:
            budget = 0.0
        eligible_ids = {p.id for p in self._current_eligible_list}
        self._refresh_cards_style(eligible_ids, budget, self._current_eligible_list)
        self._scroll_to_recommended_card()

    def _show_next_alternative(self):
        if len(self._current_eligible_list) <= 1:
            return

        self._alt_index = (self._alt_index + 1) % len(self._current_eligible_list)
        alt_pkg = self._current_eligible_list[self._alt_index]

        alt_result = {
            "onerilen_paket": alt_pkg.name,
            "fiyat": f"{alt_pkg.price:.0f} TL",
            "paket_icerigi": alt_pkg.contents,
            "gerekce": (
                f"Kriterlerinize uyan {self._alt_index + 1}. alternatif seçenek. "
                f"{alt_pkg.category} kategorisinde yer alır ve {alt_pkg.price:.0f} TL fiyatıyla bütçenize uygundur."
            ),
            "teslim_bilgisi": f"{alt_pkg.start_time} - {alt_pkg.end_time} arası teslim"
        }
        self._render_recommendation(alt_result, is_gemini=False)

    def _scroll_to_recommended_card(self):
        pkg = self._current_recommended_pkg
        if not pkg or pkg.id not in self.card_widgets:
            return

        self._scroll_list_to_top()
        card_frame = self.card_widgets[pkg.id]["frame"]
        for i, col in enumerate([theme.SARI, theme.TURUNCU, theme.MERCAN]):
            self.after(i * 150, lambda c=col: card_frame.configure(highlightbackground=c, highlightthickness=2) if card_frame.winfo_exists() else None)


if __name__ == "__main__":
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")

    app = SonLokmaApp()
    app.mainloop()