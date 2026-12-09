import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadHostKeys } from '../lib/hostKey';
import type { Room } from '../types';

type Lookup = { rooms: Room[]; incomplete: boolean };

export default function RecentHostRooms() {
  const [hostKeys, setHostKeys] = useState(loadHostKeys);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const hasHostKeys = Object.keys(hostKeys).length > 0;

  useEffect(() => {
    if (!hasHostKeys) return;
    let cancelled = false;

    import('../lib/rooms')
      .then(({ getOpenHostRooms }) => getOpenHostRooms(hostKeys))
      .then((result) => {
        if (!cancelled) setLookup(result);
      })
      .catch(() => {
        if (!cancelled) setLookup({ rooms: [], incomplete: true });
      });

    return () => {
      cancelled = true;
    };
  }, [hasHostKeys, hostKeys]);

  if (!hasHostKeys) return null;

  function retry() {
    setLookup(null);
    setHostKeys(loadHostKeys());
  }

  return (
    <section className="card mt-4 max-w-md" aria-labelledby="recent-host-rooms" aria-busy={lookup === null}>
      <h2 id="recent-host-rooms" className="text-base font-bold tracking-tight">최근 주문방 이어가기</h2>
      {!lookup ? (
        <p role="status" className="mt-2 flex items-center gap-2 text-sm text-muted">
          <span className="button-spinner" aria-hidden="true" /> 모집 중인 주문방을 확인하고 있어요.
        </p>
      ) : (
        <>
          {lookup.rooms.length > 0 && (
            <ul className="mt-2 divide-y divide-line">
              {lookup.rooms.map((room) => (
                <li key={room.id}>
                  <Link
                    to={`/r/${room.id}/host`}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-1 py-2.5 hover:bg-raised/50"
                  >
                    <span className="min-w-0 break-words">
                      <span className="block text-sm font-semibold">{room.title || '커피 주문'}</span>
                      {room.storeName && <span className="mt-0.5 block text-xs text-muted">{room.storeName}</span>}
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-coffee">
                      관리하기 <span aria-hidden="true">↗</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {lookup.incomplete ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-sm text-muted">주문방을 모두 확인하지 못했어요.</p>
              <button type="button" onClick={retry} className="btn-ghost min-h-11">다시 확인</button>
            </div>
          ) : lookup.rooms.length === 0 && (
            <p className="mt-2 text-sm text-muted">모집 중인 주문방이 없어요.</p>
          )}
        </>
      )}
    </section>
  );
}
