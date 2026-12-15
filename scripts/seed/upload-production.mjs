#!/usr/bin/env node
/**
 * 本番用の初期データを Firestore に入れる（GitHub Actions の「Seed」から実行する）。
 *
 *   node scripts/seed/upload-production.mjs [--overwrite] [--only=jobs/,floors/] [--dry-run] [ファイル…]
 *
 * - 初期値は「まだないものだけ作る」。管理画面で直した内容は上書きしない。
 * - --overwrite を付けたときだけ、同じ場所のデータを置き換える。
 * - 認証は GOOGLE_APPLICATION_CREDENTIALS（サービスアカウントの鍵）を使う。
 * - ファイルを指定しなければ seed/production/out/data.json を使う。
 */
import { readFile } from 'node:fs/promises';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const overwrite = args.includes('--overwrite');
const dryRun = args.includes('--dry-run');
const only = (args.find((a) => a.startsWith('--only='))?.slice('--only='.length) ?? '').split(',').filter(Boolean);
const files = args.filter((a) => !a.startsWith('--'));
if (files.length === 0) files.push('seed/production/out/data.json');

const projectId = process.env.FIREBASE_PROJECT_ID;
if (!projectId) {
  console.error('FIREBASE_PROJECT_ID がありません。');
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) console.log(`Emulator（${process.env.FIRESTORE_EMULATOR_HOST}）に入れます。`);

initializeApp({ credential: applicationDefault(), projectId });
const db = getFirestore();

const docs = {};
for (const file of files) Object.assign(docs, JSON.parse(await readFile(file, 'utf8')));
const targets = Object.entries(docs).filter(([path]) => only.length === 0 || only.some((prefix) => path.startsWith(prefix)));

let created = 0;
let replaced = 0;
let skipped = 0;
const BATCH = 400;
for (let i = 0; i < targets.length; i += BATCH) {
  const chunk = targets.slice(i, i + BATCH);
  const refs = chunk.map(([path]) => db.doc(path));
  const snapshots = await db.getAll(...refs);
  const batch = db.batch();
  chunk.forEach(([, data], index) => {
    const exists = snapshots[index].exists;
    if (exists && !overwrite) {
      skipped += 1;
      return;
    }
    const meta = { updatedAt: FieldValue.serverTimestamp(), updatedBy: 'seed' };
    if (!exists) meta.createdAt = FieldValue.serverTimestamp();
    batch.set(refs[index], { ...data, ...meta });
    if (exists) replaced += 1;
    else created += 1;
  });
  if (!dryRun) await batch.commit();
}

console.log(
  `${dryRun ? '（試しに実行。書き込みはしていません）' : ''}作成 ${created} 件・置き換え ${replaced} 件・すでにあるので飛ばした ${skipped} 件（対象 ${targets.length} 件、プロジェクト ${projectId}）`,
);
