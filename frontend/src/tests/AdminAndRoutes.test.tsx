import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { eventService } from '../services/eventService';
import { authService } from '../services/authService';
import { makeEvent, makeUser, renderPage } from './testUtils';

afterEach(() => vi.restoreAllMocks());

describe('AdminDashboardPage', () => {
  const admin = makeUser({ role: 'ADMIN', name: 'Admin' });

  it('lists events (including seats) and deletes only after confirmation', async () => {
    vi.spyOn(eventService, 'search').mockResolvedValue([
      makeEvent({ seatsAvailable: 0 }),
      makeEvent({ id: 'e2', name: 'Hamlet', code: 'H-1' }),
    ]);
    const remove = vi.spyOn(eventService, 'remove').mockResolvedValue();
    renderPage(<AdminDashboardPage />, { user: admin });

    expect(await screen.findByText('Hamlet')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(eventService.search).toHaveBeenCalledWith({ includePast: true });

    await userEvent.click(screen.getByRole('button', { name: 'Delete Hamlet' }));
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete event' }),
    );
    expect(remove).toHaveBeenCalledWith('e2');
  });

  it('validates the add-event form before calling the API', async () => {
    vi.spyOn(eventService, 'search').mockResolvedValue([]);
    const create = vi.spyOn(eventService, 'create');
    renderPage(<AdminDashboardPage />, { user: admin });
    await userEvent.click((await screen.findAllByRole('button', { name: 'Add event' }))[0]);
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add event' }));
    expect(await within(dialog).findByText('Enter a unique event code')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('creates an event from a valid form', async () => {
    vi.spyOn(eventService, 'search').mockResolvedValue([]);
    const create = vi.spyOn(eventService, 'create').mockResolvedValue(makeEvent());
    renderPage(<AdminDashboardPage />, { user: admin });
    await userEvent.click((await screen.findAllByRole('button', { name: 'Add event' }))[0]);
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Event code'), 'NEW-1');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'New Show');
    await userEvent.type(within(dialog).getByLabelText('Venue'), 'Hall A');
    await userEvent.type(within(dialog).getByLabelText('Category'), 'theatre');
    const next = new Date(Date.now() + 5 * 86_400_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    await userEvent.type(
      within(dialog).getByLabelText('Date and time'),
      `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T18:30`,
    );
    await userEvent.type(within(dialog).getByLabelText('Ticket price (₹)'), '350');
    await userEvent.type(within(dialog).getByLabelText('Seats available'), '80');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add event' }));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'NEW-1',
        name: 'New Show',
        ticketPrice: 350,
        seatsAvailable: 80,
        category: 'theatre',
      }),
    );
  });

  it('adds seats to an event', async () => {
    vi.spyOn(eventService, 'search').mockResolvedValue([makeEvent()]);
    const addSeats = vi
      .spyOn(eventService, 'addSeats')
      .mockResolvedValue(makeEvent({ seatsAvailable: 60 }));
    renderPage(<AdminDashboardPage />, { user: admin });
    await userEvent.click(await screen.findByRole('button', { name: 'Add seats to Rock Night' }));
    await userEvent.type(screen.getByLabelText('Seats to add'), '50');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' }),
    );
    expect(addSeats).toHaveBeenCalledWith('e1', 50);
  });
});

describe('ProtectedRoute', () => {
  const renderAt = (path: string, user: ReturnType<typeof makeUser> | null) => {
    if (user) {
      localStorage.setItem('ticketing.token', 't');
      vi.spyOn(authService, 'me').mockResolvedValue(user);
    }
    return render(
      <MemoryRouter
        initialEntries={[path]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AuthProvider>
          <Routes>
            <Route path="/" element={<p>home</p>} />
            <Route path="/login" element={<p>login page</p>} />
            <Route element={<ProtectedRoute role="ADMIN" />}>
              <Route path="/admin" element={<p>admin area</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
  };

  it('sends anonymous visitors to login', async () => {
    renderAt('/admin', null);
    expect(await screen.findByText('login page')).toBeInTheDocument();
  });
  it('sends normal users away from admin pages', async () => {
    renderAt('/admin', makeUser({ role: 'USER' }));
    expect(await screen.findByText('home')).toBeInTheDocument();
  });
  it('lets admins in', async () => {
    renderAt('/admin', makeUser({ role: 'ADMIN' }));
    expect(await screen.findByText('admin area')).toBeInTheDocument();
  });
});
