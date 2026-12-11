import { LogOut, Split } from 'lucide-react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthForm } from './components/AuthForm';
import { useAuth } from './hooks/useAuth';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsPage } from './pages/GroupsPage';
import { JoinGroupPage } from './pages/JoinGroupPage';

export function App() {
  const { user, displayName, loading, signOut } = useAuth();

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
          <div className="user-bar">
            <span className="user-name-label">{displayName}</span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => signOut()}
            >
              <LogOut size={16} />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<GroupsPage userId={user.id} />} />
        <Route
          path="/groups/:groupId"
          element={<GroupDetailPage userId={user.id} />}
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
