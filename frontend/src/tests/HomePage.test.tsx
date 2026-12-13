import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../pages/HomePage';
import { eventService } from '../services/eventService';
import { makeEvent, renderPage } from './testUtils';

afterEach(() => vi.restoreAllMocks());

describe('HomePage', () => {
  it('shows upcoming events with price and seats, disabling Book for sold-out ones', async () => {
    vi.spyOn(eventService, 'search').mockResolvedValue([
      makeEvent({ id: 'a', name: 'Rock Night', ticketPrice: 2499 }),
      makeEvent({ id: 'b', name: 'Sold Out Show', seatsAvailable: 0 }),
    ]);
    renderPage(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Sold Out Show' })).toBeInTheDocument();
    expect(screen.getAllByText('₹2,499').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Book now' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('filters by category chip and passes it to the search API', async () => {
    const search = vi.spyOn(eventService, 'search').mockResolvedValue([makeEvent()]);
    renderPage(<HomePage />);
    await screen.findByRole('heading', { name: 'Rock Night' });
    await userEvent.click(screen.getByRole('button', { name: 'sports' }));
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'sports' })),
    );
  });

  it('debounces typing in the search box into a single API call', async () => {
    const search = vi.spyOn(eventService, 'search').mockResolvedValue([makeEvent()]);
    renderPage(<HomePage />);
    await screen.findByRole('heading', { name: 'Rock Night' });
    search.mockClear();
    await userEvent.type(screen.getByLabelText('Search events by name or venue'), 'rock');
    await waitFor(() =>
      expect(search).toHaveBeenCalledWith(expect.objectContaining({ q: 'rock' })),
    );
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state with a way to clear filters when nothing matches', async () => {
    vi.spyOn(eventService, 'search').mockResolvedValue([]);
    renderPage(<HomePage />);
    await userEvent.click(await screen.findByRole('button', { name: 'theatre' }));
    expect(await screen.findByText('No events match your search')).toBeInTheDocument();
  });

  it('shows an error message with retry when the API fails', async () => {
    vi.spyOn(eventService, 'search').mockRejectedValue(new Error('Cannot reach the server'));
    renderPage(<HomePage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });
});
