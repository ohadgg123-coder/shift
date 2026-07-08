/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type EmployeeName = string;

export interface Employee {
  id: string; // Unique Employee ID (e.g. 1001, 1002)
  name: string; // First Name (שם פרטי)
}

export type RecordStatus = 'Normal' | 'Manual' | 'Auto-Fixed';

export type ShiftCategory = 'עבודה' | 'חופש' | 'מחלה' | 'מילואים' | 'חג';

export interface ShiftRecord {
  id: string;
  employeeName: EmployeeName;
  date: string; // YYYY-MM-DD
  inTime: string; // HH:MM
  outTime: string | null; // HH:MM or null if active
  totalHours: number | null;
  status: RecordStatus;
  notes?: string;
  category?: ShiftCategory;
}

export interface MonthLockState {
  id: string; // employeeName + "_" + YYYY-MM
  employeeName: EmployeeName;
  month: string; // YYYY-MM
  locked: boolean;
  lockedAt?: string;
  lockedBy?: string;
}

export interface AdjustmentRequest {
  id: string;
  employeeName: EmployeeName;
  date: string;
  inTime: string;
  outTime: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  category?: ShiftCategory;
  shiftId?: string;
}

export interface SystemSettings {
  googleAppsScriptUrl: string;
  useSimulationMode: boolean;
  adminPasscode: string;
}
