import React, { useState } from 'react';
import { Lock, Save, Settings, ShieldCheck, Sun, Moon } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    currency: user?.currency || 'USD',
    timezone: user?.timezone || 'UTC',
  });
  const [prefs, setPrefs] = useState(
    user?.preferences || {
      require_approval_for_payments: true,
      require_approval_for_bookings: true,
      email_reminders: true,
      ai_proactive_insights: true,
    }
  );
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [feedback, setFeedback] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    const updated = await apiFetch('/auth/me', {
      method: 'PUT',
      body: JSON.stringify({ ...profile, theme_preference: theme, preferences: prefs }),
    });
    setUser(updated);
    setFeedback('Profile and AI safety preferences saved.');
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pw),
      });
      setPw({ current_password: '', new_password: '' });
      setFeedback(res.message);
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-brand-500" /> User Profile & Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage personal details used for smart form auto-fill, theme preference, and safety controls.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-xs font-semibold text-brand-700 dark:text-brand-300">
          {feedback}
        </div>
      )}

      <form onSubmit={saveProfile} className="lw-card p-6 space-y-5">
        <h3 className="font-bold text-sm">Personal Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input className="lw-input" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Email (read-only)</label>
            <input className="lw-input opacity-70" value={user?.email || ''} disabled />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input className="lw-input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Currency & Timezone</label>
            <div className="grid grid-cols-2 gap-2">
              <input className="lw-input" value={profile.currency} onChange={(e) => setProfile({ ...profile, currency: e.target.value })} />
              <input className="lw-input" value={profile.timezone} onChange={(e) => setProfile({ ...profile, timezone: e.target.value })} />
            </div>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Address</label>
          <input className="lw-input" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" /> Appearance & Agent Guardrails
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                theme === 'light' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Sun className="w-4 h-4" /> Light Mode
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                theme === 'dark' ? 'border-brand-500 bg-brand-500/20 text-brand-300' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Moon className="w-4 h-4" /> Dark Mode
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {Object.entries(prefs).map(([k, v]) => (
              <label key={k} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs font-medium cursor-pointer">
                <span className="capitalize">{k.replace(/_/g, ' ')}</span>
                <input
                  type="checkbox"
                  checked={!!v}
                  onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })}
                  className="w-4 h-4 accent-brand-600"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="lw-btn-primary">
            <Save className="w-4 h-4" /> Save Profile & Settings
          </button>
        </div>
      </form>

      <form onSubmit={changePassword} className="lw-card p-6 space-y-4">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Lock className="w-4 h-4 text-brand-500" /> Security & Password
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Current Password</label>
            <input type="password" required className="lw-input" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">New Password</label>
            <input type="password" required minLength={6} className="lw-input" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="lw-btn-secondary">Update Password</button>
        </div>
      </form>
    </div>
  );
}
