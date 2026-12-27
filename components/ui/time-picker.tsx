"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Clock, Check, X } from "lucide-react";

export interface BookedRange {
  start: string; // "HH:MM"
  end: string;   // "HH:MM"
  activity?: string;
}

export interface TimePickerProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  className?: string;
  showCurrentTimeButton?: boolean;
  mode?: "start" | "end";
  minTime?: string;
  bookedRanges?: BookedRange[];
}

// ช่วงเวลาปุ่มให้เลื่อนเลือกแบบแถวเดียว ไม่รกหน้าจอ (07:00 - 19:00 น. ห่างทีละ 30 นาที)
const TIME_SLOTS = [
  "07:00", "07:30", "08:00", "08:30", "09:00", "09:30",
  "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00",
];

/** แปลงเวลา 24 ชม. เป็นคำอ่านภาษาไทยสั้นๆ */
export function getThaiTimeHint(time: string): string {
  if (!time || !time.includes(":")) return "";
  const [hStr, mStr] = time.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  const minText = m === 0 ? "" : m === 30 ? "ครึ่ง" : ` ${m} นาที`;

  if (h === 6) return `6 โมงเช้า${minText}`;
  if (h >= 7 && h <= 11) return `${h} โมงเช้า${minText}`;
  if (h === 12) return m === 0 ? "เที่ยงวัน" : `เที่ยง${minText}`;
  if (h === 13) return `บ่ายโมง${minText}`;
  if (h >= 14 && h <= 15) return `บ่าย ${h - 12} โมง${minText}`;
  if (h >= 16 && h <= 18) return `${h - 12} โมงเย็น${minText}`;
  if (h >= 19 && h <= 23) return `${h - 18} ทุ่ม${minText}`;
  if (h === 0) return `เที่ยงคืน${minText}`;
  return `ตี ${h}${minText}`;
}

