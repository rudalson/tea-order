const STORAGE_KEY = 'teaorder:hostKeys';

/** 추측할 수 없는 담당자 키 (256비트, base64url) */
export function generateHostKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 보안 규칙의 hashing.sha256(key).toHexString().lower()와 같은 값을 만든다. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function participantUrl(roomId: string): string {
  return `${location.origin}/r/${roomId}`;
}

export function hostUrl(roomId: string, hostKey: string): string {
  // '#' 뒤는 서버로 전송되지 않으므로 로그에 키가 남지 않는다.
  return `${location.origin}/r/${roomId}/host#k=${hostKey}`;
}

export function parseHostLink(value: string) {
  try {
    const url = new URL(value.trim(), location.origin);
    const match = /^\/r\/([\w-]+)\/host\/?$/.exec(url.pathname);
    const hostKey = new URLSearchParams(url.hash.slice(1)).get('k');
    if (url.origin !== location.origin || !match || !hostKey || !/^[\w-]{32,128}$/.test(hostKey)) return null;
    return { roomId: match[1], hostKey };
  } catch {
    return null;
  }
}

export function loadHostKeys(): Record<string, string> {
  try {
    const keys: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return {};
    return Object.fromEntries(
      Object.entries(keys).filter(([id, key]) => /^[\w-]+$/.test(id) && typeof key === 'string' && key),
    );
  } catch {
    return {};
  }
}

export function loadHostKey(roomId: string): string | undefined {
  const key = loadHostKeys()[roomId];
  return typeof key === 'string' ? key : undefined;
}

export function saveHostKey(roomId: string, key: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadHostKeys(), [roomId]: key }));
  } catch {
    /* 저장 공간이 없거나 비공개 모드면 조용히 무시 */
  }
}
