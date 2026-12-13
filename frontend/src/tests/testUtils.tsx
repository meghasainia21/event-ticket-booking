import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { Booking, EventItem, User } from '../types';
import * as authModule from '../services/authService';
import { vi } from 'vitest';

export const futureIso = (days = 7) => new Date(Date.now() + days * 86_400_000).toISOString();

export const makeEvent = (over: Partial<EventItem> = {}): EventItem => ({
  id: 'e1',
  code: 'EVT-1',
  name: 'Rock Night',
  description: 'Loud and fun',
  venue: 'City Arena',
  category: 'concert',
  imageUrl: null,
  startsAt: futureIso(),
  ticketPrice: 500,
  seatsAvailable: 10,
  ...over,
});

export const makeBooking = (over: Partial<Booking> = {}): Booking => ({
  id: 'b1',
  eventId: 'e1',
  tickets: 2,
  totalPrice: 1000,
  status: 'CONFIRMED',
  bookedAt: new Date().toISOString(),
  cancelledAt: null,
  canCancel: true,
  event: makeEvent(),
  ...over,
});

export const makeUser = (over: Partial<User> = {}): User => ({
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'USER',
  ...over,
});

/** Renders a page inside router + toast + auth providers. Pass `user` to start logged in. */
export function renderPage(
  ui: ReactElement,
  opts: { route?: string; path?: string; user?: User | null } = {},
) {
  if (opts.user) {
    localStorage.setItem('ticketing.token', 'test-token');
    vi.spyOn(authModule.authService, 'me').mockResolvedValue(opts.user);
  }
  return render(
    <MemoryRouter
      initialEntries={[opts.route ?? '/']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path={opts.path ?? '/'} element={ui} />
            <Route path="*" element={<p>other page</p>} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}
