import { CalendarDays, CheckCircle2, Loader2, MapPin, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ErrorNotice } from '../components/ErrorNotice';
import { EventImage } from '../components/EventImage';
import { SeatsBadge } from '../components/SeatsBadge';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { bookingService } from '../services/bookingService';
import { eventService } from '../services/eventService';
import type { Booking, EventItem } from '../types';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatPrice, hasStarted } from '../utils/format';

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tickets, setTickets] = useState(1);
  const [booking, setBooking] = useState(false);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEvent(await eventService.getById(id));
    } catch (err) {
      setError(getErrorMessage(err, 'We could not load this event.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Re-reads seat counts after a booking attempt without flashing the full-page spinner. */
  const refreshSeats = async () => {
    try {
      setEvent(await eventService.getById(id));
    } catch {
      /* keep showing the last known event; the next full load will surface any real problem */
    }
  };

  if (loading) return <Spinner label="Loading event" />;
  if (error || !event) return <ErrorNotice message={error || 'Event not found'} onRetry={load} />;

  const started = hasStarted(event.startsAt);
  const soldOut = event.seatsAvailable === 0;
  const canBook = !started && !soldOut;
  const maxTickets = Math.max(1, Math.min(event.seatsAvailable, 20));
  const total = event.ticketPrice * tickets;

  const onBook = async () => {
    setBooking(true);
    try {
      const result = await bookingService.book(event.id, tickets);
      setConfirmation(result);
      setTickets(1);
      toast.success(
        `Booked ${result.tickets} ticket${result.tickets > 1 ? 's' : ''} for ${event.name}`,
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBooking(false);
      void refreshSeats(); // seats may have changed whether or not this booking succeeded
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <article>
        <EventImage
          src={event.imageUrl}
          category={event.category}
          alt={`${event.name} cover`}
          className="h-64 w-full rounded-2xl sm:h-80"
        />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-signal-tint px-3 py-1 text-sm font-bold capitalize text-signal">
            {event.category}
          </span>
          <SeatsBadge seats={event.seatsAvailable} />
        </div>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{event.name}</h1>
        <p className="mt-4 flex items-center gap-2 text-ink-soft">
          <CalendarDays className="h-5 w-5" aria-hidden />
          {formatDateTime(event.startsAt)}
        </p>
        <p className="mt-2 flex items-center gap-2 text-ink-soft">
          <MapPin className="h-5 w-5" aria-hidden />
          {event.venue}
        </p>
        <h2 className="mt-8 text-xl font-bold">About this event</h2>
        <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed text-ink-soft">
          {event.description || 'No description has been added yet.'}
        </p>
        <p className="mt-6 text-xs text-ink-faint">Event code: {event.code}</p>
      </article>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card p-6">
          {confirmation ? (
            <div role="status" className="text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-ok" aria-hidden />
              <h2 className="mt-3 text-xl font-extrabold">You’re booked in</h2>
              <p className="mt-2 text-sm text-ink-soft">
                {confirmation.tickets} ticket{confirmation.tickets > 1 ? 's' : ''} for{' '}
                {formatPrice(confirmation.totalPrice)}.
              </p>
              <p className="mt-1 text-xs text-ink-faint">
                Booking reference {confirmation.id.slice(0, 8)}
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Link to="/bookings" className="btn-primary">
                  View my bookings
                </Link>
                <button className="btn-secondary" onClick={() => setConfirmation(null)}>
                  Book more tickets
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-3xl font-extrabold">
                {formatPrice(event.ticketPrice)}{' '}
                <span className="text-base font-medium text-ink-faint">per ticket</span>
              </p>

              {canBook && (
                <div className="mt-5">
                  <p className="label" id="qty-label">
                    Number of tickets
                  </p>
                  <div className="flex items-center gap-3" role="group" aria-labelledby="qty-label">
                    <button
                      className="btn-secondary px-3"
                      onClick={() => setTickets((t) => Math.max(1, t - 1))}
                      disabled={tickets <= 1}
                      aria-label="Decrease tickets"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <output
                      aria-live="polite"
                      aria-label="Selected tickets"
                      className="w-10 text-center text-xl font-extrabold"
                    >
                      {tickets}
                    </output>
                    <button
                      className="btn-secondary px-3"
                      onClick={() => setTickets((t) => Math.min(maxTickets, t + 1))}
                      disabled={tickets >= maxTickets}
                      aria-label="Increase tickets"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-paper-line pt-4">
                    <span className="text-sm text-ink-soft">Total</span>
                    <span className="text-xl font-extrabold">{formatPrice(total)}</span>
                  </div>
                </div>
              )}

              {!canBook ? (
                <button className="btn-primary mt-5 w-full" disabled>
                  {started ? 'This event has started' : 'Sold out'}
                </button>
              ) : user ? (
                <button className="btn-primary mt-5 w-full" onClick={onBook} disabled={booking}>
                  {booking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Book{' '}
                  {tickets} ticket{tickets > 1 ? 's' : ''}
                </button>
              ) : (
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="btn-primary mt-5 w-full"
                >
                  Log in to book
                </Link>
              )}
              {canBook && (
                <p className="mt-3 text-center text-xs text-ink-faint">
                  You can cancel any time before the event starts.
                </p>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
