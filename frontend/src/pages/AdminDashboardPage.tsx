import { CalendarPlus, Pencil, PlusCircle, Trash2, CalendarX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorNotice } from '../components/ErrorNotice';
import { EventFormModal } from '../components/EventFormModal';
import { Spinner } from '../components/Spinner';
import { useToast } from '../context/ToastContext';
import { eventService, type EventPayload } from '../services/eventService';
import type { EventFormValues, EventItem } from '../types';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatPrice, hasStarted } from '../utils/format';

/** Form strings -> API payload. The datetime-local value is interpreted in the admin's local time. */
const toPayload = (v: EventFormValues): EventPayload => ({
  code: v.code.trim(),
  name: v.name.trim(),
  description: v.description.trim(),
  venue: v.venue.trim(),
  category: v.category.trim().toLowerCase(),
  imageUrl: v.imageUrl.trim() || null,
  startsAt: new Date(v.startsAt).toISOString(),
  ticketPrice: Number(v.ticketPrice),
  seatsAvailable: Number(v.seatsAvailable),
});

export function AdminDashboardPage() {
  const toast = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<EventItem | 'new' | null>(null);
  const [seatsFor, setSeatsFor] = useState<EventItem | null>(null);
  const [toDelete, setToDelete] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEvents(await eventService.search({ includePast: true }));
    } catch (err) {
      setError(getErrorMessage(err, 'We could not load events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Modals expect a plain Error with a readable message so they can show it inline.
  const wrap = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  };

  const saveEvent = (values: EventFormValues) =>
    wrap(async () => {
      const payload = toPayload(values);
      if (editing === 'new') {
        await eventService.create(payload);
        toast.success(`Added “${payload.name}”`);
      } else if (editing) {
        const { seatsAvailable: _seats, ...changes } = payload;
        void _seats;
        await eventService.update(editing.id, changes);
        toast.success(`Saved changes to “${payload.name}”`);
      }
      setEditing(null);
      await load();
    });

  const addSeats = (seats: number) =>
    wrap(async () => {
      if (!seatsFor) return;
      await eventService.addSeats(seatsFor.id, seats);
      toast.success(`Added ${seats} seats to “${seatsFor.name}”`);
      setSeatsFor(null);
      await load();
    });

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await eventService.remove(toDelete.id);
      toast.success(`Deleted “${toDelete.name}”`);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const totalSeats = events
    .filter((e) => !hasStarted(e.startsAt))
    .reduce((n, e) => n + e.seatsAvailable, 0);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Manage events</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {events.length} events · {totalSeats} seats open across upcoming events
          </p>
        </div>
        <button className="btn-primary" onClick={() => setEditing('new')}>
          <CalendarPlus className="h-4 w-4" aria-hidden />
          Add event
        </button>
      </div>

      <div className="mt-6">
        {loading ? (
          <Spinner label="Loading events" />
        ) : error ? (
          <ErrorNotice message={error} onRetry={load} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title="No events yet"
            message="Add your first event to start selling tickets."
            action={
              <button className="btn-primary" onClick={() => setEditing('new')}>
                Add event
              </button>
            }
          />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-paper-line text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-bold">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-3 font-bold">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3 font-bold">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3 font-bold">
                    Seats left
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-bold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const started = hasStarted(e.startsAt);
                  return (
                    <tr key={e.id} className="border-b border-paper-line last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-bold">{e.name}</p>
                        <p className="text-xs text-ink-faint">
                          {e.code} · <span className="capitalize">{e.category}</span> · {e.venue}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {formatDateTime(e.startsAt)}
                        {started && (
                          <span className="ml-2 rounded-full bg-paper px-2 py-0.5 text-xs font-bold text-ink-faint">
                            Past
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">{formatPrice(e.ticketPrice)}</td>
                      <td className="px-4 py-3 font-bold">
                        {e.seatsAvailable === 0 ? (
                          <span className="text-danger">Sold out</span>
                        ) : (
                          e.seatsAvailable
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            className="rounded-lg p-2 text-ink-soft hover:bg-paper"
                            onClick={() => setSeatsFor(e)}
                            aria-label={`Add seats to ${e.name}`}
                            title="Add seats"
                          >
                            <PlusCircle className="h-4 w-4" />
                          </button>
                          <button
                            className="rounded-lg p-2 text-ink-soft hover:bg-paper"
                            onClick={() => setEditing(e)}
                            aria-label={`Edit ${e.name}`}
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            className="rounded-lg p-2 text-danger hover:bg-danger-tint"
                            onClick={() => setToDelete(e)}
                            aria-label={`Delete ${e.name}`}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <EventFormModal
          event={editing === 'new' ? null : editing}
          onSubmit={saveEvent}
          onClose={() => setEditing(null)}
        />
      )}
      {seatsFor && (
        <AddSeatsModal event={seatsFor} onSubmit={addSeats} onClose={() => setSeatsFor(null)} />
      )}
      {toDelete && (
        <ConfirmDialog
          title="Delete this event?"
          message={`“${toDelete.name}” will be removed permanently. Events that already have bookings cannot be deleted.`}
          confirmLabel="Delete event"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
