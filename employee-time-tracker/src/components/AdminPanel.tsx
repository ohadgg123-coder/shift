/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Lock, 
  Unlock, 
  Settings, 
  Users, 
  Clock, 
  CheckCircle, 
  XCircle, 
  FileSpreadsheet, 
  Eye, 
  Copy, 
  Check, 
  Save, 
  AlertCircle,
  Code,
  ArrowRight,
  Database,
  Sliders,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  Calendar,
  UserCheck,
  FileText,
  Printer,
  X
} from 'lucide-react';
import { EmployeeName, ShiftRecord, MonthLockState, AdjustmentRequest, SystemSettings, Employee, ShiftCategory } from '../types';
import { apiExportEmployeeExcel, checkOverlap } from '../dbService';

interface AdminPanelProps {
  shifts: ShiftRecord[];
  locks: MonthLockState[];
  requests: AdjustmentRequest[];
  settings: SystemSettings;
  onUpdateSettings: (settings: SystemSettings) => void;
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  onUnlockMonth: (employeeName: EmployeeName, month: string) => void;
  onExportExcel: () => Promise<any>;
  onAddOrEditShift: (shift: ShiftRecord) => void;
  onDeleteShift: (shiftId: string) => void;
  employees: Employee[];
  onUpdateEmployees: (employees: Employee[]) => void;
}

function formatHebrewDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

