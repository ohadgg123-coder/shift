/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Square, Clock, FileText, AlertCircle, Calendar } from 'lucide-react';
import { EmployeeName, ShiftRecord } from '../types';

interface ClockAreaProps {
  selectedEmployee: EmployeeName;
  activeShift: ShiftRecord | null;
  isMonthLocked: boolean;
  onPunchIn: (notes: string) => void;
  onPunchOut: (notes: string) => void;
  shifts: ShiftRecord[];
}

export default function ClockArea({
  selectedEmployee,
  activeShift,
  isMonthLocked,
  onPunchIn,
  onPunchOut,
  shifts,
}: ClockAreaProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [shiftNotes, setShiftNotes] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format date in Hebrew
  const formatHebrewDate = (date: Date) => {
    return date.toLocaleDateString('he-IL', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Format time (HH:MM:SS)
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('he-IL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const handleInClick = () => {
    onPunchIn(shiftNotes);
    setShiftNotes('');
  };

  const handleOutClick = () => {
    onPunchOut(shiftNotes);
    setShiftNotes('');
  };

  // Calculate dynamic stats
  const stats = useMemo(() => {
    const todayStr = currentTime.toISOString().split('T')[0];
    const currentMonthStr = todayStr.substring(0, 7);

    let todayHours = 0;
    let monthHours = 0;

    shifts.forEach(s => {
      if (s.employeeName === selectedEmployee) {
        if (s.date === todayStr && s.totalHours) {
          todayHours += s.totalHours;
        }
        if (s.date.startsWith(currentMonthStr) && s.totalHours) {
          monthHours += s.totalHours;
        }
      }
    });

    const formatToHHMM = (decimalHours: number) => {
      const h = Math.floor(decimalHours);
      const m = Math.round((decimalHours - h) * 60);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };

    return {
      today: formatToHHMM(todayHours),
      month: formatToHHMM(monthHours)
    };
  }, [shifts, selectedEmployee, currentTime]);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between h-full relative overflow-hidden" id="clock-area-card">
      
      {/* Upper Status Header */}
      <div className="text-center mb-6 z-10">
        <AnimatePresence mode="wait">
          {isMonthLocked ? (
            <motion.div
              key="locked"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="inline-flex items-center px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-3 border border-amber-200"
            >
              <AlertCircle className="w-3.5 h-3.5 ml-1.5 text-amber-600 animate-pulse" />
              החודש נעול לדיווח
            </motion.div>
          ) : activeShift ? (
            <motion.div
              key="active"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-100 text-emerald-600 text-xs font-bold mb-3"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-600 ml-1.5 animate-pulse"></span>
              במשמרת פעילה
            </motion.div>
          ) : (
            <motion.div
              key="inactive"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="inline-flex items-center px-3 py-1 rounded-full bg-red-100 text-red-600 text-xs font-bold mb-3"
            >
              <span className="w-2 h-2 rounded-full bg-red-600 ml-1.5"></span>
              מחוץ למשמרת
            </motion.div>
          )}
        </AnimatePresence>
        <h2 className="text-sm font-semibold tracking-widest text-slate-400 uppercase">נוכחות בזמן אמת</h2>
      </div>

      {/* Main Digital Clock Display */}
      <div className="w-full text-center mb-6 z-10">
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium text-slate-500 mb-2">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          {formatHebrewDate(currentTime)}
        </span>
        <h3 className="text-4xl md:text-5xl font-bold tracking-tight text-[#2D3436] font-mono leading-none select-none">
          {formatTime(currentTime)}
        </h3>
        {activeShift && (
          <p className="text-xs text-slate-500 mt-2 font-medium bg-slate-50 px-2.5 py-1 rounded-lg inline-block">
            זמן כניסה: <span className="font-mono font-bold text-slate-700">{activeShift.inTime}</span>
          </p>
        )}
      </div>

      {/* Shift Notes Field */}
      <div className="w-full z-10 mb-6">
        <label htmlFor="notes" className="block text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
          <FileText className="w-3.5 h-3.5 text-slate-400" />
          <span>הערות למשמרת (אופציונלי):</span>
        </label>
        <input
          type="text"
          id="notes"
          placeholder={isMonthLocked ? 'חודש זה נעול' : activeShift ? 'רשום מה ביצעת כעת...' : 'מיקום עבודה, משימות לביצוע וכו\''}
          disabled={isMonthLocked}
          value={shiftNotes}
          onChange={(e) => setShiftNotes(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-700 font-sans"
        />
      </div>

      {/* Vertical Stacking Action Buttons */}
      <div className="w-full flex flex-col gap-3 z-10">
        {/* Punch In Button */}
        <button
          disabled={!!activeShift || isMonthLocked}
          onClick={handleInClick}
          id="btn-punch-in"
          className={`w-full py-4 rounded-xl font-bold text-base transition-all duration-300 flex items-center justify-center gap-2 ${
            !!activeShift || isMonthLocked
              ? 'bg-slate-100 text-slate-300 border border-slate-200 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-100 hover:shadow-emerald-200/50 cursor-pointer active:scale-[0.98]'
          }`}
        >
          <Play className="w-4 h-4 fill-current" />
          <span>כניסה לעבודה</span>
        </button>

        {/* Punch Out Button */}
        <button
          disabled={!activeShift || isMonthLocked}
          onClick={handleOutClick}
          id="btn-punch-out"
          className={`w-full py-4 rounded-xl font-bold text-base transition-all duration-300 flex items-center justify-center gap-2 ${
            !activeShift || isMonthLocked
              ? 'bg-slate-100 text-slate-300 border border-slate-200 cursor-not-allowed'
              : 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-100 hover:shadow-red-200/50 cursor-pointer active:scale-[0.98]'
          }`}
        >
          <Square className="w-4 h-4 fill-current" />
          <span>יציאה מהעבודה</span>
        </button>
      </div>

      {/* Dynamic Statistics Board (Today vs Month) */}
      <div className="mt-8 grid grid-cols-2 gap-4 w-full z-10">
        <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100 text-right">
          <div className="text-[10px] text-slate-500 font-bold mb-1 uppercase tracking-wider">שעות היום</div>
          <div className="text-lg font-mono font-bold text-slate-800">{stats.today}</div>
        </div>
        <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100 text-right">
          <div className="text-[10px] text-slate-500 font-bold mb-1 uppercase tracking-wider">שעות החודש</div>
          <div className="text-lg font-mono font-bold text-[#2D3436]">{stats.month}</div>
        </div>
      </div>
    </div>
  );
}
