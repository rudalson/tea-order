import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadHostKey, parseHostLink } from '../lib/hostKey';
import { getInstallState, requestInstall, subscribeToInstallState } from '../lib/pwa';

export default function PwaHomeActions() {
  const navigate = useNavigate();
  const installState = useSyncExternalStore(subscribeToInstallState, getInstallState);
  const [panel, setPanel] = useState<'install' | 'import' | null>(null);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function install() {
    if (installState === 'prompt') {
      try {
        if (await requestInstall()) return;
      } catch {
        // 기본 설치 창을 열 수 없으면 브라우저 메뉴를 안내한다.
      }
    }
    setPanel((current) => current === 'install' ? null : 'install');
  }

  async function importRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const parsed = parseHostLink(link);
    if (!parsed) {
      setError('이 사이트에서 복사한 담당자 링크를 붙여넣어 주세요.');
      return;
    }

    setBusy(true);
    setError('');
    const { roomId, hostKey } = parsed;
    try {
      const { claimHost } = await import('../lib/rooms');
      if (!(await claimHost(roomId, hostKey))) {
        setError('담당자 링크가 올바른지, 주문방이 만료됐는지 확인해 주세요.');
        return;
      }

      const path = `/r/${roomId}/host`;
      navigate(loadHostKey(roomId) === hostKey ? path : `${path}#k=${hostKey}`);
    } catch {
      setError('주문방을 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 max-w-md">
      <div className="flex flex-wrap gap-2">
        {installState !== 'installed' && (
          <button
            type="button"
            className="btn-ghost min-h-11"
            aria-expanded={panel === 'install'}
            aria-controls={panel === 'install' ? 'pwa-install-help' : undefined}
            disabled={busy}
            onClick={install}
          >
            홈 화면에 추가
          </button>
        )}
        <button
          type="button"
          className="btn-ghost min-h-11"
          aria-expanded={panel === 'import'}
          aria-controls={panel === 'import' ? 'pwa-import-room' : undefined}
          disabled={busy}
          onClick={() => setPanel((current) => current === 'import' ? null : 'import')}
        >
          담당자 링크 가져오기
        </button>
      </div>

      {panel === 'install' && installState !== 'installed' && (
        <section id="pwa-install-help" className="card mt-2 text-sm" aria-label="홈 화면에 추가 안내">
          <dl className="space-y-2">
            <div>
              <dt className="font-semibold">iPhone · iPad</dt>
              <dd className="mt-0.5 leading-relaxed text-muted">
                Safari에서 공유 → 홈 화면에 추가를 누르세요. ‘웹 앱으로 열기’ 옵션이 보이면 켜 주세요.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Android</dt>
              <dd className="mt-0.5 leading-relaxed text-muted">
                Chrome의 더보기 메뉴에서 ‘설치’ 또는 ‘홈 화면에 추가’를 선택하세요.
              </dd>
            </div>
          </dl>
        </section>
      )}

      {panel === 'import' && (
        <form id="pwa-import-room" className="card mt-2 space-y-2.5" onSubmit={importRoom}>
          <label htmlFor="pwa-host-link" className="block text-sm font-semibold">담당자 링크</label>
          <p id="pwa-host-link-help" className="text-sm leading-relaxed text-muted">
            기존 브라우저의 주문 관리 화면에서 담당자 링크를 복사해 붙여넣으세요.
          </p>
          <input
            id="pwa-host-link"
            className="input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="pwa-host-link-help"
            aria-invalid={Boolean(error)}
            value={link}
            disabled={busy}
            onChange={(event) => {
              setLink(event.target.value);
              setError('');
            }}
            required
          />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button className="btn-primary min-h-11 w-full" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? '주문방 확인 중…' : '주문방 열기'}
          </button>
        </form>
      )}
    </div>
  );
}
