import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Bot,
  Receipt,
  Repeat,
  FileText,
  CalendarCheck,
  Plane,
  ShoppingCart,
  ShieldCheck,
  History,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/approvals', label: 'Approval Center', icon: ShieldCheck, badgeKey: 'approvals' },
  { to: '/bills', label: 'Bill Management', icon: Receipt },
  { to: '/subscriptions', label: 'Subscriptions', icon: Repeat },
  { to: '/forms', label: 'Docs & Forms', icon: FileText },
  { to: '/bookings', label: 'Bookings', icon: CalendarCheck },
  { to: '/travel', label: 'Travel Planner', icon: Plane },
  { to: '/groceries', label: 'Grocery Manager', icon: ShoppingCart },
  { to: '/activity', label: 'Activity History', icon: History },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
];

export default function Sidebar({ open, onClose, pendingApprovals = 0 }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-600 via-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-glow">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block leading-none">
                LIFEWISE <span className="text-brand-600 dark:text-brand-400">AI</span>
              </span>
              <span className="text-[10px] font-medium text-slate-400 tracking-wide">
                SMART LIFE ADMIN
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badgeKey === 'approvals' && pendingApprovals > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-400 text-slate-950">
                    {pendingApprovals}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 m-3 rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300 mb-1">
            <ShieldCheck className="w-4 h-4" /> Human-in-the-Loop
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Irreversible payments, bookings, and form submissions never execute without your explicit approval.
          </p>
        </div>
      </aside>
    </>
  );
}
