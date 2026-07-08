/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar, 
  Clock, 
  Lock, 
  PlusCircle, 
  CheckCircle, 
  AlertCircle,
  FileSpreadsheet,
  Edit2,
  X,
  Trash2
} from 'lucide-react';
import { EmployeeName, ShiftRecord, MonthLockState, AdjustmentRequest, ShiftCategory } from '../types';
import { apiExportEmployeeExcel, checkOverlap } from '../dbService';

export interface UnifiedRecord {
  id: string;
  date: string;
  inTime: string;
  outTime: string | null;
  totalHours: number | null;
  category?: ShiftCategory;
  status: 'Normal' | 'Manual' | 'Auto-Fixed' | 'PendingAdd' | 'PendingEdit';
  notes?: string;
  originalShift?: ShiftRecord;
}

interface ShiftHistoryProps {
  selectedEmployee: EmployeeName;
  shifts: ShiftRecord[];
  locks: MonthLockState[];
  requests: AdjustmentRequest[];
  onLockMonth: (month: string) => void;
  onRequestManualAdjustment: () => void;
  onAddOrEditShift: (shift: ShiftRecord) => void;
  onRequestEditShift: (
    originalShift: ShiftRecord,
    date: string,
    inTime: string,
    outTime: string,
    notes: string,
    category: ShiftCategory
  ) => void;
  onDeleteShift: (shiftId: string) => void;
}

