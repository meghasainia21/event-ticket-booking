import { CalendarDays, MapPin, Search, SearchX, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ErrorNotice } from '../components/ErrorNotice';
import { EventCard } from '../components/EventCard';
import { Spinner } from '../components/Spinner';
import { useDebounce } from '../hooks/useDebounce';
import { eventService } from '../services/eventService';
import type { EventFilters, EventItem } from '../types';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatPrice } from '../utils/format';

const CATEGORIES = ['concert', 'sports', 'theatre', 'conference'];

interface FilterState {
  q: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}
const EMPTY: FilterState = {
  q: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
};

/** Date inputs give "YYYY-MM-DD"; the API wants instants, so cover the whole local day. */
const toApiFilters = (f: FilterState): EventFilters => ({
  q: f.q.trim(),
  category: f.category,
  minPrice: f.minPrice,
  maxPrice: f.maxPrice,
  dateFrom: f.dateFrom ? new Date(`${f.dateFrom}T00:00:00`).toISOString() : '',
  dateTo: f.dateTo ? new Date(`${f.dateTo}T23:59:59.999`).toISOString() : '',
});

export function HomePage() {
  const [filters, setFilters] = useState<FilterState>(EMPTY);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [featured, setFeatured] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useRef(0);

  // Debounce only the free-text box; chips and pickers apply immediately.
  const debouncedQ = useDebounce(filters.q);
  const effective = { ...filters, q: debouncedQ };
  const key = JSON.stringify(effective);

  const load = useCallback(async () => {
    const id = ++latestRequest.current;
    setLoading(true);
    setError('');
    try {
      const result = await eventService.search(toApiFilters(JSON.parse(key)));
      if (id !== latestRequest.current) return; // a newer search superseded this one
      setEvents(result);
      if (key === JSON.stringify(EMPTY)) setFeatured(result[0] ?? null);
    } catch (err) {
      if (id === latestRequest.current) setError(getErrorMessage(err, 'We could not load events.'));
    } finally {
      if (id === latestRequest.current) setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (patch: Partial<FilterState>) => setFilters((f) => ({ ...f, ...patch }));
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  return (
    <div className="space-y-10">
      <section className="grid items-center gap-8 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">
            Live shows, big games and great talks. Pick one and go.
          </h1>
          <p className="mt-4 max-w-lg text-lg text-ink-soft">
            Browse upcoming concerts, sports, theatre and conferences, then book your seats in a few
            taps.
          </p>
          <a href="#events" className="btn-primary mt-6">
            See what’s on
          </a>
        </div>
        {featured && (
          <Link
            to={`/events/${featured.id}`}
            className="block rotate-2 transition hover:rotate-0 motion-reduce:rotate-0"
            aria-label={`Next up: ${featured.name}`}
          >
            <div className="drop-shadow-xl">
              <div
                className="stub bg-signal p-6 text-white"
                style={{ ['--notch-y' as string]: '70%' }}
              >
                <p className="text-sm font-bold text-white/80">Next up</p>
                <p className="mt-2 font-display text-2xl font-extrabold leading-tight">
                  {featured.name}
                </p>
                <p className="mt-4 flex items-center gap-2 text-sm">
                  <CalendarDays className="h-4 w-4" aria-hidden />
                  {formatDateTime(featured.startsAt)}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4" aria-hidden />
                  {featured.venue}
                </p>
                <div
                  className="my-5 h-0.5 bg-[length:12px_2px] bg-[linear-gradient(to_right,rgba(255,255,255,.6)_50%,transparent_0)]"
                  aria-hidden
                />
                <div className="flex items-end justify-between">
                  <span className="text-sm text-white/80">From</span>
                  <span className="font-display text-3xl font-extrabold">
                    {formatPrice(featured.ticketPrice)}
                  </span>
                </div>
              </div>
            </div>
          </Link>
        )}
      </section>

      <section id="events" className="scroll-mt-24 space-y-4" aria-label="Find events">
        <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
              aria-hidden
            />
            <input
              type="search"
              aria-label="Search events by name or venue"
              placeholder="Search by event or venue"
              className="input pl-9"
              value={filters.q}
              onChange={(e) => set({ q: e.target.value })}
            />
          </div>
          <button
            className="btn-secondary"
            onClick={() => setShowAdvanced((s) => !s)}
            aria-expanded={showAdvanced}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            Date and price
          </button>
        </div>

        {showAdvanced && (
          <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="dateFrom" className="label">
                From date
              </label>
              <input
                id="dateFrom"
                type="date"
                className="input"
                value={filters.dateFrom}
                onChange={(e) => set({ dateFrom: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="dateTo" className="label">
                To date
              </label>
              <input
                id="dateTo"
                type="date"
                className="input"
                value={filters.dateTo}
                min={filters.dateFrom}
                onChange={(e) => set({ dateTo: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="minPrice" className="label">
                Min price (₹)
              </label>
              <input
                id="minPrice"
                type="number"
                min={0}
                inputMode="numeric"
                className="input"
                value={filters.minPrice}
                onChange={(e) => set({ minPrice: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="maxPrice" className="label">
                Max price (₹)
              </label>
              <input
                id="maxPrice"
                type="number"
                min={0}
                inputMode="numeric"
                className="input"
                value={filters.maxPrice}
                onChange={(e) => set({ maxPrice: e.target.value })}
              />
            </div>
          </div>
        )}

        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by category"
        >
          {['', ...CATEGORIES].map((c) => (
            <button
              key={c || 'all'}
              onClick={() => set({ category: c })}
              aria-pressed={filters.category === c}
              className={`rounded-full border px-4 py-1.5 text-sm font-bold capitalize transition ${filters.category === c ? 'border-signal bg-signal text-white' : 'border-paper-line bg-white text-ink-soft hover:border-ink-faint'}`}
            >
              {c || 'All'}
            </button>
          ))}
          {hasFilters && (
            <button
              className="ml-1 text-sm font-bold text-signal underline"
              onClick={() => setFilters(EMPTY)}
            >
              Clear filters
            </button>
          )}
        </div>

        {error ? (
          <ErrorNotice message={error} onRetry={load} />
        ) : loading ? (
          <Spinner label="Loading events" />
        ) : events.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No events match your search"
            message={
              hasFilters
                ? 'Try a different keyword or widen the date and price range.'
                : 'There are no upcoming events right now. Check back soon.'
            }
            action={
              hasFilters ? (
                <button className="btn-secondary" onClick={() => setFilters(EMPTY)}>
                  Clear filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
