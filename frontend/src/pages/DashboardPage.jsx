import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  CalendarCheck,
  CheckSquare,
  DollarSign,
  Receipt,
  Repeat,
  ShieldAlert,
  ArrowRight,
  Clock,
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
import { apiFetch } from '../api/client';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import QuickChatWidget from '../components/QuickChatWidget';
import CalendarWidget from '../components/CalendarWidget';
import NotificationDrawer from '../components/NotificationDrawer';

export default function DashboardPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch('/dashboard/overview');
      setData(res);
      if (outlet?.refreshBadges) outlet.refreshBadges();
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, [outlet]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="lw-card h-32 bg-slate-200/60 dark:bg-slate-800/60" />
        ))}
      </div>
    );
  }

  const s = data.stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Life Administration Command Center
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time overview across tasks, bills, subscriptions, bookings, and human approvals.
          </p>
        </div>
        {s.pending_approvals > 0 && (
          <button
            type="button"
            onClick={() => navigate('/approvals')}
            className="lw-btn-primary bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400"
          >
            <ShieldAlert className="w-4 h-4" /> Review {s.pending_approvals} Pending Approval(s)
          </button>
        )}
      </div>

      {/* 6 Required KPI Cards */}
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
          subtitle="Bills, subs, groceries & trips"
          icon={DollarSign}
          accent="emerald"
          onClick={() => navigate('/bills')}
        />
      </div>

      {/* Charts + Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lw-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Monthly Expense Trend</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Bills, subscriptions, and groceries over 6 months</p>
            </div>
          </div>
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
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.2)',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="bills" stroke="#6366f1" fill="url(#billGrad)" strokeWidth={2} name="Bills ($)" />
                <Area type="monotone" dataKey="groceries" stroke="#10b981" fill="url(#grocGrad)" strokeWidth={2} name="Groceries ($)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lw-card p-5 flex flex-col">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Category Allocation</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Current monthly spend distribution</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.expense_breakdown.filter((x) => x.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={4}
                >
                  {data.expense_breakdown.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `$${Number(v).toFixed(2)}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {data.expense_breakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-bold">${item.value.toFixed(0)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Chat, Calendar View, Notifications Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <QuickChatWidget onActionComplete={loadDashboard} />
        <CalendarWidget events={data.calendar_events} />
        <NotificationDrawer notifications={data.notifications} onRefresh={loadDashboard} />
      </div>

      {/* Recent Activities + Upcoming Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Recent Activities</h3>
            <button
              type="button"
              onClick={() => navigate('/activity')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
            >
              View Audit Log <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {data.recent_activities.map((act) => (
              <div key={act.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <Clock className="w-4 h-4 text-brand-500 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100">{act.details}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 capitalize">
                    {act.module} · {act.actor.replace('_', ' ')} · {new Date(act.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lw-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Upcoming & Overdue Bills</h3>
            <button
              type="button"
              onClick={() => navigate('/bills')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
            >
              Manage Bills <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            {data.upcoming_bills_list.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No unpaid bills right now.</p>
            ) : (
              data.upcoming_bills_list.map((b) => (
                <div key={b.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{b.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {b.provider} · Due {b.due_date}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">${b.amount.toFixed(2)}</span>
                    <StatusBadge status={b.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
