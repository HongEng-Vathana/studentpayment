import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Percent,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FULL_MONTH_NAMES,
  MONTHS,
  MonthShort,
  Payment,
  SchoolSettings,
  Student,
} from '../types/tuition';
import { computeStudentYearSummary, formatCurrency } from '../utils/calculations';

interface DashboardPageProps {
  students: Student[];
  payments: Payment[];
  settings: SchoolSettings;
  selectedYear: number;
  onNavigate: (
    page:
      | 'students'
      | 'monthly-payments'
      | 'payment-history'
      | 'reports'
  ) => void;
  onOpenRecordPayment: (studentId?: string, month?: MonthShort) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  students,
  payments,
  settings,
  selectedYear,
  onNavigate,
  onOpenRecordPayment,
}) => {
  const currentMonthShort = MONTHS[new Date().getMonth()];
  const [focusMonth, setFocusMonth] = useState<MonthShort>(currentMonthShort);

  const metrics = useMemo(() => {
    const totalStudents = students.length;
    const activeStudents = students.filter((s) => s.status === 'Active');
    const summaries = activeStudents.map((s) =>
      computeStudentYearSummary(s, payments, selectedYear)
    );

    const totalExpected = summaries.reduce((sum, s) => sum + s.totalExpected, 0);
    const totalCollected = summaries.reduce((sum, s) => sum + s.totalPaid, 0);
    const totalOutstanding = Math.max(0, totalExpected - totalCollected);
    const completionRate =
      totalExpected > 0
        ? Math.min(100, (totalCollected / totalExpected) * 100)
        : 0;

    // Monthly Revenue & Monthly Status Overview
    const monthlyChartData = MONTHS.map((m) => {
      let collected = 0;
      let expected = 0;
      let paidCount = 0;
      let partialCount = 0;
      let unpaidCount = 0;

      for (const s of summaries) {
        const cell = s.monthlyCells[m];
        collected += cell.paid;
        expected += cell.expected;
        if (cell.status === 'Paid') paidCount += 1;
        else if (cell.status === 'Partial') partialCount += 1;
        else unpaidCount += 1;
      }

      return {
        month: m,
        Collected: Number(collected.toFixed(2)),
        Expected: Number(expected.toFixed(2)),
        Paid: paidCount,
        Partial: partialCount,
        Unpaid: unpaidCount,
      };
    });

    // Focus month Paid vs Unpaid Students breakdown
    const focusData = monthlyChartData.find((d) => d.month === focusMonth) || {
      Paid: 0,
      Partial: 0,
      Unpaid: 0,
      Collected: 0,
      Expected: 0,
    };

    const pieData = [
      { name: 'Paid', value: focusData.Paid, color: '#16A34A' },
      { name: 'Partial', value: focusData.Partial, color: '#EA580C' },
      { name: 'Unpaid', value: focusData.Unpaid, color: '#DC2626' },
    ];

    const recentPayments = [...payments]
      .filter((p) => Number(p.year) === Number(selectedYear))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      .slice(0, 6);

    const topOutstanding = [...summaries]
      .filter((s) => s.balance > 0)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 5);

    return {
      totalStudents,
      activeCount: activeStudents.length,
      totalExpected,
      totalCollected,
      totalOutstanding,
      completionRate,
      monthlyChartData,
      pieData,
      focusData,
      recentPayments,
      topOutstanding,
    };
  }, [students, payments, selectedYear, focusMonth]);

  const kpis = [
    {
      label: 'Total Students',
      value: String(metrics.totalStudents),
      sub: `${metrics.totalStudents - metrics.activeCount} inactive`,
      icon: Users,
      tone: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Active Students',
      value: String(metrics.activeCount),
      sub: `Enrolled in ${selectedYear}`,
      icon: UserCheck,
      tone: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Total Expected Tuition',
      value: formatCurrency(metrics.totalExpected, settings.currency),
      sub: '12-month active target',
      icon: TrendingUp,
      tone: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Total Amount Collected',
      value: formatCurrency(metrics.totalCollected, settings.currency),
      sub: `Academic year ${selectedYear}`,
      icon: DollarSign,
      tone: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Total Outstanding Amount',
      value: formatCurrency(metrics.totalOutstanding, settings.currency),
      sub: 'Remaining balance due',
      icon: AlertCircle,
      tone: 'text-red-600 bg-red-50',
    },
    {
      label: 'Payment Completion Rate',
      value: `${metrics.completionRate.toFixed(1)}%`,
      sub: 'Collected vs expected',
      icon: Percent,
      tone: 'text-blue-600 bg-blue-50',
    },
  ];

  const focusMonthIdx = MONTHS.indexOf(focusMonth);
  const focusMonthFull = FULL_MONTH_NAMES[focusMonthIdx] || focusMonth;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Financial Overview — {selectedYear}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live tuition collection metrics synced with {settings.schoolName} Google Sheets
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('monthly-payments')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            12-Month Grid
          </button>
          <button
            type="button"
            onClick={() => onOpenRecordPayment()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <CreditCard className="h-4 w-4" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Empty Onboarding Notice if no students */}
      {students.length === 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Your Google Sheet is connected and ready
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Add your first student to start tracking 12-month tuition payments and generating financial reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            Go to Student Management
          </button>
        </div>
      )}

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-500">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-slate-900">
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1: Monthly Revenue + Paid vs Unpaid Students */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Monthly Revenue Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Revenue Chart
              </h2>
              <p className="text-xs text-slate-500">
                Collected tuition vs expected monthly target ({settings.currency})
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.monthlyChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) =>
                    formatCurrency(Number(value ?? 0), settings.currency)
                  }
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="Collected"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="Expected"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Paid vs Unpaid Students Donut */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Paid vs Unpaid Students
              </h2>
              <p className="text-xs text-slate-500">
                Status breakdown for {focusMonthFull}
              </p>
            </div>
            <select
              value={focusMonth}
              onChange={(e) => setFocusMonth(e.target.value as MonthShort)}
              aria-label="Select month for student breakdown"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="h-52 w-full">
            {metrics.activeCount === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No active students yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {metrics.pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => `${Number(val ?? 0)} students`}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-auto space-y-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Paid
              </span>
              <span className="font-semibold tabular-nums text-slate-900">
                {metrics.focusData.Paid} students
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-700">
                <AlertCircle className="h-3.5 w-3.5 text-orange-600" />
                Partial Payment
              </span>
              <span className="font-semibold tabular-nums text-slate-900">
                {metrics.focusData.Partial} students
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-700">
                <AlertCircle className="h-3.5 w-3.5 text-red-600" />
                Unpaid
              </span>
              <span className="font-semibold tabular-nums text-slate-900">
                {metrics.focusData.Unpaid} students
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Monthly Payment Overview Stacked Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Payment Overview (12 Months)
            </h2>
            <p className="text-xs text-slate-500">
              Active student payment completion across January through December
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            Open Detailed Reports
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={metrics.monthlyChartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Paid" stackId="a" fill="#16A34A" maxBarSize={32} />
              <Bar dataKey="Partial" stackId="a" fill="#EA580C" maxBarSize={32} />
              <Bar
                dataKey="Unpaid"
                stackId="a"
                fill="#DC2626"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Operational Tables: Recent Payments & Highest Outstanding */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Payment Transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('payment-history')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View All
            </button>
          </div>
          {metrics.recentPayments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No payment transactions recorded for {selectedYear} yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.recentPayments.map((p) => (
                <div
                  key={p.paymentId}
                  className="flex items-center justify-between gap-4 px-6 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {p.studentName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.month} {p.year} · {p.paymentMethod} · {p.paymentDate}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-emerald-700 shrink-0">
                    {formatCurrency(p.amountPaid, settings.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Highest Outstanding Balances ({selectedYear})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('monthly-payments')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Manage Payments
            </button>
          </div>
          {metrics.topOutstanding.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No outstanding balances for active students in {selectedYear}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.topOutstanding.map((s) => (
                <div
                  key={s.student.studentId}
                  className="flex items-center justify-between gap-4 px-6 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {s.student.studentName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.student.studentId} · {s.student.classGroup} ·{' '}
                      {s.unpaidMonthsCount + s.partialMonthsCount} months pending
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-semibold tabular-nums text-red-600">
                      {formatCurrency(s.balance, settings.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenRecordPayment(s.student.studentId)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Pay
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
