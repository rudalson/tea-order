import starbucks from '../data/menus/starbucks.json';
import { DEFAULT_BRAND, type DrinkSpec, type OptionKind, type Temperature } from '../types';

export interface MenuItem {
  id: string;
  name: string;
  temps: Temperature[];
  sizes?: string[];
}

export interface MenuCategory {
  id: string;
  name: string;
  options: OptionKind[];
  items: MenuItem[];
}

export interface BrandMenu {
  brand: string;
  brandName: string;
  sizes: string[];
  milks: string[];
  syrups: string[];
  categories: MenuCategory[];
}

const MENUS: Record<string, BrandMenu> = {
  starbucks: starbucks as BrandMenu,
};

export function getBrandMenu(brand: string): BrandMenu {
  return MENUS[brand] ?? MENUS[DEFAULT_BRAND];
}

export interface ResolvedItem {
  item: MenuItem;
  category: MenuCategory;
  /** 사이렌오더 순서 기준 정렬값 */
  order: number;
}

const indexCache = new Map<string, Map<string, ResolvedItem>>();

function getIndex(brand: string): Map<string, ResolvedItem> {
  let index = indexCache.get(brand);
  if (!index) {
    index = new Map();
    let order = 0;
    for (const category of getBrandMenu(brand).categories) {
      for (const item of category.items) {
        index.set(item.id, { item, category, order: order++ });
      }
    }
    indexCache.set(brand, index);
  }
  return index;
}

export function resolveItem(brand: string, menuId: string | null): ResolvedItem | undefined {
  return menuId ? getIndex(brand).get(menuId) : undefined;
}

/** 직접 입력 메뉴는 모든 옵션을 고를 수 있다. */
const ALL_OPTIONS: OptionKind[] = ['shot', 'milk', 'syrup'];

export function availableOptions(brand: string, menuId: string | null) {
  const menu = getBrandMenu(brand);
  const resolved = resolveItem(brand, menuId);
  return {
    temps: resolved?.item.temps ?? (['HOT', 'ICED'] as Temperature[]),
    sizes: resolved?.item.sizes ?? menu.sizes,
    options: resolved?.category.options ?? ALL_OPTIONS,
  };
}

export function drinkName(brand: string, spec: Pick<DrinkSpec, 'menuId' | 'customMenuName'>): string {
  if (spec.customMenuName) return spec.customMenuName;
  return resolveItem(brand, spec.menuId)?.item.name ?? '알 수 없는 메뉴';
}

/** 예: "ICED 카페 아메리카노 Tall" */
export function drinkTitle(brand: string, spec: DrinkSpec): string {
  return `${spec.temperature} ${drinkName(brand, spec)} ${spec.size}`;
}

/** 예: ["샷 +1", "오트", "바닐라"] */
export function drinkOptionLabels(spec: Pick<DrinkSpec, 'extraShots' | 'milk' | 'syrups'>): string[] {
  const labels: string[] = [];
  if (spec.extraShots > 0) labels.push(`샷 +${spec.extraShots}`);
  if (spec.milk) labels.push(spec.milk);
  if (spec.syrups.length) labels.push(...spec.syrups.map((s) => `${s} 시럽`));
  return labels;
}

/** 같은 잔으로 묶을 기준 */
export function drinkKey(spec: DrinkSpec): string {
  return JSON.stringify([
    spec.menuId ?? '',
    (spec.customMenuName ?? '').trim().toLowerCase(),
    spec.temperature,
    spec.size,
    spec.extraShots,
    spec.milk,
    [...spec.syrups].sort(),
    spec.memo.trim(),
  ]);
}

export function drinkSortValue(brand: string, spec: DrinkSpec): number {
  return resolveItem(brand, spec.menuId)?.order ?? Number.MAX_SAFE_INTEGER;
}
