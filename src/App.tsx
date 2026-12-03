import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  History,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import {
  ConfirmationState,
  GoogleSpreadsheetFile,
  MonthShort,
  NavigationPage,
  Payment,
  PaymentMethod,
  SchoolSettings,
  Student,
} from './types/tuition';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  GoogleApiError,
  appendPaymentToSheet,
  appendPaymentsBatchToSheet,
  appendStudentToSheet,
  appendStudentsBatchToSheet,
  createTuitionSpreadsheet,
  deleteStudentRowFromSheet,
  ensureSpreadsheetStructure,
  fetchAllTuitionData,
  listAppSpreadsheets,
  saveSettingsToSheet,
  syncMonthlySummarySheet,
  updateStudentRowInSheet,
} from './services/googleSheets';
import {
  generateNextPaymentId,
  generateNextStudentId,
  getAvailableYears,
} from './utils/calculations';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ConfirmationModal } from './components/ConfirmationModal';
import { SpreadsheetSetupView } from './components/SpreadsheetSetupView';
import { StudentFormModal } from './components/StudentFormModal';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { StudentHistoryDrawer } from './components/StudentHistoryDrawer';
import { ExcelImportModal } from './components/ExcelImportModal';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { MonthlyPaymentsPage } from './pages/MonthlyPaymentsPage';
import { PaymentHistoryPage } from './pages/PaymentHistoryPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const SPREADSHEET_STORAGE_PREFIX = 'tuitionledger_sheet_id_';

