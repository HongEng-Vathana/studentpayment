import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  ExternalLink,
  FolderSync,
  LogOut,
  RefreshCw,
  Save,
  Upload,
} from 'lucide-react';
import { SchoolSettings } from '../types/tuition';

interface SettingsPageProps {
  userEmail?: string | null;
  userName?: string | null;
  spreadsheetId: string;
  spreadsheetTitle: string;
  settings: SchoolSettings;
  lastSyncedAt: string | null;
  onSaveSettings: (newSettings: SchoolSettings) => void;
  onRebuildSummary: () => void;
  onImportExcel: () => void;
  onSwitchSpreadsheet: () => void;
  onRefreshFromSheets: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const APPS_SCRIPT_CODE = `// Optional Google Apps Script Companion for TuitionLedger
// Deploy as Web App if you prefer an Apps Script endpoint alongside the 4-sheet workbook.

const SHEETS = {
  STUDENTS: 'Students',
  PAYMENTS: 'Payments',
  SUMMARY: 'Monthly Summary',
  SETTINGS: 'Settings'
};

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const schemas = {
    'Students': ['StudentID','StudentName','Gender','Phone','Class','MonthlyFee','RegistrationDate','Status','Notes'],
    'Payments': ['PaymentID','StudentID','StudentName','Month','Year','AmountPaid','PaymentDate','PaymentMethod','Notes'],
    'Monthly Summary': ['StudentID','StudentName','Year','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','TotalPaid','TotalExpected','Balance'],
    'Settings': ['SchoolName','Currency','AcademicYear','MonthlyFee']
  };
  Object.keys(schemas).forEach(name => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(schemas[name]);
      sheet.setFrozenRows(1);
    }
  });
}

function doGet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const readSheet = (name) => {
    const sheet = ss.getSheetByName(name);
    return sheet ? sheet.getDataRange().getValues() : [];
  };
  return ContentService.createTextOutput(JSON.stringify({
    students: readSheet(SHEETS.STUDENTS),
    payments: readSheet(SHEETS.PAYMENTS),
    summary: readSheet(SHEETS.SUMMARY),
    settings: readSheet(SHEETS.SETTINGS)
  })).setMimeType(ContentService.MimeType.JSON);
}`;

export const SettingsPage: React.FC<SettingsPageProps> = ({
  userEmail,
  userName,
  spreadsheetId,
  spreadsheetTitle,
  settings,
  lastSyncedAt,
  onSaveSettings,
  onRebuildSummary,
  onImportExcel,
  onSwitchSpreadsheet,
  onRefreshFromSheets,
  onSignOut,
}) => {
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [currency, setCurrency] = useState(settings.currency);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [defaultMonthlyFee, setDefaultMonthlyFee] = useState(
    settings.defaultMonthlyFee
  );
  const [showAppsScript, setShowAppsScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setCurrency(settings.currency);
    setAcademicYear(settings.academicYear);
    setDefaultMonthlyFee(settings.defaultMonthlyFee);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      schoolName: schoolName.trim() || 'My School',
      currency,
      academicYear,
      defaultMonthlyFee: Number(defaultMonthlyFee) || 0,
    });
  };

  const handleCopyScript = async () => {
    await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Google Sheets Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your connected Google Spreadsheet database, school preferences, and summary synchronization
        </p>
      </div>

      {/* Connected Google Sheet Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {spreadsheetTitle || 'Connected Google Spreadsheet'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 font-mono break-all">
                ID: {spreadsheetId}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Account: {userName ? `${userName} (${userEmail})` : userEmail}
                {lastSyncedAt ? ` · Last synced: ${lastSyncedAt}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Open in Google Sheets
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={async () => {
                setIsRefreshing(true);
                try {
                  await onRefreshFromSheets();
                } finally {
                  setIsRefreshing(false);
                }
              }}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              Reload Data
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 text-xs">
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold text-slate-800 block">Sheet 1</span>
            <span className="text-slate-500">Students</span>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold text-slate-800 block">Sheet 2</span>
            <span className="text-slate-500">Payments</span>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold text-slate-800 block">Sheet 3</span>
            <span className="text-slate-500">Monthly Summary</span>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold text-slate-800 block">Sheet 4</span>
            <span className="text-slate-500">Settings</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRebuildSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <FolderSync className="h-3.5 w-3.5 text-blue-600" />
              Rebuild Monthly Summary Sheet
            </button>
            <button
              type="button"
              onClick={onImportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Upload className="h-3.5 w-3.5 text-emerald-600" />
              Import Excel / CSV
            </button>
            <button
              type="button"
              onClick={onSwitchSpreadsheet}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Switch or Create Spreadsheet
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100/70 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* School & Default Fee Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            School & Tuition Configuration (Sheet 4: Settings)
          </h2>
          <p className="text-xs text-slate-500">
            Changes are written directly to the Settings tab of your connected Google Sheet
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              School Name
            </label>
            <input
              type="text"
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="USD">USD ($)</option>
              <option value="KHR">KHR (៛)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="THB">THB (฿)</option>
              <option value="SGD">SGD (S$)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Academic Year
            </label>
            <input
              type="number"
              min={2020}
              max={2040}
              required
              value={academicYear}
              onChange={(e) =>
                setAcademicYear(parseInt(e.target.value, 10) || 2026)
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Monthly Tuition Fee
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={defaultMonthlyFee}
              onChange={(e) =>
                setDefaultMonthlyFee(parseFloat(e.target.value) || 0)
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Save className="h-4 w-4" />
            Save Settings to Google Sheets
          </button>
        </div>
      </form>

      {/* Collapsible Google Apps Script Companion Reference */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAppsScript((v) => !v)}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-slate-50/60 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Code2 className="h-4 w-4 text-slate-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Google Apps Script Companion (Code.gs)
              </h2>
              <p className="text-xs text-slate-500">
                Optional Apps Script template matching the exact 4-sheet database schema
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-blue-600">
            {showAppsScript ? 'Hide Script' : 'View Script'}
          </span>
        </button>

        {showAppsScript && (
          <div className="border-t border-slate-100 bg-slate-950 p-4 text-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs text-slate-400">Code.gs</span>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
              >
                {copiedScript ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Code
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
              {APPS_SCRIPT_CODE}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
