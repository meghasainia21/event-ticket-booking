import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ErrorNotice } from '../components/ErrorNotice';
import { FormField } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/errors';
import { validateLogin, type Errors } from '../utils/validation';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors<typeof values>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const user = await login(values.email.trim(), values.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold">Log in</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Log in to book tickets and manage your bookings.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          {serverError && <ErrorNotice message={serverError} />}
          <FormField
            label="Email"
            type="email"
            autoComplete="email"
            value={values.email}
            error={errors.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
          />
          <FormField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            error={errors.password}
            onChange={(e) => setValues({ ...values, password: e.target.value })}
          />
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Log in
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-ink-soft">
          New here?{' '}
          <Link to="/register" className="font-bold text-signal">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
