import type { Timestamp } from 'firebase/firestore';

export const DEFAULT_BRAND = 'starbucks';

export type Temperature = 'HOT' | 'ICED';
export type RoomStatus = 'open' | 'closed' | 'ordered';
export type OptionKind = 'shot' | 'milk' | 'syrup';

export interface Room {
  id: string;
  title: string;
  storeName: string;
  memo: string;
  brand: string;
  status: RoomStatus;
  hostKeyHash: string;
  createdAt: Timestamp | null;
  expiresAt: Timestamp;
}

/** 음료 한 잔의 내용 (누구 몫인지는 제외) */
export interface DrinkSpec {
  menuId: string | null;
  customMenuName: string | null;
  temperature: Temperature;
  size: string;
  extraShots: number;
  milk: string; // '' = 기본
  syrups: string[];
  memo: string;
}

export interface Order extends DrinkSpec {
  id: string;
  forName: string;
  ownerUid: string;
  checked: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const LIMITS = {
  title: 40,
  storeName: 30,
  roomMemo: 100,
  forName: 20,
  customMenuName: 30,
  memo: 50,
  maxShots: 5,
  maxSyrups: 4,
} as const;

export const STATUS_LABEL: Record<RoomStatus, string> = {
  open: '모집 중',
  closed: '마감',
  ordered: '주문 완료',
};
