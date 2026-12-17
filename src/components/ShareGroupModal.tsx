import { useState } from 'react';
import { Check, Copy, Link2, Share2 } from 'lucide-react';
import { Modal } from './Modal';

interface ShareGroupModalProps {
  groupName: string;
  inviteCode: string;
  onClose: () => void;
}

export function ShareGroupModal({
  groupName,
  inviteCode,
  onClose,
}: ShareGroupModalProps) {
  const inviteUrl = `${window.location.origin}/join/${inviteCode}`;
  const canNativeShare = typeof navigator.share === 'function';

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  async function handleCopyLink() {
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleCopyCode() {
    await navigator.clipboard.writeText(inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  async function handleNativeShare() {
    try {
      await navigator.share({
        title: `Join ${groupName} on TripSplit`,
        text: `Join "${groupName}" to track and split trip expenses. Invite code: ${inviteCode}`,
        url: inviteUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      await handleCopyLink();
    }
  }

  return (
    <Modal
      title="Share Trip Invite"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Done
          </button>
          {canNativeShare ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNativeShare}
            >
              <Share2 size={15} />
              Share via Apps
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCopyLink}
            >
              {copiedLink ? <Check size={15} /> : <Copy size={15} />}
              {copiedLink ? 'Link Copied' : 'Copy Invite Link'}
            </button>
          )}
        </>
      }
    >
      <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
        Anyone with this link or invite code can join{' '}
        <strong style={{ color: 'var(--text)' }}>{groupName}</strong> and add
        expenses.
      </p>

      <div className="field">
        <label htmlFor="share-invite-url">Invite Link</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <div className="search-box">
            <Link2 size={14} className="search-icon" />
            <input
              id="share-invite-url"
              className="input"
              type="text"
              readOnly
              value={inviteUrl}
              style={{ paddingLeft: 32, fontSize: '0.84rem' }}
              onClick={(e) => e.currentTarget.select()}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flexShrink: 0, minWidth: 92 }}
            onClick={handleCopyLink}
          >
            {copiedLink ? <Check size={15} /> : <Copy size={15} />}
            {copiedLink ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor="share-invite-code">Invite Code</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            id="share-invite-code"
            className="input"
            type="text"
            readOnly
            value={inviteCode}
            style={{ fontWeight: 700, letterSpacing: '0.08em' }}
            onClick={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flexShrink: 0, minWidth: 92 }}
            onClick={handleCopyCode}
          >
            {copiedCode ? <Check size={15} /> : <Copy size={15} />}
            {copiedCode ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
