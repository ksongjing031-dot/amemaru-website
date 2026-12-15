/**
 * Firebase の設定値（公開してよい値）。
 * 本番は .env.production、Emulator は .env.emulator から読み込む。
 */
const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
};

/** Emulator につなぐか（npm run dev:emu のとき true） */
export const useEmulators = env.VITE_USE_EMULATORS === 'true';

/** reCAPTCHA Enterprise のキー（App Check 用。問い合わせと管理画面でだけ使う） */
export const recaptchaSiteKey = env.VITE_RECAPTCHA_SITE_KEY ?? '';

/** 設定値がそろっているか。そろっていなければ、データを読まずに「準備中」を出す */
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export const SITE_NAME = 'AMEMARU: LOST CONNECTION';
export const TIME_ZONE = 'Asia/Tokyo';
