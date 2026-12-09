import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { availableOptions, drinkName, drinkOptionLabels, drinkTitle, getBrandMenu } from '../lib/menu';
import { MAX_RECENT, loadLastName, loadRecentDrinks } from '../lib/storage';
import { LIMITS, type DrinkSpec, type Temperature } from '../types';

interface Draft {
  menuId: string | null;
  customMenuName: string | null;
  temperature: Temperature | null;
  size: string | null;
  extraShots: number;
  milk: string;
  syrups: string[];
  memo: string;
}

export interface OrderSheetProps {
  brand: string;
  heading: string;
  initial?: { forName: string; spec: DrinkSpec };
  submitLabel: string;
  onSubmit: (forName: string, spec: DrinkSpec) => Promise<void>;
  onClose: () => void;
}

function draftFromMenu(brand: string, menuId: string | null, customMenuName: string | null): Draft {
  const { temps, sizes } = availableOptions(brand, menuId);
  return {
    menuId,
    customMenuName,
    // 고를 게 하나뿐이면 자동 선택, 여러 개면 직접 고르게 한다.
    temperature: temps.length === 1 ? temps[0] : null,
    size: sizes.length === 1 ? sizes[0] : null,
    extraShots: 0,
    milk: '',
    syrups: [],
    memo: '',
  };
}

const normalize = (s: string) => s.replace(/\s+/g, '').toLowerCase();

