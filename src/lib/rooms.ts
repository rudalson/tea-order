import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, ensureUser } from '../firebase';
import type { DrinkSpec, Order, Room, RoomStatus } from '../types';
import { generateHostKey, sha256Hex } from './hostKey';
import { saveHostKey } from './storage';

const ROOM_TTL_DAYS = 7;

const roomRef = (roomId: string) => doc(db, 'rooms', roomId);
const ordersCol = (roomId: string) => collection(db, 'rooms', roomId, 'orders');
const hostRef = (roomId: string, uid: string) => doc(db, 'rooms', roomId, 'hosts', uid);

export interface CreateRoomInput {
  title: string;
  storeName: string;
  memo: string;
  brand: string;
}

export async function createRoom(input: CreateRoomInput): Promise<{ roomId: string; hostKey: string }> {
  const user = await ensureUser();
  const hostKey = generateHostKey();
  const hostKeyHash = await sha256Hex(hostKey);
  const room = doc(collection(db, 'rooms'));
  const expiresAt = Timestamp.fromMillis(Date.now() + ROOM_TTL_DAYS * 24 * 60 * 60 * 1000);

  const batch = writeBatch(db);
  batch.set(room, {
    title: input.title.trim(),
    storeName: input.storeName.trim(),
    memo: input.memo.trim(),
    brand: input.brand,
    status: 'open',
    hostKeyHash,
    createdAt: serverTimestamp(),
    expiresAt,
  });
  batch.set(hostRef(room.id, user.uid), { key: hostKey });
  await batch.commit();

  saveHostKey(room.id, hostKey);
  return { roomId: room.id, hostKey };
}

/** 담당자 링크의 키로 이 기기를 담당자로 등록한다. */
export async function claimHost(roomId: string, hostKey: string): Promise<boolean> {
  const user = await ensureUser();
  const ref = hostRef(roomId, user.uid);
  const existing = await getDoc(ref);
  if (existing.exists()) return existing.data().key === hostKey;
  try {
    await setDoc(ref, { key: hostKey });
    saveHostKey(roomId, hostKey);
    return true;
  } catch {
    return false;
  }
}

function toRoom(id: string, data: DocumentData): Room {
  return {
    id,
    title: data.title ?? '',
    storeName: data.storeName ?? '',
    memo: data.memo ?? '',
    brand: data.brand ?? 'starbucks',
    status: data.status ?? 'open',
    hostKeyHash: data.hostKeyHash ?? '',
    createdAt: data.createdAt ?? null,
    expiresAt: data.expiresAt,
  };
}

function toOrder(snap: QueryDocumentSnapshot): Order {
  const d = snap.data();
  return {
    id: snap.id,
    forName: d.forName ?? '',
    menuId: d.menuId ?? null,
    customMenuName: d.customMenuName ?? null,
    temperature: d.temperature ?? 'ICED',
    size: d.size ?? 'Tall',
    extraShots: d.extraShots ?? 0,
    milk: d.milk ?? '',
    syrups: d.syrups ?? [],
    memo: d.memo ?? '',
    ownerUid: d.ownerUid ?? '',
    checked: d.checked ?? false,
    createdAt: d.createdAt ?? null,
    updatedAt: d.updatedAt ?? null,
  };
}

export function subscribeRoom(
  roomId: string,
  onData: (room: Room | null) => void,
  onError: (err: Error) => void,
) {
  return onSnapshot(
    roomRef(roomId),
    (snap) => onData(snap.exists() ? toRoom(snap.id, snap.data()) : null),
    onError,
  );
}

export function subscribeOrders(roomId: string, onData: (orders: Order[]) => void, onError: (err: Error) => void) {
  return onSnapshot(
    query(ordersCol(roomId), orderBy('createdAt', 'asc')),
    (snap) => onData(snap.docs.map(toOrder)),
    onError,
  );
}

function specFields(spec: DrinkSpec) {
  return {
    menuId: spec.menuId,
    customMenuName: spec.customMenuName ? spec.customMenuName.trim() : null,
    temperature: spec.temperature,
    size: spec.size,
    extraShots: spec.extraShots,
    milk: spec.milk,
    syrups: spec.syrups,
    memo: spec.memo.trim(),
  };
}

export async function addOrder(roomId: string, forName: string, spec: DrinkSpec) {
  const user = await ensureUser();
  await addDoc(ordersCol(roomId), {
    forName: forName.trim(),
    ...specFields(spec),
    ownerUid: user.uid,
    checked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateOrder(roomId: string, orderId: string, forName: string, spec: DrinkSpec) {
  await updateDoc(doc(ordersCol(roomId), orderId), {
    forName: forName.trim(),
    ...specFields(spec),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteOrder(roomId: string, orderId: string) {
  await deleteDoc(doc(ordersCol(roomId), orderId));
}

export async function setOrdersChecked(roomId: string, orderIds: string[], checked: boolean) {
  const batch = writeBatch(db);
  for (const id of orderIds) {
    batch.update(doc(ordersCol(roomId), id), { checked, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

export async function setRoomStatus(roomId: string, status: RoomStatus) {
  await updateDoc(roomRef(roomId), { status });
}
