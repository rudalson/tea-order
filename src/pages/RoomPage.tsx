import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import CopyButton from '../components/CopyButton';
import OrderList from '../components/OrderList';
import OrderSheet from '../components/OrderSheet';
import SiteHeader from '../components/SiteHeader';
import StatusBadge from '../components/StatusBadge';
import SummaryView from '../components/SummaryView';
import { ensureUser } from '../firebase';
import { hostUrl, participantUrl } from '../lib/hostKey';
import { getBrandMenu } from '../lib/menu';
import {
  addOrder,
  claimHost,
  deleteOrder,
  setOrdersChecked,
  setRoomStatus,
  subscribeOrders,
  subscribeRoom,
  updateOrder,
} from '../lib/rooms';
import { loadHostKey, saveLastName, saveRecentDrink } from '../lib/storage';
import { buildCopyText, groupOrders, type DrinkGroup } from '../lib/summary';
import type { DrinkSpec, Order, Room, RoomStatus } from '../types';
import NotFoundPage from './NotFoundPage';

type Sheet = { mode: 'add' } | { mode: 'edit'; order: Order } | null;
type HostState = 'none' | 'checking' | 'yes' | 'invalid';

function readHashKey(hash: string): string | undefined {
  return new URLSearchParams(hash.replace(/^#/, '')).get('k') ?? undefined;
}

export default function RoomPage({ host }: { host: boolean }) {
  const { roomId = '' } = useParams();
  const location = useLocation();
  const justCreated = Boolean((location.state as { justCreated?: boolean } | null)?.justCreated);

  const [uid, setUid] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null | undefined>(undefined);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [hostState, setHostState] = useState<HostState>(host ? 'checking' : 'none');
  const [tab, setTab] = useState<'summary' | 'people'>(host ? 'summary' : 'people');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [actionError, setActionError] = useState('');

  const hostKey = useMemo(
    () => (host ? readHashKey(location.hash) ?? loadHostKey(roomId) : loadHostKey(roomId)),
    [host, location.hash, roomId],
  );
  const isHost = hostState === 'yes';

  useEffect(() => {
    ensureUser()
      .then((u) => setUid(u.uid))
      .catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    if (!uid || !roomId) return;
    const unsubRoom = subscribeRoom(roomId, setRoom, () => setLoadError(true));
    const unsubOrders = subscribeOrders(roomId, setOrders, () => setLoadError(true));
    return () => {
      unsubRoom();
      unsubOrders();
    };
  }, [uid, roomId]);

  useEffect(() => {
    if (!host || !uid) return;
    if (!hostKey) {
      setHostState('invalid');
      return;
    }
    let cancelled = false;
    claimHost(roomId, hostKey).then((ok) => !cancelled && setHostState(ok ? 'yes' : 'invalid'));
    return () => {
      cancelled = true;
    };
  }, [host, uid, roomId, hostKey]);

  const brand = room?.brand ?? 'starbucks';
  const brandMenu = getBrandMenu(brand);
  const groups = useMemo(() => groupOrders(brand, orders), [brand, orders]);
  const checkedCount = orders.filter((o) => o.checked).length;

  if (loadError) return <NotFoundPage message="방이 없거나 기간(7일)이 지나 삭제되었어요." />;
  if (room === null) return <NotFoundPage message="방을 찾을 수 없어요. 링크를 다시 확인해 주세요." />;
  if (room === undefined || !uid) {
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="card mx-auto mt-12 max-w-md py-10 text-center text-muted">
          <p role="status">주문 방을 불러오는 중…</p>
        </main>
      </div>
    );
  }

  const canOrder = room.status === 'open' || isHost;
  const canEdit = (o: Order) => isHost || (o.ownerUid === uid && room.status === 'open');
  const isMine = (o: Order) => o.ownerUid === uid;
  const myCount = orders.filter(isMine).length;
  const personCount = new Set(orders.map((o) => o.forName.trim())).size;
  const joinLink = participantUrl(roomId);
  const manageLink = isHost && hostKey ? hostUrl(roomId, hostKey) : undefined;

  async function run(action: () => Promise<void>) {
    setActionError('');
    try {
      await action();
    } catch (err) {
      console.error(err);
      setActionError('처리하지 못했어요. 새로고침 후 다시 시도해 주세요.');
    }
  }

  const changeStatus = (status: RoomStatus) => run(() => setRoomStatus(roomId, status));
  const toggleGroup = (g: DrinkGroup, checked: boolean) =>
    run(() => setOrdersChecked(roomId, g.orders.map((o) => o.id), checked));
  const removeOrder = (o: Order) => {
    if (confirm(`${o.forName} 님의 주문을 삭제할까요?`)) run(() => deleteOrder(roomId, o.id));
  };

  async function submitSheet(forName: string, spec: DrinkSpec) {
    if (sheet?.mode === 'edit') {
      await updateOrder(roomId, sheet.order.id, forName, spec);
    } else {
      await addOrder(roomId, forName, spec);
      saveLastName(forName);
    }
    saveRecentDrink(brand, spec);
  }

  return (
    <div className="site-shell pb-28 lg:pb-12">
      <SiteHeader>
        {isHost && <span className="chip-off">담당자</span>}
      </SiteHeader>

      <main className="mt-5 space-y-3 sm:mt-8">
        <header className="dashboard-frame room-arrival">
          <div className="card sm:px-7 sm:py-6">
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
              <StatusBadge key={room.status} status={room.status} />
              <span className="break-words text-sm text-muted">
                {brandMenu.brandName}
                {room.storeName && ` · ${room.storeName}`}
              </span>
            </div>
            <h1 className="room-title break-words text-3xl font-bold tracking-tight sm:text-5xl">{room.title || '커피 주문'}</h1>
            {room.memo && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">{room.memo}</p>}
          </div>

          <dl className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {[
              { label: '전체 주문', value: orders.length, unit: '잔' },
              { label: '참여 인원', value: personCount, unit: '명' },
              { label: '내가 넣은 주문', value: myCount, unit: '잔' },
            ].map(({ label, value, unit }) => (
              <div key={label} className="card px-3 py-3 sm:px-6 sm:py-4">
                <dt className="mb-1 text-xs text-muted sm:text-sm">{label}</dt>
                <dd className="text-xs font-semibold text-muted">
                  <span className="mr-1 text-2xl leading-none tracking-tighter text-coffee-dark tabular-nums sm:text-4xl">{value}</span>
                  {unit}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        {host && hostState === 'invalid' && (
          <p role="alert" className="card text-sm text-danger">
            담당자 링크가 올바르지 않아요. 참여자로 이용할 수 있어요.
          </p>
        )}

        {!host && hostKey && (
          <Link to={`/r/${roomId}/host#k=${hostKey}`} className="btn-ghost">
            담당자 화면으로 <span aria-hidden="true">↗</span>
          </Link>
        )}

        {actionError && <p role="alert" className="card text-sm text-danger">{actionError}</p>}

        {room.status !== 'open' && !isHost && (
          <p className="card text-sm text-muted">
            {room.status === 'closed'
              ? '주문이 마감되었어요. 변경이 필요하면 담당자에게 말해 주세요.'
              : '담당자가 주문을 완료했어요. 곧 커피가 도착해요!'}
          </p>
        )}

        <div className="room-grid room-arrival">
          <section className="card" aria-labelledby="orders-heading">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="orders-heading" className="text-lg font-bold tracking-tight">주문 목록</h2>
              <div className="order-dock">
                <button
                  type="button"
                  className="btn-primary min-h-11 w-full lg:w-auto"
                  disabled={!canOrder}
                  onClick={() => setSheet({ mode: 'add' })}
                >
                  {canOrder && <span aria-hidden="true" className="text-lg leading-none">+</span>}
                  {canOrder ? (myCount > 0 ? '한 잔 더 주문하기' : '내 음료 주문하기') : '주문이 마감되었어요'}
                </button>
              </div>
            </div>

            <div role="group" aria-label="주문 목록 보기 방식" data-view={tab} className="order-tabs mb-4">
              {(
                [
                  ['summary', '묶어서 보기'],
                  ['people', '사람별 보기'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab === key}
                  onClick={() => setTab(key)}
                  className={`btn ${tab === key ? 'text-coffee-dark' : 'text-muted hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div key={tab} data-view={tab} className="tab-content">
              {tab === 'summary' ? (
                <SummaryView groups={groups} isHost={isHost} onToggleGroup={toggleGroup} />
              ) : (
                <OrderList
                  brand={brand}
                  orders={[...orders.filter(isMine), ...orders.filter((o) => !isMine(o))]}
                  canEdit={canEdit}
                  isMine={isMine}
                  onEdit={(order) => setSheet({ mode: 'edit', order })}
                  onDelete={removeOrder}
                />
              )}
            </div>
          </section>

          {manageLink && (
            <aside className="card space-y-4" aria-labelledby="manage-heading">
              <h2 id="manage-heading" className="text-lg font-bold tracking-tight">주문 관리</h2>

              {orders.length > 0 && (
                <div>
                  <div className="mb-2 flex justify-between text-xs text-muted">
                    <span id="packed-label">앱에 담은 잔</span>
                    <span className="tabular-nums">{checkedCount} / {orders.length}</span>
                  </div>
                  <div
                    className="order-progress"
                    role="progressbar"
                    aria-labelledby="packed-label"
                    aria-valuenow={checkedCount}
                    aria-valuemin={0}
                    aria-valuemax={orders.length}
                  >
                    <span style={{ width: `${(checkedCount / orders.length) * 100}%` }} />
                  </div>
                </div>
              )}

              <details open={justCreated || orders.length === 0} className="group border-y border-line py-2">
                <summary className="flex min-h-9 items-center justify-between gap-2 list-none text-sm font-semibold">
                  링크 공유 <span className="text-muted group-open:rotate-180" aria-hidden="true">⌄</span>
                </summary>
                <div className="space-y-4 pb-2 pt-1">
                  <div>
                    <label htmlFor="join-link" className="mb-1 block text-sm font-semibold">참여자 링크</label>
                    <div className="flex gap-2">
                      <input id="join-link" className="input text-sm" readOnly value={joinLink} />
                      <CopyButton text={joinLink} label="복사" className="btn-primary shrink-0" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="manage-link" className="mb-1 block text-sm font-semibold">담당자 링크</label>
                    <div className="flex gap-2">
                      <input id="manage-link" className="input text-sm" readOnly value={manageLink} aria-describedby="manage-link-help" />
                      <CopyButton text={manageLink} label="복사" className="btn-ghost shrink-0" />
                    </div>
                    <p id="manage-link-help" className="mt-2 text-xs leading-relaxed text-muted">다른 기기에서 관리할 때 필요해요. 개인적으로 보관하세요.</p>
                  </div>
                </div>
              </details>

              <div className="grid gap-2">
                {room.status === 'open' && (
                  <button type="button" className="btn-primary" onClick={() => changeStatus('closed')}>
                    주문 마감하기
                  </button>
                )}
                {room.status === 'closed' && (
                  <>
                    <button type="button" className="btn-primary" onClick={() => changeStatus('ordered')}>
                      주문 완료로 표시
                    </button>
                    <button type="button" className="btn-ghost" onClick={() => changeStatus('open')}>
                      다시 열기
                    </button>
                  </>
                )}
                {room.status === 'ordered' && (
                  <button type="button" className="btn-ghost" onClick={() => changeStatus('closed')}>
                    마감 상태로 되돌리기
                  </button>
                )}
                <CopyButton text={buildCopyText(room, brandMenu.brandName, groups)} label="집계 텍스트 복사" />
              </div>
            </aside>
          )}
        </div>
      </main>

      {sheet && (
        <OrderSheet
          brand={brand}
          heading={sheet.mode === 'edit' ? '주문 수정' : '음료 주문'}
          submitLabel={sheet.mode === 'edit' ? '수정 완료' : '주문 넣기'}
          initial={sheet.mode === 'edit' ? { forName: sheet.order.forName, spec: sheet.order } : undefined}
          onSubmit={submitSheet}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
