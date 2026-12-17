import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import {
  ArrowLeft,
  Check,
  LogOut,
  Mail,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Loader } from '../components/Loader';
import { ShareAppModal } from '../components/ShareAppModal';
import { useGroups, useProfile, useUpdateProfile } from '../hooks/useGroups';
import { parseExactTenDigitMobile } from '../lib/phone';

interface ProfilePageProps {
  user: User;
  displayName: string;
  onSignOut: () => Promise<unknown>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfilePage({ user, displayName, onSignOut }: ProfilePageProps) {
  const { data: profile, isLoading } = useProfile(user.id);
  const { data: groups } = useGroups(user.id);
  const updateProfile = useUpdateProfile(user.id);

  const effectiveName = profile?.name || displayName;
  const effectiveEmail = profile?.email || user.email || '—';
  const effectiveMobile =
    profile?.mobile_number ||
    (user.user_metadata?.mobile_number as string | undefined) ||
    '';

  const [nameInput, setNameInput] = useState(effectiveName);
  const [mobileInput, setMobileInput] = useState(effectiveMobile);
  const [saved, setSaved] = useState(false);
  const [showShareApp, setShowShareApp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(profile?.name || displayName);
    setMobileInput(
      profile?.mobile_number ||
        (user.user_metadata?.mobile_number as string | undefined) ||
        '',
    );
  }, [profile?.name, profile?.mobile_number, displayName, user.user_metadata]);

  const memberSince = profile?.created_at || user.created_at;
  const formattedDate = memberSince
    ? new Date(memberSince).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—';

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    if (!nameInput.trim()) {
      setError('Display name cannot be empty.');
      return;
    }

    let normalizedMobile: string | null = null;
    if (mobileInput.trim()) {
      normalizedMobile = parseExactTenDigitMobile(mobileInput);
      if (!normalizedMobile) {
        setError('Enter a valid 10-digit mobile number or leave it blank.');
        return;
      }
    }

    try {
      await updateProfile.mutateAsync({
        name: nameInput.trim(),
        email: user.email ?? null,
        mobileNumber: normalizedMobile,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update profile.',
      );
    }
  }

  const isDirty =
    nameInput.trim() !== effectiveName ||
    mobileInput.trim() !== effectiveMobile;

  return (
    <div className="page-scroll">
      <div className="container" style={{ maxWidth: 640 }}>
      <div className="trip-header" style={{ marginBottom: 16 }}>
        <div className="trip-header-left">
          <Link
            to="/"
            className="btn btn-ghost"
            aria-label="Back to trips"
            style={{ padding: '6px 8px', minHeight: 36 }}
          >
            <ArrowLeft size={18} />
          </Link>
          <h1 style={{ margin: 0, fontSize: '1.25rem', letterSpacing: '-0.02em' }}>
            Profile
          </h1>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="avatar avatar-lg">{getInitials(effectiveName)}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '1.12rem', fontWeight: 700 }}>
              {effectiveName}
            </div>
            <div
              className="muted"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.84rem',
                marginTop: 2,
                wordBreak: 'break-all',
              }}
            >
              <Mail size={13} />
              <span>{effectiveEmail}</span>
            </div>
          </div>
        </div>

        <div
          className="summary-strip"
          style={{ marginTop: 18, marginBottom: 0, gridTemplateColumns: '1fr 1fr' }}
        >
          <div className="summary-cell" style={{ borderRight: '1px solid var(--border)' }}>
            <div className="stat-label">Trip Groups</div>
            <div className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={15} color="var(--text-muted)" />
              {groups?.length ?? 0}
            </div>
          </div>
          <div className="summary-cell">
            <div className="stat-label">Member Since</div>
            <div className="stat-value" style={{ fontSize: '0.96rem' }}>
              {formattedDate}
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="section-heading">Account Details</h2>

        {error && <div className="error-banner">{error}</div>}
        {saved && (
          <div
            className="info-banner"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Check size={15} />
            <span>Profile updated.</span>
          </div>
        )}

        <form onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="profile-name">Display Name</label>
            <input
              id="profile-name"
              className="input"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              disabled={isLoading}
              required
            />
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              This name is visible to members of your trip groups.
            </span>
          </div>

          <div className="field">
            <label htmlFor="profile-mobile">
              Mobile Number <span className="muted">(optional)</span>
            </label>
            <input
              id="profile-mobile"
              className="input"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={mobileInput}
              onChange={(e) =>
                setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              disabled={isLoading}
            />
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Allows friends to add you to trip groups by exact 10-digit lookup.
            </span>
          </div>

          <div className="field">
            <label htmlFor="profile-email">Email Address</label>
            <input
              id="profile-email"
              className="input"
              type="email"
              value={effectiveEmail}
              disabled
              style={{ color: 'var(--text-muted)', background: 'var(--surface-subtle)' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!isDirty || updateProfile.isPending}
            >
              {updateProfile.isPending ? (
                <>
                  <Loader size="sm" inline />
                  <span>Saving</span>
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>

      <div
        className="card"
        style={{
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              fontSize: '0.92rem',
            }}
          >
            <Share2 size={16} color="var(--text-muted)" />
            <span>Share with Friends</span>
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Like TripSplit? Invite your friends to try the app.
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setShowShareApp(true)}
        >
          <Share2 size={15} />
          Share App
        </button>
      </div>

      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              fontSize: '0.92rem',
            }}
          >
            <ShieldCheck size={16} color="var(--text-muted)" />
            <span>Session</span>
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Sign out of your account on this device.
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
          onClick={() => onSignOut()}
        >
          <LogOut size={15} />
          Sign Out
        </button>
      </div>
      </div>

      {showShareApp && (
        <ShareAppModal onClose={() => setShowShareApp(false)} />
      )}
    </div>
  );
}
