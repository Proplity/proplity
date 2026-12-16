'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/apiClient';
import { Switch } from '@/app/components/ui/switch';
import { ConfirmDialog } from '@/app/components/ConfirmDialog';
import { LegalText } from '@/app/components/LegalText';
import { LEGAL_BODY_LIMITS } from '@/lib/legalDefaults';
import type { AdminLegalDocument } from '@/lib/api/types';
import { SwitchRow, inputClass, message } from '../agreements/ui';

function Editor({
  document,
  onSaved,
}: {
  document: AdminLegalDocument;
  onSaved: (next: AdminLegalDocument) => void;
}) {
  const [body, setBody] = useState(document.body);
  const [reviewed, setReviewed] = useState(document.reviewed);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const changed = body !== document.body || reviewed !== document.reviewed;

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.admin.legal.update(document.key, { body, reviewed });
      onSaved({ ...res.data.data, defaultBody: document.defaultBody });
      setBody(res.data.data.body);
      toast.success(`${document.title} saved.`);
    } catch (err) {
      toast.error(message(err, 'Failed to save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SwitchRow
        title="A lawyer has reviewed this text"
        hint="Off: the public page says it is a draft. Turn it on only when the saved wording has been checked."
      >
        <Switch checked={reviewed} onCheckedChange={setReviewed} aria-label="Reviewed" />
      </SwitchRow>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-500">
          Start a heading with <code>## </code> and a list item with <code>- </code>. A blank line
          starts a new paragraph. Replace anything in [square brackets].
        </p>
        <div className="flex gap-3 text-sm font-medium text-blue-600">
          <button type="button" onClick={() => setPreview((v) => !v)} className="hover:underline">
            {preview ? 'Edit' : 'Preview'}
          </button>
          <button type="button" onClick={() => setRestoring(true)} className="hover:underline">
            Use the draft text
          </button>
        </div>
      </div>

      {preview ? (
        <div className="rounded-lg border border-gray-200 p-4">
          <LegalText body={body} />
        </div>
      ) : (
        <textarea
          aria-label={`${document.title} text`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={24}
          maxLength={LEGAL_BODY_LIMITS.max}
          className={inputClass}
        />
      )}

      <button
        type="button"
        onClick={save}
        disabled={saving || !changed}
        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save and publish'}
      </button>

      <ConfirmDialog
        open={restoring}
        variant="warning"
        title="Use the draft text?"
        description="This replaces what is in the box with the built-in draft. Nothing is published until you save."
        confirmLabel="Replace"
        onCancel={() => setRestoring(false)}
        onConfirm={() => {
          setBody(document.defaultBody);
          setReviewed(false);
          setRestoring(false);
        }}
      />
    </div>
  );
}

export default function Page() {
  const [documents, setDocuments] = useState<AdminLegalDocument[] | null>(null);
  const [active, setActive] = useState<AdminLegalDocument['key']>('terms');

  useEffect(() => {
    api.admin.legal
      .list()
      .then((res) => setDocuments(res.data.data))
      .catch(() => toast.error('Failed to load the legal pages.'));
  }, []);

  return (
    <div className="p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-gray-900">Terms &amp; Privacy</h1>
      <p className="mt-1 text-sm text-gray-600">
        The wording of the public Terms of Service and Privacy Policy pages.
      </p>

      {!documents ? (
        <Loader2 className="mt-6 h-5 w-5 animate-spin text-gray-400" />
      ) : (
        <div className="mt-6 max-w-4xl rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
          <div className="mb-5 flex gap-2 border-b border-gray-200">
            {documents.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setActive(d.key)}
                className={`border-b-2 px-3 py-2 text-sm font-medium ${
                  active === d.key
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {d.title}
              </button>
            ))}
          </div>
          {/* Both stay mounted, so switching tabs keeps unsaved typing. */}
          {documents.map((d) => (
            <div key={d.key} hidden={active !== d.key}>
              <Editor
                document={d}
                onSaved={(next) =>
                  setDocuments((all) => all?.map((x) => (x.key === next.key ? next : x)) ?? all)
                }
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
