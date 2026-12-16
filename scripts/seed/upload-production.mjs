#!/usr/bin/env node
/**
 * 本番用の初期データを Firestore に入れる（GitHub Actions の「Seed」から実行する）。
 *
 *   node scripts/seed/upload-production.mjs [--overwrite] [--fields=a,b] [--only=jobs/,floors/1] [--dry-run] [ファイル…]
 *
 * - 初期値は「まだないものだけ作る」。管理画面で直した内容は上書きしない。
 * - --overwrite を付けたときだけ、同じ場所のデータを置き換える。
 * - --fields を付けると、すでにあるデータは、挙げた項目だけ書き換える（ほかの項目は管理画面で直した内容のまま）。
 *   今と同じ値の項目は書き換えない。どのデータのどの項目を書き換えたかを表示する（値は表示しない）。
 * - --only：「/」で終わるものは、その下すべて。終わらないものは、そのデータだけ。
 * - 日時は { "$date": "…" }（その日時）か { "$day": 10 }（入れる先の日程設定の10日目・階層の解放時刻）で書ける。
 * - 認証は GOOGLE_APPLICATION_CREDENTIALS（サービスアカウントの鍵）を使う。
 * - ファイルを指定しなければ seed/production/out/data.json を使う。
 */
import { readFile } from 'node:fs/promises';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { changedFields, matchesOnly, resolveSeedValue } from './lib.mjs';

const args = process.argv.slice(2);
const listArg = (name) =>
  (args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const overwrite = args.includes('--overwrite');
const dryRun = args.includes('--dry-run');
const only = listArg('only');
const fields = listArg('fields');
const files = args.filter((a) => !a.startsWith('--'));
if (files.length === 0) files.push('seed/production/out/data.json');

if (overwrite && fields.length > 0) {
  console.error('--overwrite と --fields は一緒に使えません（--fields は、挙げた項目だけを書き換えます）。');
  process.exit(1);
}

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
const targets = Object.entries(docs).filter(([path]) => matchesOnly(path, only));

// { "$day": N } に使う日程設定：入れる先にあればそれ、なければ今回入れるデータの中のもの
let schedulePromise;
const getSchedule = () => {
  schedulePromise ??= db
    .doc('siteContent/schedule')
    .get()
    .then((snapshot) => {
      const schedule = snapshot.exists ? snapshot.data() : (docs['siteContent/schedule'] ?? null);
      console.log(
        `{ "$day": N } は、${snapshot.exists ? '入れる先' : '初期データ'}の日程設定（1日目 ${schedule?.day1Date ?? '未定'}・階層の解放時刻 ${schedule?.floorReleaseTime || '18:00'}）で計算します。`,
      );
      return schedule;
    });
  return schedulePromise;
};

let created = 0;
let replaced = 0;
let patched = 0;
let unchanged = 0;
let skipped = 0;
const patchLog = [];
const BATCH = 400;
for (let i = 0; i < targets.length; i += BATCH) {
  const chunk = targets.slice(i, i + BATCH);
  const refs = chunk.map(([path]) => db.doc(path));
  const snapshots = await db.getAll(...refs);
  const batch = db.batch();
  for (const [index, [path, raw]] of chunk.entries()) {
    const snapshot = snapshots[index];
    const meta = { updatedAt: FieldValue.serverTimestamp(), updatedBy: 'seed' };
    if (snapshot.exists && fields.length > 0) {
      const data = await resolveSeedValue(raw, getSchedule);
      const changed = changedFields(snapshot.data(), data, fields);
      if (changed.length === 0) {
        unchanged += 1;
        continue;
      }
      // 項目ごと置き換える（入れ子の項目も、まるごと初期データの値にする）
      batch.update(refs[index], { ...Object.fromEntries(changed.map((key) => [key, data[key]])), ...meta });
      patchLog.push(`${path}（${changed.join('・')}）`);
      patched += 1;
      continue;
    }
    if (snapshot.exists && !overwrite) {
      skipped += 1;
      continue;
    }
    const data = await resolveSeedValue(raw, getSchedule);
    if (!snapshot.exists) meta.createdAt = FieldValue.serverTimestamp();
    batch.set(refs[index], { ...data, ...meta });
    if (snapshot.exists) replaced += 1;
    else created += 1;
  }
  if (!dryRun) await batch.commit();
}

if (patchLog.length > 0) {
  console.log(`${dryRun ? '書き換える予定' : '書き換えた'}データ（項目）：`);
  for (const line of patchLog.slice(0, 200)) console.log(`- ${line}`);
  if (patchLog.length > 200) console.log(`…ほか ${patchLog.length - 200} 件`);
}
console.log(
  [
    dryRun ? '（試しに実行。書き込みはしていません）' : '',
    `作成 ${created} 件・置き換え ${replaced} 件`,
    fields.length > 0 ? `・項目の書き換え ${patched} 件・同じ値なので書き換えなかった ${unchanged} 件` : '',
    `・すでにあるので飛ばした ${skipped} 件（対象 ${targets.length} 件、プロジェクト ${projectId}）`,
  ].join(''),
);
