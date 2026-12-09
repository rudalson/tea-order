import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import DrinkShowcase from '../components/DrinkShowcase';
import PwaHomeActions from '../components/PwaHomeActions';
import RecentHostRooms from '../components/RecentHostRooms';
import SiteHeader from '../components/SiteHeader';
import { DEFAULT_BRAND, LIMITS } from '../types';

const steps = [
  { title: '참여자 링크 공유하기', detail: '방을 만든 뒤 참여자 링크를 단체 채팅방에 보내세요.' },
  { title: '각자 음료 고르기', detail: '참여자가 이름을 적고 음료와 옵션을 선택해요.' },
  { title: '메뉴별로 모아 주문하기', detail: '같은 음료끼리 묶인 수량을 확인하고 주문을 마감하세요.' },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [storeName, setStoreName] = useState('');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { createRoom } = await import('../lib/rooms');
      const { roomId, hostKey } = await createRoom({ title, storeName, memo, brand: DEFAULT_BRAND });
      navigate(`/r/${roomId}/host#k=${hostKey}`);
    } catch (err) {
      console.error(err);
      setError('방을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="site-shell">
        <SiteHeader>
          <a href="#how-to" className="header-link">
            이용 방법 <span aria-hidden="true">↘</span>
          </a>
        </SiteHeader>
      </div>

      <main>
        <section className="site-shell home-hero" aria-labelledby="hero-heading">
          <div className="hero-copy">
            <h1 id="hero-heading">오늘 커피,<br />같이 골라요.</h1>
            <p>한 링크로 취향을 모으고,<br className="hidden sm:block" /> 같은 음료끼리 묶어 한 번에 주문하세요.</p>
            <a href="#new-room" className="btn-primary hero-cta">
              주문 방 만들기 <span className="action-arrow" aria-hidden="true">↘</span>
            </a>
            <RecentHostRooms />
            <PwaHomeActions />
          </div>
          <DrinkShowcase />
        </section>

        <div className="home-workflow">
          <div className="site-shell home-dashboard">
            <form id="new-room" onSubmit={onSubmit} className="card room-form flex flex-col gap-4 lg:p-8" aria-labelledby="create-heading">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <h2 id="create-heading" className="display-heading">새 주문 방</h2>
                <span className="chip-off">스타벅스</span>
              </div>

              <div>
                <label htmlFor="title" className="mb-1.5 block text-sm font-semibold">
                  방 제목 <span className="font-normal text-faint">(선택)</span>
                </label>
                <input
                  id="title"
                  className="input"
                  placeholder="예: 오후 커피 타임"
                  maxLength={LIMITS.title}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="store" className="mb-1.5 block text-sm font-semibold">
                  매장명 <span className="font-normal text-faint">(선택)</span>
                </label>
                <input
                  id="store"
                  className="input"
                  placeholder="예: 역삼 멀티캠퍼스점"
                  maxLength={LIMITS.storeName}
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="memo" className="mb-1.5 block text-sm font-semibold">
                  메모 <span className="font-normal text-faint">(선택)</span>
                </label>
                <textarea
                  id="memo"
                  className="input block min-h-20 resize-y"
                  placeholder="예: 2시 반 마감, 픽업은 1층 로비"
                  maxLength={LIMITS.roomMemo}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                />
              </div>

              {error && <p role="alert" className="text-sm text-danger">{error}</p>}

              <div className="mt-auto pt-1">
                <button type="submit" className="btn-primary w-full py-3" disabled={busy} aria-busy={busy}>
                  {busy && <span className="button-spinner" aria-hidden="true" />}
                  {busy ? '만드는 중…' : '주문 방 만들기'}
                  {!busy && <span className="action-arrow" aria-hidden="true">↗</span>}
                </button>
                <p className="mt-3 text-center text-xs text-faint">주문 방은 7일 뒤 자동으로 삭제돼요.</p>
              </div>
            </form>

            <section id="how-to" className="workflow-steps" aria-labelledby="steps-heading">
              <h2 id="steps-heading" className="display-heading">이용 방법</h2>
              <ol className="mt-5 divide-y divide-line border-y border-line">
                {steps.map(({ title: stepTitle, detail }, index) => (
                  <li key={stepTitle} className="flex items-start gap-4 py-5 sm:gap-5">
                    <span aria-hidden="true" className="step-number">{index + 1}</span>
                    <div>
                      <h3 className="mb-1 font-bold">{stepTitle}</h3>
                      <p className="text-sm leading-relaxed text-muted">{detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
