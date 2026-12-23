'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useManagerShares, useSaveManagerShares } from '@/hooks/useManagerCodes';

// The landlord ticks the properties a linked manager looks after (ISS-168). Saving gives the
// ticked ones to the manager and takes the manager off the ones that were un-ticked.
export function ShareWithManager({ codeId, onClose }: { codeId: string; onClose: () => void }) {
  const { data, loading, error, refetch } = useManagerShares(codeId);
  const { submit, submitting } = useSaveManagerShares(codeId);
  // Only what the landlord has changed; everything else shows the saved state.
  const [changes, setChanges] = useState<Record<string, boolean>>({});

  if (loading) return <p className="text-sm text-gray-500">Loading your properties…</p>;
  if (error || !data) return <p className="text-sm text-red-600">{error ?? 'Nothing to show'}</p>;

  const isTicked = (id: string, saved: boolean) => changes[id] ?? saved;
  const ticked = data.properties.filter((p) => !p.managedBy && isTicked(p.id, p.shared));
  const dirty = data.properties.some((p) => !p.managedBy && isTicked(p.id, p.shared) !== p.shared);

  const save = async () => {
    try {
      const result = await submit(ticked.map((p) => p.id));
      const parts = [
        result.shared ? `${result.shared} shared` : null,
        result.removed ? `${result.removed} taken back` : null,
      ].filter(Boolean);
      toast.success(parts.length ? `Saved: ${parts.join(', ')}` : 'Nothing changed');
      setChanges({});
      await refetch();
      onClose();
    } catch (err) {
      toast.error(
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
          'Could not save. Try again.',
      );
    }
  };

  return (
    <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4">
      <p className="text-sm font-medium text-gray-900">
        Properties {data.manager.name} looks after
      </p>
      <p className="mt-0.5 mb-3 text-xs text-gray-600">
        Tick a property to give it to {data.manager.name}. They can then see its tenants and rent.
        Un-tick it to take it back.
      </p>
      {!data.active && (
        <p className="mb-3 rounded-md bg-amber-50 p-2 text-xs text-amber-800">
          This code is deactivated. You can take properties back, but you need to reactivate it to
          share more.
        </p>
      )}
      {data.properties.length === 0 ? (
        <p className="text-sm text-gray-500">
          You have no properties yet. Add one first, then come back here to share it.
        </p>
      ) : (
        <ul className="divide-y divide-blue-100 rounded-md border border-blue-100 bg-white">
          {data.properties.map((p) => (
            <li key={p.id}>
              <label
                className={`flex items-center gap-3 px-3 py-2.5 text-sm ${p.managedBy ? 'opacity-60' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                  checked={isTicked(p.id, p.shared)}
                  disabled={!!p.managedBy || submitting}
                  onChange={(e) => setChanges((c) => ({ ...c, [p.id]: e.target.checked }))}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-gray-900">{p.name}</span>
                  <span className="block truncate text-xs text-gray-500">
                    {p.city}, {p.state}
                  </span>
                </span>
                {p.managedBy && (
                  <span className="shrink-0 text-xs text-gray-500">
                    Looked after by {p.managedBy.name}
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || submitting}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
