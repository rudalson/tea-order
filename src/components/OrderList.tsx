import { drinkOptionLabels, drinkTitle } from '../lib/menu';
import type { Order } from '../types';

export default function OrderList({
  brand,
  orders,
  canEdit,
  isMine,
  onEdit,
  onDelete,
}: {
  brand: string;
  orders: Order[];
  canEdit: (order: Order) => boolean;
  isMine: (order: Order) => boolean;
  onEdit: (order: Order) => void;
  onDelete: (order: Order) => void;
}) {
  if (orders.length === 0) {
    return <p className="empty-state">아직 들어온 주문이 없어요.</p>;
  }

  return (
    <ul className="space-y-2">
      {orders.map((o) => {
        const editable = canEdit(o);
        const mine = isMine(o);
        const details = [...drinkOptionLabels(o), o.memo].filter(Boolean).join(' · ');
        return (
          <li
            key={o.id}
            className={`flex items-start justify-between gap-2 rounded-xl border bg-paper/60 px-3 py-3 sm:items-center sm:px-4 ${mine ? 'border-faint' : 'border-line'}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="max-w-full break-words font-bold">{o.forName}</span>
                {mine && <span className="rounded bg-raised px-1.5 py-0.5 text-xs font-semibold text-coffee-dark">내가 넣음</span>}
                {o.checked && <span className="text-xs text-muted">✓ 담음</span>}
              </div>
              <div className="mt-1 break-words text-sm text-ink">
                {!o.menuId && <span className="mr-1 text-xs font-semibold text-muted">직접 입력 ·</span>}
                {drinkTitle(brand, o)}
              </div>
              {details && <div className="mt-0.5 break-words text-xs text-muted">{details}</div>}
            </div>
            {editable && (
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className="btn-ghost px-2 sm:px-3"
                  aria-label={`${o.forName} 님의 주문 수정`}
                  onClick={() => onEdit(o)}
                >
                  수정
                </button>
                <button
                  type="button"
                  className="btn px-2 text-danger hover:bg-raised sm:px-3"
                  aria-label={`${o.forName} 님의 주문 삭제`}
                  onClick={() => onDelete(o)}
                >
                  삭제
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
