import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { CalendarCheck, MapPin, Plus, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { apiFetch } from '../api/client';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function BookingsPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [bookings, setBookings] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'appointment',
    provider: '',
    location: '',
    booking_datetime: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    estimated_cost: '0',
    notes: '',
  });

  const loadBookings = useCallback(async () => {
    const data = await apiFetch('/bookings');
    setBookings(data);
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiFetch('/bookings', {
      method: 'POST',
      body: JSON.stringify({ ...form, estimated_cost: Number(form.estimated_cost || 0) }),
    });
    setModalOpen(false);
    setForm({
      title: '',
      category: 'appointment',
      provider: '',
      location: '',
      booking_datetime: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      estimated_cost: '0',
      notes: '',
    });
    setFeedback('Draft booking created. Prepare confirmation when ready.');
    loadBookings();
  };

  const prepareAction = async (id, kind) => {
    const res = await apiFetch(`/bookings/${id}/prepare-${kind}`, { method: 'POST' });
    setFeedback(res.message);
    loadBookings();
  };

  const removeBooking = async (id) => {
    await apiFetch(`/bookings/${id}`, { method: 'DELETE' });
    loadBookings();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Booking Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Schedule appointments and reservations; confirmations and cancellations require human approval.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="lw-btn-primary">
          <Plus className="w-4 h-4" /> Prepare Booking
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => navigate('/approvals')} className="underline">
            Approval Center →
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {bookings.map((b) => (
          <div key={b.id} className="lw-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">{b.title}</h3>
                    <p className="text-xs text-slate-500">{b.provider} · <span className="capitalize">{b.category}</span></p>
                  </div>
                </div>
                <StatusBadge status={b.status} />
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <p><strong>When:</strong> {new Date(b.booking_datetime).toLocaleString()}</p>
                {b.location && (
                  <p className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-slate-400" /> {b.location}</p>
                )}
                <p><strong>Estimated Cost:</strong> ${b.estimated_cost.toFixed(2)}</p>
                {b.confirmation_code && (
                  <p><strong>Confirmation Code:</strong> <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{b.confirmation_code}</span></p>
                )}
                {b.notes && <p className="text-slate-400">{b.notes}</p>}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex gap-2">
                {b.status === 'draft' && (
                  <button
                    type="button"
                    onClick={() => prepareAction(b.id, 'confirm')}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Request Confirmation
                  </button>
                )}
                {b.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => prepareAction(b.id, 'cancel')}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Request Cancellation
                  </button>
                )}
              </div>
              <button type="button" onClick={() => removeBooking(b.id)} className="p-1.5 text-slate-400 hover:text-rose-500">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Prepare New Booking">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Booking Title</label>
            <input required className="lw-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Annual Dental Checkup" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select className="lw-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="appointment">Appointment</option>
                <option value="medical">Medical</option>
                <option value="service">Service</option>
                <option value="reservation">Reservation</option>
                <option value="dining">Dining</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Provider</label>
              <input required className="lw-input" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="BrightSmile Dental" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Date & Time</label>
              <input required type="datetime-local" className="lw-input" value={form.booking_datetime} onChange={(e) => setForm({ ...form, booking_datetime: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Estimated Cost ($)</label>
              <input type="number" step="0.01" min="0" className="lw-input" value={form.estimated_cost} onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Location</label>
            <input className="lw-input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Downtown Clinic" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <textarea rows={2} className="lw-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lw-btn-secondary">Cancel</button>
            <button type="submit" className="lw-btn-primary">Save Draft</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