export default function OrderSheet({ brand, heading, initial, submitLabel, onSubmit, onClose }: OrderSheetProps) {
  const menu = getBrandMenu(brand);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const previousStage = useRef(Boolean(initial));
  const [forName, setForName] = useState(() => initial?.forName ?? loadLastName());
  const [draft, setDraft] = useState<Draft | null>(initial ? { ...initial.spec } : null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [customName, setCustomName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recent = useMemo(() => loadRecentDrinks(brand).slice(0, MAX_RECENT), [brand]);
  const hasDraft = draft !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (previousStage.current === hasDraft) return;
    previousStage.current = hasDraft;
    scrollRef.current?.scrollTo({ top: 0 });
    dialogRef.current
      ?.querySelector<HTMLElement>(hasDraft ? '#selected-menu' : '#order-search')
      ?.focus({ preventScroll: true });
  }, [hasDraft]);

  const filteredCategories = useMemo(() => {
    const q = normalize(search);
    return menu.categories
      .filter((c) => category === 'all' || c.id === category)
      .map((c) => ({ ...c, items: q ? c.items.filter((i) => normalize(i.name).includes(q)) : c.items }))
      .filter((c) => c.items.length > 0);
  }, [menu, search, category]);

  const opts = draft ? availableOptions(brand, draft.menuId) : null;
  const update = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  function dismiss() {
    const dialog = dialogRef.current;
    if (!dialog?.isConnected || closing.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }

    closing.current = true;
    const { opacity, transform } = getComputedStyle(dialog);
    const distance = window.matchMedia('(min-width: 48rem)').matches ? '18px' : '34px';
    dialog.dataset.closing = 'true';
    const exit = dialog.animate(
      [{ opacity, transform }, { opacity: 0, transform: `translateY(${distance}) scale(0.99)` }],
      { duration: 190, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    );
    const finish = () => {
      if (dialog.isConnected) onClose();
    };
    void exit.finished.then(finish, finish);
  }

  async function submit() {
    if (!draft || busy || closing.current) return;
    const name = forName.trim();
    if (!name) return setError('누구 몫인지 이름을 적어 주세요.');
    if (!draft.temperature) return setError('HOT / ICED를 골라 주세요.');
    if (!draft.size) return setError('사이즈를 골라 주세요.');
    setBusy(true);
    setError('');
    try {
      await onSubmit(name, {
        menuId: draft.menuId,
        customMenuName: draft.customMenuName,
        temperature: draft.temperature,
        size: draft.size,
        extraShots: draft.extraShots,
        milk: draft.milk,
        syrups: draft.syrups,
        memo: draft.memo.trim(),
      });
      dismiss();
    } catch (err) {
      console.error(err);
      setError('저장하지 못했어요. 방이 마감되었는지 확인해 주세요.');
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="order-sheet-heading"
      className="order-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="flex max-h-[92dvh] min-h-0 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <h2 id="order-sheet-heading" className="text-xl font-bold tracking-tight">{heading}</h2>
          <button type="button" onClick={dismiss} className="btn-ghost w-10 p-0 text-xl" aria-label="주문 창 닫기">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <Section label="누구 몫인가요?" htmlFor="order-name">
            <input
              id="order-name"
              className="input"
              placeholder="이름"
              maxLength={LIMITS.forName}
              value={forName}
              onChange={(e) => setForName(e.target.value)}
            />
          </Section>

          {!draft && (
            <div key="menu" className="sheet-stage space-y-5">
              {recent.length > 0 && (
                <Section label="최근에 마신 음료">
                  <div className="flex flex-col gap-2">
                    {recent.map((spec, i) => (
                      <button
                        key={i}
                        type="button"
                        className="rounded-lg border border-line bg-raised px-3.5 py-2.5 text-left text-sm hover:border-faint"
                        onClick={() => setDraft({ ...spec })}
                      >
                        <div className="font-semibold">{drinkTitle(brand, spec)}</div>
                        {(drinkOptionLabels(spec).length > 0 || spec.memo) && (
                          <div className="text-xs text-muted">
                            {[...drinkOptionLabels(spec), spec.memo].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </Section>
              )}

              <Section label="메뉴 검색" htmlFor="order-search">
                <input
                  id="order-search"
                  type="search"
                  className="input mb-3"
                  placeholder="예: 아메리카노"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6">
                  {[{ id: 'all', name: '전체' }, ...menu.categories].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`${category === c.id ? 'chip-on' : 'chip-off'} shrink-0`}
                      aria-pressed={category === c.id}
                      onClick={() => setCategory(c.id)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
                <div className="space-y-4">
                  {filteredCategories.map((c) => (
                    <div key={c.id}>
                      <h3 className="mb-1.5 text-xs font-semibold text-muted">{c.name}</h3>
                      <div className="rounded-xl border border-line bg-paper/60">
                        {c.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="flex w-full items-center justify-between gap-2 border-b border-line px-3.5 py-3 text-left text-sm first:rounded-t-xl last:rounded-b-xl last:border-b-0 hover:bg-raised focus-visible:outline-offset-[-2px]"
                            onClick={() => setDraft(draftFromMenu(brand, item.id, null))}
                          >
                            <span>{item.name}</span>
                            <span className="shrink-0 text-xs text-faint">{item.temps.join(' / ')}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {filteredCategories.length === 0 && (
                    <p className="empty-state py-5">찾는 메뉴가 없어요. 아래에서 직접 입력해 주세요.</p>
                  )}
                </div>
              </Section>

              <Section label="목록에 없나요? 직접 입력" htmlFor="order-custom-menu">
                <div className="flex gap-2">
                  <input
                    id="order-custom-menu"
                    className="input"
                    placeholder="예: 시즌 한정 음료 이름"
                    maxLength={LIMITS.customMenuName}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-ghost shrink-0"
                    disabled={!customName.trim()}
                    onClick={() => setDraft(draftFromMenu(brand, null, customName.trim()))}
                  >
                    선택
                  </button>
                </div>
              </Section>
            </div>
          )}

          {draft && opts && (
            <div key="options" className="sheet-stage space-y-5">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-raised px-4 py-3.5">
                <div className="min-w-0">
                  <div className="text-xs text-muted">{draft.customMenuName ? '직접 입력' : '선택한 메뉴'}</div>
                  <h3 id="selected-menu" tabIndex={-1} className="mt-0.5 break-words font-bold">{drinkName(brand, draft)}</h3>
                </div>
                <button
                  type="button"
                  className="btn-ghost shrink-0 text-xs"
                  onClick={() => setDraft(null)}
                >
                  메뉴 바꾸기
                </button>
              </div>

              <Section label="HOT / ICED" required={!draft.temperature}>
                <div className="grid grid-cols-2 gap-2">
                  {(['HOT', 'ICED'] as Temperature[]).map((t) => {
                    const enabled = opts.temps.includes(t);
                    const on = draft.temperature === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={!enabled}
                        aria-pressed={on}
                        onClick={() => update({ temperature: t })}
                        className={on ? 'btn-primary' : 'btn-ghost'}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </Section>

              <Section label="사이즈" required={!draft.size}>
                <div className="grid grid-cols-3 gap-2">
                  {opts.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={draft.size === s}
                      onClick={() => update({ size: s })}
                      className={draft.size === s ? 'btn-primary' : 'btn-ghost'}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </Section>

              {opts.options.includes('shot') && (
                <Section label="샷 추가">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="btn-ghost h-10 w-10 p-0 text-lg"
                      disabled={draft.extraShots <= 0}
                      aria-label="샷 하나 빼기"
                      onClick={() => update({ extraShots: draft.extraShots - 1 })}
                    >
                      −
                    </button>
                    <span className="w-16 text-center font-semibold">
                      {draft.extraShots === 0 ? '기본' : `+${draft.extraShots}샷`}
                    </span>
                    <button
                      type="button"
                      className="btn-ghost h-10 w-10 p-0 text-lg"
                      disabled={draft.extraShots >= LIMITS.maxShots}
                      aria-label="샷 하나 추가하기"
                      onClick={() => update({ extraShots: draft.extraShots + 1 })}
                    >
                      +
                    </button>
                  </div>
                </Section>
              )}

              {opts.options.includes('milk') && (
                <Section label="우유">
                  <div className="flex flex-wrap gap-2">
                    {['', ...menu.milks].map((m) => (
                      <button
                        key={m || 'default'}
                        type="button"
                        className={draft.milk === m ? 'chip-on' : 'chip-off'}
                        aria-pressed={draft.milk === m}
                        onClick={() => update({ milk: m })}
                      >
                        {m || '기본'}
                      </button>
                    ))}
                  </div>
                </Section>
              )}

              {opts.options.includes('syrup') && (
                <Section label="시럽 추가 (여러 개 가능)">
                  <div className="flex flex-wrap gap-2">
                    {menu.syrups.map((s) => {
                      const on = draft.syrups.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          className={on ? 'chip-on' : 'chip-off'}
                          aria-pressed={on}
                          onClick={() =>
                            update({
                              syrups: on
                                ? draft.syrups.filter((x) => x !== s)
                                : [...draft.syrups, s].slice(0, LIMITS.maxSyrups),
                            })
                          }
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </Section>
              )}

              <Section label="메모" htmlFor="order-memo">
                <input
                  id="order-memo"
                  className="input"
                  placeholder="예: 얼음 적게, 디카페인, 덜 달게"
                  maxLength={LIMITS.memo}
                  value={draft.memo}
                  onChange={(e) => update({ memo: e.target.value })}
                />
              </Section>
            </div>
          )}
        </div>

        {draft && (
          <div className="shrink-0 border-t border-line bg-panel px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
            {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
            <button type="button" className="btn-primary w-full py-3.5 text-base" disabled={busy} aria-busy={busy} onClick={submit}>
              {busy && <span className="button-spinner" aria-hidden="true" />}
              {busy ? '저장 중…' : submitLabel}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}

function Section({ label, htmlFor, required, children }: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
        {required && <span className="text-xs font-bold text-danger">필수</span>}
      </div>
      {children}
    </section>
  );
}
