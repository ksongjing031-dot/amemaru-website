/**
 * 本番のサイト（Firebase Hosting）に付けるヘッダーの確認。
 *
 * Google ログイン（signInWithPopup）は、ログインの結果を
 * https://（プロジェクトID）.firebaseapp.com/__/auth/iframe の埋め込み部品を通して受け取る。
 * ここに X-Frame-Options（埋め込み禁止）が付くと、本番でログインできなくなる。
 * Hosting の headers は Firebase の予約パス（/__/）にもかかるので、/__/ を除いて付ける。
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface HeaderRule {
  source?: string;
  regex?: string;
  headers: Array<{ key: string; value: string }>;
}

const firebaseJson = JSON.parse(readFileSync('firebase.json', 'utf8')) as { hosting: { headers: HeaderRule[] } };
const frameRules = firebaseJson.hosting.headers.filter((rule) =>
  rule.headers.some((header) => header.key.toLowerCase() === 'x-frame-options'),
);

describe('Hosting のヘッダー', () => {
  it('埋め込み禁止のヘッダーは、正規表現（regex）でパスを指定している', () => {
    expect(frameRules.length).toBeGreaterThan(0);
    for (const rule of frameRules) {
      expect(rule.source, 'source（glob）では /__/ を除けないので regex を使う').toBeUndefined();
      expect(rule.regex).toBeDefined();
    }
  });

  it('Firebase の予約パス（/__/）には付けない', () => {
    for (const rule of frameRules) {
      const pattern = new RegExp(rule.regex ?? '');
      for (const path of ['/__/auth/iframe', '/__/auth/handler', '/__/firebase/init.json']) {
        expect(pattern.test(path), path).toBe(false);
      }
    }
  });

  it('サイトのページには付ける', () => {
    for (const rule of frameRules) {
      const pattern = new RegExp(rule.regex ?? '');
      for (const path of ['/', '/admin', '/admin/login', '/contact', '/guide/floors/1', '/assets/index.js', '/_x', '/_']) {
        expect(pattern.test(path), path).toBe(true);
      }
    }
  });
});
