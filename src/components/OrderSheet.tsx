import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { availableOptions, drinkKey, drinkName, drinkOptionLabels, drinkTitle, getBrandMenu, resolveItem } from '../lib/menu';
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
const QUICK_MENU_IDS = ['americano', 'caffe-latte', 'cold-brew', 'grapefruit-honey-black-tea'];

function fitToVisualViewport(dialog: HTMLDialogElement, scrollArea: HTMLDivElement) {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const compact = window.matchMedia('(max-width: 47.99rem)');
  let frame = 0;

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const clipped = compact.matches && viewport && viewport.scale === 1 && viewport.height < window.innerHeight - 2;
      if (!clipped) {
        dialog.style.removeProperty('--sheet-bottom');
        dialog.style.removeProperty('--sheet-height');
        delete dialog.dataset.keyboard;
        return;
      }

      const bottom = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
      dialog.style.setProperty('--sheet-bottom', `${bottom}px`);
      dialog.style.setProperty('--sheet-height', `${viewport.height}px`);
      dialog.dataset.keyboard = 'true';

      const focused = document.activeElement;
      if (!(focused instanceof HTMLInputElement) || !scrollArea.contains(focused)) return;
      const field = focused.getBoundingClientRect();
      const visible = scrollArea.getBoundingClientRect();
      if (field.bottom > visible.bottom - 10) {
        scrollArea.scrollTop += field.bottom - visible.bottom + 10;
      } else if (field.top < visible.top + 10) {
        scrollArea.scrollTop += field.top - visible.top - 10;
      }
    });
  }

  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  dialog.addEventListener('focusin', schedule);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    viewport.removeEventListener('resize', schedule);
    viewport.removeEventListener('scroll', schedule);
    dialog.removeEventListener('focusin', schedule);
  };
}

