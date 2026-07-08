/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ShiftRecord, MonthLockState, AdjustmentRequest, SystemSettings, EmployeeName, RecordStatus, Employee } from './types';

const SETTINGS_KEY = 'employee_time_tracker_settings_v1';
const SHIFTS_KEY = 'employee_time_tracker_shifts_v1';
const LOCKS_KEY = 'employee_time_tracker_locks_v1';
const REQUESTS_KEY = 'employee_time_tracker_requests_v1';
const ALERTS_SEEN_KEY = 'employee_time_tracker_alerts_seen_v1';
const EMPLOYEES_KEY = 'employee_time_tracker_employees_v1';

const INITIAL_EMPLOYEES: Employee[] = [
  { id: '1111', name: 'עובד א' },
  { id: '2222', name: 'עובד ב' }
];

// Seed initial fake data so the demo is immediately useful and alive!
const INITIAL_SHIFTS: ShiftRecord[] = [
  {
    id: 'shift_a_1',
    employeeName: 'עובד א',
    date: '2026-07-01',
    inTime: '08:00',
    outTime: '16:30',
    totalHours: 8.5,
    status: 'Normal',
    notes: 'עבודה רגילה במשרד'
  },
  {
    id: 'shift_a_2',
    employeeName: 'עובד א',
    date: '2026-07-02',
    inTime: '08:15',
    outTime: '17:00',
    totalHours: 8.75,
    status: 'Normal',
    notes: 'המשך פיתוח'
  },
  {
    id: 'shift_b_1',
    employeeName: 'עובד ב',
    date: '2026-07-01',
    inTime: '09:00',
    outTime: '18:00',
    totalHours: 9.0,
    status: 'Normal',
    notes: 'פגישת צוות תחילת חודש'
  },
  {
    id: 'shift_b_2',
    employeeName: 'עובד ב',
    date: '2026-07-02',
    inTime: '08:45',
    outTime: '17:15',
    totalHours: 8.5,
    status: 'Normal',
    notes: 'עדכון אתר'
  },
  // Active shift for employee A to demonstrate active clock state
  {
    id: 'shift_a_active_test',
    employeeName: 'עובד א',
    date: new Date().toISOString().split('T')[0],
    inTime: '08:00',
    outTime: null,
    totalHours: null,
    status: 'Normal',
    notes: 'משמרת פעילה כעת'
  }
];

const INITIAL_LOCKS: MonthLockState[] = [];
const INITIAL_REQUESTS: AdjustmentRequest[] = [];

export function getLocalSettings(): SystemSettings {
  const data = localStorage.getItem(SETTINGS_KEY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      // return default
    }
  }
  return {
    googleAppsScriptUrl: '',
    useSimulationMode: true,
    adminPasscode: '1234'
  };
}