export default function App() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(null);
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string>('');
  const [availableSheets, setAvailableSheets] = useState<GoogleSpreadsheetFile[]>([]);
  const [isLoadingSheetList, setIsLoadingSheetList] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>({
    schoolName: 'Springfield Academy',
    currency: 'USD',
    academicYear: new Date().getFullYear(),
    defaultMonthlyFee: 50,
  });
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear()
  );

  const [activePage, setActivePage] = useState<NavigationPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Modals & Drawers
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalStudentId, setPaymentModalStudentId] = useState<
    string | undefined
  >(undefined);
  const [paymentModalMonth, setPaymentModalMonth] = useState<
    MonthShort | undefined
  >(undefined);
  const [historyDrawerStudent, setHistoryDrawerStudent] =
    useState<Student | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(
    null
  );
  const [importModalOpen, setImportModalOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const handleApiError = useCallback((err: unknown, fallback: string) => {
    if (err instanceof GoogleApiError && err.status === 401) {
      clearCachedToken();
      setNeedsAuth(true);
      setErrorMessage(
        'Your Google session expired. Please sign in again to continue syncing with Google Sheets.'
      );
      return;
    }
    setErrorMessage(err instanceof Error ? err.message : fallback);
  }, []);

  const loadSpreadsheetList = useCallback(
    async (token: string) => {
      setIsLoadingSheetList(true);
      try {
        const files = await listAppSpreadsheets(token);
        setAvailableSheets(files);
      } catch (err) {
        handleApiError(err, 'Could not list spreadsheets from Google Drive.');
      } finally {
        setIsLoadingSheetList(false);
      }
    },
    [handleApiError]
  );

  const loadDataFromSpreadsheet = useCallback(
    async (token: string, targetSheetId: string, uid?: string) => {
      setIsLoadingData(true);
      setErrorMessage(null);
      try {
        const data = await fetchAllTuitionData(token, targetSheetId);
        setSpreadsheetId(targetSheetId);
        setSpreadsheetTitle(data.title);
        setStudents(data.students);
        setPayments(data.payments);
        setSettings(data.settings);
        setSelectedYear(data.settings.academicYear);
        setLastSyncedAt(new Date().toLocaleTimeString());
        if (uid) {
          localStorage.setItem(`${SPREADSHEET_STORAGE_PREFIX}${uid}`, targetSheetId);
        }
      } catch (err) {
        handleApiError(err, 'Failed to read data from Google Sheets.');
      } finally {
        setIsLoadingData(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setNeedsAuth(false);
        setAuthChecked(true);
        const savedId = localStorage.getItem(
          `${SPREADSHEET_STORAGE_PREFIX}${authedUser.uid}`
        );
        if (savedId) {
          loadDataFromSpreadsheet(token, savedId, authedUser.uid);
        } else {
          loadSpreadsheetList(token);
        }
      },
      () => {
        setNeedsAuth(true);
        setAuthChecked(true);
      }
    );
    return () => unsubscribe();
  }, [loadDataFromSpreadsheet, loadSpreadsheetList]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMessage(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        const savedId = localStorage.getItem(
          `${SPREADSHEET_STORAGE_PREFIX}${result.user.uid}`
        );
        if (savedId) {
          await loadDataFromSpreadsheet(
            result.accessToken,
            savedId,
            result.user.uid
          );
        } else {
          await loadSpreadsheetList(result.accessToken);
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setSpreadsheetId(null);
    setSpreadsheetTitle('');
    setStudents([]);
    setPayments([]);
    setNeedsAuth(true);
  };

  const handleCreateSpreadsheet = async (initialSettings: SchoolSettings) => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setErrorMessage(null);
    try {
      const created = await createTuitionSpreadsheet(token, initialSettings);
      await loadDataFromSpreadsheet(
        token,
        created.spreadsheetId,
        user?.uid
      );
      showToast('Created and connected new 4-sheet Google Spreadsheet.');
    } catch (err) {
      handleApiError(err, 'Failed to create Google Spreadsheet.');
    }
  };

  const handleConnectExistingSpreadsheet = async (targetId: string) => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setErrorMessage(null);
    try {
      const prep = await ensureSpreadsheetStructure(token, targetId, settings);
      await loadDataFromSpreadsheet(token, targetId, user?.uid);
      if (prep.createdSheets.length > 0) {
        showToast(
          `Connected and initialized missing sheets: ${prep.createdSheets.join(', ')}`
        );
      } else {
        showToast('Connected to Google Spreadsheet.');
      }
    } catch (err) {
      handleApiError(err, 'Failed to connect to the specified Google Spreadsheet.');
    }
  };

  const handleRefresh = async () => {
    const token = await getAccessToken();
    if (!token || !spreadsheetId) {
      setNeedsAuth(true);
      return;
    }
    await loadDataFromSpreadsheet(token, spreadsheetId, user?.uid);
    showToast('Synced latest records from Google Sheets.');
  };

  // Student CRUD
  const handleSaveStudent = async (studentData: Student, isEdit: boolean) => {
    const token = await getAccessToken();
    if (!token || !spreadsheetId) {
      setNeedsAuth(true);
      return;
    }

    if (!isEdit) {
      // Prevent duplicate Student ID
      const safeId = students.some(
        (s) => s.studentId.toUpperCase() === studentData.studentId.toUpperCase()
      )
        ? generateNextStudentId(students)
        : studentData.studentId;
      const newStudent: Student = { ...studentData, studentId: safeId };

      setIsSyncing(true);
      try {
        await appendStudentToSheet(token, spreadsheetId, newStudent);
        const updatedStudents = [...students, newStudent];
        setStudents(updatedStudents);
        await syncMonthlySummarySheet(
          token,
          spreadsheetId,
          updatedStudents,
          payments,
          selectedYear
        );
        setLastSyncedAt(new Date().toLocaleTimeString());
        showToast(`Added ${newStudent.studentName} (${newStudent.studentId}) to Google Sheets.`);
      } catch (err) {
        handleApiError(err, 'Failed to add student to Google Sheets.');
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    // Explicit user confirmation required before mutating an existing Google Sheet row
    setConfirmation({
      isOpen: true,
      title: 'Update Student in Google Sheets?',
      message: `Confirm updating "${studentData.studentName}" (${studentData.studentId}) in your Students and Monthly Summary sheets.`,
      details: [
        `Class: ${studentData.classGroup}`,
        `Monthly Fee: ${studentData.monthlyFee} ${settings.currency}`,
        `Status: ${studentData.status}`,
      ],
      confirmLabel: 'Confirm Update',
      variant: 'primary',
      onConfirm: async () => {
        const freshToken = await getAccessToken();
        if (!freshToken || !spreadsheetId) {
          setNeedsAuth(true);
          return;
        }
        setIsSyncing(true);
        try {
          await updateStudentRowInSheet(freshToken, spreadsheetId, studentData);
          const updatedStudents = students.map((s) =>
            s.studentId === studentData.studentId ? studentData : s
          );
          setStudents(updatedStudents);
          await syncMonthlySummarySheet(
            freshToken,
            spreadsheetId,
            updatedStudents,
            payments,
            selectedYear
          );
          setLastSyncedAt(new Date().toLocaleTimeString());
          showToast(`Updated ${studentData.studentName} in Google Sheets.`);
        } catch (err) {
          handleApiError(err, 'Failed to update student in Google Sheets.');
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleDeleteStudent = (student: Student) => {
    setConfirmation({
      isOpen: true,
      title: 'Delete Student from Google Sheets?',
      message: `Are you sure you want to remove "${student.studentName}" (${student.studentId}) from the Students sheet?`,
      details: [
        'The student row will be permanently removed from the Students sheet and Monthly Summary.',
        'Historical transaction rows in the Payments sheet are preserved for financial audit integrity.',
      ],
      confirmLabel: 'Delete Student',
      variant: 'danger',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token || !spreadsheetId) {
          setNeedsAuth(true);
          return;
        }
        setIsSyncing(true);
        try {
          await deleteStudentRowFromSheet(token, spreadsheetId, student.studentId);
          const updatedStudents = students.filter(
            (s) => s.studentId !== student.studentId
          );
          setStudents(updatedStudents);
          await syncMonthlySummarySheet(
            token,
            spreadsheetId,
            updatedStudents,
            payments,
            selectedYear
          );
          setLastSyncedAt(new Date().toLocaleTimeString());
          showToast(`Deleted ${student.studentName} from Students sheet.`);
        } catch (err) {
          handleApiError(err, 'Failed to delete student from Google Sheets.');
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  // Record Payment (Append-only)
  const handleRecordPayment = async (payload: {
    studentId: string;
    studentName: string;
    month: MonthShort;
    year: number;
    amountPaid: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    notes: string;
  }) => {
    const token = await getAccessToken();
    if (!token || !spreadsheetId) {
      setNeedsAuth(true);
      throw new Error('Please sign in with Google first.');
    }

    const paymentId = generateNextPaymentId(payments);
    const newPayment: Payment = {
      paymentId,
      ...payload,
    };

    setIsSyncing(true);
    try {
      await appendPaymentToSheet(token, spreadsheetId, newPayment);
      const updatedPayments = [...payments, newPayment];
      setPayments(updatedPayments);
      await syncMonthlySummarySheet(
        token,
        spreadsheetId,
        students,
        updatedPayments,
        selectedYear
      );
      setLastSyncedAt(new Date().toLocaleTimeString());
      showToast(
        `Recorded ${newPayment.paymentId} for ${newPayment.studentName} (${newPayment.month} ${newPayment.year}).`
      );
    } catch (err) {
      handleApiError(err, 'Failed to save payment to Google Sheets.');
      throw err;
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveSettingsWithConfirm = (newSettings: SchoolSettings) => {
    setConfirmation({
      isOpen: true,
      title: 'Save School Settings to Google Sheets?',
      message:
        'This will overwrite the configuration row in Sheet 4 (Settings) of your connected Google Spreadsheet.',
      details: [
        `School Name: ${newSettings.schoolName}`,
        `Currency: ${newSettings.currency}`,
        `Academic Year: ${newSettings.academicYear}`,
        `Default Monthly Fee: ${newSettings.defaultMonthlyFee}`,
      ],
      confirmLabel: 'Save Settings',
      variant: 'primary',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token || !spreadsheetId) {
          setNeedsAuth(true);
          return;
        }
        setIsSyncing(true);
        try {
          await saveSettingsToSheet(token, spreadsheetId, newSettings);
          setSettings(newSettings);
          setSelectedYear(newSettings.academicYear);
          setLastSyncedAt(new Date().toLocaleTimeString());
          showToast('Saved settings to Google Sheets.');
        } catch (err) {
          handleApiError(err, 'Failed to save settings.');
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleRebuildSummaryWithConfirm = () => {
    setConfirmation({
      isOpen: true,
      title: 'Rebuild Monthly Summary Sheet?',
      message:
        'This will clear and recalculate all rows in the "Monthly Summary" sheet using your live Students and Payments data.',
      confirmLabel: 'Rebuild Summary',
      variant: 'primary',
      onConfirm: async () => {
        const token = await getAccessToken();
        if (!token || !spreadsheetId) {
          setNeedsAuth(true);
          return;
        }
        setIsSyncing(true);
        try {
          await ensureSpreadsheetStructure(token, spreadsheetId, settings);
          await syncMonthlySummarySheet(
            token,
            spreadsheetId,
            students,
            payments,
            selectedYear
          );
          setLastSyncedAt(new Date().toLocaleTimeString());
          showToast('Rebuilt Monthly Summary sheet in Google Sheets.');
        } catch (err) {
          handleApiError(err, 'Failed to rebuild Monthly Summary sheet.');
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleBatchImport = async (payload: {
    studentsToAdd: Student[];
    paymentsToAdd: Payment[];
  }) => {
    const token = await getAccessToken();
    if (!token || !spreadsheetId) {
      setNeedsAuth(true);
      return;
    }
    setIsSyncing(true);
    try {
      await appendStudentsBatchToSheet(
        token,
        spreadsheetId,
        payload.studentsToAdd
      );
      await appendPaymentsBatchToSheet(
        token,
        spreadsheetId,
        payload.paymentsToAdd
      );
      const updatedStudents = [...students, ...payload.studentsToAdd];
      const updatedPayments = [...payments, ...payload.paymentsToAdd];
      setStudents(updatedStudents);
      setPayments(updatedPayments);
      await syncMonthlySummarySheet(
        token,
        spreadsheetId,
        updatedStudents,
        updatedPayments,
        selectedYear
      );
      setLastSyncedAt(new Date().toLocaleTimeString());
      showToast(
        `Imported ${payload.studentsToAdd.length} students and ${payload.paymentsToAdd.length} payments to Google Sheets.`
      );
    } catch (err) {
      handleApiError(err, 'Failed to import Excel data into Google Sheets.');
    } finally {
      setIsSyncing(false);
    }
  };

  const existingClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.classGroup) set.add(s.classGroup);
    }
    return Array.from(set).sort();
  }, [students]);

  const availableYears = useMemo(
    () => getAvailableYears(payments, settings.academicYear),
    [payments, settings.academicYear]
  );

  const nextStudentId = useMemo(
    () => generateNextStudentId(students),
    [students]
  );

  const openRecordPayment = (studentId?: string, month?: MonthShort) => {
    setPaymentModalStudentId(studentId);
    setPaymentModalMonth(month);
    setPaymentModalOpen(true);
  };

  const navItems: Array<{
    id: NavigationPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'monthly-payments', label: 'Monthly Payments', icon: CalendarDays },
    { id: 'payment-history', label: 'Payment History', icon: History },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Google Sheets Settings', icon: Settings },
  ];

  // 1. Auth Loading Gate
  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-500">Initializing session...</div>
      </div>
    );
  }

  // 2. Sign In Screen (Required when unauthenticated or token expired)
  if (needsAuth) {
    return (
      <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                TuitionLedger
              </h1>
              <p className="text-xs text-slate-500">
                Student Tuition Payment Management
              </p>
            </div>
          </div>

          <h2 className="mt-6 text-lg font-semibold text-slate-900">
            Connect your Google account
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sign in with Google to create or open your 4-sheet tuition database
            (Students, Payments, Monthly Summary, and Settings) directly in Google
            Sheets.
          </p>

          {errorMessage && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          <div className="mt-6">
            <GoogleSignInButton
              onClick={handleLogin}
              disabled={isLoggingIn}
              label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
            />
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500 space-y-1.5">
            <p>
              <strong>12-Month Tracking:</strong> Paid, partial, and unpaid month tracking with append-only payment logs.
            </p>
            <p>
              <strong>Financial Exports:</strong> Download monthly and yearly tuition reports as PDF, Excel (.xlsx), or CSV.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. Spreadsheet Connection / Setup Screen
  if (!spreadsheetId) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              TuitionLedger
            </span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Sign Out ({user?.email})
          </button>
        </header>

        <SpreadsheetSetupView
          userEmail={user?.email}
          availableSheets={availableSheets}
          isLoadingList={isLoadingSheetList}
          onRefreshList={async () => {
            const token = await getAccessToken();
            if (token) await loadSpreadsheetList(token);
          }}
          onCreateNew={handleCreateSpreadsheet}
          onConnectExisting={handleConnectExistingSpreadsheet}
          error={errorMessage}
        />
      </div>
    );
  }

  // 4. Main SaaS Workspace Layout
  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shrink-0">
            <GraduationCap className="h-4 w-4" />
          </div>
          <span className="truncate text-base font-bold tracking-tight text-slate-900">
            {settings.schoolName}
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-blue-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2">
          <a
            href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-blue-600 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="truncate">{spreadsheetTitle || 'Google Sheet'}</span>
          </a>
          <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white border-r border-slate-200">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <span className="text-base font-bold text-slate-900">
                  {settings.schoolName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActivePage(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-600'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="hidden sm:inline font-medium text-slate-700">
                Tuition Management
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {navItems.find((n) => n.id === activePage)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label className="sr-only" htmlFor="global-academic-year">
              Academic Year
            </label>
            <select
              id="global-academic-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium tabular-nums text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoadingData || isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              title="Sync with Google Sheets"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isLoadingData || isSyncing ? 'animate-spin text-blue-600' : ''
                }`}
              />
              <span className="hidden sm:inline">
                {isSyncing ? 'Syncing...' : 'Sync'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openRecordPayment()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Record Payment
            </button>
          </div>
        </header>

        {/* Global Error / Toast Banners */}
        {errorMessage && (
          <div className="mx-4 mt-4 sm:mx-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-700">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="rounded p-1 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-40 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 shadow-lg">
            {toastMessage}
          </div>
        )}

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {isLoadingData ? (
            <div className="space-y-4">
              <div className="h-8 w-64 rounded-lg bg-slate-200/70 animate-pulse" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardPage
                  students={students}
                  payments={payments}
                  settings={settings}
                  selectedYear={selectedYear}
                  onNavigate={(p) => setActivePage(p)}
                  onOpenRecordPayment={openRecordPayment}
                />
              )}

              {activePage === 'students' && (
                <StudentsPage
                  students={students}
                  currency={settings.currency}
                  onAddStudent={() => {
                    setEditingStudent(null);
                    setStudentModalOpen(true);
                  }}
                  onImportExcel={() => setImportModalOpen(true)}
                  onEditStudent={(stu) => {
                    setEditingStudent(stu);
                    setStudentModalOpen(true);
                  }}
                  onDeleteStudent={handleDeleteStudent}
                  onViewHistory={(stu) => setHistoryDrawerStudent(stu)}
                />
              )}

              {activePage === 'monthly-payments' && (
                <MonthlyPaymentsPage
                  students={students}
                  payments={payments}
                  selectedYear={selectedYear}
                  currency={settings.currency}
                  onSelectCell={(studentId, month) =>
                    openRecordPayment(studentId, month)
                  }
                  onViewStudentHistory={(stu) => setHistoryDrawerStudent(stu)}
                  onRecordPayment={() => openRecordPayment()}
                />
              )}

              {activePage === 'payment-history' && (
                <PaymentHistoryPage
                  payments={payments}
                  students={students}
                  selectedYear={selectedYear}
                  availableYears={availableYears}
                  currency={settings.currency}
                  onRecordPayment={() => openRecordPayment()}
                />
              )}

              {activePage === 'reports' && (
                <ReportsPage
                  students={students}
                  payments={payments}
                  settings={settings}
                  selectedYear={selectedYear}
                  availableYears={availableYears}
                />
              )}

              {activePage === 'settings' && (
                <SettingsPage
                  userEmail={user?.email}
                  userName={user?.displayName}
                  spreadsheetId={spreadsheetId}
                  spreadsheetTitle={spreadsheetTitle}
                  settings={settings}
                  lastSyncedAt={lastSyncedAt}
                  onSaveSettings={handleSaveSettingsWithConfirm}
                  onRebuildSummary={handleRebuildSummaryWithConfirm}
                  onImportExcel={() => setImportModalOpen(true)}
                  onSwitchSpreadsheet={async () => {
                    if (user?.uid) {
                      localStorage.removeItem(
                        `${SPREADSHEET_STORAGE_PREFIX}${user.uid}`
                      );
                    }
                    setSpreadsheetId(null);
                    const token = await getAccessToken();
                    if (token) await loadSpreadsheetList(token);
                  }}
                  onRefreshFromSheets={handleRefresh}
                  onSignOut={handleSignOut}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <StudentFormModal
        isOpen={studentModalOpen}
        editingStudent={editingStudent}
        nextStudentId={nextStudentId}
        defaultMonthlyFee={settings.defaultMonthlyFee}
        existingClasses={existingClasses}
        onClose={() => {
          setStudentModalOpen(false);
          setEditingStudent(null);
        }}
        onSubmit={handleSaveStudent}
      />

      <RecordPaymentModal
        isOpen={paymentModalOpen}
        students={students}
        payments={payments}
        currency={settings.currency}
        initialStudentId={paymentModalStudentId}
        initialMonth={paymentModalMonth}
        initialYear={selectedYear}
        onClose={() => setPaymentModalOpen(false)}
        onSubmit={handleRecordPayment}
      />

      <StudentHistoryDrawer
        student={historyDrawerStudent}
        payments={payments}
        selectedYear={selectedYear}
        currency={settings.currency}
        onClose={() => setHistoryDrawerStudent(null)}
        onRecordPayment={(stuId, month) => {
          openRecordPayment(stuId, month);
        }}
      />

      <ConfirmationModal
        state={confirmation}
        onClose={() => setConfirmation(null)}
      />

      <ExcelImportModal
        isOpen={importModalOpen}
        existingStudents={students}
        existingPayments={payments}
        settings={settings}
        selectedYear={selectedYear}
        onClose={() => setImportModalOpen(false)}
        onImportConfirm={handleBatchImport}
      />
    </div>
  );
}
