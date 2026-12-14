import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from 'firebase/app-check';
import { recaptchaSiteKey, useEmulators } from './config';
import { getFirebaseApp } from './firebase';

let appCheck: AppCheck | null | undefined;

/**
 * App Check（reCAPTCHA Enterprise）を始める。
 * 公開ページを遅くしないため、問い合わせのページと管理画面でだけ呼ぶ。
 * Emulator やキーがないときは何もしない。
 */
export function startAppCheck(): AppCheck | null {
  if (appCheck !== undefined) return appCheck;
  if (useEmulators || !recaptchaSiteKey) {
    appCheck = null;
    return appCheck;
  }
  appCheck = initializeAppCheck(getFirebaseApp(), {
    provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
  return appCheck;
}