export const TimePicker: React.FC<TimePickerProps> = ({
  value = "",
  onChange,
  disabled = false,
  error = false,
  className = "",
  mode = "start",
  minTime,
  bookedRanges = [],
}) => {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const slotRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const hourInputRef = React.useRef<HTMLInputElement>(null);
  const minuteInputRef = React.useRef<HTMLInputElement>(null);

  const normalizedValue = value ? value.substring(0, 5) : "";
  const isCustomTime = Boolean(normalizedValue && !TIME_SLOTS.includes(normalizedValue));

  const [showCustomPanel, setShowCustomPanel] = React.useState(false);
  const [draftHour, setDraftHour] = React.useState("");
  const [draftMinute, setDraftMinute] = React.useState("");

  const isSlotBooked = React.useCallback(
    (slot: string): boolean => {
      if (!bookedRanges || bookedRanges.length === 0) return false;
      if (mode === "start") {
        return bookedRanges.some((b) => slot >= b.start && slot < b.end);
      }
      if (minTime) {
        return bookedRanges.some((b) => minTime < b.end && slot > b.start);
      }
      return bookedRanges.some((b) => slot > b.start && slot <= b.end);
    },
    [bookedRanges, mode, minTime]
  );

  const isSlotBeforeMin = React.useCallback(
    (slot: string): boolean => {
      if (mode !== "end" || !minTime) return false;
      return slot <= minTime.substring(0, 5);
    },
    [mode, minTime]
  );

  // เลื่อนแถบปุ่มไปยังเวลาที่เหมาะสมอัตโนมัติ
  React.useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    let targetSlot = normalizedValue;
    if (!targetSlot) {
      if (mode === "end" && minTime) {
        const nextValid = TIME_SLOTS.find((s) => s > minTime.substring(0, 5));
        targetSlot = nextValid || "09:00";
      } else {
        targetSlot = "08:00";
      }
    }

    const btn = slotRefs.current[targetSlot];
    if (btn) {
      const targetLeft = Math.max(0, btn.offsetLeft - 12);
      container.scrollTo({ left: targetLeft, behavior: "smooth" });
    }
  }, [normalizedValue, minTime, mode]);

  const scrollByOffset = (offset: number) => {
    scrollRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  };

  const handleToggleCustomPanel = () => {
    if (disabled) return;
    const nextOpen = !showCustomPanel;
    if (nextOpen) {
      if (isCustomTime && normalizedValue.includes(":")) {
        const [h, m] = normalizedValue.split(":");
        setDraftHour(h);
        setDraftMinute(m);
      } else {
        setDraftHour("");
        setDraftMinute("");
      }
      setTimeout(() => {
        hourInputRef.current?.focus();
        hourInputRef.current?.select();
      }, 20);
    }
    setShowCustomPanel(nextOpen);
  };

  // ตรวจสอบค่าที่ผู้ใช้พิมพ์เอง
  const hourNum = draftHour !== "" ? parseInt(draftHour, 10) : NaN;
  const minNum = draftMinute !== "" ? parseInt(draftMinute, 10) : 0; // ถ้าไม่กรอกนาทีให้ถือเป็น 00
  const hasHour = draftHour.trim().length > 0;
  const outOfRange =
    hasHour &&
    (isNaN(hourNum) ||
      hourNum < 0 ||
      hourNum > 23 ||
      (draftMinute !== "" && (isNaN(minNum) || minNum < 0 || minNum > 59)));

  const formattedCustom =
    hasHour && !outOfRange
      ? `${String(hourNum).padStart(2, "0")}:${String(minNum).padStart(2, "0")}`
      : "";

  const draftBeforeMin = formattedCustom ? isSlotBeforeMin(formattedCustom) : false;
  const draftBooked = formattedCustom ? isSlotBooked(formattedCustom) : false;
  const draftInvalid = !formattedCustom || outOfRange || draftBeforeMin || draftBooked;

  const handleConfirmCustomTime = () => {
    if (draftInvalid || disabled) return;
    onChange?.(formattedCustom);
    setShowCustomPanel(false);
  };

  const handleHourInput = (raw: string) => {
    // รองรับกรณีผู้ใช้พิมพ์หรือวางแบบ 08:15 หรือ 8.15
    if (raw.includes(":") || raw.includes(".")) {
      const [hPart, mPart] = raw.split(/[:.]/);
      const cleanH = hPart.replace(/\D/g, "").slice(0, 2);
      const cleanM = (mPart || "").replace(/\D/g, "").slice(0, 2);
      setDraftHour(cleanH);
      if (cleanM) setDraftMinute(cleanM);
      minuteInputRef.current?.focus();
      return;
    }
    const digits = raw.replace(/\D/g, "").slice(0, 2);
    setDraftHour(digits);
    if (digits.length === 2) {
      minuteInputRef.current?.focus();
      minuteInputRef.current?.select();
    }
  };

  const handleMinuteInput = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 2);
    setDraftMinute(digits);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        className={`relative flex items-center gap-1.5 rounded-2xl border px-2 py-2 bg-white/50 dark:bg-zinc-900/40 ${error ? "border-rose-500" : "border-slate-200 dark:border-zinc-800"
          }`}
      >
        {/* ปุ่มเลื่อนซ้าย */}
        <button
          type="button"
          onClick={() => scrollByOffset(-200)}
          aria-label="เลื่อนเวลาไปทางซ้าย"
          className="h-9 w-7 shrink-0 flex items-center justify-center rounded-xl text-slate-400 hover:text-pink-500 hover:bg-slate-100/80 dark:hover:bg-zinc-800/70 transition cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* แถบปุ่มเวลาเลื่อนซ้าย-ขวา (แถวเดียว คลีน ไม่รกจอ) */}
        <div
          ref={scrollRef}
          role="radiogroup"
          aria-label={mode === "start" ? "เลือกเวลาเริ่มต้น" : "เลือกเวลาสิ้นสุด"}
          className="flex-1 flex items-center gap-1.5 overflow-x-auto scroll-smooth snap-x py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TIME_SLOTS.map((slot) => {
            const booked = isSlotBooked(slot);
            const beforeMin = isSlotBeforeMin(slot);
            const isDisabled = disabled || booked || beforeMin;
            const isSelected = normalizedValue === slot;

            return (
              <button
                key={slot}
                ref={(el) => {
                  slotRefs.current[slot] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isDisabled}
                onClick={() => {
                  onChange?.(slot);
                  setShowCustomPanel(false);
                }}
                title={
                  booked
                    ? `${slot} น. ไม่ว่าง`
                    : beforeMin
                      ? `ต้องเลือกหลัง ${minTime}`
                      : `${slot} น. (${getThaiTimeHint(slot)})`
                }
                className={`snap-start shrink-0 h-9 min-w-[66px] px-3 rounded-xl text-xs sm:text-sm font-bold border transition-all select-none flex items-center justify-center ${isSelected
                    ? "bg-gradient-to-r from-pink-500 to-rose-600 text-white border-pink-500 shadow-sm shadow-pink-500/25 cursor-pointer"
                    : booked
                      ? "bg-rose-50/50 dark:bg-rose-950/20 text-rose-300 dark:text-rose-800 border-rose-100 dark:border-rose-950/40 line-through cursor-not-allowed"
                      : beforeMin
                        ? "bg-slate-100/40 dark:bg-zinc-900/20 text-slate-300 dark:text-zinc-700 border-transparent cursor-not-allowed"
                        : "bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 border-slate-200/80 dark:border-zinc-800 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-300 active:scale-95 cursor-pointer"
                  }`}
              >
                {slot}
              </button>
            );
          })}
        </div>

        {/* ปุ่มเลื่อนขวา */}
        <button
          type="button"
          onClick={() => scrollByOffset(200)}
          aria-label="เลื่อนเวลาไปทางขวา"
          className="h-9 w-7 shrink-0 flex items-center justify-center rounded-xl text-slate-400 hover:text-pink-500 hover:bg-slate-100/80 dark:hover:bg-zinc-800/70 transition cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* ปุ่ม "เวลาอื่น" ติดไว้ด้านขวาสุดให้กดเห็นชัดทันที ไม่ต้องเลื่อนหาจนสุดแถว */}
        <button
          type="button"
          disabled={disabled}
          onClick={handleToggleCustomPanel}
          className={`shrink-0 h-9 px-3 rounded-xl text-xs font-bold border transition-all flex items-center gap-1 cursor-pointer ${isCustomTime
              ? "bg-gradient-to-r from-pink-500 to-rose-600 text-white border-pink-500 shadow-sm"
              : showCustomPanel
                ? "bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-300 border-pink-400"
                : "bg-slate-100/80 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-300"
            }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>{isCustomTime ? `${normalizedValue}` : "เวลาอื่น"}</span>
        </button>
      </div>

      {/* กล่องพิมพ์เวลาเอง (เปิดขึ้นเมื่อกดปุ่ม "เวลาอื่น" ให้ผู้ใช้พิมพ์ตัวเลขเองได้ทันที) */}
      {showCustomPanel && (
        <div className="rounded-2xl border border-pink-200/80 dark:border-pink-900/50 bg-pink-50/40 dark:bg-pink-950/20 p-3 space-y-2 animate-fade-in">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-zinc-300 shrink-0">
              พิมพ์เวลาเอง:
            </span>

            {/* ช่องพิมพ์ชั่วโมง (00-23) */}
            <input
              ref={hourInputRef}
              type="text"
              inputMode="numeric"
              maxLength={5}
              placeholder="07"
              aria-label="พิมพ์ชั่วโมง (00-23)"
              value={draftHour}
              onChange={(e) => handleHourInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleConfirmCustomTime();
                }
              }}
              className="w-16 h-9 px-2.5 text-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base sm:text-sm font-bold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500"
            />

            <span className="font-extrabold text-slate-500">:</span>

            {/* ช่องพิมพ์นาที (00-59) */}
            <input
              ref={minuteInputRef}
              type="text"
              inputMode="numeric"
              maxLength={2}
              placeholder="30"
              aria-label="พิมพ์นาที (00-59)"
              value={draftMinute}
              onChange={(e) => handleMinuteInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && draftMinute === "") {
                  hourInputRef.current?.focus();
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  handleConfirmCustomTime();
                }
              }}
              className="w-16 h-9 px-2.5 text-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base sm:text-sm font-bold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500"
            />

            <span className="text-xs font-bold text-slate-600 dark:text-zinc-400">น.</span>

            {formattedCustom && (
              <span className="text-[11px] font-semibold text-pink-600 dark:text-pink-400">
                ({getThaiTimeHint(formattedCustom)})
              </span>
            )}

            {/* ปุ่มยืนยัน & ปิด */}
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                disabled={draftInvalid}
                onClick={handleConfirmCustomTime}
                className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold shadow-xs hover:from-pink-600 hover:to-rose-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer transition"
              >
                <Check className="h-3.5 w-3.5" />
                ตกลง
              </button>
              <button
                type="button"
                onClick={() => setShowCustomPanel(false)}
                aria-label="ปิดช่องพิมพ์เวลาเอง"
                className="h-9 w-9 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900 text-slate-500 hover:text-slate-700 dark:hover:text-white flex items-center justify-center cursor-pointer transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {outOfRange && (
            <p className="text-[11px] font-semibold text-rose-500">
              * กรุณาระบุชั่วโมง 00–23 และนาที 00–59
            </p>
          )}
          {!outOfRange && draftBeforeMin && (
            <p className="text-[11px] font-semibold text-rose-500">
              * เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น ({minTime?.substring(0, 5)} น.)
            </p>
          )}
          {!outOfRange && !draftBeforeMin && draftBooked && (
            <p className="text-[11px] font-semibold text-rose-500">
              * เวลา {formattedCustom} น. ทับซ้อนกับคิวที่มีคนจองแล้วในวันนี้
            </p>
          )}
        </div>
      )}
    </div>
  );
};
