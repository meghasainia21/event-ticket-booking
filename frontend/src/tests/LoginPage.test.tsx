import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/LoginPage';
import { authService } from '../services/authService';
import { makeUser, renderPage } from './testUtils';

afterEach(() => vi.restoreAllMocks());

describe('LoginPage', () => {
  it('shows validation errors and does not call the API for empty input', async () => {
    const login = vi.spyOn(authService, 'login');
    renderPage(<LoginPage />, { path: '/' });
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('logs in, stores the token and leaves the login page', async () => {
    vi.spyOn(authService, 'login').mockResolvedValue({ token: 'jwt-123', user: makeUser() });
    renderPage(<LoginPage />, { route: '/login', path: '/login' });
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(localStorage.getItem('ticketing.token')).toBe('jwt-123'));
    expect(await screen.findByText('other page')).toBeInTheDocument();
  });

  it('shows the server message when credentials are wrong', async () => {
    const err = new AxiosError('fail', '401', undefined, undefined, {
      status: 401,
      statusText: '',
      headers: {},
      config: {} as never,
      data: { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
    });
    vi.spyOn(authService, 'login').mockRejectedValue(err);
    renderPage(<LoginPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(localStorage.getItem('ticketing.token')).toBeNull();
  });
});
