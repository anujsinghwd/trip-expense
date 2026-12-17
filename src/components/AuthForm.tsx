import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Split } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { parseExactTenDigitMobile } from '../lib/phone';
import { Loader } from './Loader';

interface AuthFormProps {
  bannerMessage?: string;
}

export function AuthForm({ bannerMessage }: AuthFormProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <div className="auth-page">
        <div className="auth-center">
          <div className="auth-card">
            <div className="brand" style={{ marginBottom: 14 }}>
              <span className="brand-mark">
                <Split size={16} />
              </span>
              <span>TripSplit</span>
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: '1.25rem' }}>
              Environment setup required
            </h1>
            <p className="muted" style={{ marginTop: 0 }}>
              Add your Supabase project URL and publishable key to{' '}
              <code>.env</code> and run <code>supabase/schema.sql</code> in
              the Supabase SQL Editor.
            </p>
            <pre
              style={{
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                padding: 12,
                borderRadius: 8,
                overflowX: 'auto',
                fontSize: '0.8rem',
                margin: 0,
              }}
            >
              {`VITE_SUPABASE_URL=https://your-project-id.supabase.co\nVITE_SUPABASE_ANON_KEY=sb_publishable_...`}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (mode === 'signup') {
        const trimmedName = name.trim();
        if (!trimmedName) {
          throw new Error('Please enter your full name.');
        }

        let normalizedMobile: string | null = null;
        if (mobile.trim()) {
          normalizedMobile = parseExactTenDigitMobile(mobile);
          if (!normalizedMobile) {
            throw new Error(
              'Enter a valid 10-digit mobile number or leave it blank.',
            );
          }
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              name: trimmedName,
              mobile_number: normalizedMobile,
            },
          },
        });

        if (signUpError) {
          const msg = signUpError.message.toLowerCase();
          if (
            msg.includes('database error saving new user') ||
            msg.includes('mobile_number') ||
            msg.includes('already registered')
          ) {
            throw new Error(
              'This email or mobile number is already registered with another account.',
            );
          }
          throw signUpError;
        }

        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          throw new Error(
            'An account with this email already exists. Please sign in.',
          );
        }

        if (!data.session) {
          setInfo(
            'Account created. Verify your email address, then sign in below.',
          );
          setMode('signin');
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-center">
        <div className="auth-header">
          <div className="brand">
            <span className="brand-mark">
              <Split size={16} />
            </span>
            <span>TripSplit</span>
          </div>
          <h1 className="auth-title">
            {mode === 'signin' ? 'Sign in to your account' : 'Create an account'}
          </h1>
          <p className="auth-subtitle">
            Manage group trip expenses and settle balances with clarity.
          </p>
        </div>

        <div className="auth-card">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
            >
              Create Account
            </button>
          </div>

          {bannerMessage && <div className="info-banner">{bannerMessage}</div>}
          {error && <div className="error-banner">{error}</div>}
          {info && <div className="info-banner">{info}</div>}

          <form onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <>
                <div className="field">
                  <label htmlFor="auth-name">Full Name</label>
                  <input
                    id="auth-name"
                    className="input"
                    type="text"
                    autoComplete="name"
                    placeholder="Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-mobile">
                    Mobile Number <span className="muted">(optional)</span>
                  </label>
                  <input
                    id="auth-mobile"
                    className="input"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="tel-national"
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) =>
                      setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                  />
                </div>
              </>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                className="input"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field" style={{ marginBottom: 20 }}>
              <label htmlFor="auth-password">Password</label>
              <div className="input-with-action">
                <input
                  id="auth-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'signin' ? 'current-password' : 'new-password'
                  }
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-action-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', minHeight: 44 }}
              disabled={submitting}
            >
              {submitting ? (
                <Loader size="sm" inline />
              ) : mode === 'signin' ? (
                'Continue'
              ) : (
                'Create Account'
              )}
            </button>
          </form>
        </div>

        <div className="auth-footer">
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Lock size={12} />
            Protected with Row Level Security
          </span>
        </div>
      </div>
      <div />
    </div>
  );
}
