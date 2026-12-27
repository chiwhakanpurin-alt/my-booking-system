'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_WEEKDAYS_FULL = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

const WEEKDAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

/** คืนค่าวันที่ปัจจุบันของเครื่องเป็น YYYY-MM-DD (ค.ศ. เสมอ แม้ตั้งเครื่อง iOS เป็น พ.ศ.) */
export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseISODate(dateStr?: string): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day) || month < 0 || month > 11 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day };
}

export interface ThaiDatePickerProps {
  id?: string;
  name?: string;
  value: string; // YYYY-MM-DD (ค.ศ.)
  onChange: (val: string) => void;
  required?: boolean;
  min?: string; // YYYY-MM-DD
  max?: string; // YYYY-MM-DD
  disabled?: boolean;
  bookedDates?: string[]; // รายการวันที่มีคิวจองบางช่วงแล้วในห้องที่เลือก
  className?: string;
}

interface AnchorPosition {
  isMobile: boolean;
  top?: number;
  bottom?: number;
  left?: number;
  width?: number;
  openUpward?: boolean;
}

export function ThaiDatePicker({
  id,
  name,
  value,
  onChange,
  min,
  max,
  disabled = false,
  bookedDates = [],
  className = '',
}: ThaiDatePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [todayISO, setTodayISO] = useState('');

  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [anchor, setAnchor] = useState<AnchorPosition>({ isMobile: true });

  const effectiveMin = min || todayISO;
  const bookedSet = useMemo(() => new Set(bookedDates), [bookedDates]);

  // แปลง YYYY-MM-DD เป็นข้อความภาษาไทย พ.ศ. อ่านชัดเจนพร้อมวันในสัปดาห์
  const formatDisplay = useCallback((dateStr: string) => {
    const parsed = parseISODate(dateStr);
    if (!parsed) return dateStr;
    const dateObj = new Date(parsed.year, parsed.month, parsed.day);
    const weekday = THAI_WEEKDAYS_FULL[dateObj.getDay()];
    const monthName = THAI_MONTHS[parsed.month];
    const buddhistYear = parsed.year + 543;
    return `${weekday}ที่ ${parsed.day} ${monthName} ${buddhistYear}`;
  }, []);

  const updateAnchorPosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 640 || !triggerRef.current) {
      setAnchor({ isMobile: true });
      return;
    }

    const rect = triggerRef.current.getBoundingClientRect();
    const calWidth = Math.min(340, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - calWidth - 12);
    const estimatedHeight = 376;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    if (openUpward) {
      setAnchor({
        isMobile: false,
        bottom: window.innerHeight - rect.top + 8,
        left,
        width: calWidth,
        openUpward: true,
      });
    } else {
      setAnchor({
        isMobile: false,
        top: rect.bottom + 8,
        left,
        width: calWidth,
        openUpward: false,
      });
    }
  }, []);

  const handleToggleOpen = () => {
    if (disabled) return;
    if (!isOpen) {
      // เปิดไปยังเดือนของวันที่เลือกไว้ (หรือเดือนปัจจุบัน / เดือนขั้นต่ำ)
      const target =
        parseISODate(value) ||
        (effectiveMin && effectiveMin > getLocalTodayISO() ? parseISODate(effectiveMin) : null);
      if (target) {
        setViewYear(target.year);
        setViewMonth(target.month);
      } else {
        const now = new Date();
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
      }
      setTodayISO(getLocalTodayISO());
      updateAnchorPosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  // อัปเดตตำแหน่งบนจอคอมเมื่อเลื่อนหน้าหรือย่อขยายหน้าจอ + ปิดด้วยปุ่ม Esc
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateAnchorPosition);
    window.addEventListener('scroll', updateAnchorPosition, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateAnchorPosition);
      window.removeEventListener('scroll', updateAnchorPosition, true);
    };
  }, [isOpen, updateAnchorPosition]);

  // ล็อกไม่ให้หน้าหลังเลื่อนไหลบนมือถือ iOS ขณะเปิดป๊อปอัปปฏิทิน
  useEffect(() => {
    if (!isOpen || !anchor.isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, anchor.isMobile]);

  const isDateDisabled = useCallback(
    (iso: string) => {
      if (effectiveMin && iso < effectiveMin) return true;
      if (max && iso > max) return true;
      return false;
    },
    [effectiveMin, max]
  );

  const handleSelectDate = (iso: string) => {
    if (isDateDisabled(iso)) return;
    onChange(iso);
    setIsOpen(false);
  };

  const goPrevMonth = () => {
    const prev = new Date(viewYear, viewMonth - 1, 1);
    setViewYear(prev.getFullYear());
    setViewMonth(prev.getMonth());
  };

  const goNextMonth = () => {
    const next = new Date(viewYear, viewMonth + 1, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  // สร้างตารางวันในเดือนที่กำลังเปิดดู
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInCurrent = new Date(viewYear, viewMonth + 1, 0).getDate();

    const prevMonthObj = new Date(viewYear, viewMonth, 0);
    const prevYear = prevMonthObj.getFullYear();
    const prevMonth = prevMonthObj.getMonth();
    const daysInPrev = prevMonthObj.getDate();

    const nextMonthObj = new Date(viewYear, viewMonth + 1, 1);
    const nextYear = nextMonthObj.getFullYear();
    const nextMonth = nextMonthObj.getMonth();

    const cells: {
      iso: string;
      day: number;
      inCurrentMonth: boolean;
      weekday: number;
    }[] = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const day = daysInPrev - i;
      cells.push({
        iso: toISODate(prevYear, prevMonth, day),
        day,
        inCurrentMonth: false,
        weekday: cells.length % 7,
      });
    }

    for (let day = 1; day <= daysInCurrent; day++) {
      cells.push({
        iso: toISODate(viewYear, viewMonth, day),
        day,
        inCurrentMonth: true,
        weekday: cells.length % 7,
      });
    }

    const totalSlots = cells.length > 35 ? 42 : 35;
    const remaining = totalSlots - cells.length;
    for (let day = 1; day <= remaining; day++) {
      cells.push({
        iso: toISODate(nextYear, nextMonth, day),
        day,
        inCurrentMonth: false,
        weekday: cells.length % 7,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const hasBookedIndicatorInView = useMemo(
    () => calendarCells.some((c) => c.inCurrentMonth && bookedSet.has(c.iso)),
    [calendarCells, bookedSet]
  );

  const canSelectToday = todayISO ? !isDateDisabled(todayISO) : false;

  const calendarCard = (
    <div
      role="dialog"
      aria-modal={anchor.isMobile}
      aria-label="ปฏิทินเลือกวันที่จอง"
      onClick={(e) => e.stopPropagation()}
      style={
        anchor.isMobile
          ? undefined
          : {
              position: 'fixed',
              top: anchor.top,
              bottom: anchor.bottom,
              left: anchor.left,
              width: anchor.width,
              transformOrigin: anchor.openUpward ? 'bottom left' : 'top left',
            }
      }
      className={`z-[9999] rounded-3xl border border-slate-200/90 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl shadow-2xl shadow-slate-900/15 dark:shadow-black/50 p-4 select-none animate-fade-in ${
        anchor.isMobile ? 'w-full max-w-[340px]' : ''
      }`}
    >
      {/* ส่วนหัวปฏิทิน: เดือน พ.ศ. + ปุ่มเลื่อนเดือน */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={goPrevMonth}
          aria-label="เดือนก่อนหน้า"
          className="h-9 w-9 flex items-center justify-center rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-800/60 text-slate-600 dark:text-zinc-300 hover:bg-pink-50 hover:text-pink-600 hover:border-pink-200 dark:hover:bg-pink-950/40 dark:hover:text-pink-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 transition cursor-pointer touch-manipulation"
        >
          <ChevronLeft className="h-4.5 w-4.5" />
        </button>

        <div className="text-center">
          <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
            {THAI_MONTHS[viewMonth]} {viewYear + 543}
          </p>
          <p className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
            แตะวันที่ต้องการจอง
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="เดือนถัดไป"
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-800/60 text-slate-600 dark:text-zinc-300 hover:bg-pink-50 hover:text-pink-600 hover:border-pink-200 dark:hover:bg-pink-950/40 dark:hover:text-pink-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 transition cursor-pointer touch-manipulation"
          >
            <ChevronRight className="h-4.5 w-4.5" />
          </button>
          {anchor.isMobile && (
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="ปิดปฏิทิน"
              className="h-9 w-9 flex items-center justify-center rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-800/60 text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 transition cursor-pointer touch-manipulation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* หัวตาราง อา. - ส. */}
      <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
        {WEEKDAYS_SHORT.map((wd, idx) => (
          <span
            key={wd}
            className={`text-[11px] font-bold py-1 ${
              idx === 0
                ? 'text-rose-500 dark:text-rose-400'
                : idx === 6
                  ? 'text-indigo-500 dark:text-indigo-400'
                  : 'text-slate-400 dark:text-zinc-500'
            }`}
          >
            {wd}
          </span>
        ))}
      </div>

      {/* ตารางวันที่ */}
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          const isSelected = value === cell.iso;
          const isToday = todayISO === cell.iso;
          const cellDisabled = isDateDisabled(cell.iso);
          const hasBooking = bookedSet.has(cell.iso);

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={cellDisabled}
              onClick={() => handleSelectDate(cell.iso)}
              aria-label={`${cell.day} ${THAI_MONTHS[parseInt(cell.iso.slice(5, 7), 10) - 1]} ${
                parseInt(cell.iso.slice(0, 4), 10) + 543
              }`}
              aria-pressed={isSelected}
              className={`relative h-10 w-full rounded-xl text-xs sm:text-sm font-bold flex flex-col items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 touch-manipulation ${
                isSelected
                  ? 'bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-md shadow-pink-500/25 scale-[1.02] cursor-pointer'
                  : cellDisabled
                    ? 'text-slate-300 dark:text-zinc-700 cursor-not-allowed opacity-60'
                    : isToday
                      ? 'border-2 border-pink-400 dark:border-pink-500 bg-pink-50/70 dark:bg-pink-950/30 text-pink-600 dark:text-pink-300 hover:bg-pink-100 dark:hover:bg-pink-900/40 active:scale-95 cursor-pointer'
                      : cell.inCurrentMonth
                        ? 'text-slate-700 dark:text-zinc-200 hover:bg-pink-50 hover:text-pink-600 dark:hover:bg-zinc-800 dark:hover:text-pink-300 active:scale-95 cursor-pointer'
                        : 'text-slate-400/70 dark:text-zinc-600 hover:bg-slate-100 dark:hover:bg-zinc-800/60 active:scale-95 cursor-pointer'
              }`}
            >
              <span className="leading-none">{cell.day}</span>
              {hasBooking && !cellDisabled && (
                <span
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                    isSelected ? 'bg-white' : 'bg-amber-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* แถบล่าง: ปุ่มเลือกวันนี้ + คำอธิบายจุดสี */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-zinc-800 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={!canSelectToday}
          onClick={() => todayISO && handleSelectDate(todayISO)}
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-300 border border-pink-200/80 dark:border-pink-800/50 hover:bg-pink-100 dark:hover:bg-pink-900/50 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer touch-manipulation"
        >
          เลือกวันนี้
        </button>

        {hasBookedIndicatorInView ? (
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
            มีคิวจองบางช่วงเวลา
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 active:scale-95 transition cursor-pointer touch-manipulation"
          >
            ปิด
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative w-full">
      {/* ปุ่มจริง <button> รองรับการแตะบน iOS Safari, LINE, Android และคีย์บอร์ด 100% */}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={handleToggleOpen}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-2xl border text-left transition-all text-base sm:text-sm cursor-pointer select-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/40 focus-visible:border-pink-500 active:scale-[0.995] disabled:opacity-50 disabled:cursor-not-allowed ${
          isOpen
            ? 'border-pink-500 ring-2 ring-pink-500/30 bg-white/70 dark:bg-zinc-900/60'
            : 'border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 hover:border-pink-300 dark:hover:border-pink-800/60'
        } text-slate-900 dark:text-white ${className}`}
      >
        <span className={value ? 'font-semibold' : 'text-slate-400 dark:text-zinc-500'}>
          {value ? formatDisplay(value) : 'แตะเพื่อเลือกวันที่จอง (วว / ดด / ปปปป)'}
        </span>
        <CalendarDays
          className={`h-4.5 w-4.5 shrink-0 transition-colors ${
            isOpen || value ? 'text-pink-500' : 'text-slate-400 dark:text-zinc-500'
          }`}
        />
      </button>

      {name && <input type="hidden" name={name} value={value} />}

      {typeof document !== 'undefined' &&
        isOpen &&
        createPortal(
          anchor.isMobile ? (
            <div
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/65 backdrop-blur-xs animate-fade-in"
            >
              {calendarCard}
            </div>
          ) : (
            <>
              <div
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 z-[9998]"
                aria-hidden="true"
              />
              {calendarCard}
            </>
          ),
          document.body
        )}
    </div>
  );
}
