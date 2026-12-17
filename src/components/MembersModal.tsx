import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { GroupMember } from '../types';
import { Modal } from './Modal';

interface MembersModalProps {
  groupName: string;
  inviteCode: string;
  members: GroupMember[];
  currentUserId: string;
  onClose: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MembersModal({
  groupName,
  inviteCode,
  members,
  currentUserId,
  onClose,
}: MembersModalProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyInvite() {
    const url = `${window.location.origin}/join/${inviteCode}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal
      title={`${groupName} · Members (${members.length})`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleCopyInvite}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Invite Link Copied' : `Invite (${inviteCode})`}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onClose}
          >
            Done
          </button>
        </>
      }
    >
      <div>
        {members.map((member) => {
          const isYou = member.user_id === currentUserId;
          const joinedText = new Date(member.joined_at).toLocaleDateString(
            undefined,
            {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            },
          );

          return (
            <div key={member.user_id} className="list-item">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  minWidth: 0,
                }}
              >
                <span className="avatar">
                  {getInitials(member.profile.name)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.92rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {member.profile.name}
                    {isYou ? ' (You)' : ''}
                  </div>
                  <div
                    className="muted"
                    style={{
                      fontSize: '0.76rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {member.profile.email ? `${member.profile.email} · ` : ''}
                    Joined {joinedText}
                  </div>
                </div>
              </div>

              <span className="badge" style={{ flexShrink: 0 }}>
                {member.role === 'owner' ? 'Owner' : 'Member'}
              </span>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
