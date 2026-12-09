import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// 웹앱 설정값은 브라우저에 공개되는 값입니다. 실제 보호는 firestore.rules가 담당합니다.
const firebaseConfig = {
  apiKey: 'AIzaSyC5RJ8d2CbyomtycE2PLYYxhVrD6bjEEx8',
  authDomain: 'tea-order-9df28.firebaseapp.com',
  projectId: 'tea-order-9df28',
  storageBucket: 'tea-order-9df28.firebasestorage.app',
  messagingSenderId: '457365443458',
  appId: '1:457365443458:web:a12990009febcc0529759b',
};

export const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});
export const db = getFirestore(app);

let pending: Promise<User> | null = null;

/** 익명 로그인 후 현재 사용자를 돌려준다. 같은 브라우저에서는 같은 uid가 유지된다. */
export function ensureUser(): Promise<User> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  if (!pending) {
    pending = new Promise<User>((resolve, reject) => {
      const unsub = onAuthStateChanged(
        auth,
        (user) => {
          if (user) {
            unsub();
            resolve(user);
          } else {
            signInAnonymously(auth).catch((err) => {
              unsub();
              pending = null;
              reject(err);
            });
          }
        },
        (err) => {
          unsub();
          pending = null;
          reject(err);
        },
      );
    });
  }
  return pending;
}
