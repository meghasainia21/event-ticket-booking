import type { EventFormValues } from '../types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Errors<T> = Partial<Record<keyof T, string>>;

export function validatePassword(password: string): string | undefined {
  if (password.length < 8) return 'Use at least 8 characters';
  if (!/[A-Za-z]/.test(password)) return 'Include at least one letter';
  if (!/\d/.test(password)) return 'Include at least one digit';
  return undefined;
}

export function validateLogin(v: { email: string; password: string }): Errors<typeof v> {
  const e: Errors<typeof v> = {};
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address';
  if (!v.password) e.password = 'Enter your password';
  return e;
}

export function validateRegister(v: {
  name: string;
  email: string;
  password: string;
}): Errors<typeof v> {
  const e: Errors<typeof v> = {};
  if (!v.name.trim()) e.name = 'Enter your name';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address';
  const pw = validatePassword(v.password);
  if (pw) e.password = pw;
  return e;
}

/** `creating` also validates seats; on edit seats are changed through the separate "Add seats" action. */
export function validateEventForm(v: EventFormValues, creating: boolean): Errors<EventFormValues> {
  const e: Errors<EventFormValues> = {};
  if (!v.code.trim()) e.code = 'Enter a unique event code';
  else if (!/^[A-Za-z0-9_-]+$/.test(v.code.trim())) e.code = 'Use letters, digits, "-" or "_" only';
  if (!v.name.trim()) e.name = 'Enter the event name';
  if (!v.venue.trim()) e.venue = 'Enter the venue';
  if (!v.category.trim()) e.category = 'Choose or type a category';
  if (!v.startsAt) e.startsAt = 'Choose a date and time';
  else if (new Date(v.startsAt).getTime() <= Date.now())
    e.startsAt = 'Pick a date and time in the future';
  if (v.ticketPrice === '' || Number.isNaN(Number(v.ticketPrice)) || Number(v.ticketPrice) < 0)
    e.ticketPrice = 'Enter a price of 0 or more';
  else if (!/^\d+(\.\d{1,2})?$/.test(v.ticketPrice.trim()))
    e.ticketPrice = 'Use at most 2 decimal places';
  if (v.imageUrl.trim() && !/^https?:\/\/\S+$/i.test(v.imageUrl.trim()))
    e.imageUrl = 'Enter a link starting with http:// or https://';
  if (creating) {
    if (v.seatsAvailable === '' || !/^\d+$/.test(v.seatsAvailable.trim()))
      e.seatsAvailable = 'Enter a whole number of seats';
  }
  return e;
}
