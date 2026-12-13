import type { Booking } from '../types';
import { api } from './api';

export const bookingService = {
  book: async (eventId: string, tickets: number) =>
    (await api.post<{ data: Booking }>(`/events/${eventId}/book`, { tickets })).data.data,
  mine: async () => (await api.get<{ data: Booking[] }>('/bookings/me')).data.data,
  cancel: async (id: string) =>
    (await api.post<{ data: Booking }>(`/bookings/${id}/cancel`)).data.data,
};
