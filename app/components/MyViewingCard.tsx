'use client';

import { useState } from 'react';
import { Calendar } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { useUpdateViewing } from '@/hooks/useProperties';
import { formatViewingTime } from '@/lib/viewingSlots';
import type { PropertyViewing } from '@/lib/api/types';

// The visitor's own upcoming booking on a property page, with the way to cancel it.
export function MyViewingCard({
  viewing,
  onChanged,
}: {
  viewing: PropertyViewing;
  onChanged: () => void;
}) {
  const { submit, submitting } = useUpdateViewing(viewing.propertyId);
  const [confirming, setConfirming] = useState(false);

  const cancel = async () => {
    try {
      await submit({ viewingId: viewing.id, status: 'CANCELLED' });
      toast.success('Viewing cancelled.');
    } catch {
      toast.error('Could not cancel the viewing. Please try again.');
    }
    setConfirming(false);
    onChanged();
  };

  return (
    <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-blue-900">
        <Calendar className="h-4 w-4" />
        Your viewing
      </p>
      <p className="mt-1 text-sm text-blue-900">
        {formatViewingTime(viewing.scheduledAt, 'full')} (Lagos time)
      </p>
      <p className="mt-0.5 text-xs text-blue-700">
        {viewing.status === 'CONFIRMED'
          ? 'Confirmed by the property team.'
          : 'Waiting for the property team to confirm.'}
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={submitting}
        className="mt-2 text-xs font-medium text-blue-700 underline disabled:opacity-50"
      >
        Cancel viewing
      </button>
      <ConfirmDialog
        open={confirming}
        title="Cancel this viewing?"
        description="The property team will be told. You can then book another time."
        confirmLabel="Cancel viewing"
        cancelLabel="Keep it"
        variant="warning"
        isLoading={submitting}
        onCancel={() => setConfirming(false)}
        onConfirm={cancel}
      />
    </div>
  );
}
