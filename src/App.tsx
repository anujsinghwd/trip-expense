import { useState } from 'react';
import { Share2, Split } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthForm } from './components/AuthForm';
import { InstallPromptBanner } from './components/InstallPromptBanner';
import { Loader } from './components/Loader';
import { ShareAppModal } from './components/ShareAppModal';
import { useAuth } from './hooks/useAuth';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsPage } from './pages/GroupsPage';
import { JoinGroupPage, PENDING_INVITE_KEY } from './pages/JoinGroupPage';
import { ProfilePage } from './pages/ProfilePage';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function App() {
  const { user, displayName, loading, signOut } = useAuth();
  const location = useLocation();
  const [showShareApp, setShowShareApp] = useState(false);

  if (loading) {
    return (
      <div className="app-shell">
        <Loader fullScreen />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-shell">
        <div className="page-scroll">
          <Routes>
            <Route
              path="/join/:inviteCode"
              element={<JoinGroupPage userId={undefined} />}
            />
            <Route path="*" element={<AuthForm />} />
          </Routes>
        </div>
        <InstallPromptBanner />
      </div>
    );
  }

  const pendingInvite = sessionStorage.getItem(PENDING_INVITE_KEY);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">
              <Split size={16} />
            </span>
            <span>TripSplit</span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 36, padding: '0 10px', fontSize: '0.82rem' }}
              aria-label="Share TripSplit app"
              title="Share TripSplit"
              onClick={() => setShowShareApp(true)}
            >
              <Share2 size={15} />
              <span className="desktop-only">Share App</span>
            </button>

            <Link
              to="/profile"
              className={`profile-trigger ${location.pathname === '/profile' ? 'active' : ''}`}
              aria-label="Open profile"
            >
              <span className="avatar">{getInitials(displayName)}</span>
              <span className="profile-name-text">{displayName}</span>
            </Link>
          </div>
        </div>
      </header>

      <Routes>
        <Route
          path="/"
          element={
            pendingInvite ? (
              <Navigate to={`/join/${pendingInvite}`} replace />
            ) : (
              <GroupsPage userId={user.id} displayName={displayName} />
            )
          }
        />
        <Route
          path="/groups/:groupId"
          element={<GroupDetailPage userId={user.id} />}
        />
        <Route
          path="/profile"
          element={
            <ProfilePage
              user={user}
              displayName={displayName}
              onSignOut={signOut}
            />
          }
        />
        <Route
          path="/join/:inviteCode"
          element={<JoinGroupPage userId={user.id} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <InstallPromptBanner />

      {showShareApp && (
        <ShareAppModal onClose={() => setShowShareApp(false)} />
      )}
    </div>
  );
}

export default App;
