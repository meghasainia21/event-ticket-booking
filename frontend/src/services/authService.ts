import type { AuthResult, User } from '../types';
import { api } from './api';

export const authService = {
  register: async (body: { name: string; email: string; password: string }) =>
    (await api.post<{ data: AuthResult }>('/auth/register', body)).data.data,
  login: async (body: { email: string; password: string }) =>
    (await api.post<{ data: AuthResult }>('/auth/login', body)).data.data,
  me: async () => (await api.get<{ data: User }>('/auth/me')).data.data,
};
