import { useState } from 'react';
import { Check, Copy, Link2, Share2 } from 'lucide-react';
import { Modal } from './Modal';

interface ShareAppModalProps {
  onClose: () => void;
}

export function ShareAppModal({ onClose }: ShareAppModalProps) {
  const appUrl = window.location.origin;
  const canNativeShare = typeof navigator.share === 'function';
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleNativeShare() {
    try {
      await navigator.share({
        title: 'TripSplit — Trip Expense Tracker',
        text: 'Try TripSplit to track group trip expenses and settle balances easily.',
        url: appUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      await handleCopy();
    }
  }

  return (
    <Modal
      title="Share TripSplit"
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
              onClick={handleCopy}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Link Copied' : 'Copy App Link'}
            </button>
          )}
        </>
      }
    >
      <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
        Enjoying TripSplit? Share this link with your friends so they can
        create groups and split trip expenses together.
      </p>

      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor="share-app-url">Application Link</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <div className="search-box">
            <Link2 size={14} className="search-icon" />
            <input
              id="share-app-url"
              className="input"
              type="text"
              readOnly
              value={appUrl}
              style={{ paddingLeft: 32, fontSize: '0.84rem' }}
              onClick={(e) => e.currentTarget.select()}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flexShrink: 0, minWidth: 92 }}
            onClick={handleCopy}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
