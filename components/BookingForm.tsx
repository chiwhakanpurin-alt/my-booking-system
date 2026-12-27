'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, User, Clock, FileText, ArrowLeft, Loader2, Phone, Building2, Plus, Trash2, Sparkles, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useToast, ToastContainer } from '@/components/Toast';
import { TimePicker, getThaiTimeHint, type BookedRange } from '@/components/ui/time-picker';
import { ThaiDatePicker, getLocalTodayISO } from '@/components/ui/thai-date-picker';

const MEETING_ROOMS = [
  'ห้องประชุมปลายน้ำ',
  'ห้องประชุมพรหมโลก',
  'ห้องประชุมอ้ายเขียว',
];

const QUICK_TIME_PRESETS = [
  { label: 'ครึ่งเช้า (08:30–12:00)', start: '08:30', end: '12:00' },
  { label: 'ครึ่งบ่าย (13:00–16:30)', start: '13:00', end: '16:30' },
  { label: 'เต็มวัน (08:30–16:30)', start: '08:30', end: '16:30' },
];

interface ExistingBookingItem {
  id: string;
  room_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  activity_name: string;
  status: string;
}

function formatDurationText(start: string, end: string): string {
  if (!start || !end || start >= end) return '';
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diffMins = eh * 60 + em - (sh * 60 + sm);
  if (diffMins <= 0) return '';
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hours > 0 && mins > 0) return `${hours} ชม. ${mins} นาที`;
  if (hours > 0) return `${hours} ชั่วโมง`;
  return `${mins} นาที`;
}

