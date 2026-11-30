
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CheckSquare,
  DollarSign,
  Receipt,
  Repeat,
  ShieldAlert,
  ArrowRight,
  Clock,
  Bell,
  CalendarDays,
  CheckCircle,
} from 'lucide-react';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';

const demoData = {
  stats: {
    total_tasks: 12,
    pending_tasks: 5,
    completed_tasks: 7,
    pending_approvals: 2,
    upcoming_bills: 3,
    overdue_bills: 1,
    active_subscriptions: 4,
    upcoming_bookings: 2,
    monthly_expenses: 1250,
  },

  expense_trend: [
    { month: 'Jul', bills: 250, groceries: 180 },
    { month: 'Aug', bills: 300, groceries: 200 },
    { month: 'Sep', bills: 280, groceries: 220 },
    { month: 'Oct', bills: 350, groceries: 190 },
    { month: 'Nov', bills: 320, groceries: 240 },
    { month: 'Dec', bills: 400, groceries: 260 },
  ],

  expense_breakdown: [
    { name: 'Bills', value: 400, color: '#6366f1' },
    { name: 'Groceries', value: 260, color: '#10b981' },
    { name: 'Subscriptions', value: 190, color: '#06b6d4' },
    { name: 'Travel', value: 400, color: '#8b5cf6' },
  ],

  recent_activities: [
    {
      id: 1,
      details: 'Electricity bill added successfully',
      module: 'bills',
      actor: 'user',
      created_at: '2026-12-01T09:00:00',
    },
    {
      id: 2,
      details: 'Monthly grocery list updated',
      module: 'groceries',
      actor: 'user',
      created_at: '2026-12-01T10:00:00',
    },
    {
      id: 3,
      details: 'Subscription renewal reminder created',
      module: 'subscriptions',
      actor: 'assistant',
      created_at: '2026-12-01T11:00:00',
    },
  ],

  upcoming_bills_list: [
    {
      id: 1,
      title: 'Electricity Bill',
      provider: 'Power Service',
      due_date: '2026-12-05',
      amount: 120,
      status: 'pending',
    },
    {
      id: 2,
      title: 'Internet Bill',
      provider: 'Internet Service',
      due_date: '2026-12-10',
      amount: 60,
      status: 'pending',
    },
    {
      id: 3,
      title: 'Water Bill',
      provider: 'Water Service',
      due_date: '2026-12-15',
      amount: 35,
      status: 'pending',
    },
  ],
};

const demoCalendar = [
  { id: 1, title: 'Electricity bill payment', date: 'Dec 05', time: '10:00 AM' },
  { id: 2, title: 'Internet renewal', date: 'Dec 10', time: '02:00 PM' },
  { id: 3, title: 'Doctor appointment', date: 'Dec 12', time: '11:30 AM' },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const data = demoData;
  const s = data.stats;

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Life Administration Command Center
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Your everyday life activities at one place.
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-semibold">
            Demo Mode · Sample information
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/approvals')}
          className="lw-btn-primary bg-gradient-to-r from-amber-500 to-orange-500"
        >
          <ShieldAlert className="w-4 h-4" />
          Review {s.pending_approvals} Pending Approvals
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Tasks"
          value={s.total_tasks}
          subtitle={`${s.pending_tasks} pending · ${s.completed_tasks} done`}
          icon={CheckSquare}
          accent="indigo"
          onClick={() => navigate('/assistant')}
        />

        <StatCard
          title="Pending Approvals"
          value={s.pending_approvals}
          subtitle="Awaiting your decision"
          icon={ShieldAlert}
          accent="amber"
          onClick={() => navigate('/approvals')}
        />

        <StatCard
          title="Upcoming Bills"
          value={s.upcoming_bills}
          subtitle={`${s.overdue_bills} overdue`}
          icon={Receipt}
          accent="rose"
          onClick={() => navigate('/bills')}
        />

        <StatCard
          title="Active Subscriptions"
          value={s.active_subscriptions}
          subtitle="Tracked renewals"
          icon={Repeat}
          accent="cyan"
          onClick={() => navigate('/subscriptions')}
        />

        <StatCard
          title="Upcoming Bookings"
          value={s.upcoming_bookings}
          subtitle="Appointments & services"
          icon={CalendarCheck}
          accent="violet"
          onClick={() => navigate('/bookings')}
        />

        <StatCard
          title="Monthly Expenses"
          value={`$${s.monthly_expenses.toFixed(0)}`}
          subtitle="Bills, subscriptions and trips"
          icon={DollarSign}
          accent="emerald"
          onClick={() => navigate('/bills')}
        />
      </div>

      {/* Expense Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="lw-card p-5 lg:col-span-2">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            Monthly Expense Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Bills and groceries over six months
          </p>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.expense_trend}>
                <defs>
                  <linearGradient id="billGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="grocGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.15} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />

                <Tooltip />

                <Area
                  type="monotone"
                  dataKey="bills"
                  stroke="#6366f1"
                  fill="url(#billGrad)"
                  strokeWidth={2}
                  name="Bills"
                />

                <Area
                  type="monotone"
                  dataKey="groceries"
                  stroke="#10b981"
                  fill="url(#grocGrad)"
                  strokeWidth={2}
                  name="Groceries"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Allocation */}
        <div className="lw-card p-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            Category Allocation
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
            Monthly spending distribution
          </p>

          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.expense_breakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={4}
                >
                  {data.expense_breakdown.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 mt-3">
            {data.expense_breakdown.map((item) => (
              <div
                key={item.name}
                className="flex justify-between items-center text-xs"
              >
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-bold">${item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar and Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        <div className="lw-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarDays className="w-5 h-5 text-brand-500" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              Upcoming Schedule
            </h3>
          </div>

          <div className="space-y-3">
            {demoCalendar.map((event) => (
              <div
                key={event.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-white">
                    {event.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {event.time}
                  </p>
                </div>
                <span className="text-xs font-bold text-brand-600 dark:text-brand-400">
                  {event.date}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lw-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-brand-500" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              Notifications
            </h3>
          </div>

          <div className="space-y-3">
            <div className="flex gap-3 items-start p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10">
              <Clock className="w-4 h-4 text-amber-500 mt-1" />
              <p className="text-xs text-slate-700 dark:text-slate-200">
                Electricity bill payment is due on December 5.
              </p>
            </div>

            <div className="flex gap-3 items-start p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10">
              <CheckCircle className="w-4 h-4 text-emerald-500 mt-1" />
              <p className="text-xs text-slate-700 dark:text-slate-200">
                Your monthly grocery list is ready.
              </p>
            </div>

            <div className="flex gap-3 items-start p-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10">
              <Bell className="w-4 h-4 text-indigo-500 mt-1" />
              <p className="text-xs text-slate-700 dark:text-slate-200">
                You have two pending approvals to review.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activities and Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        <div className="lw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              Recent Activities
            </h3>

            <button
              type="button"
              onClick={() => navigate('/activity')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {data.recent_activities.map((act) => (
              <div
                key={act.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"
              >
                <Clock className="w-4 h-4 text-brand-500 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
                    {act.details}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 capitalize">
                    {act.module} · {act.actor}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Bills */}
        <div className="lw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              Upcoming & Overdue Bills
            </h3>

            <button
              type="button"
              onClick={() => navigate('/bills')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 flex items-center gap-1"
            >
              Manage Bills <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {data.upcoming_bills_list.map((bill) => (
              <div
                key={bill.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"
              >
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">
                    {bill.title}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {bill.provider} · Due {bill.due_date}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    ${bill.amount.toFixed(2)}
                  </p>
                  <StatusBadge status={bill.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
