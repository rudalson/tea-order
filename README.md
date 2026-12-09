# ☕ 커피 주문 모으기 (tea-order)

여러 명의 음료 주문을 **링크 하나로 받아서**, 사이렌오더에 바로 담을 수 있게 **같은 메뉴끼리 묶어 주는** 모바일 웹앱입니다.

## 사용 흐름

1. 담당자가 `/`에서 방을 만든다 (제목, 매장명, 메모).
2. **참여자 링크**를 카톡·Mattermost에 공유한다. **담당자 링크**는 따로 저장해 둔다.
3. 참여자는 이름을 적고 메뉴와 옵션을 고른다. 최근 음료는 한 번에 다시 고를 수 있다.
4. 담당자는 `마감` → "묶어서 보기"를 보며 앱에 담고 체크 → `주문 완료로 표시`.

## 개발

```bash
npm install
npm run dev            # http://localhost:5173
npm run build
```

> 방을 만들거나 담당자로 등록할 때 `crypto.subtle`을 쓰므로, **localhost 또는 HTTPS**에서만 동작합니다.
> 같은 와이파이의 폰에서 `http://192.168.x.x`로 접속하면 참여자 기능만 쓸 수 있습니다.

## Firebase

| 항목 | 값 |
|---|---|
| 프로젝트 | `tea-order-9df28` |
| 사용하는 기능 | Firestore, Authentication(익명), Hosting |
| 플랜 | Spark (무료) |

```bash
npx firebase-tools login      # 처음 한 번
npm run deploy:rules          # firestore.rules 배포
npm run check:rules           # 실제 프로젝트에서 규칙 동작 확인
npm run deploy:hosting        # 빌드 후 Hosting 배포
```

## 오래된 방 정리

- `.github/workflows/cleanup.yml`이 매일 03:00(KST)에 `scripts/cleanup-expired-rooms.mjs`를 실행합니다.
- GitHub 저장소 **Settings → Secrets and variables → Actions**에 `FIREBASE_SERVICE_ACCOUNT`를 등록해야 합니다.
  - Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → **새 비공개 키 생성**으로 받은 JSON 내용 전체
- 로컬에서 미리 보기: `GOOGLE_APPLICATION_CREDENTIALS=<키 파일 경로> node scripts/cleanup-expired-rooms.mjs --dry-run`

## 메뉴 수정

`src/data/menus/starbucks.json`을 고칩니다. **카테고리와 메뉴의 순서가 곧 집계 화면의 정렬 순서**이니, 사이렌오더 앱의 순서와 맞춰 두면 담당자가 위에서부터 차례로 담을 수 있습니다.
