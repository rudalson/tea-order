// 실제 Firebase 프로젝트에 대해 보안 규칙이 의도대로 동작하는지 확인한다.
// 사용법: npm run check:rules   (먼저 npm run deploy:rules 로 규칙을 배포해야 함)
// 테스트용 방은 몇 분 뒤 만료되도록 만들고, 매일 도는 정리 작업이 지운다.
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setLogLevel,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { createHash, randomBytes } from 'node:crypto';

const firebaseConfig = {
  apiKey: 'AIzaSyC5RJ8d2CbyomtycE2PLYYxhVrD6bjEEx8',
  authDomain: 'tea-order-9df28.firebaseapp.com',
  projectId: 'tea-order-9df28',
  storageBucket: 'tea-order-9df28.firebasestorage.app',
  messagingSenderId: '457365443458',
  appId: '1:457365443458:web:a12990009febcc0529759b',
};

const apps = [];
setLogLevel('silent'); // 거부될 때마다 찍히는 SDK 경고 숨김
async function makeUser(name) {
  const app = initializeApp(firebaseConfig, name);
  apps.push(app);
  const cred = await signInAnonymously(getAuth(app));
  return { name, uid: cred.user.uid, db: getFirestore(app) };
}

let passed = 0;
let failed = 0;
async function expect(label, shouldSucceed, fn) {
  try {
    await fn();
    if (shouldSucceed) {
      passed++;
      console.log(`  ✅ ${label}`);
    } else {
      failed++;
      console.log(`  ❌ ${label} — 막혀야 하는데 허용됨`);
    }
  } catch (err) {
    const denied = err?.code === 'permission-denied';
    if (!shouldSucceed && denied) {
      passed++;
      console.log(`  ✅ ${label} (거부됨)`);
    } else {
      failed++;
      console.log(`  ❌ ${label} — ${err?.code ?? ''} ${err?.message ?? err}`);
    }
  }
}

const sha256Hex = (s) => createHash('sha256').update(s).digest('hex');
const minutesFromNow = (m) => Timestamp.fromMillis(Date.now() + m * 60 * 1000);

async function createRoom(user, { expiresAt = minutesFromNow(3), hostKey = randomBytes(32).toString('base64url'), hash } = {}) {
  const room = doc(collection(user.db, 'rooms'));
  const batch = writeBatch(user.db);
  batch.set(room, {
    title: '[rules-check]',
    storeName: '',
    memo: '',
    brand: 'starbucks',
    status: 'open',
    hostKeyHash: hash ?? sha256Hex(hostKey),
    createdAt: serverTimestamp(),
    expiresAt,
  });
  batch.set(doc(user.db, 'rooms', room.id, 'hosts', user.uid), { key: hostKey });
  await batch.commit();
  return { roomId: room.id, hostKey };
}

const order = (user, extra = {}) => ({
  forName: user.name,
  menuId: 'americano',
  customMenuName: null,
  temperature: 'ICED',
  size: 'Tall',
  extraShots: 0,
  milk: '',
  syrups: [],
  memo: '',
  ownerUid: user.uid,
  checked: false,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...extra,
});

