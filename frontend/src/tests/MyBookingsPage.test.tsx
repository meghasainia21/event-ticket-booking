import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { bookingService } from '../services/bookingService';
import { makeBooking, renderPage } from './testUtils';

afterEach(() => vi.restoreAllMocks());

describe('MyBookingsPage', () => {
  it('lists bookings with status, tickets and total, offering Cancel only where allowed', async () => {
    vi.spyOn(bookingService, 'mine').mockResolvedValue([
      makeBooking({ id: 'b1', canCancel: true }),
      makeBooking({
        id: 'b2',
        status: 'CANCELLED',
        canCancel: false,
        event: { ...makeBooking().event, name: 'Old Gig' },
      }),
    ]);
    renderPage(<MyBookingsPage />);
    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Old Gig')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getAllByText('₹1,000')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1);
  });

  it('asks for confirmation before cancelling, then marks the booking cancelled', async () => {
    vi.spyOn(bookingService, 'mine').mockResolvedValue([makeBooking()]);
    const cancel = vi
      .spyOn(bookingService, 'cancel')
      .mockResolvedValue(makeBooking({ status: 'CANCELLED', canCancel: false }));
    renderPage(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    const dialog = screen.getByRole('dialog');
    expect(cancel).not.toHaveBeenCalled(); // nothing happens until the user confirms
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel booking' }));

    expect(cancel).toHaveBeenCalledWith('b1');
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('keeps the booking when the user backs out of the dialog', async () => {
    vi.spyOn(bookingService, 'mine').mockResolvedValue([makeBooking()]);
    const cancel = vi.spyOn(bookingService, 'cancel');
    renderPage(<MyBookingsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(cancel).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no bookings', async () => {
    vi.spyOn(bookingService, 'mine').mockResolvedValue([]);
    renderPage(<MyBookingsPage />);
    expect(await screen.findByText('You have no bookings yet')).toBeInTheDocument();
  });

  it('shows an error with a retry when loading fails', async () => {
    vi.spyOn(bookingService, 'mine')
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce([]);
    renderPage(<MyBookingsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You have no bookings yet')).toBeInTheDocument();
  });
});
