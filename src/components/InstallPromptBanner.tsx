import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'tripsplit_install_dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as NavigatorWithStandalone).standalone === true
  );
}

function detectPlatform(): 'ios' | 'android' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function InstallPromptBanner() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [standalone, setStandalone] = useState<boolean>(() => isStandaloneMode());
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const platform = detectPlatform();

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)');
    const handleMedia = () => setStandalone(isStandaloneMode());
    media.addEventListener?.('change', handleMedia);

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      media.removeEventListener?.('change', handleMedia);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (standalone || dismissed) {
    return null;
  }

  const shouldShow =
    Boolean(deferredPrompt) || platform === 'ios' || platform === 'android';

  if (!shouldShow) {
    return null;
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === 'accepted') {
      setDeferredPrompt(null);
      setStandalone(true);
    }
  }

  return (
    <div className="install-banner" role="region" aria-label="Install app">
      <div className="install-banner-text">
        {deferredPrompt ? (
          <span>Install TripSplit app for quick offline access</span>
        ) : platform === 'ios' ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              flexWrap: 'wrap',
            }}
          >
            Install app: tap <Share size={12} /> then{' '}
            <strong>Add to Home Screen</strong>
          </span>
        ) : (
          <span>
            Install app: open browser menu <strong>(⋮)</strong> →{' '}
            <strong>Add to Home screen</strong>
          </span>
        )}
      </div>

      <div className="install-banner-actions">
        {deferredPrompt && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 28, padding: '2px 10px', fontSize: '0.75rem' }}
            onClick={handleInstall}
          >
            <Download size={12} />
            Install
          </button>
        )}
        <button
          type="button"
          className="install-banner-close"
          aria-label="Dismiss install banner"
          onClick={handleDismiss}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
