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
