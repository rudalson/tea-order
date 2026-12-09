import { useState } from 'react';
import { copyText } from '../lib/clipboard';

export default function ShareRoomLink({ url, title }: { url: string; title: string }) {
  const [showLink, setShowLink] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const shareData = { title, url };
  const canShare = typeof navigator.share === 'function' && (navigator.canShare?.(shareData) ?? true);

  async function share() {
    setBusy(true);
    setFeedback('');
    try {
      if (canShare) {
        try {
          await navigator.share(shareData);
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }

      if (await copyText(url)) {
        setFeedback('참여자 링크를 복사했어요.');
      } else {
        setShowLink(true);
        setFeedback('아래 링크를 길게 눌러 복사해 주세요.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center" aria-labelledby="share-room-heading">
      <div>
        <h2 id="share-room-heading" className="text-base font-bold tracking-tight">참여자 초대</h2>
        <p className="mt-1 text-sm text-muted">단체 채팅방에 링크를 보내 주문을 받으세요.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary min-h-11 flex-1" disabled={busy} onClick={share}>
          {canShare ? '참여자 링크 공유' : '참여자 링크 복사'}
        </button>
        <button
          type="button"
          className="btn-ghost min-h-11"
          aria-expanded={showLink}
          aria-controls="participant-link"
          onClick={() => setShowLink((visible) => !visible)}
        >
          {showLink ? '링크 숨기기' : '링크 보기'}
        </button>
      </div>
      <div id="participant-link" className="sm:col-span-2" hidden={!showLink}>
        <label className="sr-only" htmlFor="join-link">참여자 링크</label>
        <input id="join-link" className="input" inputMode="none" readOnly value={url} onFocus={(event) => event.target.select()} />
      </div>
      <p role="status" className="text-sm text-muted empty:hidden sm:col-span-2">{feedback}</p>
    </section>
  );
}