async function main() {
  const host = await makeUser('담당자');
  const alice = await makeUser('앨리스');
  const bob = await makeUser('밥');
  const hostPhone = await makeUser('담당자폰');

  console.log('\n[방 만들기]');
  let roomId, hostKey;
  await expect('정상적으로 방 만들기', true, async () => ({ roomId, hostKey } = await createRoom(host)));
  if (!roomId) throw new Error('방을 만들지 못해 나머지 검사를 중단합니다.');
  await expect('만료 기간이 30일인 방은 거부', false, () => createRoom(host, { expiresAt: minutesFromNow(60 * 24 * 30) }));
  await expect('담당자 키 해시가 맞지 않는 방은 거부', false, () => createRoom(host, { hash: 'a'.repeat(64) }));

  const roomOf = (u) => doc(u.db, 'rooms', roomId);
  const ordersOf = (u) => collection(u.db, 'rooms', roomId, 'orders');

  console.log('\n[담당자 권한]');
  await expect('참여자가 방 읽기', true, () => getDoc(roomOf(alice)));
  await expect('잘못된 키로 담당자 등록', false, () =>
    setDoc(doc(bob.db, 'rooms', roomId, 'hosts', bob.uid), { key: randomBytes(32).toString('base64url') }),
  );
  await expect('다른 사람 uid로 담당자 등록', false, () =>
    setDoc(doc(bob.db, 'rooms', roomId, 'hosts', alice.uid), { key: hostKey }),
  );
  await expect('담당자 문서(키) 엿보기', false, () => getDoc(doc(bob.db, 'rooms', roomId, 'hosts', host.uid)));
  await expect('올바른 키로 다른 기기에서 담당자 등록', true, () =>
    setDoc(doc(hostPhone.db, 'rooms', roomId, 'hosts', hostPhone.uid), { key: hostKey }),
  );
  await expect('참여자가 방 상태 변경', false, () => updateDoc(roomOf(alice), { status: 'closed' }));
  await expect('담당자도 만료일 연장은 불가', false, () => updateDoc(roomOf(host), { expiresAt: minutesFromNow(60 * 24 * 6) }));

  console.log('\n[주문]');
  let aliceOrder;
  await expect('참여자가 주문 넣기', true, async () => (aliceOrder = await addDoc(ordersOf(alice), order(alice))));
  await expect('남의 uid로 주문 넣기', false, () => addDoc(ordersOf(alice), order(alice, { ownerUid: bob.uid })));
  await expect('잘못된 사이즈로 주문', false, () => addDoc(ordersOf(alice), order(alice, { size: 'Trenta' })));
  await expect('이름 없이 주문', false, () => addDoc(ordersOf(alice), order(alice, { forName: '' })));
  await expect('메뉴 ID와 직접입력을 동시에', false, () =>
    addDoc(ordersOf(alice), order(alice, { customMenuName: '뭔가' })),
  );
  await expect('직접입력 메뉴로 주문', true, () =>
    addDoc(ordersOf(bob), order(bob, { menuId: null, customMenuName: '시즌 음료' })),
  );
  await expect('주문 목록 읽기', true, () => getDocs(ordersOf(bob)));

  const aliceOrderAs = (u) => doc(u.db, 'rooms', roomId, 'orders', aliceOrder.id);
  await expect('내 주문 수정', true, () =>
    updateDoc(aliceOrderAs(alice), { size: 'Grande', updatedAt: serverTimestamp() }),
  );
  await expect('참여자가 스스로 체크 표시', false, () =>
    updateDoc(aliceOrderAs(alice), { checked: true, updatedAt: serverTimestamp() }),
  );
  await expect('남의 주문 수정', false, () =>
    updateDoc(aliceOrderAs(bob), { size: 'Venti', updatedAt: serverTimestamp() }),
  );
  await expect('남의 주문 삭제', false, () => deleteDoc(aliceOrderAs(bob)));
  await expect('담당자가 체크 표시', true, () =>
    updateDoc(aliceOrderAs(host), { checked: true, updatedAt: serverTimestamp() }),
  );

  console.log('\n[마감 이후]');
  await expect('담당자(다른 기기)가 마감', true, () => updateDoc(roomOf(hostPhone), { status: 'closed' }));
  await expect('마감 후 참여자 주문 넣기', false, () => addDoc(ordersOf(bob), order(bob)));
  await expect('마감 후 참여자 주문 수정', false, () =>
    updateDoc(aliceOrderAs(alice), { size: 'Tall', updatedAt: serverTimestamp() }),
  );
  await expect('마감 후 참여자 주문 삭제', false, () => deleteDoc(aliceOrderAs(alice)));
  await expect('마감 후 담당자가 늦은 주문 추가', true, () => addDoc(ordersOf(host), order(host)));
  await expect('담당자가 남의 주문 삭제', true, () => deleteDoc(aliceOrderAs(host)));
  await expect('방 삭제(클라이언트)', false, () => deleteDoc(roomOf(host)));

  console.log('\n[만료]');
  const short = await createRoom(host, { expiresAt: Timestamp.fromMillis(Date.now() + 4000) });
  await new Promise((r) => setTimeout(r, 6000));
  await expect('만료된 방 읽기', false, () => getDoc(doc(alice.db, 'rooms', short.roomId)));
  await expect('만료된 방에 주문', false, () =>
    addDoc(collection(alice.db, 'rooms', short.roomId, 'orders'), order(alice)),
  );

  console.log(`\n결과: ${passed}개 통과, ${failed}개 실패`);
  process.exitCode = failed ? 1 : 0;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => Promise.all(apps.map((a) => deleteApp(a))));
