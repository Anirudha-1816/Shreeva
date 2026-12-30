import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import { Link } from 'react-router-dom';

import { Input } from '../../../Components/Input.jsx';
import { Button } from '../../../Components/Button.jsx';
import { PasswordInput } from '../components/PasswordInput';

export default function Signup() {
  const { signup } = useAuth();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    dob: '',
    city: '',
    termsAccepted: false,
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);

  const validateField = (name, value, currentForm = formData) => {
    if (name === 'fullName') {
      const nameValue = String(value).trim();
      if (!nameValue) return 'Full name is required';
      if (nameValue.length < 3) return 'Full name must be at least 3 characters';
      if (nameValue.length > 50) return 'Full name must be 50 characters or fewer';
      if (!/[\p{L}]/u.test(nameValue)) return 'Full name must contain letters';
    }
    if (name === 'email') {
      const emailValue = String(value).trim();
      if (!emailValue) return 'Email address is required';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) return 'Enter a valid email address';
    }
    if (name === 'password') {
      if (!value) return 'Password is required';
      if (value.length < 8) return 'Password must be at least 8 characters';
      if (value.length > 64) return 'Password must be 64 characters or fewer';
      if (!/[A-Z]/.test(value)) return 'Password must contain a capital letter';
      if (!/\d/.test(value)) return 'Password must contain a number';
    }
    if (name === 'dob') {
      if (!value) return 'Date of birth is required';
      const birthDate = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(birthDate.getTime())) return 'Enter a valid date of birth';
      const minimumBirthDate = new Date();
      minimumBirthDate.setUTCFullYear(minimumBirthDate.getUTCFullYear() - 13);
      if (birthDate > minimumBirthDate) return 'You must be at least 13 years old';
    }
    if (name === 'city') {
      const cityValue = String(value).trim();
      if (!cityValue) return 'City is required';
      if (cityValue.length < 2) return 'City must be at least 2 characters';
      if (cityValue.length > 100) return 'City must be 100 characters or fewer';
    }
    if (name === 'termsAccepted' && !currentForm.termsAccepted) {
      return 'You must accept the terms';
    }
    return '';
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    const nextForm = { ...formData, [name]: nextValue };
    setFormData(nextForm);
    if (touched[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: validateField(name, nextValue, nextForm) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value, checked, type } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    setTouched(prev => ({ ...prev, [name]: true }));
    setFieldErrors(prev => ({ ...prev, [name]: validateField(name, nextValue, formData) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const fieldNames = ['fullName', 'email', 'password', 'dob', 'city', 'termsAccepted'];
    const nextErrors = {};
    fieldNames.forEach((name) => {
      const value = name === 'termsAccepted' ? formData.termsAccepted : formData[name];
      const message = validateField(name, value);
      if (message) nextErrors[name] = message;
    });
    setTouched(Object.fromEntries(fieldNames.map((name) => [name, true])));
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const normalizedForm = {
      ...formData,
      fullName: formData.fullName.trim(),
      email: formData.email.trim(),
      city: formData.city.trim(),
    };
    setLoading(true);
    try {
      await signup(normalizedForm);
    } catch (err) {
      const responseData = err.response?.data;
      if (Array.isArray(responseData?.errors)) {
        const serverFieldErrors = {};
        responseData.errors.forEach((item) => {
          if (item.path) serverFieldErrors[item.path] = item.message;
        });
        setFieldErrors(prev => ({ ...prev, ...serverFieldErrors }));
      }
      setError(responseData?.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-ink)] px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold font-display text-[var(--color-text)]">Join Shreeva</h1>
          <p className="text-sm text-[var(--color-muted)] mt-1">Start your discipline journey</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[var(--color-danger)]/10 border border-[var(--color-danger)] text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Full Name"
            name="fullName"
            type="text"
            value={formData.fullName}
            onChange={handleChange}
            onBlur={handleBlur}
            error={fieldErrors.fullName}
            required
            placeholder="John Doe"
          />
          <Input
            label="Email Address"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={fieldErrors.email}
            required
            placeholder="you@example.com"
          />
          <PasswordInput
            label="Password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={fieldErrors.password}
            required
            placeholder="Create a password"
            autoComplete="new-password"
          />
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            8–64 characters, with at least 1 capital letter and 1 number.
          </p>
          <Input
            label="Date of Birth"
            name="dob"
            type="date"
            value={formData.dob}
            onChange={handleChange}
            onBlur={handleBlur}
            error={fieldErrors.dob}
            required
          />
          <Input
            label="City"
            name="city"
            type="text"
            value={formData.city}
            onChange={handleChange}
            onBlur={handleBlur}
            error={fieldErrors.city}
            required
            placeholder="New York"
          />

          <label className="flex items-start gap-3 text-xs text-[var(--color-muted)]">
            <input
              name="termsAccepted"
              type="checkbox"
              checked={formData.termsAccepted}
              onChange={handleChange}
              onBlur={handleBlur}
              className="mt-0.5"
              required
            />
            <span>I agree to the terms and privacy policy.</span>
          </label>
          {fieldErrors.termsAccepted && (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {fieldErrors.termsAccepted}
            </p>
          )}

          <Button type="submit" pending={loading} pendingText="Creating account…" variant="primary" className="w-full py-3 mt-4">
            Create Account
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-[var(--color-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="text-[var(--color-accent)] hover:underline font-semibold">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}