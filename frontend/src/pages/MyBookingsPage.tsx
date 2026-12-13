import { CalendarDays, MapPin, TicketX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorNotice } from '../components/ErrorNotice';
import { Spinner } from '../components/Spinner';
import { useToast } from '../context/ToastContext';
import { bookingService } from '../services/bookingService';
import type { Booking } from '../types';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatPrice } from '../utils/format';

function StatusBadge({ booking }: { booking: Booking }) {
  const cancelled = booking.status === 'CANCELLED';
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold ${cancelled ? 'bg-danger-tint text-danger' : 'bg-ok-tint text-ok'}`}
    >
      {cancelled ? 'Cancelled' : 'Confirmed'}
    </span>
  );
}

export function MyBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBookings(await bookingService.mine());
    } catch (err) {
      setError(getErrorMessage(err, 'We could not load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmCancel = async () => {
    if (!toCancel) return;
    setCancelling(true);
    try {
      const updated = await bookingService.cancel(toCancel.id);
      setBookings((list) => list.map((b) => (b.id === updated.id ? updated : b)));
      toast.success('Booking cancelled. Your tickets were released.');
    } catch (err) {
      toast.error(getErrorMessage(err));
      void load(); // the booking's state may have changed on the server
    } finally {
      setCancelling(false);
      setToCancel(null);
    }
  };

  return (
    <div>
      <h1 className="text-3xl font-extrabold">My bookings</h1>
      <div className="mt-6">
        {loading ? (
          <Spinner label="Loading your bookings" />
        ) : error ? (
          <ErrorNotice message={error} onRetry={load} />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={TicketX}
            title="You have no bookings yet"
            message="When you book an event it will show up here."
            action={
              <Link to="/" className="btn-primary">
                Browse events
              </Link>
            }
          />
        ) : (
          <ul className="space-y-4">
            {bookings.map((b) => (
              <li
                key={b.id}
                className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-extrabold">
                      <Link to={`/events/${b.eventId}`} className="hover:text-signal">
                        {b.event.name}
                      </Link>
                    </h2>
                    <StatusBadge booking={b} />
                  </div>
                  <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft">
                    <CalendarDays className="h-4 w-4" aria-hidden />
                    {formatDateTime(b.event.startsAt)}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
                    <MapPin className="h-4 w-4" aria-hidden />
                    {b.event.venue}
                  </p>
                  <p className="mt-2 text-xs text-ink-faint">
                    Booked on {formatDateTime(b.bookedAt)}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-6 sm:flex-col sm:items-end sm:justify-center">
                  <div className="sm:text-right">
                    <p className="text-sm text-ink-soft">
                      {b.tickets} ticket{b.tickets > 1 ? 's' : ''}
                    </p>
                    <p className="text-xl font-extrabold">{formatPrice(b.totalPrice)}</p>
                  </div>
                  {b.canCancel && (
                    <button className="btn-secondary" onClick={() => setToCancel(b)}>
                      Cancel booking
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {toCancel && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`${toCancel.tickets} ticket${toCancel.tickets > 1 ? 's' : ''} for ${toCancel.event.name} will be released. This cannot be undone.`}
          confirmLabel="Cancel booking"
          busy={cancelling}
          onConfirm={confirmCancel}
          onCancel={() => setToCancel(null)}
        />
      )}
    </div>
  );
}
