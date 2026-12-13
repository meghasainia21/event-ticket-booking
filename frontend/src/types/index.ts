export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  token: string;
  user: User;
}

export interface EventItem {
  id: string;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  imageUrl: string | null;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  event: EventItem;
}

export interface EventFilters {
  q?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
  includePast?: boolean;
}

export interface EventFormValues {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  imageUrl: string;
  startsAt: string; // value of <input type="datetime-local">
  ticketPrice: string;
  seatsAvailable: string;
}
