type InstallPrompt = Event & {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const standalone = window.matchMedia('(display-mode: standalone)');
const listeners = new Set<() => void>();
let promptEvent: InstallPrompt | null = null;
let installed = false;

function notifyInstallState() {
  listeners.forEach((listener) => listener());
}

export function subscribeToInstallState(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getInstallState() {
  const safari = navigator as Navigator & { standalone?: boolean };
  if (installed || standalone.matches || safari.standalone) return 'installed';
  return promptEvent ? 'prompt' : 'manual';
}

export async function requestInstall() {
  const event = promptEvent;
  if (!event) return false;

  promptEvent = null;
  notifyInstallState();
  const { outcome } = await event.prompt();
  if (outcome === 'accepted') {
    installed = true;
    notifyInstallState();
  }
  return true;
}

export function initializePwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event as InstallPrompt;
    notifyInstallState();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    notifyInstallState();
  });
  standalone.addEventListener('change', notifyInstallState);

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
      console.warn('오프라인 안내를 준비하지 못했어요.', error);
    });
  }
}
