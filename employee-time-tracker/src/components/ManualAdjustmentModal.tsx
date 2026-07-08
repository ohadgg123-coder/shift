/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Calendar, Clock, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import { EmployeeName, ShiftCategory, ShiftRecord, AdjustmentRequest } from '../types';
import { checkOverlap } from '../dbService';

interface ManualAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedEmployee: EmployeeName;
  onSubmit: (date: string, inTime: string, outTime: string, notes: string, category: ShiftCategory) => void;
  shifts: ShiftRecord[];
  requests: AdjustmentRequest[];
}

export default function ManualAdjustmentModal({
  isOpen,
  onClose,
  selectedEmployee,
  onSubmit,
  shifts,
  requests,
}: ManualAdjustmentModalProps) {
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [inTime, setInTime] = useState('08:00');
  const [outTime, setOutTime] = useState('17:00');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<ShiftCategory>('עבודה');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!date) {
      setError('נא לבחור תאריך');
      return;
    }
    if (!inTime || !outTime) {
      setError('נא להזין שעות כניסה ויציאה תקינות');
      return;
    }

    // Basic time verification
    const [inH, inM] = inTime.split(':').map(Number);
    const [outH, outM] = outTime.split(':').map(Number);
    const inTotalMin = inH * 60 + inM;
    const outTotalMin = outH * 60 + outM;

    if (inTotalMin === outTotalMin) {
      setError('שעת כניסה ושעת יציאה לא יכולות להיות זהות');
      return;
    }

    // Run overlap check
    const overlapResult = checkOverlap(selectedEmployee, date, inTime, outTime, shifts, requests);
    if (overlapResult.overlap) {
      setError(`שים לב: דיווח כפול! ${overlapResult.reason}`);
      return;
    }

    onSubmit(date, inTime, outTime, notes, category);
    setSubmitted(true);
    
    // Auto-close after short success feedback
    setTimeout(() => {
      setSubmitted(false);
      setNotes('');
      onClose();
    }, 1500);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" id="manual-adjust-modal">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 flex flex-col"
        >
          {/* Header */}
          <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800 text-lg">דיווח ידני על משמרת</h3>
              <p className="text-xs text-slate-400 mt-0.5">עבור {selectedEmployee}</p>
            </div>
            <button 
              onClick={onClose}
              id="btn-close-adjustment-modal"
              className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          {submitted ? (
            <div className="p-8 text-center flex flex-col items-center justify-center min-h-[300px]" id="success-submitted-feedback">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mb-4"
              >
                <CheckCircle2 className="w-8 h-8" />
              </motion.div>
              <h4 className="text-lg font-bold text-slate-800">הבקשה נשלחה בהצלחה!</h4>
              <p className="text-xs text-slate-400 mt-2">הבקשה הועברה לאישור המנהל ותופיע בקרוב בדוח השעות.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex items-center gap-2" id="form-error-badge">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* Date selection */}
              <div>
                <label htmlFor="adjust-date" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>תאריך המשמרת:</span>
                </label>
                <input
                  type="date"
                  id="adjust-date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-slate-700"
                  required
                />
              </div>

              {/* Hours Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="adjust-in" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-500" />
                    <span>שעת כניסה:</span>
                  </label>
                  <input
                    type="time"
                    id="adjust-in"
                    value={inTime}
                    onChange={(e) => setInTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-slate-700 font-mono text-center"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="adjust-out" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-rose-500" />
                    <span>שעת יציאה:</span>
                  </label>
                  <input
                    type="time"
                    id="adjust-out"
                    value={outTime}
                    onChange={(e) => setOutTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-slate-700 font-mono text-center"
                    required
                  />
                </div>
              </div>

              {/* Category / Type of report */}
              <div>
                <label htmlFor="adjust-category" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <span className="text-indigo-500 font-bold">★</span>
                  <span>סוג דיווח / קטגוריה:</span>
                </label>
                <select
                  id="adjust-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ShiftCategory)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-slate-700 font-bold cursor-pointer"
                >
                  <option value="עבודה">עבודה רגילה</option>
                  <option value="חופש">חופש</option>
                  <option value="מחלה">מחלה</option>
                  <option value="מילואים">מילואים</option>
                  <option value="חג">חג</option>
                </select>
              </div>

              {/* Notes / Explanation */}
              <div>
                <label htmlFor="adjust-notes" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>סיבה / פירוט הבקשה:</span>
                </label>
                <textarea
                  id="adjust-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="לדוגמה: שכחתי להחתים, הגעתי ישירות לפגישת שטח, חופש וכד'"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-slate-700 min-h-[80px]"
                  required
                />
              </div>

              {/* Actions */}
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  id="btn-cancel-adjustment"
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  id="btn-submit-adjustment"
                  className="px-5 py-2 text-xs font-bold bg-sky-500 hover:bg-sky-600 text-white rounded-xl shadow-md shadow-sky-100 transition-all cursor-pointer"
                >
                  שלח בקשת עדכון
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
