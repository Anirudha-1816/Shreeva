import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import { Link } from 'react-router-dom';
import { Button } from '../../../Components/Button';
import { Input } from '../../../Components/Input';
import { PasswordInput } from '../components/PasswordInput';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-ink)] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold font-display text-[var(--color-text)]">Shreeva</h1>
          <p className="text-sm text-[var(--color-muted)] mt-1">Sign in to your account</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[var(--color-danger)]/10 border border-[var(--color-danger)] text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="you@example.com"
          />
          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="••••••••"
            autoComplete="current-password"
          />
          <Button type="submit" pending={loading} pendingText="Signing in…" variant="primary" className="w-full py-3">
            Sign In
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-[var(--color-muted)]">
          Don't have an account?{' '}
          <Link to="/signup" className="text-[var(--color-accent)] hover:underline font-semibold">
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}