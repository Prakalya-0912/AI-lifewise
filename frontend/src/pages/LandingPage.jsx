import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CalendarCheck,
  FileText,
  Moon,
  Plane,
  Receipt,
  Repeat,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const MODULES = [
  { icon: Bot, title: 'AI Personal Assistant', desc: 'Understand natural language instructions, categorize work, and draft execution plans.' },
  { icon: ShieldCheck, title: 'Human Approval Center', desc: 'Every payment, booking, cancellation, and submission requires your explicit sign-off.' },
  { icon: Receipt, title: 'Smart Bill Management', desc: 'Track utilities, due dates, overdue alerts, and stage payments safely.' },
  { icon: Repeat, title: 'Subscription Tracker', desc: 'Spot duplicate or unused memberships and prepare cancellations with one click.' },
  { icon: FileText, title: 'OCR Document & Form Assistant', desc: 'Upload PDFs or images, extract fields via OCR, auto-fill forms, and review before submitting.' },
  { icon: CalendarCheck, title: 'Booking Management', desc: 'Coordinate medical, service, and dining appointments with confirmation codes.' },
  { icon: Plane, title: 'AI Travel Planner', desc: 'Generate day-by-day itineraries, transport & hotel options, and budget estimates.' },
  { icon: ShoppingCart, title: 'Smart Grocery Manager', desc: 'Auto-categorize items, track frequent buys, and build weekly restock lists.' },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-600 via-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-glow">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight">
              LIFEWISE <span className="text-brand-600 dark:text-brand-400">AI</span>
            </span>
            <span className="block text-[10px] font-semibold tracking-wider text-slate-400">
              SMART LIFE ADMINISTRATION
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          {user ? (
            <Link to="/dashboard" className="lw-btn-primary">
              Open Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="lw-btn-secondary">
                Sign In
              </Link>
              <Link to="/register" className="lw-btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-6 pt-12 pb-20 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-brand-700 dark:text-brand-300 text-xs font-bold mb-6">
          <ShieldCheck className="w-4 h-4" /> AI Automation + Explicit Human-in-the-Loop Control
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto leading-tight">
          Automate Your Everyday Life Admin.{' '}
          <span className="bg-gradient-to-r from-brand-600 via-indigo-500 to-cyan-500 bg-clip-text text-transparent">
            Keep Final Control.
          </span>
        </h1>
        <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
          LIFEWISE AI organizes bills, audits subscriptions, extracts OCR form fields, schedules appointments, builds travel itineraries, and manages groceries — while gating every irreversible action inside your Approval Center.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Link to="/login" className="lw-btn-primary px-6 py-3.5 text-base">
            Launch Workspace <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/register" className="lw-btn-secondary px-6 py-3.5 text-base">
            Create Free Account
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-left">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="lw-card p-6 hover:-translate-y-1">
                <div className="w-11 h-11 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">{m.title}</h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{m.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
