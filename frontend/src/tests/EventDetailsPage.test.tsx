import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { bookingService } from '../services/bookingService';
import { eventService } from '../services/eventService';
import { makeBooking, makeEvent, makeUser, renderPage } from './testUtils';

afterEach(() => vi.restoreAllMocks());
const open = (user = makeUser() as ReturnType<typeof makeUser> | null) =>
  renderPage(<EventDetailsPage />, { route: '/events/e1', path: '/events/:id', user });

describe('EventDetailsPage booking flow', () => {
  it('lets a logged-in user pick a quantity, book and see the confirmation', async () => {
    vi.spyOn(eventService, 'getById').mockResolvedValue(
      makeEvent({ ticketPrice: 500, seatsAvailable: 10 }),
    );
    const book = vi
      .spyOn(bookingService, 'book')
      .mockResolvedValue(makeBooking({ tickets: 3, totalPrice: 1500 }));
    open();
    await screen.findByRole('heading', { name: 'Rock Night' });

    const plus = await screen.findByRole('button', { name: 'Increase tickets' });
    await userEvent.click(plus);
    await userEvent.click(plus);
    expect(screen.getByText('₹1,500')).toBeInTheDocument(); // live total for 3 tickets

    await userEvent.click(screen.getByRole('button', { name: 'Book 3 tickets' }));
    expect(book).toHaveBeenCalledWith('e1', 3);
    expect(await screen.findByText('You’re booked in')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View my bookings' })).toBeInTheDocument();
  });

  it('prompts anonymous visitors to log in instead of booking', async () => {
    vi.spyOn(eventService, 'getById').mockResolvedValue(makeEvent());
    open(null);
    expect(await screen.findByRole('link', { name: 'Log in to book' })).toBeInTheDocument();
  });

  it('disables booking for sold-out events', async () => {
    vi.spyOn(eventService, 'getById').mockResolvedValue(makeEvent({ seatsAvailable: 0 }));
    open();
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('disables booking for events that already started', async () => {
    vi.spyOn(eventService, 'getById').mockResolvedValue(
      makeEvent({ startsAt: new Date(Date.now() - 3_600_000).toISOString() }),
    );
    open();
    expect(await screen.findByRole('button', { name: 'This event has started' })).toBeDisabled();
  });

  it('never lets the quantity exceed the seats left', async () => {
    vi.spyOn(eventService, 'getById').mockResolvedValue(makeEvent({ seatsAvailable: 2 }));
    open();
    const plus = await screen.findByRole('button', { name: 'Increase tickets' });
    await userEvent.click(plus);
    expect(plus).toBeDisabled();
    expect(screen.getByLabelText('Selected tickets')).toHaveTextContent('2');
  });

  it('shows an error toast when the server rejects the booking', async () => {
    vi.spyOn(eventService, 'getById').mockResolvedValue(makeEvent());
    vi.spyOn(bookingService, 'book').mockRejectedValue(
      new Error('Only 1 seat left; you requested 2'),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: /Book 1 ticket/ }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Only 1 seat left'));
  });
});
