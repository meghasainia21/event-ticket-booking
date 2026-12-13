import { describe, expect, it } from 'vitest';
import { formatPrice } from '../utils/format';
import {
  validateEventForm,
  validateLogin,
  validatePassword,
  validateRegister,
} from '../utils/validation';
import type { EventFormValues } from '../types';

const goodForm = (over: Partial<EventFormValues> = {}): EventFormValues => ({
  code: 'ROCK-1',
  name: 'Rock',
  description: '',
  venue: 'Arena',
  category: 'concert',
  imageUrl: '',
  startsAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
  ticketPrice: '499.50',
  seatsAvailable: '100',
  ...over,
});

describe('formatPrice', () => {
  it('formats rupees and drops redundant .00', () => {
    expect(formatPrice(2499)).toBe('₹2,499');
    expect(formatPrice(25.5)).toBe('₹25.50');
  });
});

describe('form validation', () => {
  it('validates passwords like the server does', () => {
    expect(validatePassword('short1')).toMatch(/8/);
    expect(validatePassword('onlyletters')).toMatch(/digit/);
    expect(validatePassword('12345678')).toMatch(/letter/);
    expect(validatePassword('Good1234')).toBeUndefined();
  });
  it('flags bad login and registration input', () => {
    expect(validateLogin({ email: 'nope', password: '' })).toHaveProperty('email');
    expect(validateRegister({ name: '', email: 'a@b.co', password: 'Good1234' })).toHaveProperty(
      'name',
    );
  });
  it('accepts a valid event form and rejects invalid values', () => {
    expect(validateEventForm(goodForm(), true)).toEqual({});
    expect(validateEventForm(goodForm({ ticketPrice: '-1' }), true)).toHaveProperty('ticketPrice');
    expect(validateEventForm(goodForm({ ticketPrice: '1.234' }), true)).toHaveProperty(
      'ticketPrice',
    );
    expect(validateEventForm(goodForm({ seatsAvailable: '1.5' }), true)).toHaveProperty(
      'seatsAvailable',
    );
    expect(validateEventForm(goodForm({ startsAt: '2020-01-01T10:00' }), true)).toHaveProperty(
      'startsAt',
    );
    expect(validateEventForm(goodForm({ code: 'bad code!' }), true)).toHaveProperty('code');
    expect(validateEventForm(goodForm({ seatsAvailable: '' }), false)).toEqual({}); // seats ignored when editing
  });
});