export default function BookingForm() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    activity_name: '',
    booked_by: '',
    department: '',
    contact_info: '',
    room_name: '',
    booking_date: '',
    start_time: '',
    end_time: '',
    details: '',
  });

  const [bookingMode, setBookingMode] = useState<'single' | 'multiple'>('single');
  const [multipleDates, setMultipleDates] = useState([{ date: '', start_time: '', end_time: '' }]);
  const [existingBookings, setExistingBookings] = useState<ExistingBookingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const { toasts, toast, dismissToast } = useToast();

  useEffect(() => {
    fetch('/api/bookings')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setExistingBookings(json.data);
        }
      })
      .catch(() => { });
  }, []);

  const getBookedRangesForDate = useCallback(
    (roomName: string, dateStr: string): BookedRange[] => {
      if (!roomName || !dateStr) return [];
      return existingBookings
        .filter(
          (b) =>
            b.room_name === roomName &&
            b.booking_date === dateStr &&
            b.status !== 'ยกเลิก' &&
            b.status !== 'cancelled'
        )
        .map((b) => ({
          start: b.start_time.substring(0, 5),
          end: b.end_time.substring(0, 5),
          activity: b.activity_name,
        }));
    },
    [existingBookings]
  );

  const bookedDatesForSelectedRoom = React.useMemo(() => {
    if (!formData.room_name) return [];
    return Array.from(
      new Set(
        existingBookings
          .filter(
            (b) =>
              b.room_name === formData.room_name &&
              b.status !== 'ยกเลิก' &&
              b.status !== 'cancelled'
          )
          .map((b) => b.booking_date)
      )
    );
  }, [existingBookings, formData.room_name]);

  const isRangeOverlapping = (start: string, end: string, ranges: BookedRange[]) =>
    ranges.some((b) => start < b.end && end > b.start);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Front-end validations
    if (!formData.activity_name.trim()) {
      toast.error('กรุณากรอกชื่อกิจกรรม');
      return;
    }
    if (!formData.booked_by.trim()) {
      toast.error('กรุณากรอกชื่อผู้จอง');
      return;
    }
    if (!formData.contact_info.trim()) {
      toast.error('กรุณากรอกเบอร์ติดต่อ');
      return;
    }
    if (!formData.room_name) {
      toast.error('กรุณาเลือกห้องประชุม');
      return;
    }
    if (bookingMode === 'single') {
      if (!formData.booking_date) {
        toast.error('กรุณาเลือกวันที่ต้องการจอง');
        return;
      }
      if (!formData.start_time || !formData.end_time) {
        toast.error('กรุณาระบุช่วงเวลาให้ครบถ้วน');
        return;
      }
      if (formData.start_time >= formData.end_time) {
        toast.error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
        return;
      }
    } else {
      if (multipleDates.length === 0) {
        toast.error('กรุณาเพิ่มวันที่ต้องการจองอย่างน้อย 1 วัน');
        return;
      }
      for (let i = 0; i < multipleDates.length; i++) {
        const d = multipleDates[i];
        if (!d.date || !d.start_time || !d.end_time) {
          toast.error(`กรุณากรอกข้อมูลวันที่ ${i + 1} ให้ครบถ้วน`);
          return;
        }
        if (d.start_time >= d.end_time) {
          toast.error(`เวลาสิ้นสุดของวันที่ ${i + 1} ต้องมากกว่าเวลาเริ่มต้น`);
          return;
        }
      }
    }

    const subscribeToPush = async () => {
      // 1. Check cached subscription from initial permission prompt first
      try {
        const cached = localStorage.getItem('cached_push_subscription');
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        // ignore cache error
      }

      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
      try {
        const permission =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (permission !== 'granted') return null;
        const registration = await navigator.serviceWorker.ready;
        const publicVapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!publicVapidKey) return null;

        const padding = '='.repeat((4 - publicVapidKey.length % 4) % 4);
        const base64 = (publicVapidKey + padding).replace(/\-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
          outputArray[i] = rawData.charCodeAt(i);
        }

        const existingSub = await registration.pushManager.getSubscription();
        if (existingSub) {
          localStorage.setItem('cached_push_subscription', JSON.stringify(existingSub));
          return existingSub;
        }

        const newSub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: outputArray
        });
        localStorage.setItem('cached_push_subscription', JSON.stringify(newSub));
        return newSub;
      } catch (err) {
        console.error('Push sub error:', err);
        return null;
      }
    };

    try {
      setLoading(true);
      const pushSubscription = await subscribeToPush();

      let successCount = 0;
      const createdIds: string[] = [];

      if (bookingMode === 'single') {
        const payload = {
          ...formData,
          pushSubscription
        };

        const response = await fetch('/api/bookings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const data = await response.json();

        if (response.ok && data.success) {
          successCount++;
          if (data.data?.id) createdIds.push(data.data.id);
        } else {
          toast.error('บันทึกไม่สำเร็จ', data.message || 'กรุณาลองใหม่อีกครั้ง');
          setLoading(false);
          return;
        }
      } else {
        for (const d of multipleDates) {
          const payload = {
            ...formData,
            booking_date: d.date,
            start_time: d.start_time,
            end_time: d.end_time,
            pushSubscription
          };
          const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });
          const data = await response.json();
          if (response.ok && data.success) {
            successCount++;
            if (data.data?.id) createdIds.push(data.data.id);
          } else {
            toast.error(`บันทึกวันที่ ${d.date} ไม่สำเร็จ`, data.message || 'กรุณาลองใหม่อีกครั้ง');
            if (successCount === 0) {
              setLoading(false);
              return;
            }
          }
        }
      }

      if (successCount > 0) {
        // Store booking ID in localStorage & sessionStorage to show notifications to this user device even after closing browser
        try {
          const pendingSession = JSON.parse(sessionStorage.getItem('pending_bookings') || '[]');
          const pendingLocal = JSON.parse(localStorage.getItem('pending_bookings') || '[]');
          for (const id of createdIds) {
            if (!pendingSession.includes(id)) pendingSession.push(id);
            if (!pendingLocal.includes(id)) pendingLocal.push(id);
          }
          sessionStorage.setItem('pending_bookings', JSON.stringify(pendingSession));
          localStorage.setItem('pending_bookings', JSON.stringify(pendingLocal));
        } catch (e) {
          console.error('Failed to save to storage', e);
        }

        toast.success('ส่งคำขอจองสำเร็จ! 🎉', 'ระบบรออนุมัติจากผู้ดูแล กำลังพากลับหน้าหลัก...', 3000);
        // Reset form
        setFormData({
          activity_name: '',
          booked_by: '',
          department: '',
          contact_info: '',
          room_name: '',
          booking_date: '',
          start_time: '',
          end_time: '',
          details: '',
        });
        setMultipleDates([{ date: '', start_time: '', end_time: '' }]);
        // Redirect home after 2.5 seconds
        setTimeout(() => {
          router.push('/');
          router.refresh();
        }, 2500);
      }
    } catch (error) {
      console.error('Submit booking error:', error);
      toast.error('เกิดข้อผิดพลาด', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* 3D Full Screen Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-md animate-fade-in">
          <div className="cube-wrapper mb-10">
            <div className="cube">
              <div className="front"></div>
              <div className="back"></div>
              <div className="right"></div>
              <div className="left"></div>
              <div className="top"></div>
              <div className="bottom"></div>
            </div>
          </div>
          <h3 className="text-xl font-black text-white tracking-widest drop-shadow-md">
            กำลังส่งข้อมูล...
          </h3>
          <p className="text-slate-200/80 mt-2 text-sm font-medium">กรุณารอสักครู่ ระบบกำลังจัดเตรียมการจองให้คุณ</p>
        </div>
      )}

      {/* Floating Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Back button */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 mb-6 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white transition"
      >
        <ArrowLeft className="h-4 w-4" />
        กลับหน้าหลัก
      </Link>

      <div className="rounded-3xl glass-panel shadow-xl border border-slate-200/50 dark:border-zinc-800/40 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-pink-400 to-rose-500 text-white shadow-md shadow-pink-500/15">
            <CalendarDays className="h-5.5 w-5.5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              จองห้องประชุม
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
              กรุณากรอกข้อมูลการจองให้ครบถ้วน คำขอนี้จะได้รับการตรวจสอบและอนุมัติโดย Admin
            </p>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Activity Name */}
          <div className="space-y-1.5">
            <label htmlFor="activity_name" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
              ชื่อกิจกรรม / หัวข้อประชุม <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="activity_name"
                name="activity_name"
                type="text"
                required
                value={formData.activity_name}
                onChange={handleChange}
                placeholder="เช่น ประชุมสรุปโปรเจกต์ประจำสัปดาห์"
                className="w-full px-4 py-3 pl-11 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 transition-all text-base sm:text-sm"
              />
              <FileText className="absolute left-4 top-3.5 h-4.5 w-4.5 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>

          {/* Booked By */}
          <div className="space-y-1.5">
            <label htmlFor="booked_by" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
              ชื่อผู้จอง <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="booked_by"
                name="booked_by"
                type="text"
                required
                value={formData.booked_by}
                onChange={handleChange}
                placeholder="เช่น สมชาย ใจดี"
                className="w-full px-4 py-3 pl-11 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 transition-all text-base sm:text-sm"
              />
              <User className="absolute left-4 top-3.5 h-4.5 w-4.5 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>

          {/* Department / Learning Area (Optional) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="department" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
                กลุ่มสาระ / ฝ่ายงาน
              </label>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-medium">(ไม่บังคับ)</span>
            </div>
            <div className="relative">
              <input
                id="department"
                name="department"
                type="text"
                value={formData.department}
                onChange={handleChange}
                placeholder="เช่น กลุ่มสาระฯ วิทยาศาสตร์และเทคโนโลยี, งานวิชาการ"
                className="w-full px-4 py-3 pl-11 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 transition-all text-base sm:text-sm"
              />
              <Building2 className="absolute left-4 top-3.5 h-4.5 w-4.5 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>

          {/* Contact Info */}
          <div className="space-y-1.5">
            <label htmlFor="contact_info" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
              เบอร์ติดต่อ <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="contact_info"
                name="contact_info"
                type="text"
                required
                value={formData.contact_info}
                onChange={handleChange}
                placeholder="เช่น 089-xxxxxxx"
                className="w-full px-4 py-3 pl-11 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 transition-all text-base sm:text-sm"
              />
              <Phone className="absolute left-4 top-3.5 h-4.5 w-4.5 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>

          {/* Meeting Room */}
          <div className="space-y-1.5">
            <label htmlFor="room_name" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
              ห้องประชุมที่ต้องการจอง <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                id="room_name"
                name="room_name"
                required
                value={formData.room_name}
                onChange={handleChange}
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 transition-all text-base sm:text-sm appearance-none cursor-pointer"
              >
                <option value="" disabled className="dark:bg-zinc-900">-- กรุณาเลือกห้องประชุม --</option>
                {MEETING_ROOMS.map((room, idx) => (
                  <option key={idx} value={room} className="dark:bg-zinc-900 text-slate-900 dark:text-white">
                    {room}
                  </option>
                ))}
              </select>
              <div className="absolute right-4 top-4.5 pointer-events-none border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-500 dark:border-t-zinc-400 w-0 h-0"></div>
            </div>
          </div>

          {/* Booking Mode Selection */}
          <div className="space-y-3 pb-2 border-t border-slate-200/50 dark:border-zinc-800/50 pt-4 mt-2">
            <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
              รูปแบบการจอง <span className="text-rose-500">*</span>
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer bg-white/40 dark:bg-zinc-900/30 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 hover:border-pink-300 dark:hover:border-pink-700/50 transition">
                <input
                  type="radio"
                  name="bookingMode"
                  value="single"
                  checked={bookingMode === 'single'}
                  onChange={() => setBookingMode('single')}
                  className="text-pink-500 focus:ring-pink-500 h-4 w-4 cursor-pointer"
                />
                <span className="text-sm text-slate-700 dark:text-zinc-300 font-bold">จอง 1 วัน</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer bg-white/40 dark:bg-zinc-900/30 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 hover:border-pink-300 dark:hover:border-pink-700/50 transition">
                <input
                  type="radio"
                  name="bookingMode"
                  value="multiple"
                  checked={bookingMode === 'multiple'}
                  onChange={() => setBookingMode('multiple')}
                  className="text-pink-500 focus:ring-pink-500 h-4 w-4 cursor-pointer"
                />
                <span className="text-sm text-slate-700 dark:text-zinc-300 font-bold">จองมากกว่า1วัน</span>
              </label>
            </div>
          </div>

          {bookingMode === 'single' ? (
            <>
              {/* Booking Date */}
              <div className="space-y-1.5">
                <label htmlFor="booking_date" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
                  เลือกวันที่จอง <span className="text-rose-500">*</span>
                </label>
                <ThaiDatePicker
                  id="booking_date"
                  name="booking_date"
                  required={bookingMode === 'single'}
                  min={getLocalTodayISO()}
                  bookedDates={bookedDatesForSelectedRoom}
                  value={formData.booking_date}
                  onChange={(val) => setFormData((prev) => ({ ...prev, booking_date: val }))}
                />
              </div>

              {/* Time Picker Rows (ตารางปุ่มเวลา + ปุ่มลัดช่วงเวลา) */}
              {(() => {
                const dayBookedRanges = getBookedRangesForDate(formData.room_name, formData.booking_date);
                const durationLabel = formatDurationText(formData.start_time, formData.end_time);

                return (
                  <div className="space-y-4">
                    {/* แสดงคิวที่มีคนจองแล้วในวันและห้องที่เลือก */}
                    {dayBookedRanges.length > 0 && (
                      <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                          คิวที่ถูกจองแล้วในวันที่เลือก ({formData.room_name}):
                        </p>
                        <ul className="list-disc list-inside pl-1 space-y-0.5 text-[11px]">
                          {dayBookedRanges.map((b, i) => (
                            <li key={i}>
                              <span className="font-bold">{b.start} – {b.end} น.</span>
                              {b.activity ? ` (${b.activity})` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* ปุ่มลัดเลือกช่วงเวลาด่วน 1 คลิก */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 flex items-center gap-1 mr-1">
                        <Sparkles className="h-3.5 w-3.5 text-pink-500" />
                        เลือกด่วน:
                      </span>
                      {QUICK_TIME_PRESETS.map((preset) => {
                        const conflict = isRangeOverlapping(preset.start, preset.end, dayBookedRanges);
                        const active =
                          formData.start_time === preset.start && formData.end_time === preset.end;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={conflict}
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                start_time: preset.start,
                                end_time: preset.end,
                              }))
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${active
                              ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white border-pink-500 shadow-sm cursor-pointer'
                              : conflict
                                ? 'bg-slate-100 dark:bg-zinc-900/40 text-slate-400 dark:text-zinc-600 border-slate-200 dark:border-zinc-800 line-through cursor-not-allowed'
                                : 'bg-white/70 dark:bg-zinc-900/50 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-300 cursor-pointer'
                              }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Start Time */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="start_time" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                          <Clock className="h-4 w-4 text-pink-500" />
                          เวลาเริ่มต้น <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-xs font-semibold text-pink-600 dark:text-pink-400">
                          {formData.start_time
                            ? `${formData.start_time} น. (${getThaiTimeHint(formData.start_time)})`
                            : 'เลื่อนแตะเวลาด้านล่าง'}
                        </span>
                      </div>
                      <TimePicker
                        mode="start"
                        bookedRanges={dayBookedRanges}
                        value={formData.start_time}
                        onChange={(val) =>
                          setFormData((prev) => {
                            const resetEnd =
                              prev.end_time &&
                              (val >= prev.end_time ||
                                isRangeOverlapping(val, prev.end_time, dayBookedRanges));
                            return {
                              ...prev,
                              start_time: val,
                              end_time: resetEnd ? '' : prev.end_time,
                            };
                          })
                        }
                      />
                    </div>

                    {/* End Time */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="end_time" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                          <Clock className="h-4 w-4 text-pink-500" />
                          เวลาสิ้นสุด <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-xs font-semibold text-pink-600 dark:text-pink-400">
                          {formData.end_time
                            ? `${formData.end_time} น. (${getThaiTimeHint(formData.end_time)})`
                            : 'เลื่อนแตะเวลาด้านล่าง'}
                        </span>
                      </div>
                      <TimePicker
                        mode="end"
                        minTime={formData.start_time}
                        bookedRanges={dayBookedRanges}
                        value={formData.end_time}
                        onChange={(val) => setFormData((prev) => ({ ...prev, end_time: val }))}
                      />
                    </div>

                    {/* แถบสรุปช่วงเวลาที่เลือกชัดเจน */}
                    {formData.start_time && formData.end_time && durationLabel && (
                      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                        <span> ช่วงเวลาที่จอง: {formData.start_time} – {formData.end_time} น.</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-[11px]">
                          รวม {durationLabel}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="space-y-4 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/30">
              <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
                รายการวันที่ต้องการจอง <span className="text-rose-500">*</span>
              </label>
              {multipleDates.map((item, index) => {
                const itemBookedRanges = getBookedRangesForDate(formData.room_name, item.date);
                const itemDuration = formatDurationText(item.start_time, item.end_time);

                return (
                  <div key={index} className="p-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 space-y-3 relative">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">วันที่ {index + 1}</label>
                      {multipleDates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const newDates = multipleDates.filter((_, i) => i !== index);
                            setMultipleDates(newDates);
                          }}
                          className="h-8 px-2.5 bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400 rounded-lg border border-rose-100 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> ลบวันนี้
                        </button>
                      )}
                    </div>

                    {/* วันที่ */}
                    <ThaiDatePicker
                      required={bookingMode === 'multiple'}
                      min={getLocalTodayISO()}
                      bookedDates={bookedDatesForSelectedRoom}
                      value={item.date}
                      className="px-3 py-2.5 rounded-xl bg-white dark:bg-zinc-900"
                      onChange={(val) => {
                        const newDates = [...multipleDates];
                        newDates[index].date = val;
                        setMultipleDates(newDates);
                      }}
                    />

                    {/* แสดงคิวที่มีคนจองแล้วในวันนี้ */}
                    {itemBookedRanges.length > 0 && (
                      <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
                        <p className="font-bold">คิวที่จองแล้วในวันนี้:</p>
                        {itemBookedRanges.map((b, i) => (
                          <p key={i}>• {b.start} – {b.end} น. {b.activity ? `(${b.activity})` : ''}</p>
                        ))}
                      </div>
                    )}

                    {/* ปุ่มลัดช่วงเวลา */}
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_TIME_PRESETS.map((preset) => {
                        const conflict = isRangeOverlapping(preset.start, preset.end, itemBookedRanges);
                        const active = item.start_time === preset.start && item.end_time === preset.end;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={conflict}
                            onClick={() => {
                              const newDates = [...multipleDates];
                              newDates[index] = {
                                ...newDates[index],
                                start_time: preset.start,
                                end_time: preset.end,
                              };
                              setMultipleDates(newDates);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${active
                              ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white border-pink-500 cursor-pointer'
                              : conflict
                                ? 'bg-slate-100 dark:bg-zinc-900/40 text-slate-400 border-slate-200 dark:border-zinc-800 line-through cursor-not-allowed'
                                : 'bg-pink-50/70 dark:bg-pink-950/20 text-pink-700 dark:text-pink-300 border-pink-200/80 dark:border-pink-900/50 hover:bg-pink-100 cursor-pointer'
                              }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* เวลาเริ่มต้น */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-slate-600 dark:text-zinc-400 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-pink-500" /> เวลาเริ่มต้น
                        </label>
                        <span className="text-[11px] font-semibold text-pink-600 dark:text-pink-400">
                          {item.start_time ? `${item.start_time} น. (${getThaiTimeHint(item.start_time)})` : 'เลื่อนแตะเวลา'}
                        </span>
                      </div>
                      <TimePicker
                        mode="start"
                        bookedRanges={itemBookedRanges}
                        value={item.start_time}
                        onChange={(val) => {
                          const newDates = [...multipleDates];
                          const prevEnd = newDates[index].end_time;
                          const resetEnd =
                            prevEnd &&
                            (val >= prevEnd || isRangeOverlapping(val, prevEnd, itemBookedRanges));
                          newDates[index] = {
                            ...newDates[index],
                            start_time: val,
                            end_time: resetEnd ? '' : prevEnd,
                          };
                          setMultipleDates(newDates);
                        }}
                      />
                    </div>

                    {/* เวลาสิ้นสุด */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-slate-600 dark:text-zinc-400 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-pink-500" /> เวลาสิ้นสุด
                        </label>
                        <span className="text-[11px] font-semibold text-pink-600 dark:text-pink-400">
                          {item.end_time ? `${item.end_time} น. (${getThaiTimeHint(item.end_time)})` : 'เลื่อนแตะเวลา'}
                        </span>
                      </div>
                      <TimePicker
                        mode="end"
                        minTime={item.start_time}
                        bookedRanges={itemBookedRanges}
                        value={item.end_time}
                        onChange={(val) => {
                          const newDates = [...multipleDates];
                          newDates[index] = { ...newDates[index], end_time: val };
                          setMultipleDates(newDates);
                        }}
                      />
                    </div>

                    {item.start_time && item.end_time && itemDuration && (
                      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                        <span> {item.start_time} – {item.end_time} น.</span>
                        <span>รวม {itemDuration}</span>
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setMultipleDates([...multipleDates, { date: '', start_time: '', end_time: '' }])}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800/50 px-4 py-2.5 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> เพิ่มวันจอง
                </button>
              </div>
            </div>
          )}

          {/* Details / Optional description */}
          <div className="space-y-1.5">
            <label htmlFor="details" className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300 font-medium">
              รายละเอียดการประชุมเพิ่มเติม (ถ้ามี)
            </label>
            <textarea
              id="details"
              name="details"
              rows={3}
              value={formData.details}
              onChange={handleChange}
              placeholder="ระบุสิ่งที่ต้องการเตรียมเพิ่มเติม เช่น โทรทัศน์โปรเจคเตอร์, อาหารว่าง หรือรูปแบบการจัดห้อง"
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/30 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 transition-all text-base sm:text-sm resize-y"
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-600 text-white font-bold hover:from-pink-600 hover:to-rose-700 focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 hover:scale-[1.01] active:scale-[0.99] transition-all shadow-md shadow-pink-500/10 cursor-pointer disabled:opacity-75 disabled:pointer-events-none"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                กำลังส่งข้อมูลการจอง...
              </>
            ) : (
              'ส่งคำขอจองห้องประชุม'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
