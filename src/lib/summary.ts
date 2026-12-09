import type { Order, Room } from '../types';
import { drinkKey, drinkOptionLabels, drinkSortValue, drinkTitle } from './menu';

export interface DrinkGroup {
  key: string;
  title: string;
  optionLabels: string[];
  memo: string;
  isCustom: boolean;
  orders: Order[];
  checked: boolean;
}

export function groupOrders(brand: string, orders: Order[]): DrinkGroup[] {
  const map = new Map<string, DrinkGroup & { sort: number; firstAt: number }>();
  orders.forEach((order, index) => {
    const key = drinkKey(order);
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        title: drinkTitle(brand, order),
        optionLabels: drinkOptionLabels(order),
        memo: order.memo.trim(),
        isCustom: !order.menuId,
        orders: [],
        checked: true,
        sort: drinkSortValue(brand, order),
        firstAt: index,
      };
      map.set(key, group);
    }
    group.orders.push(order);
    group.checked = group.checked && order.checked;
  });
  return [...map.values()]
    .sort((a, b) => a.sort - b.sort || a.firstAt - b.firstAt)
    .map(({ sort: _sort, firstAt: _firstAt, ...g }) => g);
}

export function buildCopyText(room: Room, brandName: string, groups: DrinkGroup[]): string {
  const total = groups.reduce((n, g) => n + g.orders.length, 0);
  const header = [`[${brandName}${room.storeName ? ` ${room.storeName}` : ''}]`, room.title, `(총 ${total}잔)`]
    .filter(Boolean)
    .join(' ');
  const lines = groups.map((g, i) => {
    const custom = g.isCustom ? '(직접입력) ' : '';
    const opts = g.optionLabels.length ? ` / ${g.optionLabels.join(', ')}` : '';
    const memo = g.memo ? ` / 메모: ${g.memo}` : '';
    const names = g.orders.map((o) => o.forName).join(', ');
    return `${i + 1}. ${custom}${g.title}${opts}${memo} ×${g.orders.length} - ${names}`;
  });
  return [header, ...lines].join('\n');
}