export default function ShiftHistory({
  selectedEmployee,
  shifts,
  locks,
  requests,
  onLockMonth,
  onRequestManualAdjustment,
  onAddOrEditShift,
  onRequestEditShift,
  onDeleteShift,
}: ShiftHistoryProps) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`; // YYYY-MM
  });

  // State for employee editing a shift
  const [editingShift, setEditingShift] = useState<ShiftRecord | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editInTime, setEditInTime] = useState('');
  const [editOutTime, setEditOutTime] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCategory, setEditCategory] = useState<ShiftCategory>('עבודה');
  const [editError, setEditError] = useState('');

  // State for confirming deletion of a shift
  const [shiftIdToDelete, setShiftIdToDelete] = useState<string | null>(null);

  // Unique list of months present in shifts to allow historic filtering, + current month
  const availableMonths = React.useMemo(() => {
    const current = (() => {
      const d = new Date();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return `${d.getFullYear()}-${mm}`;
    })();
    const months = new Set<string>([current]);
    shifts.forEach(s => {
      if (s.date && s.date.length >= 7) {
        months.add(s.date.substring(0, 7));
      }
    });
    return Array.from(months).sort().reverse();
  }, [shifts]);

  // Helper to calculate hours for pending records
  const calculateHours = (inTime: string, outTime: string | null): number => {
    if (!outTime) return 0;
    const [inH, inM] = inTime.split(':').map(Number);
    const [outH, outM] = outTime.split(':').map(Number);
    let inMin = inH * 60 + inM;
    let outMin = outH * 60 + outM;
    if (outMin < inMin) outMin += 24 * 60; // Overnight
    return parseFloat(((outMin - inMin) / 60).toFixed(2));
  };

  // Filter shifts belonging to the selected employee and selected month
  const filteredShifts = React.useMemo(() => {
    return shifts
      .filter(s => s.employeeName === selectedEmployee && s.date.startsWith(selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date)); // Sort newest first
  }, [shifts, selectedEmployee, selectedMonth]);

  // Build a unified list of real shifts and pending requests
  const unifiedRecords = React.useMemo(() => {
    const employeeShifts = shifts.filter(
      s => s.employeeName === selectedEmployee && s.date.startsWith(selectedMonth)
    );

    const pendingRequests = requests.filter(
      r => r.employeeName === selectedEmployee && r.date.startsWith(selectedMonth) && r.status === 'pending'
    );

    const pendingEditShiftIds = new Set(
      pendingRequests.filter(r => r.shiftId).map(r => r.shiftId)
    );

    const list: UnifiedRecord[] = [];

    // Add actual shifts
    employeeShifts.forEach(s => {
      if (pendingEditShiftIds.has(s.id)) {
        const req = pendingRequests.find(r => r.shiftId === s.id);
        if (req) {
          list.push({
            id: `pending_edit_${s.id}`,
            date: req.date,
            inTime: req.inTime,
            outTime: req.outTime,
            totalHours: calculateHours(req.inTime, req.outTime),
            category: req.category || s.category,
            status: 'PendingEdit',
            notes: req.notes,
            originalShift: s
          });
        } else {
          list.push({
            id: s.id,
            date: s.date,
            inTime: s.inTime,
            outTime: s.outTime,
            totalHours: s.totalHours,
            category: s.category,
            status: s.status as any || 'Normal',
            notes: s.notes
          });
        }
      } else {
        list.push({
          id: s.id,
          date: s.date,
          inTime: s.inTime,
          outTime: s.outTime,
          totalHours: s.totalHours,
          category: s.category,
          status: s.status as any || 'Normal',
          notes: s.notes
        });
      }
    });

    // Add pending additions
    pendingRequests.forEach(r => {
      if (!r.shiftId) {
        list.push({
          id: `pending_add_${r.id}`,
          date: r.date,
          inTime: r.inTime,
          outTime: r.outTime,
          totalHours: calculateHours(r.inTime, r.outTime),
          category: r.category || 'עבודה',
          status: 'PendingAdd',
          notes: r.notes
        });
      }
    });

    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [shifts, requests, selectedEmployee, selectedMonth]);

  // Calculate statistics
  const stats = React.useMemo(() => {
    let totalHours = 0;
    let completedCount = 0;
    let activeCount = 0;
    let autoFixedCount = 0;

    filteredShifts.forEach(s => {
      if (s.outTime === null) {
        activeCount++;
      } else {
        completedCount++;
        totalHours += s.totalHours || 0;
      }
      if (s.status === 'Auto-Fixed') {
        autoFixedCount++;
      }
    });

    return {
      totalHours: parseFloat(totalHours.toFixed(2)),
      completedCount,
      activeCount,
      autoFixedCount,
      totalCount: filteredShifts.length
    };
  }, [filteredShifts]);

  // Hebrew Translation for Month
  const translateMonth = (monthStr: string) => {
    const [year, m] = monthStr.split('-');
    const date = new Date(Number(year), Number(m) - 1, 1);
    return date.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
  };

  const isSelectedMonthLocked = React.useMemo(() => {
    return locks.some(
      l => l.employeeName === selectedEmployee && l.month === selectedMonth && l.locked
    );
  }, [locks, selectedEmployee, selectedMonth]);

  const handleStartEdit = (record: UnifiedRecord) => {
    const shift: ShiftRecord = {
      id: record.id,
      employeeName: selectedEmployee,
      date: record.date,
      inTime: record.inTime,
      outTime: record.outTime,
      totalHours: record.totalHours,
      category: record.category || 'עבודה',
      status: record.status as any,
      notes: record.notes
    };
    setEditingShift(shift);
    setEditDate(shift.date);
    setEditInTime(shift.inTime);
    setEditOutTime(shift.outTime || '17:00');
    setEditNotes(shift.notes || '');
    setEditCategory(shift.category || 'עבודה');
    setEditError('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');

    if (!editingShift) return;

    const [inH, inM] = editInTime.split(':').map(Number);
    const [outH, outM] = editOutTime.split(':').map(Number);
    let inMin = inH * 60 + inM;
    let outMin = outH * 60 + outM;
    if (outMin < inMin) outMin += 24 * 60; // Overnight
    const totalHours = parseFloat(((outMin - inMin) / 60).toFixed(2));

    // Overlap check
    const overlapResult = checkOverlap(
      selectedEmployee,
      editDate,
      editInTime,
      editOutTime,
      shifts,
      requests,
      editingShift.id
    );

    if (overlapResult.overlap) {
      setEditError(`דיווח חופף: ${overlapResult.reason}`);
      return;
    }

    // Submit request instead of direct shift update!
    onRequestEditShift(
      editingShift,
      editDate,
      editInTime,
      editOutTime,
      editNotes,
      editCategory
    );

    setEditingShift(null);
  };

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col h-full" id="shift-history-card">
      {/* Header and Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
        <div>
          <h3 className="text-lg font-bold text-[#2D3436] flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600 animate-pulse" />
            <span>דוח שעות ופעילות חודשית</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">צפייה ודיווח עבור {selectedEmployee}</p>
        </div>
        
        <div className="flex items-center gap-2">
          <label htmlFor="month-select" className="text-xs font-semibold text-slate-500 whitespace-nowrap">חודש:</label>
          <select
            id="month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-[#2D3436] cursor-pointer transition-all"
          >
            {availableMonths.map(m => (
              <option key={m} value={m}>
                {translateMonth(m)}
              </option>
            ))}
          </select>

          <button
            onClick={() => apiExportEmployeeExcel(selectedEmployee, shifts, selectedMonth)}
            id="btn-export-employee-excel"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 border border-emerald-200 rounded-lg text-xs font-bold transition-all duration-300 cursor-pointer"
            title="הדפסת דוח שעות חודשי לקובץ אקסל"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>הדפסת דוח אקסל</span>
          </button>

          <button
            onClick={onRequestManualAdjustment}
            disabled={isSelectedMonthLocked}
            id="btn-add-manual-shift"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 cursor-pointer ${
              isSelectedMonthLocked
                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60'
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>דיווח ידני</span>
          </button>
        </div>
      </div>

      {/* Stats Board (Bento Style) - Refined to match High Density theme specs */}
      <div className="grid grid-cols-3 gap-3 mb-6" id="stats-bento">
        {/* Total Hours */}
        <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400">סה"כ שעות</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl md:text-2xl font-extrabold text-[#2D3436] font-mono tracking-tight">{stats.totalHours}</span>
            <span className="text-[10px] text-slate-400 font-bold">שעות</span>
          </div>
        </div>

        {/* Total Shifts */}
        <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400">משמרות החודש</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl md:text-2xl font-extrabold text-[#2D3436] font-mono tracking-tight">{stats.completedCount}</span>
            <span className="text-[10px] text-slate-400 font-bold">פעולות</span>
          </div>
        </div>

        {/* Auto Fixed / Safety Alerts */}
        <div className={`border rounded-xl p-4 flex flex-col justify-between transition-colors ${
          stats.autoFixedCount > 0 
            ? 'bg-amber-50/50 border-amber-100 text-amber-800' 
            : 'bg-slate-50/80 border-slate-100'
        }`}>
          <span className="text-xs font-semibold text-slate-400">השלמות אוטומטיות</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className={`text-xl md:text-2xl font-extrabold font-mono tracking-tight ${
              stats.autoFixedCount > 0 ? 'text-amber-600' : 'text-slate-800'
            }`}>{stats.autoFixedCount}</span>
            <span className="text-[10px] text-slate-400 font-bold">מקרים</span>
          </div>
        </div>
      </div>

      {/* Shift Table List */}
      <div className="flex-1 overflow-y-auto max-h-[320px] mb-6 pr-1" id="shifts-list-container">
        {unifiedRecords.length === 0 ? (
          <div className="text-center py-12 text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50/30">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium">לא נמצאו משמרות מתועדות לחודש זה.</p>
            <p className="text-xs text-slate-400 mt-1">השתמש בכפתור "דיווח ידני" להוספה.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {unifiedRecords.map((s) => {
              const parts = s.date.split('-');
              let dayOfWeek = '';
              let dayOfMonth = 0;
              if (parts.length === 3) {
                const dObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
                dayOfWeek = dObj.toLocaleDateString('he-IL', { weekday: 'short' });
                dayOfMonth = dObj.getDate();
              }
              
              const isPending = s.status === 'PendingAdd' || s.status === 'PendingEdit';
              
              return (
                <div 
                  key={s.id} 
                  className={`p-3.5 rounded-xl border transition-all duration-200 flex items-center justify-between ${
                    s.outTime === null 
                      ? 'bg-indigo-50/40 border-indigo-100 shadow-xs'
                      : isPending
                      ? 'bg-amber-50/20 border-amber-100/60 shadow-xs'
                      : s.status === 'Auto-Fixed'
                      ? 'bg-amber-50/30 border-amber-100'
                      : s.status === 'Manual'
                      ? 'bg-violet-50/30 border-violet-100'
                      : 'bg-slate-50/40 border-slate-100 hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-100 flex flex-col items-center justify-center shrink-0 shadow-xs">
                      <span className="text-[9px] font-bold text-slate-400 leading-none">{dayOfWeek}</span>
                      <span className="text-sm font-extrabold text-slate-700 mt-0.5 leading-none">{dayOfMonth}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs md:text-sm font-bold text-slate-700 font-mono">
                          {s.inTime} - {s.outTime || 'פעיל'}
                        </span>
                        {s.status === 'Auto-Fixed' && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-100 text-amber-800 flex items-center gap-0.5">
                            <AlertCircle className="w-2.5 h-2.5 text-amber-600" />
                            אוטומטי
                          </span>
                        )}
                        {s.status === 'Manual' && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-violet-100 text-violet-800">
                            ידני
                          </span>
                        )}
                        {s.status === 'PendingAdd' && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-50 border border-amber-200 text-amber-700 flex items-center gap-0.5 animate-pulse">
                            <Clock className="w-2.5 h-2.5 text-amber-500" />
                            ממתין לאישור הוספה
                          </span>
                        )}
                        {s.status === 'PendingEdit' && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-50 border border-amber-200 text-amber-700 flex items-center gap-0.5 animate-pulse">
                            <Clock className="w-2.5 h-2.5 text-amber-500" />
                            ממתין לאישור עריכה
                          </span>
                        )}
                        {s.category && s.category !== 'עבודה' && (
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                            s.category === 'חופש' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                            s.category === 'מחלה' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                            s.category === 'מילואים' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                            'bg-purple-50 text-purple-700 border-purple-100'
                          }`}>
                            {s.category}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 max-w-[200px] truncate font-sans" title={s.notes}>
                        {s.notes || 'אין הערות'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      {s.outTime === null ? (
                        <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md animate-pulse">
                          פעיל
                        </span>
                      ) : (
                        <div className="flex flex-col items-end">
                          <span className="text-xs md:text-sm font-bold text-[#2D3436] font-mono">
                            {s.totalHours?.toFixed(2)}
                          </span>
                          <span className="text-[9px] text-slate-400 font-semibold">שעות</span>
                        </div>
                      )}
                    </div>

                    {!isSelectedMonthLocked && !isPending && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleStartEdit(s)}
                          className="p-2.5 md:p-1.5 min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-100 transition-colors cursor-pointer flex items-center justify-center border border-sky-100 shadow-xs"
                          title="ערוך דיווח"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setShiftIdToDelete(s.id)}
                          className="p-2.5 md:p-1.5 min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer flex items-center justify-center border border-rose-100 shadow-xs"
                          title="מחק דיווח"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lock Confirmation Section */}
      <div className="mt-auto border-t border-slate-100 pt-5">
        {isSelectedMonthLocked ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3 animate-fade-in" id="month-locked-banner">
            <div className="p-2.5 rounded-xl bg-slate-200 text-slate-500 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-700">החודש נעול לדיווח שעות</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">הנתונים אושרו וננעלו. רק מנהל מערכת יכול לפתוח חודש זה.</p>
            </div>
          </div>
        ) : (
          <div className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4" id="month-lock-trigger-box">
            <div className="flex items-start gap-2.5">
              <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-indigo-900">אישור סופי לסוף החודש?</h4>
                <p className="text-[11px] text-indigo-700 mt-0.5">האם השעות סופיות ומעודכנות לחודש {translateMonth(selectedMonth)}?</p>
              </div>
            </div>

            <button
              onClick={() => onLockMonth(selectedMonth)}
              disabled={filteredShifts.length === 0}
              id="btn-lock-month"
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer ${
                filteredShifts.length === 0
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed border-none shadow-none'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-700/10 active:scale-[0.98]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>כן, השעות סופיות - נעילה</span>
            </button>
          </div>
        )}
      </div>

      {/* Employee Edit Shift Modal */}
      <AnimatePresence>
        {editingShift && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" id="employee-edit-shift-modal">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 flex flex-col text-right"
            >
              {/* Header */}
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-base">עריכת דיווח נוכחות</h3>
                  <p className="text-xs text-slate-400 mt-0.5">עבור {selectedEmployee}</p>
                </div>
                <button 
                  onClick={() => setEditingShift(null)}
                  className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
                {editError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex items-center gap-2" id="edit-error-badge">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{editError}</span>
                  </div>
                )}

                {/* Date selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>תאריך הדיווח</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-xs font-medium text-[#2D3436]"
                  />
                </div>

                {/* Hours selection */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>שעת כניסה</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={editInTime}
                      onChange={(e) => setEditInTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-xs font-mono text-[#2D3436]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>שעת יציאה</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={editOutTime}
                      onChange={(e) => setEditOutTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-xs font-mono text-[#2D3436]"
                    />
                  </div>
                </div>

                {/* Category selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    קטגוריית דיווח
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ShiftCategory)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-xs font-medium text-[#2D3436]"
                  >
                    <option value="עבודה">עבודה 💼</option>
                    <option value="חופש">חופש 🌴</option>
                    <option value="מחלה">מחלה 🤒</option>
                    <option value="מילואים">מילואים 🪖</option>
                    <option value="חג">חג 🍎</option>
                  </select>
                </div>

                {/* Notes selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    הערות / סיבה לשינוי
                  </label>
                  <input
                    type="text"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="פרט בקצרה את הסיבה לעריכה..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-xs font-medium text-[#2D3436]"
                  />
                </div>

                {/* Footer buttons */}
                <div className="flex gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-md shadow-indigo-100 transition-all cursor-pointer text-center"
                  >
                    שמור שינויים
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingShift(null)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition-all cursor-pointer text-center"
                  >
                    ביטול
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Employee Delete Shift Modal */}
        {shiftIdToDelete && (() => {
          const shiftToDelete = shifts.find(s => s.id === shiftIdToDelete);
          if (!shiftToDelete) return null;
          return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in" id="employee-delete-shift-modal">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-slate-100 flex flex-col text-right"
              >
                {/* Header */}
                <div className="bg-rose-50 px-6 py-4 border-b border-rose-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-rose-800 text-base flex items-center gap-1.5">
                      <Trash2 className="w-5 h-5 text-rose-600 shrink-0" />
                      <span>מחיקת דיווח נוכחות</span>
                    </h3>
                  </div>
                  <button 
                    onClick={() => setShiftIdToDelete(null)}
                    className="p-1.5 rounded-full hover:bg-rose-100 text-rose-400 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed font-medium">
                    האם אתה בטוח שברצונך למחוק לחלוטין את דיווח הנוכחות הבא?
                  </p>

                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400 font-medium">תאריך:</span>
                      <span className="font-bold text-[#2D3436] font-mono">{shiftToDelete.date}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400 font-medium">שעות:</span>
                      <span className="font-bold text-[#2D3436] font-mono">{shiftToDelete.inTime} - {shiftToDelete.outTime || 'פעיל'}</span>
                    </div>
                    {shiftToDelete.category && (
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400 font-medium">קטגוריה:</span>
                        <span className="font-bold text-indigo-600">{shiftToDelete.category}</span>
                      </div>
                    )}
                    {shiftToDelete.notes && (
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400 font-medium">הערות:</span>
                        <span className="font-bold text-slate-500 truncate max-w-[180px]" title={shiftToDelete.notes}>{shiftToDelete.notes}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span className="font-medium">פעולה זו היא סופית ולא ניתן לבטלה.</span>
                  </div>

                  {/* Footer buttons */}
                  <div className="flex gap-2.5 pt-2">
                    <button
                      onClick={() => {
                        onDeleteShift(shiftToDelete.id);
                        setShiftIdToDelete(null);
                      }}
                      className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md shadow-rose-100 transition-all cursor-pointer text-center"
                    >
                      כן, מחק דיווח
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftIdToDelete(null)}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition-all cursor-pointer text-center"
                    >
                      ביטול
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
