import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventFormValues, EventItem } from '../types';
import { toLocalInput } from '../utils/format';
import { validateEventForm, type Errors } from '../utils/validation';
import { ErrorNotice } from './ErrorNotice';
import { FormField } from './FormField';
import { Modal } from './Modal';

const CATEGORY_SUGGESTIONS = ['concert', 'sports', 'theatre', 'conference'];

const blank: EventFormValues = {
  code: '',
  name: '',
  description: '',
  venue: '',
  category: '',
  imageUrl: '',
  startsAt: '',
  ticketPrice: '',
  seatsAvailable: '',
};

const fromEvent = (e: EventItem): EventFormValues => ({
  code: e.code,
  name: e.name,
  description: e.description,
  venue: e.venue,
  category: e.category,
  imageUrl: e.imageUrl ?? '',
  startsAt: toLocalInput(e.startsAt),
  ticketPrice: String(e.ticketPrice),
  seatsAvailable: String(e.seatsAvailable),
});

interface Props {
  event: EventItem | null; // null = create
  onSubmit: (values: EventFormValues) => Promise<void>;
  onClose: () => void;
}

export function EventFormModal({ event, onSubmit, onClose }: Props) {
  const creating = event === null;
  const [values, setValues] = useState<EventFormValues>(event ? fromEvent(event) : blank);
  const [errors, setErrors] = useState<Errors<EventFormValues>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const bind = (field: keyof EventFormValues) => ({
    value: values[field],
    error: errors[field],
    onChange: (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: e.target.value })),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateEventForm(values, creating);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not save the event');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={creating ? 'Add event' : 'Edit event'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && <ErrorNotice message={serverError} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Event code" hint="Must be unique, e.g. CONC-AURORA" {...bind('code')} />
          <FormField label="Name" {...bind('name')} />
          <FormField label="Venue" {...bind('venue')} />
          <div>
            <FormField label="Category" list="category-options" {...bind('category')} />
            <datalist id="category-options">
              {CATEGORY_SUGGESTIONS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <FormField label="Date and time" type="datetime-local" {...bind('startsAt')} />
          <FormField label="Ticket price (₹)" inputMode="decimal" {...bind('ticketPrice')} />
          {creating ? (
            <FormField label="Seats available" inputMode="numeric" {...bind('seatsAvailable')} />
          ) : (
            <p className="self-end pb-2 text-sm text-ink-soft">
              Change seats with the “Add seats” action.
            </p>
          )}
          <FormField label="Image link (optional)" placeholder="https://" {...bind('imageUrl')} />
        </div>
        <div>
          <label htmlFor="ev-description" className="label">
            Description
          </label>
          <textarea
            id="ev-description"
            rows={4}
            className="input"
            value={values.description}
            onChange={(e) => setValues({ ...values, description: e.target.value })}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {creating ? 'Add event' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
