import type { DrinkGroup } from '../lib/summary';

export default function SummaryView({
  groups,
  isHost,
  onToggleGroup,
}: {
  groups: DrinkGroup[];
  isHost: boolean;
  onToggleGroup: (group: DrinkGroup, checked: boolean) => void;
}) {
  if (groups.length === 0) {
    return <p className="empty-state">아직 들어온 주문이 없어요.</p>;
  }

  return (
    <ol className="space-y-2">
      {groups.map((g) => (
        <li
          key={g.key}
          className={`flex gap-3 rounded-xl border border-line px-3 py-3 transition-colors duration-300 sm:px-4 ${g.checked ? 'bg-raised/75' : 'bg-paper/60'}`}
        >
          {isHost && (
            <label className="flex shrink-0 cursor-pointer items-start pt-0.5">
              <input
                type="checkbox"
                className="size-5 cursor-pointer accent-coffee"
                checked={g.checked}
                onChange={(e) => onToggleGroup(g, e.target.checked)}
                aria-label={`${g.title} 앱에 담음`}
              />
            </label>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className={`min-w-0 break-words font-semibold ${g.checked ? 'text-muted line-through' : ''}`}>
                {g.isCustom && (
                  <span className="mr-1 rounded bg-raised px-1.5 py-0.5 text-xs font-semibold text-muted">
                    직접 입력
                  </span>
                )}
                {g.title}
              </div>
              <span className="shrink-0 rounded-md bg-raised px-2 py-0.5 text-sm font-bold text-coffee-dark tabular-nums">
                ×{g.orders.length}
              </span>
            </div>
            {(g.optionLabels.length > 0 || g.memo) && (
              <div className="mt-1 flex flex-wrap gap-1">
                {g.optionLabels.map((l) => (
                  <span key={l} className="rounded-md bg-raised px-1.5 py-0.5 text-xs text-muted">
                    {l}
                  </span>
                ))}
                {g.memo && (
                  <span className="break-all rounded-md bg-raised px-1.5 py-0.5 text-xs text-muted">{g.memo}</span>
                )}
              </div>
            )}
            <div className="mt-1.5 break-words text-sm text-muted">{g.orders.map((o) => o.forName).join(', ')}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
