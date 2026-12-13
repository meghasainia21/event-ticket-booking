import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorNotice } from '../components/ErrorNotice';
import { FormField } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/errors';
import { validateRegister, type Errors } from '../utils/validation';

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Errors<typeof values>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateRegister(values);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await register(values.name.trim(), values.email.trim(), values.password);
      toast.success('Account created. You are logged in.');
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold">Create your account</h1>
        <p className="mt-1 text-sm text-ink-soft">
          It takes a minute, then you can book any event.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          {serverError && <ErrorNotice message={serverError} />}
          <FormField
            label="Full name"
            autoComplete="name"
            value={values.name}
            error={errors.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
          />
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
            autoComplete="new-password"
            value={values.password}
            error={errors.password}
            hint="At least 8 characters, with a letter and a digit."
            onChange={(e) => setValues({ ...values, password: e.target.value })}
          />
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Create account
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-ink-soft">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-signal">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
