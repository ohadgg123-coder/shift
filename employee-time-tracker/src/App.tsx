/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, 
  Users, 
  Settings, 
  AlertTriangle, 
  CheckCircle, 
  RefreshCw, 
  HelpCircle,
  Activity,
  AlertCircle,
  Database,
  ArrowRight,
  UserCheck
} from 'lucide-react';

import { EmployeeName, ShiftRecord, MonthLockState, AdjustmentRequest, SystemSettings, Employee, ShiftCategory } from './types';
import { 
  getLocalSettings, 
  saveLocalSettings,
  fetchInitialData,
  apiSaveShift,
  apiLockMonth,
  apiUnlockMonth,
  apiSubmitRequest,
  apiUpdateRequestStatus,
  apiExportExcel,
  processForgotToPunchOut,
  markAlertAsSeen,
  getSeenAlerts,
  syncAllWithBackend,
  getLocalEmployees,
  saveLocalEmployees
} from './dbService';

// Import subcomponents
import ClockArea from './components/ClockArea';
import ShiftHistory from './components/ShiftHistory';
import ManualAdjustmentModal from './components/ManualAdjustmentModal';
import AdminPanel from './components/AdminPanel';
import LoginScreen from './components/LoginScreen';

export default function App() {
  // Core application states
  const [employees, setEmployees] = useState<Employee[]>(getLocalEmployees());
  const [loggedInEmployee, setLoggedInEmployee] = useState<Employee | null>(() => {
    const saved = localStorage.getItem('logged_in_employee_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [selectedEmployee, setSelectedEmployee] = useState<string>(() => {
    const saved = localStorage.getItem('logged_in_employee_v1');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.name;
      } catch (e) {
        return 'עובד א';
      }
    }
    return 'עובד א';
  });

  const [isAdminMode, setIsAdminMode] = useState(false);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [locks, setLocks] = useState<MonthLockState[]>([]);
  const [requests, setRequests] = useState<AdjustmentRequest[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(getLocalSettings());

  // Dynamic header live clock
  const [headerTime, setHeaderTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setHeaderTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedHeaderTime = useMemo(() => {
    return headerTime.toLocaleTimeString('he-IL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }, [headerTime]);

  const formattedHeaderDate = useMemo(() => {
    return headerTime.toLocaleDateString('he-IL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, [headerTime]);

  // Alerts & loading states
  const [forgotToPunchOutAlert, setForgotToPunchOutAlert] = useState<ShiftRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ type: 'idle' | 'success' | 'error'; message?: string }>({ type: 'idle' });

  // Load all initial data
  const loadData = useCallback(async (currentSettings: SystemSettings) => {
    setIsLoading(true);
    try {
      const data = await fetchInitialData(currentSettings);
      setShifts(data.shifts || []);
      setLocks(data.locks || []);
      setRequests(data.requests || []);
      setEmployees(data.employees || []);
      setSyncStatus({ type: 'idle' });
    } catch (e: any) {
      setSyncStatus({ type: 'error', message: `שגיאה בחיבור או בטעינת נתונים: ${e.message || e.toString()}` });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(settings);
  }, [loadData]);

  // Current Month String (YYYY-MM)
  const currentMonthStr = useMemo(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  }, []);

  // Determine if the current selected employee's current month is locked
  const isCurrentMonthLocked = useMemo(() => {
    return locks.some(
      l => l.employeeName === selectedEmployee && l.month === currentMonthStr && l.locked
    );
  }, [locks, selectedEmployee, currentMonthStr]);

  // Derive the active shift for the selected employee
  const activeShift = useMemo(() => {
    return shifts.find(
      s => s.employeeName === selectedEmployee && s.outTime === null
    ) || null;
  }, [shifts, selectedEmployee]);

  // Run Safety Sweep for Forgot to Punch Out on selected employee login/switch
  const runForgotToPunchOutSweep = useCallback((employee: EmployeeName, currentShifts: ShiftRecord[]) => {
    const { updatedShifts, flaggedShift } = processForgotToPunchOut(employee, currentShifts);
    
    if (flaggedShift) {
      // Check if this specific alert has already been dismissed/seen
      const seenAlerts = getSeenAlerts();
      if (!seenAlerts.includes(flaggedShift.id)) {
        // Save the updated shift to state
        setShifts(updatedShifts);
        setForgotToPunchOutAlert(flaggedShift);
        
        // Sync the updated shift list back to storage/Sheets
        apiSaveShift(settings, flaggedShift);
      }
    } else {
      setForgotToPunchOutAlert(null);
    }
  }, [settings]);

  // Trigger sweep whenever employee is switched
  useEffect(() => {
    if (shifts.length > 0) {
      runForgotToPunchOutSweep(selectedEmployee, shifts);
    }
  }, [selectedEmployee, runForgotToPunchOutSweep, shifts.length]);

  // Refresh Sync manually
  const handleManualRefresh = async () => {
    setSyncing(true);
    await loadData(settings);
    setSyncing(false);
  };

  // Login handler
  const handleLoginSuccess = (emp: Employee) => {
    setLoggedInEmployee(emp);
    setSelectedEmployee(emp.name);
    localStorage.setItem('logged_in_employee_v1', JSON.stringify(emp));
  };

  // Logout handler
  const handleLogout = () => {
    setLoggedInEmployee(null);
    localStorage.removeItem('logged_in_employee_v1');
    setIsAdminMode(false);
  };

  // Update employee directory (Admin panel)
  const handleUpdateEmployees = async (newEmployees: Employee[]) => {
    setEmployees(newEmployees);
    saveLocalEmployees(newEmployees);
    setSyncing(true);
    try {
      const res = await syncAllWithBackend(settings, shifts, locks, requests, newEmployees);
      if (res && !res.success) {
        throw new Error(res.error || 'סנכרון נכשל');
      }
      setSyncStatus({ type: 'success', message: 'רשימת העובדים עודכנה וסונכרנה בהצלחה' });
    } catch (e: any) {
      setSyncStatus({ type: 'error', message: `שגיאה בסנכרון עובדים לשרת: ${e.message || e.toString()}` });
    } finally {
      setSyncing(false);
    }
  };

  // Close safety alert banner and mark as read
  const handleDismissAlert = () => {
    if (forgotToPunchOutAlert) {
      markAlertAsSeen(forgotToPunchOutAlert.id);
      setForgotToPunchOutAlert(null);
    }
  };

  // Update server settings
  const handleUpdateSettings = (newSettings: SystemSettings) => {
    setSettings(newSettings);
    saveLocalSettings(newSettings);
    loadData(newSettings);
  };

  // Core Operation: Punch In (כניסה)
  const handlePunchIn = async (notes: string) => {
    if (isCurrentMonthLocked) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const nowTimeStr = new Date().toTimeString().split(' ')[0].substring(0, 5); // HH:MM
    const shiftId = `shift_${selectedEmployee.replace(/\s+/g, '')}_${todayStr.replace(/-/g, '')}_${Date.now()}`;

    const newShift: ShiftRecord = {
      id: shiftId,
      employeeName: selectedEmployee,
      date: todayStr,
      inTime: nowTimeStr,
      outTime: null,
      totalHours: null,
      status: 'Normal',
      notes: notes || 'כניסה רגילה'
    };

    const updatedShifts = [...shifts, newShift];
    setShifts(updatedShifts);

    await apiSaveShift(settings, newShift);
  };

  // Core Operation: Punch Out (יציאה)
  const handlePunchOut = async (notes: string) => {
    if (isCurrentMonthLocked || !activeShift) return;

    const nowTimeStr = new Date().toTimeString().split(' ')[0].substring(0, 5); // HH:MM
    
    // Calculate total hours
    const inTime = activeShift.inTime;
    const [inH, inM] = inTime.split(':').map(Number);
    const [outH, outM] = nowTimeStr.split(':').map(Number);
    let inMin = inH * 60 + inM;
    let outMin = outH * 60 + outM;
    if (outMin < inMin) outMin += 24 * 60; // Overnight
    const totalHours = parseFloat(((outMin - inMin) / 60).toFixed(2));

    const updatedShift: ShiftRecord = {
      ...activeShift,
      outTime: nowTimeStr,
      totalHours,
      notes: notes ? `${activeShift.notes} | ${notes}` : activeShift.notes
    };

    const updatedShifts = shifts.map(s => s.id === updatedShift.id ? updatedShift : s);
    setShifts(updatedShifts);

    await apiSaveShift(settings, updatedShift);
  };

  // Submit Shift Edit Request for approval
  const handleRequestEditShift = async (
    originalShift: ShiftRecord,
    date: string,
    inTime: string,
    outTime: string,
    notes: string,
    category: ShiftCategory
  ) => {
    const requestId = `req_edit_${selectedEmployee.replace(/\s+/g, '')}_${Date.now()}`;
    const newRequest: AdjustmentRequest = {
      id: requestId,
      employeeName: selectedEmployee,
      date,
      inTime,
      outTime,
      notes: notes || `בקשת עדכון שעות: ${inTime}-${outTime}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
      category,
      shiftId: originalShift.id
    };

    const updatedRequests = [...requests, newRequest];
    setRequests(updatedRequests);

    await apiSubmitRequest(settings, newRequest);
  };

  // Submit Manual Shift Request for approval
  const handleManualRequest = async (date: string, inTime: string, outTime: string, notes: string, category: ShiftCategory) => {
    const requestId = `req_${selectedEmployee.replace(/\s+/g, '')}_${Date.now()}`;
    const newRequest: AdjustmentRequest = {
      id: requestId,
      employeeName: selectedEmployee,
      date,
      inTime,
      outTime,
      notes,
      status: 'pending',
      createdAt: new Date().toISOString(),
      category
    };

    const updatedRequests = [...requests, newRequest];
    setRequests(updatedRequests);

    await apiSubmitRequest(settings, newRequest);
  };

  // Lock Month Confirmation (האם השעות סופיות?)
  const handleLockMonth = async (month: string) => {
    const id = `${selectedEmployee}_${month}`;
    const newLock: MonthLockState = {
      id,
      employeeName: selectedEmployee,
      month,
      locked: true,
      lockedAt: new Date().toISOString()
    };

    const updatedLocks = [...locks, newLock];
    setLocks(updatedLocks);

    await apiLockMonth(settings, newLock);
  };

  // Admin Actions
  const handleApproveRequest = async (requestId: string) => {
    const req = requests.find(r => r.id === requestId);
    if (!req) return;

    // Call update status to approved
    await apiUpdateRequestStatus(settings, requestId, 'approved');
    
    // Reload database to ensure absolute synchronization with sheet calculations
    await loadData(settings);
  };

  const handleRejectRequest = async (requestId: string) => {
    await apiUpdateRequestStatus(settings, requestId, 'rejected');
    await loadData(settings);
  };

  const handleUnlockMonth = async (employeeName: EmployeeName, month: string) => {
    await apiUnlockMonth(settings, employeeName, month);
    await loadData(settings);
  };

  const handleExportExcel = async () => {
    return await apiExportExcel(settings);
  };

  // Direct Edit/Add Shift by Admin
  const handleAddOrEditShift = async (shift: ShiftRecord) => {
    await apiSaveShift(settings, shift);
    await loadData(settings);
  };

  const handleDeleteShift = async (shiftId: string) => {
    const filtered = shifts.filter(s => s.id !== shiftId);
    setShifts(filtered);
    
    // Batch sync back to restore state
    await syncAllWithBackend(settings, filtered, locks, requests, employees);
  };

  if (!loggedInEmployee && !isAdminMode) {
    return (
      <LoginScreen
        employees={employees}
        settings={settings}
        onLoginSuccess={handleLoginSuccess}
        onAdminLogin={() => setIsAdminMode(true)}
        isLoading={isLoading}
        onManualRefresh={handleManualRefresh}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#2D3436] font-sans flex flex-col justify-between p-4 md:p-6" id="applet-root">
      
      {/* Top Navigation & Header - Styled matching High Density mockup */}
      <header className="flex flex-col sm:flex-row justify-between items-center bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4 gap-4" id="applet-header">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <div className="bg-indigo-600 p-2.5 rounded-xl text-white shrink-0 shadow-md shadow-indigo-100">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold tracking-tight text-[#2D3436]">מערכת נוכחות - פרילנס</h1>
            <p className="text-xs text-slate-500 font-medium">
              ברוך הבא, {selectedEmployee}
              <span className="text-[10px] text-slate-400 font-normal mr-2">
                ({settings.useSimulationMode ? 'מצב סימולציה פעיל' : 'מחובר ל-Google Sheets'})
              </span>
            </p>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
          {/* Live digital clock */}
          <div className="text-right ml-4 shrink-0">
            <div className="text-xl md:text-2xl font-mono font-bold leading-none text-[#2D3436]">{formattedHeaderTime}</div>
            <div className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">{formattedHeaderDate}</div>
          </div>
 
          <div className="flex items-center gap-2">
            {/* Log Out button */}
            {loggedInEmployee && (
              <button
                onClick={handleLogout}
                id="btn-header-logout"
                className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-sm font-bold transition-all cursor-pointer"
                title="התנתק מהמערכת"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>התנתק</span>
              </button>
            )}

            {/* Admin management toggle */}
            <button
              onClick={() => setIsAdminMode(!isAdminMode)}
              id="tab-selector-admin"
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                isAdminMode 
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' 
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
              </svg>
              <span>{isAdminMode ? 'חזרה' : 'ניהול'}</span>
            </button>

            {/* Sync trigger */}
            <div className="flex items-center shrink-0">
              {syncing ? (
                <RefreshCw className="w-4 h-4 text-slate-400 animate-spin m-2" />
              ) : (
                <button 
                  onClick={handleManualRefresh}
                  id="btn-sync-refresh"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="סנכרן נתונים מחדש"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Container Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 md:py-8" id="applet-main-body">
        
        {/* Loader Screen */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 gap-3" id="main-loader-screen">
            <RefreshCw className="w-8 h-8 text-sky-500 animate-spin" />
            <p className="text-sm font-semibold">טוען את מסד הנתונים...</p>
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* Connection / Sync Status Banner */}
            {syncStatus.type !== 'idle' && syncStatus.message && (
              <div 
                className={`p-4 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-sm transition-all ${
                  syncStatus.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
                id="sync-status-banner"
              >
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${syncStatus.type === 'success' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                  <span>{syncStatus.message}</span>
                </div>
                <button 
                  onClick={() => setSyncStatus({ type: 'idle' })}
                  className="text-[10px] underline cursor-pointer hover:text-opacity-80"
                >
                  סגור
                </button>
              </div>
            )}

            {/* 1. Forgotten Clock Out Alert Modal Banner */}
            <AnimatePresence>
              {forgotToPunchOutAlert && !isAdminMode && (
                <motion.div
                  initial={{ opacity: 0, y: -15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="bg-amber-500 text-white rounded-2xl p-4 md:p-5 shadow-lg shadow-amber-500/10 border border-amber-600/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  id="forgot-punch-out-warning-banner"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 shrink-0 text-amber-100" />
                    <div>
                      <h4 className="font-bold text-sm">התראה חשובה: שכחת להחתים יציאה!</h4>
                      <p className="text-xs text-amber-100 mt-1 leading-relaxed">
                        שים לב: נרשמה כניסה ללא יציאה בתאריך <strong className="underline">{forgotToPunchOutAlert.date}</strong>. 
                        מנגנון ההגנה האוטומטי תיעד משמרת ברירת מחדל של <strong>8 שעות</strong>. 
                        אם השעות אינן מדויקות, פנה למנהל המערכת או הגש בקשת עדכון ידני.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleDismissAlert}
                    id="btn-dismiss-forgot-punch-alert"
                    className="px-4 py-1.5 bg-white text-amber-800 rounded-xl text-xs font-bold hover:bg-amber-50 transition-all shrink-0 self-end md:self-center cursor-pointer shadow-sm"
                  >
                    הבנתי, תודה
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 2. Admin Dashboard view vs Employee Fronts */}
            {isAdminMode ? (
              <AdminPanel
                shifts={shifts}
                locks={locks}
                requests={requests}
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                onApproveRequest={handleApproveRequest}
                onRejectRequest={handleRejectRequest}
                onUnlockMonth={handleUnlockMonth}
                onExportExcel={handleExportExcel}
                onAddOrEditShift={handleAddOrEditShift}
                onDeleteShift={handleDeleteShift}
                employees={employees}
                onUpdateEmployees={handleUpdateEmployees}
              />
            ) : (
              /* Employee View - Left: Clock Area, Right: Monthly Summary Table */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch" id="employee-dashboard-grid">
                
                {/* Clock Area Column (4/12 grid spacing) */}
                <div className="lg:col-span-4 h-full">
                  <ClockArea
                    selectedEmployee={selectedEmployee}
                    activeShift={activeShift}
                    isMonthLocked={isCurrentMonthLocked}
                    onPunchIn={handlePunchIn}
                    onPunchOut={handlePunchOut}
                    shifts={shifts}
                  />
                </div>

                {/* History & Lockdown Column (8/12 grid spacing) */}
                <div className="lg:col-span-8 h-full">
                  <ShiftHistory
                    selectedEmployee={selectedEmployee}
                    shifts={shifts}
                    locks={locks}
                    requests={requests}
                    onLockMonth={handleLockMonth}
                    onRequestManualAdjustment={() => setShowManualModal(true)}
                    onAddOrEditShift={handleAddOrEditShift}
                    onRequestEditShift={handleRequestEditShift}
                    onDeleteShift={handleDeleteShift}
                  />
                </div>

              </div>
            )}
          </div>
        )}
      </main>

      {/* Manual correction modal overlay */}
      <ManualAdjustmentModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        selectedEmployee={selectedEmployee}
        onSubmit={handleManualRequest}
        shifts={shifts}
        requests={requests}
      />

      {/* Modern, minimalist footer */}
      <footer className="bg-white border-t border-slate-100 py-4 mt-8" id="applet-footer">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-2">
          <span>מערכת שעון נוכחות © {new Date().getFullYear()} - עובד א ו-עובד ב</span>
          <span className="flex items-center gap-1 font-semibold">
            <Database className="w-3.5 h-3.5" />
            <span>סנכרון Google Sheets מנוהל באמצעות Google Apps Script</span>
          </span>
        </div>
      </footer>

    </div>
  );
}
