#!/usr/bin/env node
/**
 * Emulator に画面確認用のダミーデータを入れる（本番には入れない）。
 *
 *   npm run emulators   … 先に Emulator を起動しておく
 *   npm run seed:dummy  … seed/dummy/data.json を Emulator の Firestore に入れる
 *
 * 本文の先頭には【ダミー】と付けてある。日時は { "$rel": "-2d" }（今から2日前）のように書ける。
 */
import { readFile } from 'node:fs/promises';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

// 必ず Emulator に向ける。プロジェクトIDも demo- で始まるもの（本物にはつながらない）にする
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
const PROJECT_ID = 'demo-amemaru';

const UNIT_MS = { d: 86_400_000, h: 3_600_000, m: 60_000 };

function resolve(value, now) {
  if (Array.isArray(value)) return value.map((v) => resolve(v, now));
  if (value && typeof value === 'object') {
    if (typeof value.$date === 'string') return Timestamp.fromDate(new Date(value.$date));
    if (typeof value.$rel === 'string') {
      const match = /^([+-]?\d+(?:\.\d+)?)([dhm])$/.exec(value.$rel);
      if (!match) throw new Error(`$rel の形が違います: ${value.$rel}`);
      return Timestamp.fromMillis(now + Number(match[1]) * UNIT_MS[match[2]]);
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, now)]));
  }
  return value;
}

const data = JSON.parse(await readFile(new URL('../seed/dummy/data.json', import.meta.url), 'utf8'));
initializeApp({ projectId: PROJECT_ID });
const db = getFirestore();
const now = Date.now();

let count = 0;
for (const [path, value] of Object.entries(data)) {
  await db.doc(path).set({ ...resolve(value, now), updatedAt: Timestamp.fromMillis(now), updatedBy: 'seed-dummy' });
  count += 1;
}
console.log(`ダミーデータを ${count} 件、Emulator（${process.env.FIRESTORE_EMULATOR_HOST}）に入れました。`);
