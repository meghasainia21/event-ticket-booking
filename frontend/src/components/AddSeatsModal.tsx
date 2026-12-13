import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventItem } from '../types';
import { ErrorNotice } from './ErrorNotice';
import { FormField } from './FormField';
import { Modal } from './Modal';

interface Props {
  event: EventItem;
  onSubmit: (seats: number) => Promise<void>;
  onClose: () => void;
}

export function AddSeatsModal({ event, onSubmit, onClose }: Props) {
  const [seats, setSeats] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');
    if (!/^\d+$/.test(seats) || Number(seats) < 1)
      return setError('Enter a whole number of at least 1');
    setError('');
    setBusy(true);
    try {
      await onSubmit(Number(seats));
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not add seats');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && <ErrorNotice message={serverError} />}
        <p className="text-sm text-ink-soft">Currently {event.seatsAvailable} seats available.</p>
        <FormField
          label="Seats to add"
          inputMode="numeric"
          value={seats}
          error={error}
          onChange={(e) => setSeats(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Add seats
          </button>
        </div>
      </form>
    </Modal>
  );
}