export default function OrderSheet({ brand, heading, initial, submitLabel, onSubmit, onClose }: OrderSheetProps) {
  const menu = getBrandMenu(brand);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const saving = useRef(false);
  const previousStage = useRef(initial ? 'options' : 'menu');
  const [forName, setForName] = useState(() => initial?.forName ?? loadLastName());
  const [draft, setDraft] = useState<Draft | null>(initial ? { ...initial.spec } : null);
  const [reviewingRecent, setReviewingRecent] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [customName, setCustomName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recent = useMemo(
    () => loadRecentDrinks(brand).filter((spec) => !spec.menuId || resolveItem(brand, spec.menuId)).slice(0, MAX_RECENT),
    [brand],
  );
  const quickMenu = QUICK_MENU_IDS.flatMap((id) => resolveItem(brand, id)?.item ?? []);
  const stage = !draft ? 'menu' : reviewingRecent ? 'review' : 'options';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    const stopFitting = scrollRef.current && fitToVisualViewport(dialog, scrollRef.current);
    return () => {
      stopFitting?.();
      dialog.close();
    };
  }, []);

  useEffect(() => {
    if (previousStage.current === stage) return;
    previousStage.current = stage;
    scrollRef.current?.scrollTo({ top: 0 });
    dialogRef.current
      ?.querySelector<HTMLElement>(stage === 'menu' ? '#order-menu-heading' : '#selected-menu')
      ?.focus({ preventScroll: true });
  }, [stage]);

  const filteredCategories = useMemo(() => {
    const q = normalize(search);
    return menu.categories
      .filter((c) => category === 'all' || c.id === category)
      .map((c) => ({ ...c, items: q ? c.items.filter((i) => normalize(i.name).includes(q)) : c.items }))
      .filter((c) => c.items.length > 0);
  }, [menu, search, category]);

  const opts = draft ? availableOptions(brand, draft.menuId) : null;
  const update = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  function chooseMenu(menuId: string | null, customMenuName: string | null = null) {
    setDraft(draftFromMenu(brand, menuId, customMenuName));
    setReviewingRecent(false);
    setError('');
  }

  function chooseRecent(spec: DrinkSpec) {
    const { temps, sizes, options } = availableOptions(brand, spec.menuId);
    const temperature = temps.includes(spec.temperature) ? spec.temperature : null;
    const size = sizes.includes(spec.size) ? spec.size : null;
    const extraShots = options.includes('shot') ? spec.extraShots : 0;
    const milk = options.includes('milk') && menu.milks.includes(spec.milk) ? spec.milk : '';
    const syrups = options.includes('syrup') ? spec.syrups.filter((syrup) => menu.syrups.includes(syrup)) : [];
    const unchanged = extraShots === spec.extraShots && milk === spec.milk && syrups.length === spec.syrups.length;
    setDraft({ ...spec, temperature, size, extraShots, milk, syrups });
    setReviewingRecent(Boolean(temperature && size && unchanged));
    setError('');
  }

  function returnToMenu() {
    setDraft(null);
    setReviewingRecent(false);
    setError('');
  }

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
    if (!draft || saving.current || closing.current) return;
    const name = forName.trim();
    if (!name) {
      setError('누구 몫인지 이름을 적어 주세요.');
      dialogRef.current?.querySelector<HTMLInputElement>('#order-name')?.focus();
      return;
    }
    if (!draft.temperature) return setError('HOT / ICED를 골라 주세요.');
    if (!draft.size) return setError('사이즈를 골라 주세요.');
    saving.current = true;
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
      saving.current = false;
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
      <div className="order-sheet-layout flex min-h-0 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <h2 id="order-sheet-heading" className="text-xl font-bold tracking-tight">{heading}</h2>
          <button type="button" onClick={dismiss} className="btn-ghost size-11 p-0 text-xl" aria-label="주문 창 닫기">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div ref={scrollRef} className="order-sheet-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {!draft && (
            <div key="menu" className="sheet-stage space-y-5">
              {recent.length > 0 && (
                <Section label="최근 주문 다시 담기">
                  <RecentDrinkButton brand={brand} spec={recent[0]} onChoose={chooseRecent} />
                  {recent.length > 1 && (
                    <details className="mt-1">
                      <summary className="flex min-h-11 items-center text-sm font-semibold text-coffee">다른 최근 음료 보기</summary>
                      <div className="grid gap-2">
                        {recent.slice(1).map((spec) => (
                          <RecentDrinkButton key={drinkKey(spec)} brand={brand} spec={spec} onChoose={chooseRecent} />
                        ))}
                      </div>
                    </details>
                  )}
                </Section>
              )}

              <Section label="메뉴 검색" htmlFor="order-search">
                <h3 id="order-menu-heading" tabIndex={-1} className="sr-only">음료 고르기</h3>
                <input
                  id="order-search"
                  type="search"
                  enterKeyHint="search"
                  className="input mb-3"
                  placeholder="예: 아메리카노"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
                  }}
                />
                {!search.trim() && quickMenu.length > 0 && (
                  <div className="mb-3">
                    <h3 className="mb-1.5 text-xs font-semibold text-muted">메뉴 빠른 선택</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {quickMenu.map((item) => (
                        <button type="button" className="chip-off" key={item.id} onClick={() => chooseMenu(item.id)}>
                          {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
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
                            onClick={() => chooseMenu(item.id)}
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
                    onClick={() => chooseMenu(null, customName.trim())}
                  >
                    선택
                  </button>
                </div>
              </Section>
            </div>
          )}

          {draft && opts && (
            <div key={stage} className="sheet-stage space-y-5">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-raised px-4 py-3.5">
                <div className="min-w-0">
                  <div className="text-xs text-muted">
                    {reviewingRecent ? '최근 주문 확인' : draft.customMenuName ? '직접 입력' : '선택한 메뉴'}
                  </div>
                  <h3 id="selected-menu" tabIndex={-1} className="mt-0.5 break-words font-bold">
                    {reviewingRecent
                      ? `${draft.temperature} ${drinkName(brand, draft)} ${draft.size}`
                      : drinkName(brand, draft)}
                  </h3>
                  {reviewingRecent && (
                    <p className="mt-1 break-words text-xs text-muted">
                      {[...drinkOptionLabels(draft), draft.memo].filter(Boolean).join(' · ') || '기본 옵션'}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-ghost shrink-0 text-xs"
                  onClick={() => reviewingRecent ? setReviewingRecent(false) : returnToMenu()}
                >
                  {reviewingRecent ? '옵션 바꾸기' : '메뉴 바꾸기'}
                </button>
              </div>

              <Section label="누구 몫인가요?" htmlFor="order-name">
                <input
                  id="order-name"
                  className="input"
                  placeholder="이름"
                  autoComplete="given-name"
                  enterKeyHint="done"
                  maxLength={LIMITS.forName}
                  value={forName}
                  onChange={(e) => setForName(e.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
                  }}
                />
              </Section>

              {reviewingRecent ? (
                <button type="button" onClick={returnToMenu} className="btn-ghost w-full">
                  다른 음료 고르기
                </button>
              ) : (
                <>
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
                          className="btn-ghost size-11 p-0 text-lg"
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
                          className="btn-ghost size-11 p-0 text-lg"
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
                      enterKeyHint="done"
                      maxLength={LIMITS.memo}
                      value={draft.memo}
                      onChange={(e) => update({ memo: e.target.value })}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
                      }}
                    />
                  </Section>
                </>
              )}
            </div>
          )}
        </div>

        {draft && (
          <div className="order-sheet-footer shrink-0 border-t border-line bg-panel px-4 sm:px-6">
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

function RecentDrinkButton({ brand, spec, onChoose }: {
  brand: string;
  spec: DrinkSpec;
  onChoose: (spec: DrinkSpec) => void;
}) {
  const details = [...drinkOptionLabels(spec), spec.memo].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-raised px-3.5 py-3 text-left text-sm hover:border-coffee"
      onClick={() => onChoose(spec)}
    >
      <span className="min-w-0 break-words">
        <strong className="block">{drinkTitle(brand, spec)}</strong>
        {details && <span className="mt-1 block text-xs text-muted">{details}</span>}
      </span>
      <span className="shrink-0 font-bold text-coffee" aria-hidden="true">↗</span>
    </button>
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
