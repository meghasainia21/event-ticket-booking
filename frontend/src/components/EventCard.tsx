import { CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../types';
import { formatDateTime, formatPrice, hasStarted } from '../utils/format';
import { EventImage } from './EventImage';
import { SeatsBadge } from './SeatsBadge';

export function EventCard({ event }: { event: EventItem }) {
  const started = hasStarted(event.startsAt);
  const soldOut = event.seatsAvailable === 0;
  const unavailable = started || soldOut;

  return (
    // The wrapper carries the shadow because the mask on .stub would clip a box-shadow.
    <article className="drop-shadow-sm transition hover:-translate-y-0.5 hover:drop-shadow-lg">
      <div
        className="stub flex h-full flex-col bg-white"
        style={{ ['--notch-y' as string]: '63%' }}
      >
        <Link
          to={`/events/${event.id}`}
          className="block"
          aria-label={`View details for ${event.name}`}
        >
          <div className="relative">
            <EventImage
              src={event.imageUrl}
              category={event.category}
              alt=""
              className="h-44 w-full"
            />
            <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold capitalize text-ink">
              {event.category}
            </span>
          </div>
        </Link>
        <div className="flex flex-1 flex-col px-5 pb-3 pt-4">
          <h3 className="text-lg font-extrabold leading-snug">
            <Link to={`/events/${event.id}`} className="hover:text-signal">
              {event.name}
            </Link>
          </h3>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            {formatDateTime(event.startsAt)}
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            <span className="line-clamp-1">{event.venue}</span>
          </p>
        </div>
        <div className="perforation mx-5" aria-hidden />
        <div className="flex items-center justify-between gap-3 px-5 pb-5 pt-4">
          <div>
            <p className="text-xl font-extrabold">{formatPrice(event.ticketPrice)}</p>
            <div className="mt-1">
              <SeatsBadge seats={event.seatsAvailable} />
            </div>
          </div>
          {unavailable ? (
            <button className="btn-primary" disabled>
              {started ? 'Started' : 'Sold out'}
            </button>
          ) : (
            <Link to={`/events/${event.id}`} className="btn-primary">
              Book now
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
