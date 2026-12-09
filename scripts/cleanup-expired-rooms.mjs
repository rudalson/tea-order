// 만료(expiresAt)가 지난 방과 그 안의 주문/담당자 문서를 통째로 삭제한다.
// 인증: 환경변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON 문자열)
//       또는 GOOGLE_APPLICATION_CREDENTIALS(서비스 계정 JSON 파일 경로)
import { cert, initializeApp, applicationDefault } from 'firebase-admin/app';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';

const PROJECT_ID = 'tea-order-9df28';
const raw = process.env.FIREBASE_SERVICE_ACCOUNT;

initializeApp({
  credential: raw ? cert(JSON.parse(raw)) : applicationDefault(),
  projectId: PROJECT_ID,
});

const db = getFirestore();
const DRY_RUN = process.argv.includes('--dry-run');

async function main() {
  const snap = await db.collection('rooms').where('expiresAt', '<', Timestamp.now()).get();
  console.log(`만료된 방 ${snap.size}개${DRY_RUN ? ' (dry-run: 삭제하지 않음)' : ''}`);
  for (const room of snap.docs) {
    const { title, expiresAt } = room.data();
    console.log(`- ${room.id} "${title ?? ''}" (만료: ${expiresAt?.toDate().toISOString()})`);
    if (!DRY_RUN) await db.recursiveDelete(room.ref);
  }
  console.log('완료');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