export function saveLocalSettings(settings: SystemSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function formatTimeStr(timeStr: any): string {
  if (!timeStr) return '';
  if (typeof timeStr !== 'string') {
    try {
      timeStr = timeStr.toString();
    } catch (e) {
      return '';
    }
  }
  
  // 1. Check if it's an ISO timestamp or date-time string (contains 'T')
  if (timeStr.includes('T') || timeStr.includes('-')) {
    try {
      const date = new Date(timeStr);
      if (!isNaN(date.getTime())) {
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
      }
    } catch (e) {
      // fallback
    }
  }

  // 2. If it is already HH:MM or HH:MM:SS, extract HH:MM
  const timeMatch = timeStr.match(/^(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const hours = timeMatch[1].padStart(2, '0');
    const minutes = timeMatch[2];
    return `${hours}:${minutes}`;
  }

  return timeStr;
}

export function formatDateStr(dateStr: any): string {
  if (!dateStr) return '';
  if (typeof dateStr !== 'string') {
    try {
      dateStr = dateStr.toString();
    } catch (e) {
      return '';
    }
  }

  // If it's a full ISO timestamp (contains 'T')
  if (dateStr.includes('T')) {
    try {
      const date = new Date(dateStr);
      if (!isNaN(date.getTime())) {
        const y = date.getFullYear();
        const m = (date.getMonth() + 1).toString().padStart(2, '0');
        const d = date.getDate().toString().padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    } catch (e) {}
  }
  
  // If it's in standard YYYY-MM-DD already
  const match = dateStr.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  if (match) {
    const y = match[1];
    const m = match[2].padStart(2, '0');
    const d = match[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return dateStr;
}

export function sanitizeRequests(requests: any[]): AdjustmentRequest[] {
  return requests.map(r => ({
    ...r,
    date: formatDateStr(r.date),
    inTime: formatTimeStr(r.inTime),
    outTime: formatTimeStr(r.outTime)
  }));
}

export function sanitizeShifts(shifts: ShiftRecord[]): ShiftRecord[] {
  const seenIds = new Set<string>();
  const uniqueShifts: ShiftRecord[] = [];
  shifts.forEach((s) => {
    let finalShift = { 
      ...s,
      date: formatDateStr(s.date),
      inTime: formatTimeStr(s.inTime),
      outTime: s.outTime ? formatTimeStr(s.outTime) : null
    };
    if (!finalShift.id) {
      finalShift.id = `shift_gen_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    }
    if (seenIds.has(finalShift.id)) {
      finalShift.id = `${finalShift.id}_dup_${Math.random().toString(36).substring(2, 7)}`;
    }
    seenIds.add(finalShift.id);
    uniqueShifts.push(finalShift);
  });
  return uniqueShifts;
}

export function getLocalShifts(): ShiftRecord[] {
  const data = localStorage.getItem(SHIFTS_KEY);
  let shifts: ShiftRecord[] = [];
  if (data) {
    try {
      shifts = JSON.parse(data);
    } catch (e) {
      shifts = INITIAL_SHIFTS;
    }
  } else {
    localStorage.setItem(SHIFTS_KEY, JSON.stringify(INITIAL_SHIFTS));
    shifts = INITIAL_SHIFTS;
  }
  return sanitizeShifts(shifts);
}

export function saveLocalShifts(shifts: ShiftRecord[]): void {
  localStorage.setItem(SHIFTS_KEY, JSON.stringify(shifts));
}

export function getLocalLocks(): MonthLockState[] {
  const data = localStorage.getItem(LOCKS_KEY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      // return default
    }
  }
  localStorage.setItem(LOCKS_KEY, JSON.stringify(INITIAL_LOCKS));
  return INITIAL_LOCKS;
}

export function saveLocalLocks(locks: MonthLockState[]): void {
  localStorage.setItem(LOCKS_KEY, JSON.stringify(locks));
}

export function getLocalRequests(): AdjustmentRequest[] {
  const data = localStorage.getItem(REQUESTS_KEY);
  let requests: AdjustmentRequest[] = [];
  if (data) {
    try {
      requests = JSON.parse(data);
    } catch (e) {
      // return default
    }
  } else {
    localStorage.setItem(REQUESTS_KEY, JSON.stringify(INITIAL_REQUESTS));
    requests = INITIAL_REQUESTS;
  }
  return sanitizeRequests(requests);
}

export function saveLocalRequests(requests: AdjustmentRequest[]): void {
  localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests));
}

export function getLocalEmployees(): Employee[] {
  const data = localStorage.getItem(EMPLOYEES_KEY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      // return default
    }
  }
  localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(INITIAL_EMPLOYEES));
  return INITIAL_EMPLOYEES;
}

export function saveLocalEmployees(employees: Employee[]): void {
  localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(employees));
}

export function getSeenAlerts(): string[] {
  const data = localStorage.getItem(ALERTS_SEEN_KEY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      return [];
    }
  }
  return [];
}

export function markAlertAsSeen(shiftId: string): void {
  const seen = getSeenAlerts();
  if (!seen.includes(shiftId)) {
    seen.push(shiftId);
    localStorage.setItem(ALERTS_SEEN_KEY, JSON.stringify(seen));
  }
}

/**
 * Calculates time difference in hours (e.g. "08:00" to "16:30" => 8.5)
 */
export function calculateHours(inTime: string, outTime: string): number {
  if (!inTime || !outTime) return 0;
  const [inH, inM] = inTime.split(':').map(Number);
  const [outH, outM] = outTime.split(':').map(Number);
  let inMin = inH * 60 + inM;
  let outMin = outH * 60 + outM;
  if (outMin < inMin) {
    outMin += 24 * 60; // overnight shift support
  }
  return parseFloat(((outMin - inMin) / 60).toFixed(2));
}

/**
 * Checks for forgot-to-punch-out shifts (> 12 hours active)
 * and auto-completes them to a default 8-hour shift, returning the updated
 * shift lists and the flagged shift to show a warning banner.
 */
export function processForgotToPunchOut(
  employeeName: EmployeeName,
  shifts: ShiftRecord[]
): { updatedShifts: ShiftRecord[]; flaggedShift: ShiftRecord | null } {
  let flaggedShift: ShiftRecord | null = null;
  const updatedShifts = shifts.map(shift => {
    if (shift.employeeName === employeeName && shift.outTime === null) {
      // Calculate elapsed hours since punch-in
      const punchInDateTimeStr = `${shift.date}T${shift.inTime}:00`;
      const punchInDate = new Date(punchInDateTimeStr);
      
      // If parsed date is invalid (e.g. timezone edge cases), fallback to standard parsing
      if (isNaN(punchInDate.getTime())) {
        return shift;
      }
      
      const now = new Date();
      const elapsedMs = now.getTime() - punchInDate.getTime();
      const elapsedHours = elapsedMs / (1000 * 60 * 60);

      // Trigger threshold: 12 hours
      if (elapsedHours > 12) {
        // Auto update to 8 hours shift
        const [inH, inM] = shift.inTime.split(':').map(Number);
        const outH = (inH + 8) % 24;
        const outHStr = outH < 10 ? `0${outH}` : `${outH}`;
        const outMStr = inM < 10 ? `0${inM}` : `${inM}`;
        const autoOutTime = `${outHStr}:${outMStr}`;
        
        const updated: ShiftRecord = {
          ...shift,
          outTime: autoOutTime,
          totalHours: 8.0,
          status: 'Auto-Fixed',
          notes: 'מנגנון בטיחות: שכחת להחתים יציאה. המערכת תיעדה אוטומטית 8 שעות.'
        };
        
        flaggedShift = updated;
        return updated;
      }
    }
    return shift;
  });

  return { updatedShifts, flaggedShift };
}

/**
 * Detects if a time range overlaps with any existing shift records or pending/approved adjustment requests.
 */
export function checkOverlap(
  employeeName: EmployeeName,
  date: string,
  inTime: string,
  outTime: string | null,
  shifts: ShiftRecord[],
  requests: AdjustmentRequest[],
  ignoreId?: string
): { overlap: boolean; reason: string } {
  const getMinutes = (t: string | null) => {
    if (!t) return 23 * 60 + 59;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };

  const startNew = getMinutes(inTime);
  const endNew = getMinutes(outTime);

  // Check shifts
  for (const s of shifts) {
    if (s.employeeName === employeeName && s.date === date && s.id !== ignoreId) {
      const startS = getMinutes(s.inTime);
      const endS = getMinutes(s.outTime);
      if (startNew < endS && startS < endNew) {
        return {
          overlap: true,
          reason: `קיים דיווח נוכחות באותו היום (${s.inTime} - ${s.outTime || 'פעיל'}) החופף לשעות אלו`
        };
      }
    }
  }

  // Check requests
  for (const r of requests) {
    if (r.employeeName === employeeName && r.date === date && r.id !== ignoreId && r.status !== 'rejected') {
      const startR = getMinutes(r.inTime);
      const endR = getMinutes(r.outTime);
      if (startNew < endR && startR < endNew) {
        return {
          overlap: true,
          reason: `קיימת בקשת עדכון ידנית באותו היום (${r.inTime} - ${r.outTime}) בסטטוס ${r.status === 'pending' ? 'ממתין' : 'מאושר'} החופפת לשעות אלו`
        };
      }
    }
  }

  return { overlap: false, reason: '' };
}

/**
 * Safe fetch wrapper that uses 'text/plain' Content-Type to bypass CORS preflight (OPTIONS)
 * which Google Apps Script Web Apps do not support.
 */
async function safeFetch(url: string, payload: any) {
  return fetch(url, {
    method: 'POST',
    mode: 'cors',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(payload)
  });
}

/**
 * API Wrapper that seamlessly toggles between Google Apps Script fetch and localStorage simulation.
 */
export async function fetchInitialData(settings: SystemSettings) {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    // Return mock database from localStorage
    const shifts = getLocalShifts();
    const locks = getLocalLocks();
    const requests = getLocalRequests();
    const employees = getLocalEmployees();
    return { shifts, locks, requests, employees };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, { action: 'get_initial_data' });
    const json = await res.json();
    if (json.success && json.data) {
      // Cache values locally too
      const fetchedShifts = sanitizeShifts(json.data.shifts || []);
      saveLocalShifts(fetchedShifts);
      saveLocalLocks(json.data.locks || []);
      const fetchedRequests = sanitizeRequests(json.data.requests || []);
      saveLocalRequests(fetchedRequests);
      saveLocalEmployees(json.data.employees || INITIAL_EMPLOYEES);
      return {
        shifts: fetchedShifts,
        locks: json.data.locks || [],
        requests: fetchedRequests,
        employees: json.data.employees || INITIAL_EMPLOYEES
      };
    }
    throw new Error(json.error || 'Failed to fetch initial data');
  } catch (error: any) {
    console.warn('API Error, falling back to Simulation Mode:', error);
    if (!settings.useSimulationMode && settings.googleAppsScriptUrl) {
      throw new Error(error.message || error.toString());
    }
    return {
      shifts: getLocalShifts(),
      locks: getLocalLocks(),
      requests: getLocalRequests(),
      employees: getLocalEmployees()
    };
  }
}

export async function syncAllWithBackend(
  settings: SystemSettings,
  shifts: ShiftRecord[],
  locks: MonthLockState[],
  requests: AdjustmentRequest[],
  employees?: Employee[]
) {
  const actualEmployees = employees || getLocalEmployees();
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    saveLocalShifts(shifts);
    saveLocalLocks(locks);
    saveLocalRequests(requests);
    saveLocalEmployees(actualEmployees);
    return { success: true };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, {
      action: 'sync_shifts',
      data: { shifts, locks, requests, employees: actualEmployees }
    });
    const json = await res.json();
    return { success: json.success, error: json.error };
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

export async function apiSaveShift(settings: SystemSettings, shift: ShiftRecord) {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    const shifts = getLocalShifts();
    const index = shifts.findIndex(s => s.id === shift.id);
    if (index !== -1) {
      shifts[index] = shift;
    } else {
      shifts.push(shift);
    }
    saveLocalShifts(shifts);
    return { success: true };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, {
      action: 'save_shift',
      data: { shift }
    });
    const json = await res.json();
    return { success: json.success, error: json.error };
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

export async function apiLockMonth(settings: SystemSettings, lockState: MonthLockState) {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    const locks = getLocalLocks();
    const index = locks.findIndex(l => l.id === lockState.id);
    if (index !== -1) {
      locks[index] = lockState;
    } else {
      locks.push(lockState);
    }
    saveLocalLocks(locks);
    return { success: true };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, {
      action: 'lock_month',
      data: { lockState }
    });
    const json = await res.json();
    return { success: json.success, error: json.error };
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

export async function apiUnlockMonth(settings: SystemSettings, employeeName: EmployeeName, month: string) {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    const locks = getLocalLocks();
    const id = `${employeeName}_${month}`;
    const filtered = locks.filter(l => l.id !== id);
    saveLocalLocks(filtered);
    return { success: true };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, {
      action: 'unlock_month',
      data: { employeeName, month }
    });
    const json = await res.json();
    return { success: json.success, error: json.error };
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

export async function apiSubmitRequest(settings: SystemSettings, request: AdjustmentRequest) {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    const requests = getLocalRequests();
    requests.push(request);
    saveLocalRequests(requests);
    return { success: true };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, {
      action: 'submit_request',
      data: { request }
    });
    const json = await res.json();
    return { success: json.success, error: json.error };
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

export async function apiUpdateRequestStatus(settings: SystemSettings, requestId: string, status: 'approved' | 'rejected') {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    const requests = getLocalRequests();
    const index = requests.findIndex(r => r.id === requestId);
    if (index !== -1) {
      requests[index].status = status;
      saveLocalRequests(requests);
      
      // If approved, create/edit the corresponding shift
      if (status === 'approved') {
        const req = requests[index];
        const shifts = getLocalShifts();
        const dateStr = req.date;
        const totalHours = calculateHours(req.inTime, req.outTime);
        
        let targetShiftId = req.shiftId || `shift_req_${req.id}`;
        
        const newShift: ShiftRecord = {
          id: targetShiftId,
          employeeName: req.employeeName,
          date: dateStr,
          inTime: req.inTime,
          outTime: req.outTime,
          totalHours,
          status: 'Manual',
          notes: req.notes,
          category: req.category || 'עבודה'
        };
        
        const shiftIdx = shifts.findIndex(s => s.id === targetShiftId);
        if (shiftIdx !== -1) {
          shifts[shiftIdx] = newShift;
        } else {
          shifts.push(newShift);
        }
        saveLocalShifts(shifts);
      }
    }
    return { success: true };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, {
      action: 'update_request_status',
      data: { requestId, status }
    });
    const json = await res.json();
    return { success: json.success, error: json.error };
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

/**
 * Handle Export Excel API
 * In Simulated Mode, generates and initiates client-side XLSX/CSV download
 */
export async function apiExportExcel(settings: SystemSettings) {
  if (settings.useSimulationMode || !settings.googleAppsScriptUrl) {
    // Generate simulated RTL Hebrew report
    const shifts = getLocalShifts();
    const employees = getLocalEmployees();
    const employeeNames = employees.map(e => e.name);
    const csvContent = generateHTMLReportTable(shifts, employeeNames);
    
    // Create an elegant HTML blob with full styling and download as an .xls file
    // which Excel loads perfectly, adhering exactly to our visual design requirements.
    const blob = new Blob([csvContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    link.href = url;
    link.download = `דוח_שעות_נוכחות_${dateStr}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    return {
      success: true,
      simulation: true,
      downloadUrl: url,
      name: `דוח_שעות_נוכחות_${dateStr}.xls`
    };
  }

  try {
    const res = await safeFetch(settings.googleAppsScriptUrl, { action: 'export_excel' });
    const json = await res.json();
    if (json.success && json.data) {
      return {
        success: true,
        spreadsheetUrl: json.data.spreadsheetUrl,
        downloadUrl: json.data.downloadUrl,
        name: json.data.name
      };
    }
    return json;
  } catch (error: any) {
    return { success: false, error: error.toString() };
  }
}

/**
 * Generate highly stylized HTML Table that Microsoft Excel loads natively as a beautifully formatted RTL workbook.
 */
function generateHTMLReportTable(shifts: ShiftRecord[], employeeNames?: string[]): string {
  const formattedEmps = employeeNames && employeeNames.length > 0 
    ? employeeNames 
    : Array.from(new Set(shifts.map(s => s.employeeName)));
  
  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; direction: rtl; }
        table { border-collapse: collapse; margin-bottom: 30px; direction: rtl; }
        th { font-weight: bold; font-size: 11pt; color: white; background-color: #475569; border: 1px solid #cbd5e1; padding: 8px; text-align: center; }
        td { font-size: 10pt; border: 1px solid #cbd5e1; padding: 6px; text-align: center; }
        .banner { font-size: 14pt; font-weight: bold; background-color: #334155; color: white; text-align: center; padding: 12px; }
        .zebra { background-color: #f8fafc; }
        .summary-label { font-weight: bold; text-align: left; background-color: #f1f5f9; padding-left: 15px; }
        .summary-val { font-weight: bold; background-color: #cbd5e1; }
      </style>
    </head>
    <body>
  `;

  formattedEmps.forEach(emp => {
    const empShifts = shifts
      .filter(s => s.employeeName === emp)
      .sort((a, b) => a.date.localeCompare(b.date));
      
    let sumHours = 0;

    html += `
      <h3>דוח נוכחות עבור: ${emp}</h3>
      <table border="1" style="width:100%; direction:rtl; text-align:center;">
        <thead>
          <tr>
            <th colspan="7" class="banner">ריכוז שעות עבודה חודשי - ${emp}</th>
          </tr>
          <tr>
            <th>מזהה משמרת</th>
            <th>תאריך</th>
            <th>כניסה</th>
            <th>יציאה</th>
            <th>סה"כ שעות</th>
            <th>סטטוס</th>
            <th>הערות</th>
          </tr>
        </thead>
        <tbody>
    `;

    empShifts.forEach((s, idx) => {
      const isZebra = idx % 2 === 0 ? 'class="zebra"' : '';
      const hrs = s.totalHours !== null ? s.totalHours : 0;
      sumHours += hrs;
      
      const statusLabel = s.status === 'Normal' ? 'רגיל' : (s.status === 'Manual' ? 'ידני' : 'תיקון אוטומטי');

      html += `
        <tr ${isZebra}>
          <td style="font-family: monospace;">${s.id}</td>
          <td>${s.date}</td>
          <td>${s.inTime}</td>
          <td>${s.outTime || 'פעיל'}</td>
          <td>${hrs.toFixed(2)}</td>
          <td>${statusLabel}</td>
          <td>${s.notes || ''}</td>
        </tr>
      `;
    });

    html += `
          <tr>
            <td colspan="4" class="summary-label">סה"כ שעות עבודה משולמות:</td>
            <td class="summary-val">${sumHours.toFixed(2)}</td>
            <td colspan="2" style="background-color: #f1f5f9;"></td>
          </tr>
        </tbody>
      </table>
      <br/><hr/><br/>
    `;
  });

  html += `
    </body>
    </html>
  `;
  return html;
}

/**
 * Generate highly stylized HTML Table for a single employee's selected month that Microsoft Excel loads natively as a beautifully formatted RTL workbook.
 */
export function generateEmployeeHTMLReportTable(employeeName: EmployeeName, shifts: ShiftRecord[], month: string): string {
  const empShifts = shifts
    .filter(s => s.employeeName === employeeName && s.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));
    
  let sumHours = 0;
  
  const [year, m] = month.split('-');
  const dateObj = new Date(Number(year), Number(m) - 1, 1);
  const formattedMonth = dateObj.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; direction: rtl; }
        table { border-collapse: collapse; margin-bottom: 30px; direction: rtl; }
        th { font-weight: bold; font-size: 11pt; color: white; background-color: #047857; border: 1px solid #cbd5e1; padding: 10px; text-align: center; }
        td { font-size: 10pt; border: 1px solid #cbd5e1; padding: 8px; text-align: center; }
        .banner { font-size: 14pt; font-weight: bold; background-color: #065f46; color: white; text-align: center; padding: 14px; }
        .zebra { background-color: #f0fdf4; }
        .summary-label { font-weight: bold; text-align: left; background-color: #f0fdf4; padding-left: 15px; }
        .summary-val { font-weight: bold; background-color: #a7f3d0; color: #065f46; }
      </style>
    </head>
    <body>
      <table border="1" style="width:100%; direction:rtl; text-align:center;">
        <thead>
          <tr>
            <th colspan="7" class="banner">ריכוז שעות עבודה חודשי - ${employeeName} (${formattedMonth})</th>
          </tr>
          <tr>
            <th>מזהה משמרת</th>
            <th>תאריך</th>
            <th>כניסה</th>
            <th>יציאה</th>
            <th>סה"כ שעות</th>
            <th>סטטוס</th>
            <th>הערות</th>
          </tr>
        </thead>
        <tbody>
  `;

  empShifts.forEach((s, idx) => {
    const isZebra = idx % 2 === 0 ? 'class="zebra"' : '';
    const hrs = s.totalHours !== null ? s.totalHours : 0;
    sumHours += hrs;
    
    const statusLabel = s.status === 'Normal' ? 'רגיל' : (s.status === 'Manual' ? 'ידני' : 'תיקון אוטומטי');

    html += `
      <tr ${isZebra}>
        <td style="font-family: monospace;">${s.id}</td>
        <td>${s.date}</td>
        <td>${s.inTime}</td>
        <td>${s.outTime || 'פעיל'}</td>
        <td>${hrs.toFixed(2)}</td>
        <td>${statusLabel}</td>
        <td>${s.notes || ''}</td>
      </tr>
    `;
  });

  html += `
        <tr>
          <td colspan="4" class="summary-label">סה"כ שעות עבודה משולמות לחודש ${formattedMonth}:</td>
          <td class="summary-val">${sumHours.toFixed(2)}</td>
          <td colspan="2" style="background-color: #f0fdf4;"></td>
        </tr>
      </tbody>
    </table>
  </body>
  </html>
  `;
  
  return html;
}

/**
 * Handle Export Employee Excel Client-Side
 */
export function apiExportEmployeeExcel(employeeName: EmployeeName, shifts: ShiftRecord[], month: string) {
  const htmlContent = generateEmployeeHTMLReportTable(employeeName, shifts, month);
  const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  
  const [year, m] = month.split('-');
  const dateObj = new Date(Number(year), Number(m) - 1, 1);
  const formattedMonthLabel = dateObj.toLocaleDateString('he-IL', { month: '2-digit', year: 'numeric' }).replace(/\//g, '_');
  
  link.download = `דוח_שעות_${employeeName.replace(/\s+/g, '_')}_${formattedMonthLabel}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  return {
    success: true,
    name: `דוח_שעות_${employeeName}_${formattedMonthLabel}.xls`
  };
}
