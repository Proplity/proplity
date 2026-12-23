'use client';

import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/apiClient';
import { ConfirmDialog } from '@/app/components/ConfirmDialog';
import { CONTACT_LIMITS } from '@/lib/contactDefaults';
import type { AdminContactDetails, ContactOfficeInput } from '@/lib/api/types';
import { Field, inputClass, message } from '../agreements/ui';

type Form = Omit<AdminContactDetails, 'updatedAt' | 'defaults'>;

const emptyOffice: ContactOfficeInput = { city: '', address: '', phone: '', email: '' };

function Editor({
  saved,
  onSaved,
}: {
  saved: AdminContactDetails;
  onSaved: (next: AdminContactDetails) => void;
}) {
  const toForm = (d: Form): Form => ({
    email: d.email,
    phone: d.phone,
    whatsapp: d.whatsapp,
    offices: d.offices.map((o) => ({ ...o })),
  });
  const [form, setForm] = useState<Form>(toForm(saved));
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const changed = JSON.stringify(form) !== JSON.stringify(toForm(saved));

  const setOffice = (i: number, patch: Partial<ContactOfficeInput>) =>
    setForm((f) => ({
      ...f,
      offices: f.offices.map((o, k) => (k === i ? { ...o, ...patch } : o)),
    }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.admin.contact.update(form);
      onSaved(res.data.data);
      setForm(toForm(res.data.data));
      toast.success('Contact details saved.');
    } catch (err) {
      toast.error(message(err, 'Failed to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <h2 className="text-sm font-bold text-gray-900">Direct contact</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Email address" hint="Shown under Direct Contact.">
            <input
              type="email"
              className={inputClass}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="hello@yourcompany.com"
            />
          </Field>
          <Field label="Phone number" hint="Shown under Direct Contact.">
            <input
              className={inputClass}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+234 801 234 5678"
            />
          </Field>
          <Field label="WhatsApp number" hint="Used for the Chat on WhatsApp button.">
            <input
              className={inputClass}
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="+234 801 234 5678"
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Offices</h2>
          <button
            type="button"
            onClick={() => setForm({ ...form, offices: [...form.offices, { ...emptyOffice }] })}
            disabled={form.offices.length >= CONTACT_LIMITS.offices}
            className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Add an office
          </button>
        </div>
        {form.offices.length === 0 && (
          <p className="text-sm text-gray-500">No offices. The Our Offices section is hidden.</p>
        )}
        {form.offices.map((office, i) => (
          <div key={i} className="space-y-3 rounded-lg border border-gray-200 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="City">
                <input
                  className={inputClass}
                  value={office.city}
                  onChange={(e) => setOffice(i, { city: e.target.value })}
                />
              </Field>
              <Field label="Address">
                <input
                  className={inputClass}
                  value={office.address}
                  onChange={(e) => setOffice(i, { address: e.target.value })}
                />
              </Field>
              <Field label="Phone (optional)">
                <input
                  className={inputClass}
                  value={office.phone}
                  onChange={(e) => setOffice(i, { phone: e.target.value })}
                />
              </Field>
              <Field label="Email (optional)">
                <input
                  type="email"
                  className={inputClass}
                  value={office.email}
                  onChange={(e) => setOffice(i, { email: e.target.value })}
                />
              </Field>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, offices: form.offices.filter((_, k) => k !== i) })}
              className="flex items-center gap-1.5 text-sm font-medium text-red-600 hover:underline"
            >
              <Trash2 className="h-4 w-4" /> Remove this office
            </button>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving || !changed}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save and publish'}
        </button>
        <button
          type="button"
          onClick={() => setRestoring(true)}
          className="text-sm font-medium text-blue-600 hover:underline"
        >
          Use the built-in details
        </button>
      </div>

      <ConfirmDialog
        open={restoring}
        variant="warning"
        title="Use the built-in details?"
        description="This replaces what is in the boxes with the details the page shipped with. Nothing is published until you save."
        confirmLabel="Replace"
        onCancel={() => setRestoring(false)}
        onConfirm={() => {
          setForm(toForm(saved.defaults));
          setRestoring(false);
        }}
      />
    </div>
  );
}

export default function Page() {
  const [details, setDetails] = useState<AdminContactDetails | null>(null);

  useEffect(() => {
    api.admin.contact
      .get()
      .then((res) => setDetails(res.data.data))
      .catch(() => toast.error('Failed to load the contact details.'));
  }, []);

  return (
    <div className="p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-gray-900">Contact details</h1>
      <p className="mt-1 text-sm text-gray-600">
        The email, phone numbers and offices on the public Contact page. Leave a box empty to hide
        that item.
      </p>
      {details && !details.updatedAt && (
        <p className="mt-4 max-w-4xl rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Nothing has been saved yet, so the page shows the built-in details below. They are
          examples: replace them with your real details.
        </p>
      )}

      {!details ? (
        <Loader2 className="mt-6 h-5 w-5 animate-spin text-gray-400" />
      ) : (
        <div className="mt-6 max-w-4xl rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
          <Editor saved={details} onSaved={setDetails} />
        </div>
      )}
    </div>
  );
}
