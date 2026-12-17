import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuthForm } from '../components/AuthForm';
import { useJoinGroup } from '../hooks/useGroups';

interface JoinGroupPageProps {
  userId: string | undefined;
}

export function JoinGroupPage({ userId }: JoinGroupPageProps) {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();
  const joinGroup = useJoinGroup(userId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !inviteCode) return;

    let cancelled = false;
    joinGroup
      .mutateAsync(inviteCode)
      .then((group) => {
        if (!cancelled) {
          navigate(`/groups/${group.id}`, { replace: true });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to join this trip.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, inviteCode]);

  if (!userId) {
    return (
      <AuthForm
        bannerMessage={`Sign in to join trip invite "${inviteCode}".`}
      />
    );
  }

  return (
    <div className="page-scroll">
      <div className="container" style={{ maxWidth: 480, marginTop: 48 }}>
        <div className="card">
          {error ? (
            <>
              <h2 style={{ marginTop: 0 }}>Could not join trip</h2>
              <div className="error-banner">{error}</div>
              <Link to="/" className="btn btn-primary">
                Go to Trip Groups
              </Link>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Joining trip group...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
