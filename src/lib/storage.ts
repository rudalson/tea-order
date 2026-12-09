import type { DrinkSpec } from '../types';
import { drinkKey } from './menu';

const KEY_NAME = 'teaorder:name';
const KEY_RECENT = 'teaorder:recent';
const KEY_HOST = 'teaorder:hostKeys';
const MAX_RECENT = 5;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장 공간이 없거나 비공개 모드면 조용히 무시 */
  }
}

export function loadLastName(): string {
  try {
    return localStorage.getItem(KEY_NAME) ?? '';
  } catch {
    return '';
  }
}

export function saveLastName(name: string) {
  try {
    localStorage.setItem(KEY_NAME, name);
  } catch {
    /* ignore */
  }
}

export interface RecentDrink {
  brand: string;
  spec: DrinkSpec;
}

export function loadRecentDrinks(brand: string): DrinkSpec[] {
  return readJson<RecentDrink[]>(KEY_RECENT, [])
    .filter((r) => r.brand === brand)
    .map((r) => r.spec);
}

export function saveRecentDrink(brand: string, spec: DrinkSpec) {
  const list = readJson<RecentDrink[]>(KEY_RECENT, []);
  const key = drinkKey(spec);
  const next = [{ brand, spec }, ...list.filter((r) => !(r.brand === brand && drinkKey(r.spec) === key))];
  writeJson(KEY_RECENT, next.slice(0, MAX_RECENT * 3));
}

export function loadHostKey(roomId: string): string | undefined {
  return readJson<Record<string, string>>(KEY_HOST, {})[roomId];
}

export function saveHostKey(roomId: string, key: string) {
  const map = readJson<Record<string, string>>(KEY_HOST, {});
  map[roomId] = key;
  writeJson(KEY_HOST, map);
}

export { MAX_RECENT };