function formatHebrewMonth(monthStr: string): string {
  if (!monthStr) return '';
  const [year, month] = monthStr.split('-');
  const monthsHebrew = [
    'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
    'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'
  ];
  const monthIdx = parseInt(month, 10) - 1;
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${monthsHebrew[monthIdx]} ${year}`;
  }
  return monthStr;
}

export default function AdminPanel({
  shifts,
  locks,
  requests,
  settings,
  onUpdateSettings,
  onApproveRequest,
  onRejectRequest,
  onUnlockMonth,
  onExportExcel,
  onAddOrEditShift,
  onDeleteShift,
  employees,
  onUpdateEmployees,
}: AdminPanelProps) {
  const [passcode, setPasscode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');
  
  // Tab control
  const [activeTab, setActiveTab] = useState<'reports' | 'employees' | 'config'>('reports');
  const [copied, setCopied] = useState(false);
  
  // Expansion states for employee hours list
  const [expandedEmployee, setExpandedEmployee] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`; // YYYY-MM
  });

  // Employee Management Form State
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null); // if null, we are in "Add Mode"
  const [empFormId, setEmpFormId] = useState('');
  const [empFormName, setEmpFormName] = useState('');
  const [empError, setEmpError] = useState('');
  const [empSuccess, setEmpSuccess] = useState('');

  // Local settings edit
  const [gasUrl, setGasUrl] = useState(settings.googleAppsScriptUrl);
  const [isSimulated, setIsSimulated] = useState(settings.useSimulationMode);
  const [newPasscode, setNewPasscode] = useState(settings.adminPasscode);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Manual shift insert/edit form state
  const [showShiftForm, setShowShiftForm] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [formEmployee, setFormEmployee] = useState<EmployeeName>('עובד א');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formInTime, setFormInTime] = useState('08:00');
  const [formOutTime, setFormOutTime] = useState('17:00');
  const [formNotes, setFormNotes] = useState('');
  const [formCategory, setFormCategory] = useState<ShiftCategory>('עבודה');
  const [shiftFormError, setShiftFormError] = useState('');

  // Export excel state
  const [exportState, setExportState] = useState<{
    loading: boolean;
    success: boolean;
    url?: string;
    downloadUrl?: string;
    error?: string;
  }>({ loading: false, success: false });

  const [showSummaryModal, setShowSummaryModal] = useState(false);

  // Confirmation states for deletions (replaces window.confirm/alert in sandboxed iframe)
  const [confirmDeleteShiftId, setConfirmDeleteShiftId] = useState<string | null>(null);
  const [confirmDeleteEmployeeId, setConfirmDeleteEmployeeId] = useState<string | null>(null);

  // Handle Admin Code verification
  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode === settings.adminPasscode) {
      setIsAuthenticated(true);
      setAuthError('');
    } else {
      setAuthError('קוד גישה שגוי. קוד ברירת המחדל הוא 1234');
    }
  };

  // Handle copy Apps Script code
  const handleCopyCode = () => {
    const codeString = `/**
 * Google Apps Script - Backend for Employee Time Tracker
 */
// (Code generated by AI Studio - Copy from /Code.gs at the root of the project)`;
    
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Save Config
  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      googleAppsScriptUrl: gasUrl,
      useSimulationMode: isSimulated,
      adminPasscode: newPasscode
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleStartEmployeeEdit = (emp: Employee) => {
    setEditingEmployeeId(emp.id);
    setEmpFormId(emp.id);
    setEmpFormName(emp.name);
    setEmpError('');
    setEmpSuccess('');
  };

  const handleCancelEmployeeEdit = () => {
    setEditingEmployeeId(null);
    setEmpFormId('');
    setEmpFormName('');
    setEmpError('');
    setEmpSuccess('');
  };

  const handleSaveEmployee = () => {
    setEmpError('');
    setEmpSuccess('');

    const trimmedName = empFormName.trim();
    const trimmedId = empFormId.trim();

    if (!trimmedName || !trimmedId) {
      setEmpError('אנא מלא את כל השדות המבוקשים.');
      return;
    }

    // Check ID unique constraint (except if we are editing and keeping the same ID)
    const idExists = employees.some(
      (emp) => emp.id === trimmedId && emp.id !== editingEmployeeId
    );
    if (idExists) {
      setEmpError(`מספר עובד "${trimmedId}" כבר נמצא בשימוש עבור עובד אחר.`);
      return;
    }

    let updatedList: Employee[] = [];
    if (editingEmployeeId !== null) {
      // Edit mode
      updatedList = employees.map((emp) =>
        emp.id === editingEmployeeId ? { id: trimmedId, name: trimmedName } : emp
      );
      setEmpSuccess('פרטי העובד עודכנו בהצלחה!');
    } else {
      // Add mode
      const idExistsAdd = employees.some((emp) => emp.id === trimmedId);
      if (idExistsAdd) {
        setEmpError(`מספר עובד "${trimmedId}" כבר משויך לעובד קיים.`);
        return;
      }
      updatedList = [...employees, { id: trimmedId, name: trimmedName }];
      setEmpSuccess('עובד חדש התווסף למערכת בהצלחה!');
    }

    onUpdateEmployees(updatedList);
    setEmpFormId('');
    setEmpFormName('');
    setEditingEmployeeId(null);

    setTimeout(() => {
      setEmpSuccess('');
    }, 4000);
  };

  const handleDeleteEmployee = (id: string) => {
    if (employees.length <= 1) {
      setEmpError('לא ניתן למחוק את העובד האחרון. המערכת דורשת לפחות עובד אחד פעיל.');
      return;
    }
    const updatedList = employees.filter((emp) => emp.id !== id);
    onUpdateEmployees(updatedList);
    setEmpSuccess('העובד נמחק מהמערכת בהצלחה.');
    setTimeout(() => setEmpSuccess(''), 4000);
  };

  // Trigger Excel report generation
  const handleExport = async () => {
    setExportState({ loading: true, success: false });
    try {
      const result = await onExportExcel();
      if (result && result.success) {
        setExportState({
          loading: false,
          success: true,
          url: result.spreadsheetUrl,
          downloadUrl: result.downloadUrl
        });

        // Trigger automatic download/opening for non-simulation mode
        if (!result.simulation) {
          const downloadUrl = result.downloadUrl || result.spreadsheetUrl;
          if (downloadUrl) {
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
        }
      } else {
        setExportState({
          loading: false,
          success: false,
          error: result?.error || 'שגיאה ביצוא הנתונים.'
        });
      }
    } catch (e: any) {
      setExportState({
        loading: false,
        success: false,
        error: e.toString()
      });
    }
  };

  // Start edit shift
  const handleStartEdit = (shift: ShiftRecord) => {
    setEditingShiftId(shift.id);
    setFormEmployee(shift.employeeName);
    setFormDate(shift.date);
    setFormInTime(shift.inTime);
    setFormOutTime(shift.outTime || '17:00');
    setFormNotes(shift.notes || '');
    setFormCategory(shift.category || 'עבודה');
    setShiftFormError('');
    setShowShiftForm(true);
  };

  // Submit manual edit or addition
  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    setShiftFormError('');

    const [inH, inM] = formInTime.split(':').map(Number);
    const [outH, outM] = formOutTime.split(':').map(Number);
    let inMin = inH * 60 + inM;
    let outMin = outH * 60 + outM;
    if (outMin < inMin) outMin += 24 * 60;
    const totalHours = parseFloat(((outMin - inMin) / 60).toFixed(2));

    // Check for overlapping shifts/requests (ignore the shift being edited, if editing)
    const overlapResult = checkOverlap(
      formEmployee,
      formDate,
      formInTime,
      formOutTime,
      shifts,
      requests,
      editingShiftId || undefined
    );
    if (overlapResult.overlap) {
      setShiftFormError(`דיווח כפול: ${overlapResult.reason}`);
      return;
    }

    const id = editingShiftId || `shift_${formEmployee.replace(/\s+/g, '')}_${Date.now()}`;
    
    onAddOrEditShift({
      id,
      employeeName: formEmployee,
      date: formDate,
      inTime: formInTime,
      outTime: formOutTime,
      totalHours,
      status: 'Manual',
      notes: formNotes,
      category: formCategory
    });

    // Reset
    setShowShiftForm(false);
    setEditingShiftId(null);
    setFormNotes('');
    setShiftFormError('');
    setFormCategory('עבודה');
  };

  // Authentication screen
  if (!isAuthenticated) {
    return (
      <div className="bg-white/95 rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col items-center justify-center min-h-[400px]" id="admin-auth-card">
        <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-600 mb-4 animate-bounce">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-bold text-[#2D3436]">מנהל מערכת - כניסת אבטחה</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-[280px] text-center">נא להזין קוד גישה מנהל לצפייה בדוחות ובביצוע פעולות אבטחה.</p>
        
        <form onSubmit={handleAuth} className="mt-6 w-full max-w-xs space-y-4">
          {authError && (
            <div className="p-3 text-xs bg-rose-50 border border-rose-100 rounded-xl text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <input
            type="password"
            placeholder="קוד גישה (ברירת מחדל: 1234)"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="w-full text-center px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-lg tracking-widest font-mono text-[#2D3436]"
            required
            autoFocus
          />

          <button
            type="submit"
            id="btn-admin-submit-passcode"
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-md shadow-indigo-100 transition-all cursor-pointer active:scale-[0.98]"
          >
            אישור כניסה
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="bg-white/95 rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col h-full" id="admin-panel-authenticated">
      
      {/* Upper Navigation and Dashboard Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
        <div>
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-500" />
            <span>לוח מנהל מערכת ומעקב כולל</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">דוחות, אישור בקשות וניהול אינטגרציות</p>
        </div>

        {/* 1-Click Excel Export Button */}
        <div className="flex items-center gap-3">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleExport}
            disabled={exportState.loading}
            id="btn-admin-export-excel"
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-100 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{exportState.loading ? 'מייצר דוח...' : 'הדפסת דוח אקסל'}</span>
          </motion.button>

          <button 
            onClick={() => setIsAuthenticated(false)}
            id="btn-admin-logout"
            className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-500 rounded-xl text-xs font-semibold cursor-pointer"
          >
            יציאה ממצב מנהל
          </button>
        </div>
      </div>

      {/* Export Result Banner */}
      {exportState.success && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3" id="export-success-banner">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold block text-sm">הדוח יוצר בהצלחה!</span>
              <span className="text-emerald-700">דוח נוכחות מעוצב לרווחת כלל העובדים מוכן להורדה.</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {exportState.url && (
              <a 
                href={exportState.url} 
                target="_blank" 
                rel="noreferrer"
                className="px-3 py-1.5 bg-white text-emerald-800 border border-emerald-200 rounded-lg hover:bg-emerald-50 font-bold transition-all"
              >
                צפייה ב-Google Sheet
              </a>
            )}
            {exportState.downloadUrl && (
              <a 
                href={exportState.downloadUrl}
                download
                className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-bold transition-all"
              >
                הורדת קובץ אקסל (.XLSX)
              </a>
            )}
          </div>
        </div>
      )}

      {/* Main Tabs Navigation */}
      <div className="flex border-b border-slate-100 pb-px mb-6 gap-2">
        <button
          onClick={() => setActiveTab('reports')}
          className={`pb-3 px-2 text-xs font-semibold relative transition-all cursor-pointer ${
            activeTab === 'reports' ? 'text-indigo-600 font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <span className="flex items-center gap-1">
            <span>דיווחי שעות ואישורים</span>
            {requests.filter(r => r.status === 'pending').length > 0 && (
              <span className="px-1.5 py-0.5 text-[9px] font-bold bg-amber-500 text-white rounded-full">
                {requests.filter(r => r.status === 'pending').length}
              </span>
            )}
          </span>
          {activeTab === 'reports' && (
            <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('employees')}
          className={`pb-3 px-2 text-xs font-semibold relative transition-all cursor-pointer ${
            activeTab === 'employees' ? 'text-indigo-600 font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <span className="flex items-center gap-1">
            <span>ניהול עובדים</span>
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-indigo-100 text-indigo-700 rounded-full">
              {employees.length}
            </span>
          </span>
          {activeTab === 'employees' && (
            <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('config')}
          className={`pb-3 px-2 text-xs font-semibold relative transition-all cursor-pointer ${
            activeTab === 'config' ? 'text-indigo-600 font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <span>הגדרות וסנכרון Google Sheets</span>
          {activeTab === 'config' && (
            <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
          )}
        </button>
      </div>

      {/* Tabs Content */}
      <div className="flex-1 overflow-y-auto min-h-[300px]" id="admin-tabs-content">
        
        {/* TAB 1: Reports & Approvals combined workspace */}
        {activeTab === 'reports' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" id="tab-reports-workspace">
            
            {/* Hour Reports Panel */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <h4 className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-indigo-500" />
                    <span>דיווחי שעות עובדים</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">רשימת העובדים ופירוט שעות חודשי</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2">
                    <label htmlFor="month-select-admin" className="text-xs font-semibold text-slate-500 whitespace-nowrap">בחר חודש:</label>
                    <input
                      type="month"
                      id="month-select-admin"
                      value={selectedMonth}
                      onChange={(e) => {
                        setSelectedMonth(e.target.value);
                        setExpandedEmployee(null); // collapse to keep screen tidy on month change
                      }}
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/10 text-slate-700 cursor-pointer"
                    />
                  </div>
                  <button
                    onClick={() => setShowSummaryModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>דוח מקוצר להדפסה 🖨️</span>
                  </button>
                </div>
              </div>

              {/* Employee list */}
              <div className="space-y-3">
                {employees.map((emp) => {
                  const monthShifts = shifts.filter(
                    (s) => s.employeeName === emp.name && s.date.startsWith(selectedMonth)
                  );
                  const totalHours = monthShifts.reduce((sum, s) => sum + (s.totalHours || 0), 0);
                  const isLocked = locks.some(
                    (l) => l.employeeName === emp.name && l.month === selectedMonth && l.locked
                  );
                  const isExpanded = expandedEmployee === emp.name;

                  return (
                    <div
                      key={emp.id}
                      className={`bg-white border rounded-2xl overflow-hidden transition-all duration-300 ${
                        isExpanded ? 'border-indigo-100 shadow-md shadow-indigo-50/40' : 'border-slate-100 shadow-xs'
                      }`}
                    >
                      {/* Employee header row */}
                      <button
                        onClick={() => setExpandedEmployee(isExpanded ? null : emp.name)}
                        className={`w-full flex flex-col sm:flex-row sm:items-center justify-between p-4 text-right gap-3 cursor-pointer transition-colors ${
                          isExpanded ? 'bg-indigo-50/20' : 'hover:bg-slate-50/30'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-indigo-50 to-indigo-100/60 rounded-full flex items-center justify-center text-indigo-600 font-bold text-sm shrink-0">
                            {emp.name.charAt(0)}
                          </div>
                          <div>
                            <span className="font-extrabold text-[#2D3436] text-sm block">{emp.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">מספר עובד: {emp.id}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 mr-auto sm:mr-0">
                          {/* Metrics */}
                          <div className="text-right">
                            <span className="text-xs font-extrabold text-slate-700 block">
                              {totalHours.toFixed(2)} שעות
                            </span>
                            <span className="text-[10px] text-slate-400 block">
                              ({monthShifts.length} משמרות)
                            </span>
                          </div>

                          {/* Status Badge */}
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg border ${
                              isLocked
                                ? 'bg-rose-50 text-rose-700 border-rose-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                            }`}
                          >
                            {isLocked ? (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>נעול 🔒</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3.5 h-3.5" />
                                <span>פתוח 🔓</span>
                              </>
                            )}
                          </span>

                          {/* Chevron */}
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                      </button>

                      {/* Expanded detailed list of shifts */}
                      {isExpanded && (() => {
                        const workHours = monthShifts.filter(s => !s.category || s.category === 'עבודה').reduce((sum, s) => sum + (s.totalHours || 0), 0);
                        const vacationHours = monthShifts.filter(s => s.category === 'חופש').reduce((sum, s) => sum + (s.totalHours || 0), 0);
                        const sickHours = monthShifts.filter(s => s.category === 'מחלה').reduce((sum, s) => sum + (s.totalHours || 0), 0);
                        const reserveHours = monthShifts.filter(s => s.category === 'מילואים').reduce((sum, s) => sum + (s.totalHours || 0), 0);
                        const holidayHours = monthShifts.filter(s => s.category === 'חג').reduce((sum, s) => sum + (s.totalHours || 0), 0);

                        const categoryBreakdowns = [
                          { label: 'שעות עבודה 💼', hours: workHours, color: 'bg-indigo-50 border-indigo-100 text-indigo-700' },
                          { label: 'חופש 🌴', hours: vacationHours, color: 'bg-emerald-50 border-emerald-100 text-emerald-700' },
                          { label: 'מחלה 🤒', hours: sickHours, color: 'bg-rose-50 border-rose-100 text-rose-700' },
                          { label: 'מילואים 🪖', hours: reserveHours, color: 'bg-amber-50 border-amber-100 text-amber-700' },
                          { label: 'חג 🍎', hours: holidayHours, color: 'bg-purple-50 border-purple-100 text-purple-700' }
                        ];

                        return (
                          <div className="border-t border-slate-100 p-4 bg-slate-50/30 space-y-4">
                            {/* Leave & Work Category metrics */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                              {categoryBreakdowns.map((cat, idx) => (
                                <div key={idx} className={`p-3 rounded-2xl border ${cat.color} text-center flex flex-col items-center justify-center shadow-xs`}>
                                  <span className="text-[10px] font-black uppercase tracking-wider opacity-80">{cat.label}</span>
                                  <span className="text-sm font-black mt-1">{cat.hours.toFixed(2)} ש'</span>
                                </div>
                              ))}
                            </div>

                            {monthShifts.length === 0 ? (
                              <div className="text-center py-8 text-slate-400 bg-white border border-dashed border-slate-200 rounded-xl">
                                <Calendar className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                                <p className="text-xs font-bold">אין דיווחי שעות לחודש זה.</p>
                                <p className="text-[10px] text-slate-400 mt-0.5">לא נמצאו רשומות נוכחות או בקשות מאושרות.</p>
                              </div>
                            ) : (
                              <div className="overflow-x-auto border border-slate-100 rounded-xl bg-white shadow-xs">
                                <table className="w-full text-right text-xs">
                                  <thead className="bg-slate-50 text-slate-500 font-bold">
                                    <tr className="border-b border-slate-100">
                                      <th className="p-3">תאריך</th>
                                      <th className="p-3">שעות כניסה/יציאה</th>
                                      <th className="p-3">סה"כ שעות</th>
                                      <th className="p-3">קטגוריה</th>
                                      <th className="p-3">סוג</th>
                                      <th className="p-3">הערות / סיבה</th>
                                      <th className="p-3 text-left">פעולות</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {monthShifts
                                      .sort((a, b) => b.date.localeCompare(a.date))
                                      .map((s) => (
                                        <tr key={s.id} className="hover:bg-slate-50/40">
                                          <td className="p-3 font-semibold text-slate-700">{formatHebrewDate(s.date)}</td>
                                          <td className="p-3 font-mono text-slate-600">
                                            {s.inTime} - {s.outTime || 'פעיל'}
                                          </td>
                                          <td className="p-3 font-bold text-slate-700">
                                            {s.totalHours?.toFixed(2) || '-'}
                                          </td>
                                          <td className="p-3">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                              s.category === 'חופש' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                                              s.category === 'מחלה' ? 'bg-rose-50 text-rose-700 border border-rose-100' :
                                              s.category === 'מילואים' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                                              s.category === 'חג' ? 'bg-purple-50 text-purple-700 border border-purple-100' :
                                              'bg-slate-50 text-slate-600 border border-slate-100'
                                            }`}>
                                              {s.category || 'עבודה'}
                                            </span>
                                          </td>
                                          <td className="p-3">
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                s.status === 'Normal'
                                                  ? 'bg-slate-100 text-slate-600'
                                                  : s.status === 'Manual'
                                                  ? 'bg-indigo-100 text-indigo-800'
                                                  : 'bg-amber-100 text-amber-800'
                                              }`}
                                            >
                                            {s.status === 'Normal' ? 'רגיל' : s.status === 'Manual' ? 'ידני' : 'אוטומטי'}
                                          </span>
                                        </td>
                                        <td className="p-3 text-slate-400 italic text-[11px] truncate max-w-[150px]" title={s.notes || ''}>
                                          {s.notes || '-'}
                                        </td>
                                        <td className="p-3 text-left">
                                          {confirmDeleteShiftId === s.id ? (
                                            <div className="flex items-center gap-1 justify-end">
                                              <button
                                                onClick={() => {
                                                  onDeleteShift(s.id);
                                                  setConfirmDeleteShiftId(null);
                                                }}
                                                className="px-2 py-0.5 rounded bg-rose-500 hover:bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                              >
                                                מחק
                                              </button>
                                              <button
                                                onClick={() => setConfirmDeleteShiftId(null)}
                                                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 text-[10px] cursor-pointer"
                                              >
                                                בטל
                                              </button>
                                            </div>
                                          ) : (
                                            <div className="flex items-center justify-end gap-1.5 font-bold text-[10px]">
                                              <button
                                                onClick={() => handleStartEdit(s)}
                                                className="p-1 rounded bg-sky-50 text-sky-600 hover:bg-sky-100 transition-colors cursor-pointer"
                                                title="ערוך משמרת"
                                              >
                                                <Settings className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                onClick={() => setConfirmDeleteShiftId(s.id)}
                                                className="p-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                                                title="מחק משמרת"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* Accordion Footer and Actions */}
                          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-100">
                            <div className="flex items-center gap-2">
                              {/* Add shift button */}
                              <button
                                onClick={() => {
                                  setEditingShiftId(null);
                                  setFormEmployee(emp.name);
                                  setFormNotes('');
                                  setFormDate(new Date().toISOString().split('T')[0]);
                                  setShowShiftForm(true);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-100 rounded-lg text-xs font-bold transition-all cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>הוספת משמרת ידנית</span>
                              </button>

                              {/* Lock/Unlock override */}
                              {isLocked ? (
                                <button
                                  onClick={() => onUnlockMonth(emp.name, selectedMonth)}
                                  className="flex items-center gap-1 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-600 border border-sky-100 rounded-lg text-xs font-bold transition-all cursor-pointer"
                                >
                                  <Unlock className="w-3.5 h-3.5" />
                                  <span>פתח נעילה לעריכה</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400 font-medium">העובד רשאי לערוך ולדווח בחודש זה</span>
                              )}
                            </div>

                            {/* Export individual employee */}
                            {monthShifts.length > 0 && (
                              <button
                                onClick={() => apiExportEmployeeExcel(emp.name, shifts, selectedMonth)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-750 border border-emerald-100 rounded-lg text-xs font-bold transition-all cursor-pointer"
                                title="הדפסת דוח אקסל ייעודי לעובד זה"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span>הדפסת דוח אקסל לעובד</span>
                              </button>
                            )}
                          </div>
                        </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              {/* Direct shift edit form overlay/drawer */}
              {showShiftForm && (
                <form onSubmit={handleSaveShift} className="p-5 rounded-2xl border border-indigo-100 bg-indigo-50/10 space-y-4 shadow-sm" id="admin-shift-direct-form">
                  <div className="text-xs font-extrabold text-indigo-800 flex items-center gap-1.5 border-b border-indigo-100/50 pb-2">
                    <Sliders className="w-4 h-4" />
                    <span>{editingShiftId ? 'עריכת משמרת קיימת על ידי מנהל' : `הוספת משמרת חדשה עבור ${formEmployee}`}</span>
                  </div>

                  {shiftFormError && (
                    <div className="p-3 text-xs bg-rose-50 border border-rose-100 rounded-xl text-rose-700 flex items-center gap-2 font-bold animate-pulse">
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>{shiftFormError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    {/* Employee select */}
                    <div>
                      <label htmlFor="form-emp" className="block text-[10px] font-bold text-slate-500 mb-1">עובד:</label>
                      <select
                        id="form-emp"
                        value={formEmployee}
                        onChange={(e) => setFormEmployee(e.target.value as EmployeeName)}
                        className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg font-semibold"
                      >
                        {employees.map(e => (
                          <option key={e.id} value={e.name}>{e.name}</option>
                        ))}
                      </select>
                    </div>
                    {/* Date */}
                    <div>
                      <label htmlFor="form-date" className="block text-[10px] font-bold text-slate-500 mb-1">תאריך:</label>
                      <input
                        type="date"
                        id="form-date"
                        value={formDate}
                        onChange={(e) => setFormDate(e.target.value)}
                        className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg font-semibold"
                        required
                      />
                    </div>
                    {/* In time */}
                    <div>
                      <label htmlFor="form-in" className="block text-[10px] font-bold text-slate-500 mb-1">שעת כניסה:</label>
                      <input
                        type="time"
                        id="form-in"
                        value={formInTime}
                        onChange={(e) => setFormInTime(e.target.value)}
                        className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg font-mono text-center font-bold"
                        required
                      />
                    </div>
                    {/* Out time */}
                    <div>
                      <label htmlFor="form-out" className="block text-[10px] font-bold text-slate-500 mb-1">שעת יציאה:</label>
                      <input
                        type="time"
                        id="form-out"
                        value={formOutTime}
                        onChange={(e) => setFormOutTime(e.target.value)}
                        className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg font-mono text-center font-bold"
                        required
                      />
                    </div>
                    {/* Category */}
                    <div>
                      <label htmlFor="form-category" className="block text-[10px] font-bold text-slate-500 mb-1">קטגוריה:</label>
                      <select
                        id="form-category"
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value as ShiftCategory)}
                        className="w-full text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg font-bold cursor-pointer"
                      >
                        <option value="עבודה">עבודה</option>
                        <option value="חופש">חופש</option>
                        <option value="מחלה">מחלה</option>
                        <option value="מילואים">מילואים</option>
                        <option value="חג">חג</option>
                      </select>
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label htmlFor="form-notes" className="block text-[10px] font-bold text-slate-500 mb-1">הערות / סיבה להוספה:</label>
                    <input
                      type="text"
                      id="form-notes"
                      placeholder="הוסף הערת מנהל או פירוט הסיבה"
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium"
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setShowShiftForm(false);
                        setEditingShiftId(null);
                      }}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-500 font-bold transition-all cursor-pointer"
                    >
                      ביטול
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all cursor-pointer shadow-sm shadow-indigo-100"
                    >
                      שמור משמרת
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Manual Requests Approvals Panel */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <h4 className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-amber-500" />
                  <span>אישור בקשות ידניות</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">ניהול בקשות שהוזנו ידנית על ידי עובדים</p>
              </div>

              {requests.filter(r => r.status === 'pending').length === 0 ? (
                <div className="text-center py-10 px-4 text-slate-400 border border-dashed border-slate-200 rounded-2xl bg-white shadow-xs">
                  <CheckCircle className="w-8 h-8 text-slate-300 mx-auto mb-2 animate-pulse" />
                  <p className="text-xs font-bold">אין בקשות ממתינות כעת</p>
                  <p className="text-[10px] text-slate-400 mt-1">כל הבקשות הידניות שהוגשו אושרו או נדחו.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {requests
                    .filter(r => r.status === 'pending')
                    .map(r => (
                      <div key={r.id} className="p-4 rounded-2xl border border-slate-100 bg-white shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700">{r.employeeName}</span>
                          <span className="text-[11px] font-bold text-slate-400">{formatHebrewDate(r.date)}</span>
                        </div>
                        
                        <div className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl space-y-1">
                          <div className="flex justify-between font-medium">
                            <span>כניסה: <span className="font-mono font-bold text-slate-800">{r.inTime}</span></span>
                            <span>יציאה: <span className="font-mono font-bold text-slate-800">{r.outTime}</span></span>
                          </div>
                          {r.notes && (
                            <p className="text-[11px] text-slate-400 italic pt-1 border-t border-slate-100 mt-1">
                              " {r.notes} "
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => onApproveRequest(r.id)}
                            id={`btn-approve-req-${r.id}`}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[11px] font-bold cursor-pointer transition-colors shadow-sm shadow-emerald-100"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>אשר בקשה</span>
                          </button>
                          <button
                            onClick={() => onRejectRequest(r.id)}
                            id={`btn-reject-req-${r.id}`}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-[11px] font-bold cursor-pointer transition-colors shadow-sm shadow-rose-100"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>דחה בקשה</span>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* History of Requests */}
              {requests.filter(r => r.status !== 'pending').length > 0 && (
                <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-xs">
                  <h5 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-3">בקשות שחלו בהן שינויים</h5>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto divide-y divide-slate-100">
                    {requests
                      .filter(r => r.status !== 'pending')
                      .sort((a, b) => b.createdAt?.localeCompare(a.createdAt || '') || 0)
                      .slice(0, 5)
                      .map(r => (
                        <div key={r.id} className="pt-2.5 first:pt-0 flex items-center justify-between text-xs gap-2">
                          <div>
                            <span className="font-bold text-slate-700">{r.employeeName}</span>
                            <span className="text-[10px] text-slate-400 block">{formatHebrewDate(r.date)} ({r.inTime}-{r.outTime})</span>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            r.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {r.status === 'approved' ? 'אושר' : 'נדחה'}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Employees Directory Management */}
        {activeTab === 'employees' && (
          <div className="space-y-6 animate-fade-in" id="tab-employees">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Add / Edit Form Column */}
              <div className="md:col-span-5 bg-slate-50 border border-slate-200/60 p-5 rounded-2xl space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                  <Users className="w-4.5 h-4.5 text-indigo-600" />
                  <h4 className="font-extrabold text-sm text-[#2D3436]">
                    {editingEmployeeId !== null ? 'עריכת פרטי עובד קיים' : 'הוספת עובד חדש למערכת'}
                  </h4>
                </div>

                {empError && (
                  <div className="p-3 text-xs bg-rose-50 border border-rose-100 text-rose-800 rounded-xl flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{empError}</span>
                  </div>
                )}

                {empSuccess && (
                  <div className="p-3 text-xs bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl flex items-center gap-1.5 font-semibold">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{empSuccess}</span>
                  </div>
                )}

                <div className="space-y-3.5">
                  <div>
                    <label htmlFor="emp-name" className="block text-xs font-bold text-slate-500 mb-1">שם פרטי עובד (מדויק):</label>
                    <input
                      type="text"
                      id="emp-name"
                      placeholder="לדוגמה: עובד ג"
                      value={empFormName}
                      onChange={(e) => setEmpFormName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-slate-700 font-semibold"
                    />
                  </div>

                  <div>
                    <label htmlFor="emp-id" className="block text-xs font-bold text-slate-500 mb-1">מספר עובד (ייחודי):</label>
                    <input
                      type="text"
                      id="emp-id"
                      placeholder="לדוגמה: 3333"
                      value={empFormId}
                      onChange={(e) => setEmpFormId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-slate-700 font-mono text-center font-bold"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">קוד זה ישמש את העובד לצורך התחברות מהירה בשילוב שמו הפרטי.</p>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={handleSaveEmployee}
                      id="btn-emp-save"
                      className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.98]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{editingEmployeeId !== null ? 'עדכן פרטי עובד' : 'הוסף עובד למערכת'}</span>
                    </button>

                    {editingEmployeeId !== null && (
                      <button
                        onClick={handleCancelEmployeeEdit}
                        id="btn-emp-cancel"
                        className="px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      >
                        ביטול
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Employee Directory List Column */}
              <div className="md:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">מדריך העובדים הפעיל ({employees.length})</h4>
                  <p className="text-[10px] text-slate-400">השינויים יישמרו ויסונכרנו לכרטיסייה "Employees_DB"</p>
                </div>

                <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400">
                          <th className="p-3 text-xs font-extrabold text-right">שם פרטי (שם להתחברות)</th>
                          <th className="p-3 text-xs font-extrabold text-center">מספר עובד</th>
                          <th className="p-3 text-xs font-extrabold text-left">פעולות</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {employees.map((emp) => (
                          <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="p-3 text-xs font-bold text-slate-700">{emp.name}</td>
                            <td className="p-3 text-xs font-mono text-center font-bold text-indigo-600">
                              <span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded-lg">{emp.id}</span>
                            </td>
                            <td className="p-3 text-xs text-left">
                              {confirmDeleteEmployeeId === emp.id ? (
                                <div className="flex items-center gap-1.5 justify-end">
                                  <button
                                    onClick={() => {
                                      handleDeleteEmployee(emp.id);
                                      setConfirmDeleteEmployeeId(null);
                                    }}
                                    className="px-2 py-1 bg-rose-500 hover:bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                  >
                                    מחק
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteEmployeeId(null)}
                                    className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded text-[10px] cursor-pointer"
                                  >
                                    ביטול
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => handleStartEmployeeEdit(emp)}
                                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                    title="ערוך פרטי עובד"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-2.036a5 5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteEmployeeId(emp.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                    title="מחק עובד מהמערכת"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Configuration & Google Sheets setup */}
        {activeTab === 'config' && (
          <div className="space-y-6" id="tab-config">
            <form onSubmit={handleSaveConfig} className="bg-slate-50/50 border border-slate-100 p-5 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <Sliders className="w-4.5 h-4.5 text-sky-500" />
                <h4 className="font-bold text-sm text-slate-700">ניהול ערוץ סנכרון ואיבטוח</h4>
              </div>

              {saveSuccess && (
                <div className="p-3 text-xs bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-800 flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>ההגדרות נשמרו בהצלחה!</span>
                </div>
              )}

              {/* Simulation Mode Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200/60 shadow-xs">
                <div>
                  <span className="font-semibold text-xs block text-slate-700">מצב סימולציה מובנה (Simulation Mode)</span>
                  <span className="text-[10px] text-slate-400">מאפשר שימוש מלא באפליקציה בתוך ה-iFrame בעזרת הזיכרון המקומי בדפדפן.</span>
                </div>
                <input
                  type="checkbox"
                  checked={isSimulated}
                  onChange={(e) => setIsSimulated(e.target.checked)}
                  className="w-5 h-5 accent-sky-500 cursor-pointer"
                />
              </div>

              {/* Apps Script Web App URL */}
              <div>
                <label htmlFor="gas-url" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <Database className="w-3.5 h-3.5 text-slate-400" />
                  <span>כתובת ה-Web App של Google Apps Script:</span>
                </label>
                <input
                  type="url"
                  id="gas-url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={gasUrl}
                  disabled={isSimulated}
                  onChange={(e) => setGasUrl(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/10 focus:border-sky-500 text-slate-700 ${
                    isSimulated ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  בטל את סימון "מצב סימולציה" כדי להזין את כתובת השרת ולסנכרן עם גוגל שיטס האמיתי שלכם.
                </p>
              </div>

              {/* Admin passcode change */}
              <div>
                <label htmlFor="admin-code" className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>שינוי קוד גישה מנהל (Passcode):</span>
                </label>
                <input
                  type="text"
                  id="admin-code"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  className="w-full max-w-[150px] px-3 py-1.5 text-xs text-center rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/10 focus:border-sky-500 font-mono text-slate-700"
                  required
                />
              </div>

              <button
                type="submit"
                id="btn-save-config"
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>שמור הגדרות מנהל</span>
              </button>
            </form>

            {/* SETUP INSTRUCTIONS */}
            <div className="bg-white border border-slate-100 p-5 rounded-2xl space-y-4">
              <div className="flex items-center gap-2">
                <Code className="w-4.5 h-4.5 text-sky-500" />
                <h4 className="font-bold text-sm text-slate-700">מדריך ויזואלי שלב-אחר-שלב לחיבור Google Sheet</h4>
              </div>

              <div className="space-y-3.5 text-xs text-slate-600">
                <div className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0 text-[10px]">1</span>
                  <p>
                    פתחו קובץ <strong>Google Sheets</strong> חדש בחשבון הדרייב שלכם וקראו לו בשם לבחירתכם (למשל: "מעקב שעות נוכחות").
                  </p>
                </div>

                <div className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0 text-[10px]">2</span>
                  <p>
                    לחצו בתפריט העליון על <strong>Extensions (הרחבות)</strong> &gt; <strong>Apps Script</strong>.
                  </p>
                </div>

                <div className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0 text-[10px]">3</span>
                  <p>
                    מחקו את כל הקוד הקיים בעורך, העתיקו את קוד ה-backend המלא שנמצא בקובץ <code>Code.gs</code> בשורש הפרויקט והדביקו אותו שם. לחצו על שמירה.
                  </p>
                </div>

                <div className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0 text-[10px]">4</span>
                  <p>
                    לחצו על <strong>Deploy (פריסה)</strong> &gt; <strong>New deployment (פריסה חדשה)</strong>. לחצו על גלגל השיניים, בחרו <strong>Web app</strong>. 
                    הגדירו: Execute as: <strong>Me (your email)</strong>, ו- Who has access: <strong>Anyone</strong> (חיוני לקבלת פניות מהאתר). לחצו על פריסה ואשרו הרשאות.
                  </p>
                </div>

                <div className="flex gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0 text-[10px]">5</span>
                  <p>
                    העתיקו את הכתובת שקיבלתם (Web app URL), כבו את מצב הסימולציה למעלה, הדביקו אותה בשדה המתאים ולחצו שמירה! הנתונים שלכם מסונכרנים כעת לחלוטין ל-Google Sheet בזמן אמת.
                  </p>
                </div>
              </div>

              {/* Code copy visualizer */}
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">קובץ Apps Script (Code.gs):</span>
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'הועתק!' : 'העתק קוד לעורך הרחבות'}</span>
                  </button>
                </div>
                <pre className="p-3 bg-slate-50 text-slate-500 rounded-xl text-[10px] font-mono overflow-x-auto max-h-[140px] text-left">
                  {`// לצפייה בקוד המלא, פתח את הקובץ Code.gs בשורש הפרויקט.
// Code contains full setup sheets, syncShifts, saveShift, lockMonth,
// and advanced stylized right-to-left spreadsheet generation with dynamic formulas.

function doPost(e) {
  try {
    var params = JSON.parse(e.postData.contents);
    var action = params.action;
    ...
  }`}
                </pre>
              </div>
            </div>
          </div>
        )}

      </div>

      {showSummaryModal && (() => {
        const getWeekdaysInMonth = (monthStr: string): string[] => {
          const [year, month] = monthStr.split('-').map(Number);
          const weekdays: string[] = [];
          
          const today = new Date();
          const isCurrentMonth = today.getFullYear() === year && (today.getMonth() + 1) === month;
          const isFutureMonth = (today.getFullYear() < year) || (today.getFullYear() === year && (today.getMonth() + 1) < month);
          
          if (isFutureMonth) {
            return [];
          }

          const date = new Date(year, month - 1, 1);
          const endLimit = isCurrentMonth ? today.getDate() : 31;

          while (date.getMonth() === month - 1) {
            if (isCurrentMonth && date.getDate() > endLimit) {
              break;
            }
            const dayOfWeek = date.getDay(); // 0 = Sunday, 1 = Monday, ..., 4 = Thursday, 5 = Friday, 6 = Saturday
            if (dayOfWeek >= 0 && dayOfWeek <= 4) {
              const yyyy = date.getFullYear();
              const mm = String(date.getMonth() + 1).padStart(2, '0');
              const dd = String(date.getDate()).padStart(2, '0');
              weekdays.push(`${yyyy}-${mm}-${dd}`);
            }
            date.setDate(date.getDate() + 1);
          }
          return weekdays;
        };

        const summaryData = employees.map(emp => {
          const monthShifts = shifts.filter(s => s.employeeName === emp.name && s.date.startsWith(selectedMonth));
          const totalHours = monthShifts.reduce((sum, s) => sum + (s.totalHours || 0), 0);
          const workDays = new Set(monthShifts.filter(s => !s.category || s.category === 'עבודה').map(s => s.date)).size;
          const vacationDays = new Set(monthShifts.filter(s => s.category === 'חופש').map(s => s.date)).size;
          const sickDays = new Set(monthShifts.filter(s => s.category === 'מחלה').map(s => s.date)).size;
          const miluimDays = new Set(monthShifts.filter(s => s.category === 'מילואים').map(s => s.date)).size;
          const holidayDays = new Set(monthShifts.filter(s => s.category === 'חג').map(s => s.date)).size;
          
          // Absence represents weekdays (Sunday-Thursday) with no recorded reports
          const weekdaysInMonth = getWeekdaysInMonth(selectedMonth);
          const reportedDays = new Set(monthShifts.map(s => s.date));
          const absenceDays = weekdaysInMonth.filter(day => !reportedDays.has(day)).length;

          const totalAbsences = vacationDays + sickDays + miluimDays + holidayDays + absenceDays;
          
          return {
            emp,
            workDays,
            totalHours,
            vacationDays,
            sickDays,
            miluimDays,
            holidayDays,
            absenceDays,
            totalAbsences
          };
        });

         const handleExportSummaryCSV = () => {
          const headers = ['שם עובד', 'מספר עובד', 'ימי עבודה', 'סה"כ שעות עבודה', 'ימי חופש', 'ימי מחלה', 'ימי מילואים', 'ימי חג', 'העדרות', 'סה"כ ימי היעדרות'];
          const csvContent = "\uFEFF" + [
            headers.join(','),
            ...summaryData.map(d => [
              `"${d.emp.name.replace(/"/g, '""')}"`,
              `"${d.emp.id}"`,
              d.workDays,
              d.totalHours.toFixed(2),
              d.vacationDays,
              d.sickDays,
              d.miluimDays,
              d.holidayDays,
              d.absenceDays,
              d.totalAbsences
            ].join(','))
          ].join('\n');
          
          const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.setAttribute("href", url);
          link.setAttribute("download", `דוח_נוכחות_מקוצר_${selectedMonth}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        };

        const handlePrintSummary = () => {
          window.print();
        };

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto print:p-0 print:bg-white print:static print:inset-auto print:block">
            <style>{`
              @media print {
                body * {
                  visibility: hidden;
                }
                #printable-report-area, #printable-report-area * {
                  visibility: visible;
                }
                #printable-report-area {
                  position: absolute;
                  left: 0;
                  top: 0;
                  width: 100%;
                  direction: rtl;
                  text-align: right;
                  background: white;
                  padding: 0;
                  margin: 0;
                }
                .no-print {
                  display: none !important;
                }
              }
            `}</style>

            <div 
              id="printable-report-area" 
              className="bg-white w-full max-w-4xl rounded-2xl shadow-xl flex flex-col max-h-[90vh] text-right font-sans print:max-h-none print:shadow-none print:rounded-none print:w-full print:p-0"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-slate-100 no-print">
                <div className="flex items-center gap-2">
                  <Printer className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-base font-extrabold text-slate-800">דוח חודשי מקוצר - ריכוז ימי נוכחות והיעדרויות</h3>
                </div>
                <button 
                  onClick={() => setShowSummaryModal(false)}
                  className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  title="סגור"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Print-Only Header (Invisible on screen, visible on print) */}
              <div className="hidden print:block mb-6 pb-4 border-b border-slate-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-black text-slate-900">דוח נוכחות והיעדרויות חודשי מקוצר</h1>
                    <p className="text-sm text-slate-500 mt-1">
                      מערכת מעקב נוכחות ודיווחי שעות עובדים
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-slate-600 font-bold">חודש: {formatHebrewMonth(selectedMonth)}</p>
                    <p className="text-[10px] text-slate-400 mt-1">תאריך הפקה: {new Date().toLocaleDateString('he-IL', { dateStyle: 'long' })}</p>
                  </div>
                </div>
              </div>

              {/* Screen Info Bar */}
              <div className="bg-indigo-50/40 p-4 px-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-900 no-print">
                <div>
                  <span>דוח מרוכז עבור חודש: </span>
                  <span className="font-extrabold text-indigo-700">{formatHebrewMonth(selectedMonth)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>סה"כ עובדים פעילים: </span>
                  <span className="font-extrabold text-indigo-700">{employees.length}</span>
                </div>
              </div>

              {/* Table Content */}
              <div className="p-6 overflow-y-auto flex-1 print:overflow-visible print:p-0">
                <div className="border border-slate-100 rounded-xl overflow-hidden print:border-slate-300">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-extrabold print:bg-slate-100 print:border-slate-300">
                        <th className="p-3 text-slate-700">שם העובד</th>
                        <th className="p-3 text-slate-700">מספר עובד</th>
                        <th className="p-3 text-emerald-700 text-center font-bold">ימי עבודה</th>
                        <th className="p-3 text-indigo-700 text-center font-bold">סה"כ שעות</th>
                        <th className="p-3 text-amber-700 text-center font-bold">ימי חופש</th>
                        <th className="p-3 text-rose-700 text-center font-bold">ימי מחלה</th>
                        <th className="p-3 text-sky-700 text-center font-bold">מילואים</th>
                        <th className="p-3 text-purple-700 text-center font-bold">ימי חג</th>
                        <th className="p-3 text-red-700 text-center font-bold">העדרות</th>
                        <th className="p-3 text-slate-900 text-center font-bold bg-slate-50/80 print:bg-slate-100 border-r border-slate-100 print:border-slate-300">סה"כ היעדרויות</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 print:divide-slate-300">
                      {summaryData.map(({ emp, workDays, totalHours, vacationDays, sickDays, miluimDays, holidayDays, absenceDays, totalAbsences }) => (
                        <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors print:hover:bg-transparent">
                          <td className="p-3 font-extrabold text-slate-800">{emp.name}</td>
                          <td className="p-3 font-mono text-slate-500">{emp.id}</td>
                          <td className="p-3 text-center text-emerald-600 font-bold">{workDays}</td>
                          <td className="p-3 text-center text-indigo-600 font-mono font-bold">{totalHours.toFixed(2)}</td>
                          <td className="p-3 text-center text-amber-600 font-bold">{vacationDays || '-'}</td>
                          <td className="p-3 text-center text-rose-600 font-bold">{sickDays || '-'}</td>
                          <td className="p-3 text-center text-sky-600 font-bold">{miluimDays || '-'}</td>
                          <td className="p-3 text-center text-purple-600 font-bold">{holidayDays || '-'}</td>
                          <td className="p-3 text-center text-red-600 font-bold">{absenceDays || '-'}</td>
                          <td className="p-3 text-center font-extrabold text-slate-900 bg-slate-50/30 print:bg-transparent border-r border-slate-100 print:border-slate-300">
                            {totalAbsences > 0 ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold print:bg-transparent print:text-rose-900 print:p-0">
                                {totalAbsences} ימים
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Total Summary Row for print */}
                <div className="hidden print:block mt-8 pt-4">
                  <div className="grid grid-cols-2 gap-4 text-xs text-slate-600">
                    <div>
                      <p className="font-bold">חתימת מנהל: ________________________</p>
                    </div>
                    <div className="text-left font-sans">
                      <p className="font-bold">חתימת מחלקת שכר: ________________________</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer buttons */}
              <div className="p-5 border-t border-slate-100 flex justify-end gap-3 no-print bg-slate-50/40 rounded-b-2xl">
                <button
                  onClick={handleExportSummaryCSV}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>ייצוא ל-CSV (אקסל)</span>
                </button>

                <button
                  onClick={handlePrintSummary}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>הדפסת דוח</span>
                </button>

                <button
                  onClick={() => setShowSummaryModal(false)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  סגור
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
