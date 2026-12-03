import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FolderOpen,
  Link2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { GoogleSpreadsheetFile, SchoolSettings } from '../types/tuition';
import { extractSpreadsheetId } from '../utils/calculations';

interface SpreadsheetSetupViewProps {
  userEmail?: string | null;
  availableSheets: GoogleSpreadsheetFile[];
  isLoadingList: boolean;
  onRefreshList: () => void;
  onCreateNew: (settings: SchoolSettings) => Promise<void>;
  onConnectExisting: (spreadsheetId: string) => Promise<void>;
  error: string | null;
}

export const SpreadsheetSetupView: React.FC<SpreadsheetSetupViewProps> = ({
  userEmail,
  availableSheets,
  isLoadingList,
  onRefreshList,
  onCreateNew,
  onConnectExisting,
  error,
}) => {
  const [schoolName, setSchoolName] = useState('Springfield Academy');
  const [currency, setCurrency] = useState('USD');
  const [academicYear, setAcademicYear] = useState(
    new Date().getFullYear()
  );
  const [defaultMonthlyFee, setDefaultMonthlyFee] = useState(50);
  const [manualInput, setManualInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    try {
      await onCreateNew({
        schoolName: schoolName.trim() || 'My School',
        currency,
        academicYear,
        defaultMonthlyFee,
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleManualConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(manualInput);
    if (!id) return;
    setIsBusy(true);
    try {
      await onConnectExisting(id);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-sm font-medium text-blue-600">
          Google Sheets Database Setup
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Connect or create your tuition spreadsheet
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Signed in as <span className="font-medium text-slate-900">{userEmail}</span>.
          All student profiles, monthly payments, summaries, and school settings are
          stored directly in a 4-sheet Google Spreadsheet in your Google Drive.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Create New Spreadsheet */}
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Plus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Create New Tuition Spreadsheet
              </h2>
              <p className="text-xs text-slate-500">
                Automatically initializes Students, Payments, Monthly Summary, and Settings tabs
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                School / Center Name
              </label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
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
                  Academic Year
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
                  Monthly Fee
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
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            {isBusy ? 'Creating Google Sheet...' : 'Create & Connect Spreadsheet'}
          </button>
        </form>

        {/* Connect Existing Spreadsheet */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <FolderOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Open Existing Spreadsheet
                </h2>
                <p className="text-xs text-slate-500">
                  Select a spreadsheet or paste a Google Sheets URL / ID
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRefreshList}
              disabled={isLoadingList}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 transition-colors"
              title="Refresh spreadsheets"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoadingList ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          <form onSubmit={handleManualConnect} className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Spreadsheet ID or Google Sheets URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <button
                type="submit"
                disabled={isBusy || !manualInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Link2 className="h-4 w-4" />
                Connect
              </button>
            </div>
          </form>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Recent Spreadsheets Created With This App
            </p>
            {isLoadingList ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Loading spreadsheets from Google Drive...
              </div>
            ) : availableSheets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-5 px-4 text-center text-xs text-slate-500">
                No spreadsheets found yet. Create a new tuition spreadsheet on the
                left to get started.
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                {availableSheets.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setIsBusy(true);
                      onConnectExisting(file.id).finally(() => setIsBusy(false));
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-blue-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="truncate text-sm font-medium text-slate-900">
                        {file.name}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-blue-600 shrink-0">
                      Connect
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
