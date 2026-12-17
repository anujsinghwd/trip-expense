import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useJoinGroup } from '../hooks/useGroups';
import { Loader } from './Loader';
import { Modal } from './Modal';

interface JoinGroupModalProps {
  userId: string;
  onClose: () => void;
}

function extractInviteCode(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/\/join\/([A-Za-z0-9]+)/i);
  if (match) return match[1];
  return trimmed;
}

export function JoinGroupModal({ userId, onClose }: JoinGroupModalProps) {
  const navigate = useNavigate();
  const joinGroup = useJoinGroup(userId);

  const [inviteInput, setInviteInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const code = extractInviteCode(inviteInput);
    if (!code) {
      setError('Enter an invite code or paste an invite link.');
      return;
    }

    try {
      const group = await joinGroup.mutateAsync(code);
      onClose();
      navigate(`/groups/${group.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid invite code.');
    }
  }

  return (
    <Modal
      title="Join Trip Group"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="join-group-form"
            className="btn btn-primary"
            disabled={joinGroup.isPending}
          >
            {joinGroup.isPending ? (
              <>
                <Loader size="sm" inline />
                <span>Joining</span>
              </>
            ) : (
              'Join Trip'
            )}
          </button>
        </>
      }
    >
      {error && <div className="error-banner">{error}</div>}

      <form id="join-group-form" onSubmit={handleSubmit}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="invite-code-input">Invite Code or Link</label>
          <input
            id="invite-code-input"
            className="input"
            type="text"
            placeholder="Paste 8-character code or /join/... link"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            autoFocus
            required
          />
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Ask the trip organizer to share their invite code or link.
          </span>
        </div>
      </form>
    </Modal>
  );
}
