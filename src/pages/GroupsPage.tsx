import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Ticket, Users } from 'lucide-react';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { JoinGroupModal } from '../components/JoinGroupModal';
import { useGroups } from '../hooks/useGroups';

interface GroupsPageProps {
  userId: string;
}

export function GroupsPage({ userId }: GroupsPageProps) {
  const { data: groups, isLoading, error } = useGroups(userId);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  return (
    <div className="container">
      <div className="trip-header" style={{ marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.25rem', letterSpacing: '-0.02em' }}>
            Trips
          </h1>
        </div>

        <div className="trip-actions">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.84rem' }}
            onClick={() => setShowJoin(true)}
          >
            <Ticket size={15} />
            Join
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.84rem' }}
            onClick={() => setShowCreate(true)}
          >
            <Plus size={15} />
            New Group
          </button>
        </div>
      </div>

      {isLoading && <p className="muted">Loading trip groups...</p>}
      {error && (
        <div className="error-banner">
          Failed to load groups:{' '}
          {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      )}

      {!isLoading && !error && groups && groups.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '36px 20px' }}>
          <Users size={26} color="var(--text-muted)" />
          <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>
            No trip groups yet
          </h3>
          <p className="muted" style={{ margin: '0 0 16px' }}>
            Create a group or join one with an invite code.
          </p>
          <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowJoin(true)}
            >
              Join Trip
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreate(true)}
            >
              New Group
            </button>
          </div>
        </div>
      )}

      {groups && groups.length > 0 && (
        <div className="group-grid">
          {groups.map((group) => (
            <Link
              key={group.id}
              to={`/groups/${group.id}`}
              className="card card-interactive"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '14px 16px',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '1rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {group.name}
                  </h3>
                  <span className="badge">{group.currency}</span>
                </div>
                <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
                  Code: {group.invite_code}
                  {group.description ? ` · ${group.description}` : ''}
                </div>
              </div>

              <ArrowRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            </Link>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateGroupModal
          userId={userId}
          onClose={() => setShowCreate(false)}
        />
      )}

      {showJoin && (
        <JoinGroupModal userId={userId} onClose={() => setShowJoin(false)} />
      )}
    </div>
  );
}
