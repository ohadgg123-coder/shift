/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Clock, Lock, Shield, User, AlertCircle, Key, RefreshCw } from 'lucide-react';
import { Employee, SystemSettings } from '../types';

interface LoginScreenProps {
  employees: Employee[];
  settings: SystemSettings;
  onLoginSuccess: (employee: Employee) => void;
  onAdminLogin: () => void;
  isLoading: boolean;
  onManualRefresh: () => void;
}

export default function LoginScreen({
  employees,
  settings,
  onLoginSuccess,
  onAdminLogin,
  isLoading,
  onManualRefresh,
}: LoginScreenProps) {
  const [firstName, setFirstName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = firstName.trim();
    const trimmedId = employeeId.trim();

    if (!trimmedName || !trimmedId) {
      setError('אנא מלא את כל השדות');
      return;
    }

    // Dynamic database validation
    const matchedEmployee = employees.find(
      (emp) =>
        emp.name.toLowerCase() === trimmedName.toLowerCase() &&
        emp.id.toString() === trimmedId
    );

    if (matchedEmployee) {
      onLoginSuccess(matchedEmployee);
    } else {
      setError('פרטי ההתחברות שגויים. אנא ודא שהשם והמספר עובד נכונים.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-center items-center p-4 md:p-6 select-none" id="login-container">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col"
        id="login-card"
      >
        {/* Header Branding */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="bg-indigo-600 p-3.5 rounded-2xl text-white shadow-md shadow-indigo-100 mb-4 animate-pulse">
            <Clock className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#2D3436] tracking-tight">שעון נוכחות פרילנס</h1>
          <p className="text-xs text-slate-400 mt-1 font-medium">כניסת עובדים מהירה ומאובטחת</p>
        </div>

        {/* Status / Mode Indicator */}
        <div className="mb-6 p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold">
          <span className="flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-indigo-500" />
            <span>{settings.useSimulationMode ? 'מצב סימולציה פעיל' : 'מחובר ל-Google Sheets'}</span>
          </span>
          <button 
            onClick={onManualRefresh}
            disabled={isLoading}
            className="text-indigo-600 hover:text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>רענן נתונים</span>
          </button>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-5" id="login-form">
          <div>
            <label htmlFor="first-name-input" className="block text-xs font-bold text-slate-500 mb-1.5">
              שם פרטי עובד (שם מדוייק)
            </label>
            <div className="relative">
              <User className="absolute right-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                id="first-name-input"
                type="text"
                dir="rtl"
                placeholder="לדוגמה: עובד א"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-sm font-semibold text-[#2D3436] transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="employee-id-input" className="block text-xs font-bold text-slate-500 mb-1.5">
              מספר עובד
            </label>
            <div className="relative">
              <Key className="absolute right-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                id="employee-id-input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="לדוגמה: 1111"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-500 text-sm font-semibold tracking-widest font-mono text-[#2D3436] transition-all"
                required
              />
            </div>
          </div>

          {/* Error Message Display */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-rose-50 border border-rose-100 text-rose-800 rounded-xl text-xs flex items-start gap-2.5"
              id="login-error-banner"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span className="leading-relaxed font-semibold">{error}</span>
            </motion.div>
          )}

          <button
            type="submit"
            id="btn-login-submit"
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-md shadow-indigo-100 transition-all cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <span>כניסה למערכת</span>
          </button>
        </form>

        {/* Admin Section Access Shortcut */}
        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col items-center">
          <p className="text-[10px] text-slate-400 font-bold">הנך מנהל המערכת?</p>
          <button
            onClick={onAdminLogin}
            id="btn-login-admin-switch"
            className="mt-2 flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>כניסת מנהל</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
