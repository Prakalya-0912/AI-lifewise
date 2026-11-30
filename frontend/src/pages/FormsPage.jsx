import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Download, FileText, Save, ShieldAlert, Sparkles, Upload } from 'lucide-react';
import { apiFetch, getToken } from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function FormsPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext();
  const [docs, setDocs] = useState([]);
  const [forms, setForms] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [formType, setFormType] = useState('address_change');
  const [activeForm, setActiveForm] = useState(null);
  const [fieldsDraft, setFieldsDraft] = useState({});
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadAll = useCallback(async () => {
    const [dList, fList] = await Promise.all([apiFetch('/forms/documents'), apiFetch('/forms')]);
    setDocs(dList);
    setForms(fList);
    if (dList.length > 0 && !selectedDocId) setSelectedDocId(String(dList[0].id));
    if (fList.length > 0 && !activeForm) {
      setActiveForm(fList[0]);
      setFieldsDraft(fList[0].fields_data || {});
    }
    if (outlet?.refreshBadges) outlet.refreshBadges();
  }, [outlet, selectedDocId, activeForm]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const doc = await apiFetch('/forms/documents/upload', { method: 'POST', body: fd });
      setFeedback(`Uploaded '${doc.original_filename}' and extracted ${Object.keys(doc.extracted_fields || {}).length} OCR fields.`);
      setSelectedDocId(String(doc.id));
      await loadAll();
    } catch (err) {
      setFeedback(`Upload error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleAutofill = async () => {
    const qs = new URLSearchParams({ form_type: formType });
    if (selectedDocId) qs.set('document_id', selectedDocId);
    const created = await apiFetch(`/forms/autofill?${qs.toString()}`, { method: 'POST' });
    setActiveForm(created);
    setFieldsDraft(created.fields_data || {});
    setFeedback(`Auto-filled '${created.title}'. Review and edit fields before queuing submission.`);
    loadAll();
  };

  const saveFormEdits = async () => {
    if (!activeForm) return;
    const updated = await apiFetch(`/forms/${activeForm.id}`, {
      method: 'PUT',
      body: JSON.stringify({ fields_data: fieldsDraft, status: 'ready_for_review' }),
    });
    setActiveForm(updated);
    setFeedback('Saved your form edits.');
    loadAll();
  };

  const queueSubmission = async () => {
    if (!activeForm) return;
    await saveFormEdits();
    const res = await apiFetch(`/forms/${activeForm.id}/prepare-submit`, { method: 'POST' });
    setFeedback(res.message);
    loadAll();
  };

  const downloadForm = async (formId) => {
    const res = await fetch(`/api/forms/${formId}/download`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifewise_form_${formId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Document & Smart Form Assistant</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload PDFs or images for OCR extraction, auto-fill forms, edit & download, and require human approval before submission.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => navigate('/approvals')} className="underline">
            Approval Center →
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Upload & OCR Docs + Auto-fill Generator */}
        <div className="space-y-6">
          <div className="lw-card p-5">
            <h3 className="font-bold text-sm mb-3">1. Upload Document (OCR)</h3>
            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl cursor-pointer hover:border-brand-500 transition text-center">
              <Upload className="w-7 h-7 text-brand-500 mb-2" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {uploading ? 'Extracting OCR fields...' : 'Click to upload PDF, PNG, JPG, or TXT'}
              </span>
              <span className="text-[11px] text-slate-400 mt-1">Max 10 MB · Stored privately per user</span>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>

            <div className="mt-4 space-y-2 max-h-56 overflow-y-auto">
              {docs.map((d) => (
                <div
                  key={d.id}
                  onClick={() => setSelectedDocId(String(d.id))}
                  className={`p-3 rounded-xl border cursor-pointer transition ${
                    String(d.id) === selectedDocId
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold truncate">{d.original_filename}</span>
                    <StatusBadge status={d.ocr_status === 'completed' ? 'completed' : 'pending'} />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Extracted {Object.keys(d.extracted_fields || {}).length} fields
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lw-card p-5 space-y-3">
            <h3 className="font-bold text-sm">2. Auto-Fill Form Template</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Form Template</label>
              <select className="lw-input" value={formType} onChange={(e) => setFormType(e.target.value)}>
                <option value="address_change">Official Change of Address Form</option>
                <option value="utility_setup">Utility & Service Registration Form</option>
                <option value="insurance_claim">Insurance Reimbursement Claim Form</option>
                <option value="travel_visa">Travel & Visa Information Form</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Source OCR Document</label>
              <select className="lw-input" value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)}>
                <option value="">Use Profile Data Only</option>
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>{d.original_filename}</option>
                ))}
              </select>
            </div>
            <button type="button" onClick={handleAutofill} className="w-full lw-btn-primary">
              <Sparkles className="w-4 h-4" /> Auto-Fill Form Fields
            </button>
          </div>
        </div>

        {/* Right: Review, Edit, Download, Approval Gate */}
        <div className="lg:col-span-2 space-y-6">
          <div className="lw-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-bold text-sm">Generated & Saved Forms ({forms.length})</h3>
              <div className="flex flex-wrap gap-2">
                {forms.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setActiveForm(f);
                      setFieldsDraft(f.fields_data || {});
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                      activeForm?.id === f.id
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" /> {f.title}
                  </button>
                ))}
              </div>
            </div>

            {!activeForm ? (
              <p className="text-sm text-slate-400 py-10 text-center">Upload a document and click Auto-Fill to review a form.</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h4 className="font-bold text-base text-slate-900 dark:text-white">{activeForm.title}</h4>
                    <p className="text-xs text-slate-500">Type: {activeForm.form_type}</p>
                  </div>
                  <StatusBadge status={activeForm.status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Object.entries(fieldsDraft).map(([key, val]) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold capitalize text-slate-600 dark:text-slate-300 mb-1">
                        {key.replace(/_/g, ' ')}
                      </label>
                      <input
                        type="text"
                        disabled={activeForm.status === 'submitted'}
                        value={val ?? ''}
                        onChange={(e) => setFieldsDraft({ ...fieldsDraft, [key]: e.target.value })}
                        className="lw-input"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <button type="button" onClick={() => downloadForm(activeForm.id)} className="lw-btn-secondary">
                    <Download className="w-4 h-4" /> Download Completed Form
                  </button>
                  {activeForm.status !== 'submitted' && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={saveFormEdits} className="lw-btn-secondary">
                        <Save className="w-4 h-4" /> Save Edits
                      </button>
                      <button
                        type="button"
                        onClick={queueSubmission}
                        className="lw-btn-primary bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400"
                      >
                        <ShieldAlert className="w-4 h-4" /> Request Approval to Submit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
