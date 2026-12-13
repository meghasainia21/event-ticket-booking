import type { EventFilters, EventItem } from '../types';
import { api } from './api';

/** Drops blank filters so the server only receives what the user actually set. */
const clean = (filters: EventFilters) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== false),
  );

export type EventPayload = {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  imageUrl: string | null;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable?: number;
};

export const eventService = {
  search: async (filters: EventFilters = {}) =>
    (await api.get<{ data: EventItem[] }>('/events/search', { params: clean(filters) })).data.data,
  getById: async (id: string) => (await api.get<{ data: EventItem }>(`/events/${id}`)).data.data,
  create: async (payload: EventPayload) =>
    (await api.post<{ data: EventItem }>('/events', payload)).data.data,
  update: async (id: string, payload: Partial<Omit<EventPayload, 'seatsAvailable'>>) =>
    (await api.put<{ data: EventItem }>(`/events/${id}`, payload)).data.data,
  remove: async (id: string) => {
    await api.delete(`/events/${id}`);
  },
  addSeats: async (id: string, seats: number) =>
    (await api.post<{ data: EventItem }>(`/events/${id}/add-seats`, { seats })).data.data,
};
