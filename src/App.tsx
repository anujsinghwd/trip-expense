import { Split } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthForm } from './components/AuthForm';
import { useAuth } from './hooks/useAuth';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsPage } from './pages/GroupsPage';
import { JoinGroupPage } from './pages/JoinGroupPage';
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

  if (loading) {
    return (
      <div className="app-shell">
        <div className="container">
          <p className="muted">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route
          path="/join/:inviteCode"
          element={<JoinGroupPage userId={undefined} />}
        />
        <Route path="*" element={<AuthForm />} />
      </Routes>
    );
  }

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

          <Link
            to="/profile"
            className={`profile-trigger ${location.pathname === '/profile' ? 'active' : ''}`}
            aria-label="Open profile"
          >
            <span className="avatar">{getInitials(displayName)}</span>
            <span className="profile-name-text">{displayName}</span>
          </Link>
        </div>
      </header>

      <Routes>
        <Route
          path="/"
          element={<GroupsPage userId={user.id} displayName={displayName} />}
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
    </div>
  );
}

export default App;
