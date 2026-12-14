#!/usr/bin/env node
/**
 * ネタバレの禁止語のチェック
 *
 * サイトの常時公開の部分（画面の文言・公開するデータ）に、物語の決まり（設計書 16-1）で
 * 指定の日まで出してはいけない言葉が入っていないかを調べる。見つかったら失敗にする。
 *
 * - 階層・ボス・ギミックのデータ（announced = false で登録し、解放日時までは読めない）は対象外。
 * - 「管理者」は、依頼者の判断（2026-12-15）で、サイトで使ってよい語にした。
 *
 * 使い方：node scripts/check-banned-words.mjs [調べるフォルダやファイル…]
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';

/** 禁止語と、解禁される日（その日までは出さない） */
export const BANNED_WORDS = [
  { word: 'リンク・コア', until: '4日目' },
  { word: 'リンクコア', until: '4日目' },
  { word: 'NULL', until: '9日目' },
  { word: 'ヌル', until: '9日目' },
  { word: '全域同期', until: '12日目' },
  { word: '大断絶の原因', until: '12日目' },
  { word: '召喚', until: '14日目' },
  { word: '呼ばれた', until: '14日目' },
  { word: '選ばれた', until: '14日目' },
  { word: '最終断絶', until: '17日目' },
];

const DEFAULT_TARGETS = ['src', 'public', 'index.html', 'seed/production/drafts.json'];
const TEXT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.css', '.html', '.json', '.md', '.txt', '.svg']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function* walk(path) {
  const info = await stat(path);
  if (info.isFile()) {
    yield path;
    return;
  }
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(path, entry.name));
    } else if (TEXT_EXTENSIONS.has(extname(entry.name))) {
      yield join(path, entry.name);
    }
  }
}

async function main() {
  const targets = process.argv.slice(2).length > 0 ? process.argv.slice(2) : DEFAULT_TARGETS;
  const findings = [];
  for (const target of targets) {
    if (!(await exists(target))) continue;
    for await (const file of walk(target)) {
      const lines = (await readFile(file, 'utf8')).split(/\r?\n/);
      lines.forEach((line, index) => {
        for (const { word, until } of BANNED_WORDS) {
          if (line.includes(word)) {
            findings.push(`${relative(process.cwd(), file)}:${index + 1}  「${word}」（${until}まで出さない語）`);
          }
        }
      });
    }
  }

  if (findings.length > 0) {
    console.error('ネタバレの禁止語が見つかりました：');
    for (const finding of findings) console.error(`  ${finding}`);
    process.exitCode = 1;
    return;
  }
  console.log('禁止語は見つかりませんでした。');
}

await main();
