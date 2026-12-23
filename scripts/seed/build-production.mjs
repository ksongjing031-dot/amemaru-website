#!/usr/bin/env node
/**
 * 本番用の初期データを、MOD のリポジトリのデータファイルから作る。
 *
 *   node scripts/seed/build-production.mjs <MODのリポジトリのフォルダ> [出力先]
 *
 * 出力（初期値 seed/production/out/）：
 *   data.json  … Firestore に入れるデータ（パス → 中身）
 *   report.md  … どのファイルから取ったかの一覧、禁止語・名前不明などの報告
 *
 * 決まり（設計書 3-1・16-1）
 * - 書いていないことは作らない。MOD のデータにない項目は空にする（画面では「準備中」）。
 * - 物語の文章（石板・壁画・古代記録・会話・敵の説明文）と、20階の最終決戦は入れない。
 * - 階層・ボスは announced = false（未解放）で入れる。上位職・上位職のスキルは下書き。
 * - 奥義は公開を予約する（ULTIMATE_PUBLISH_DAY 日目に自動で公開）。それより先に公開する文章では、
 *   奥義の名前を「奥義」と書く。
 * - 第2章以降の装備は、その章が始まるまで見せないよう下書きにする。
 * 出力にはネタバレが入るので、リポジトリには入れない（.gitignore 済み）。
 * 報告（report.md）は GitHub Actions の画面に出るので、隠しているものの名前は書かない。
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import { bossHpInfo, isListedSpecialCast, replaceNames } from './lib.mjs';

const modRoot = resolve(process.argv[2] ?? '../amemaru-lost-connection');
const outDir = resolve(process.argv[3] ?? 'seed/production/out');
const res = join(modRoot, 'src/main/resources');
const dataDir = join(res, 'data/amemaru/amemaru');

const BANNED = [
  ['リンク・コア', 4],
  ['リンクコア', 4],
  ['NULL', 9],
  ['ヌル', 9],
  ['全域同期', 12],
  ['大断絶の原因', 12],
  ['召喚', 14],
  ['呼ばれた', 14],
  ['選ばれた', 14],
  ['最終断絶', 17],
];

const docs = {};
const sources = [];
const problems = [];
const unknownNames = new Set();

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const rel = (path) => relative(modRoot, path);
const local = (id = '') => id.replace(/^amemaru:/, '');

const lang = await readJson(join(res, 'assets/amemaru/lang/ja_jp.json'));

// サーバーの設定の初期値（MOD の ServerConfig.java）。サーバーで変えていれば、ゲームではそちらが効く
const serverConfigPath = join(modRoot, 'src/main/java/jp/amemaru/lostconnection/core/config/ServerConfig.java');
const serverConfig = await readFile(serverConfigPath, 'utf8').catch(() => '');
const configNumber = (key) => {
  const m = new RegExp(`define(?:InRange)?\\("${key}",\\s*([0-9.]+)`).exec(serverConfig);
  if (m) return Number(m[1]);
  problems.push(`サーバーの設定 ${key} の初期値が ServerConfig.java に見つからないので、1 として計算しました`);
  return 1;
};
// ボスのHPにかかる倍率（敵ぜんぶの倍率 × ボスの倍率）
const bossHpMultiplier = configNumber('enemyHpMultiplier') * configNumber('bossHpMultiplier');

// Minecraft 本体のアイテム（MOD の lang にはない）
const VANILLA_NAMES = { 'minecraft:bread': 'パン' };

function itemName(id) {
  if (!id) return '';
  const key = local(id);
  const name = lang[`item.amemaru.${key}`] ?? lang[`block.amemaru.${key}`] ?? VANILLA_NAMES[id];
  if (name) return name;
  unknownNames.add(id);
  return id;
}

// 敵の名前（lang になければ enemies/*.json の name。群れの長などの変種は lang に名前がない）
const enemyNames = {};
for (const file of (await readdir(join(dataDir, 'enemies'))).filter((f) => f.endsWith('.json'))) {
  const enemy = await readJson(join(dataDir, 'enemies', file));
  if (enemy.name) enemyNames[basename(file, '.json')] = enemy.name;
}

function entityName(id) {
  const key = local(id);
  const name = lang[`entity.amemaru.${key}`] ?? enemyNames[key];
  if (name) return name;
  unknownNames.add(id);
  return key;
}

function source(collection, file, fields) {
  sources.push({ collection, file: rel(file), fields });
}

/** 禁止語の確認。availableDay：その文章が公開される日（常時公開なら 0） */
function bannedIn(value, availableDay) {
  const text = JSON.stringify(value);
  return BANNED.filter(([word, until]) => text.includes(word) && availableDay <= until).map(([word, until]) => `${word}（${until}日目まで）`);
}

function put(path, data, { availableDay = 0 } = {}) {
  const hits = bannedIn(data, availableDay);
  if (hits.length > 0) {
    if (data.status === 'published') data.status = 'draft';
    problems.push(`${path}：禁止語 ${hits.join('・')}${availableDay === 0 ? ' → 下書きにしました' : '（解放日には、まだ出せない語です）'}`);
  }
  docs[path] = data;
}

// ---------- 職業 ----------

const WORKSHOP_NAMES = { weapon: '武器工房', armor: '防具工房', accessory: '装飾工房' };
const ROLE_SELECTION = { knight: ['tank'], healer: ['healer', 'support'] }; // MOD に書いてあるものだけ
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const jobFiles = (await readdir(join(dataDir, 'jobs'))).filter((f) => f.endsWith('.json'));
const jobs = {};
for (const file of jobFiles) {
  const slug = basename(file, '.json');
  const path = join(dataDir, 'jobs', file);
  const job = await readJson(path);
  jobs[slug] = job;
  const isCombat = job.kind === 'combat';
  put(`jobs/${slug}`, {
    nameJa: job.name,
    nameEn: capitalize(slug),
    type: isCombat ? 'combat' : 'craft',
    roles: ROLE_SELECTION[slug] ?? [],
    roleLabel: isCombat ? job.role ?? '' : '',
    summary: job.description ?? '',
    combatStyle: '',
    strengths: [],
    weaknesses: [],
    recommendedPlaystyle: '',
    weapon: job.weapon_text ?? '',
    gauge: job.gauge ? { name: job.gauge.name, description: job.gauge.description } : null,
    schools: (job.schools ?? []).map((s) => ({ id: s.id, name: s.name, description: s.description })),
    specialty: '',
    workshop: job.workshop ? WORKSHOP_NAMES[job.workshop] ?? job.workshop : '',
    baseJob: null,
    iconUrl: '',
    status: 'published',
    order: job.order ?? 0,
  });
  source(`jobs/${slug}`, path, 'name, role, description, weapon_text, gauge, schools, workshop, order');

  if (job.upper) {
    put(`jobs/${slug}-upper`, {
      nameJa: job.upper.name,
      nameEn: '',
      type: 'combat',
      roles: [],
      roleLabel: '',
      summary: job.upper.description ?? '',
      combatStyle: '',
      strengths: [],
      weaknesses: [],
      recommendedPlaystyle: '',
      weapon: job.weapon_text ?? '',
      gauge: null,
      schools: [],
      baseJob: slug,
      iconUrl: '',
      status: 'draft', // 11日目まで見せない
      order: (job.order ?? 0) + 1,
    });
    source(`jobs/${slug}-upper`, path, `upper（Lv${job.upper.min_level}・${job.upper.min_day}日目から。下書き）`);
  }
}

const upperNames = new Set(Object.values(jobs).map((j) => j.upper?.name).filter(Boolean));

// ---------- スキル ----------

// 奥義を公開する日（依頼者の指定 2026-12-16：奥義は10日目から確認できるので、それまで隠す）。
// 日時は、Firestore に入れるときに、入れる先の「日程設定」（1日目の日付・階層の解放時刻）から決める。
const ULTIMATE_PUBLISH_DAY = 10;
const ultimateNames = [];

for (const [slug, job] of Object.entries(jobs)) {
  if (job.kind !== 'combat') continue;
  const dir = join(dataDir, 'skills', slug);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  const skills = [];
  for (const file of files) skills.push({ id: basename(file, '.json'), file: join(dir, file), data: await readJson(join(dir, file)) });
  const schoolOrder = (job.schools ?? []).map((s) => s.id);
  skills.sort(
    (a, b) =>
      schoolOrder.indexOf(a.data.school) - schoolOrder.indexOf(b.data.school) ||
      (a.data.row ?? 0) - (b.data.row ?? 0) ||
      (a.data.column ?? 0) - (b.data.column ?? 0),
  );
  const nameOf = Object.fromEntries(skills.map((s) => [`${slug}/${s.id}`, s.data.name]));

  skills.forEach((skill, index) => {
    const s = skill.data;
    const isPassive = s.type === 'passive';
    const isUltimate = s.ultimate === true;
    if (isUltimate) ultimateNames.push(s.name);
    const requires = (s.requires ?? [])
      .map((r) => `「${nameOf[local(r.skill)] ?? local(r.skill)}」${r.rank ?? 1}段以上`)
      .join('、');
    put(`jobs/${slug}/skills/${skill.id}`, {
      name: s.name,
      effect: s.description ?? '',
      cooldownSec: isPassive ? null : typeof s.cooldown === 'number' ? s.cooldown : null,
      cooldownPerRank: typeof s.cooldown_per_rank === 'number' ? s.cooldown_per_rank : null,
      mpCost: typeof s.cost?.mp === 'number' ? s.cost.mp : null,
      minLevel: typeof s.min_level === 'number' ? s.min_level : null,
      maxRank: typeof s.max_rank === 'number' ? s.max_rank : null,
      type: isPassive ? 'passive' : 'active',
      school: s.school ?? '',
      conditions: requires ? `前提：${requires}` : '',
      upper: Boolean(s.upper_rank),
      // 奥義は公開を予約（ULTIMATE_PUBLISH_DAY 日目に自動で公開）。上位職で開くほかのスキルは下書き
      ...(isUltimate ? { ultimate: true, publishAt: { $day: ULTIMATE_PUBLISH_DAY } } : {}),
      status: isUltimate ? 'scheduled' : s.upper_rank ? 'draft' : 'published',
      order: (index + 1) * 10,
    });
  });
  source(
    `jobs/${slug}/skills/*`,
    dir,
    `${skills.length}件（name, description, cooldown, cost.mp, min_level, max_rank, requires, upper_rank, ultimate。奥義は${ULTIMATE_PUBLISH_DAY}日目に公開の予約）`,
  );

  // 覚醒（レベルで開く効果）
  (job.awakenings ?? []).forEach((a, i) => {
    const sameAsUpper = upperNames.has(a.name);
    put(`jobs/${slug}/skills/awakening-${a.id}`, {
      name: a.name,
      effect: a.description ?? '',
      cooldownSec: null,
      cooldownPerRank: null,
      mpCost: null,
      minLevel: a.level ?? null,
      maxRank: null,
      type: 'awakening',
      school: '',
      conditions: '',
      upper: false,
      status: sameAsUpper ? 'draft' : 'published',
      order: 10000 + i,
    });
    if (sameAsUpper) problems.push(`jobs/${slug}/skills/awakening-${a.id}：覚醒の名前が上位職と同じなので、下書きにしました`);
  });
}


// ---------- 生産職のアイテム ----------

const WORKSHOP_JOB = Object.fromEntries(Object.entries(jobs).filter(([, j]) => j.workshop).map(([slug, j]) => [j.workshop, slug]));
const recipeDir = join(res, 'data/amemaru/recipes/workshop');
const recipes = [];
for (const file of (await readdir(recipeDir)).filter((f) => f.endsWith('.json'))) {
  const recipe = await readJson(join(recipeDir, file));
  const id = local(recipe.result?.item);
  let gear = null;
  for (const folder of ['equipment', 'accessories']) {
    try {
      gear = await readJson(join(dataDir, folder, `${id}.json`));
      break;
    } catch {
      // 見つからなければ次のフォルダ
    }
  }
  recipes.push({ id, recipe, gear });
}
recipes.sort((a, b) => (a.gear?.generation ?? 9) - (b.gear?.generation ?? 9) || (a.recipe.mastery ?? 0) - (b.recipe.mastery ?? 0) || a.id.localeCompare(b.id));
const craftCounts = {};
recipes.forEach(({ id, recipe, gear }, index) => {
  const jobSlug = WORKSHOP_JOB[recipe.workshop];
  if (!jobSlug) return;
  const generation = gear?.generation ?? null;
  const materials = (recipe.ingredients ?? []).map((ing) => `${itemName(ing.item)} ×${ing.count ?? 1}`).join('、');
  put(`jobs/${jobSlug}/craftables/${id}`, {
    name: itemName(recipe.result?.item),
    description: gear?.description ?? '',
    materials: recipe.mastery ? `${materials}（熟練度${recipe.mastery}）` : materials,
    imageUrl: '',
    generation,
    slot: gear?.slot ?? '',
    status: generation === 1 ? 'published' : 'draft', // 第2章以降は、その章が始まるまで見せない
    order: (index + 1) * 10,
  });
  craftCounts[jobSlug] = (craftCounts[jobSlug] ?? 0) + 1;
});
source('jobs/*/craftables/*', recipeDir, `レシピ ${recipes.length}件（${JSON.stringify(craftCounts)}）。説明は equipment/・accessories/ の description、名前は ja_jp.json`);

// ---------- 階層・ボス ----------

const floorFiles = (await readdir(join(dataDir, 'floors'))).filter((f) => /^floor\d+\.json$/.test(f));
const lootDir = join(res, 'data/amemaru/loot_tables');

async function lootItems(tableId) {
  const path = join(lootDir, `${local(tableId)}.json`);
  try {
    const table = await readJson(path);
    return (table.pools ?? []).flatMap((p) => (p.entries ?? []).map((e) => e.name)).filter((n) => n && n !== 'minecraft:empty');
  } catch {
    problems.push(`宝箱の中身の表が見つかりません：${tableId}`);
    return [];
  }
}

const unique = (list) => [...new Set(list)];

for (const file of floorFiles) {
  const path = join(dataDir, 'floors', file);
  const floor = await readJson(path);
  const n = floor.floor;
  const [min, max] = floor.recommended_level ?? [];

  put(`floors/${n}`, { number: n, announced: false, plannedDate: null, releaseAt: null, displayName: '' }, { availableDay: n });

  const monsters = unique([
    ...(floor.spawns ?? []).map((s) => entityName(s.enemy)),
    ...(floor.guardians ?? []).map((g) => entityName(g.variant ?? g.enemy)),
  ]);
  const lootIds = unique((floor.chests ?? []).map((c) => c.loot));
  const items = unique([
    ...(await Promise.all(lootIds.map(lootItems))).flat().map(itemName),
    ...(floor.extra_drops ?? []).map((d) => itemName(d.item)),
  ]);

  const bossId = floor.boss_room?.boss ? local(floor.boss_room.boss) : null;
  put(
    `floorDetails/${n}`,
    {
      announced: false,
      releaseAt: null,
      name: floor.name,
      imageUrl: '',
      features: '',
      monsters,
      recommendedLevel: typeof min === 'number' ? { min, max: max ?? min } : null,
      items,
      chapter: floor.chapter ?? null,
      chapterTitle: (floor.chapter_title ?? '').replace(/\u3000/g, ' '),
      bossIds: bossId ? [bossId] : [],
      gimmickIds: [],
    },
    { availableDay: n },
  );
  source(`floors/${n}・floorDetails/${n}`, path, 'name, chapter, chapter_title, recommended_level, spawns, guardians, chests→loot_tables, extra_drops, boss_room');

  if (!bossId) {
    problems.push(`${n}階：boss_room がないため、ボスは入れていません（最終決戦は初期データに入れない決まり）`);
    continue;
  }

  const enemyPath = join(dataDir, 'enemies', `${bossId}.json`);
  const enemy = await readJson(enemyPath);
  const skillKeys = Object.keys(enemy.skills ?? {});
  const casts = Object.entries(lang).filter(([key]) => key.startsWith(`cast.amemaru.${bossId}.`));
  const split = (text) => {
    const m = /^(.+?)[（(](.+)[）)]$/.exec(text);
    if (m) return { name: m[1].trim(), description: m[2].trim() };
    const d = text.split(/\s*―\s*/);
    return { name: d[0].trim(), description: d.slice(1).join(' ― ').trim() };
  };
  const attackPatterns = casts.filter(([key]) => skillKeys.includes(key.split('.').pop())).map(([, text]) => split(text));
  // 技の一覧にない合図のうち、もう使われていない「みんなで受ける一撃」と、状態の合図（よろめいた など）は載せない
  const specialSkills = casts
    .filter(([key]) => !skillKeys.includes(key.split('.').pop()) && isListedSpecialCast(key.split('.').pop(), enemy))
    .map(([, text]) => split(text));
  const tips = Object.entries(lang)
    .filter(([key]) => key.startsWith(`boss.amemaru.${bossId}.tip.`))
    .map(([, text]) => `- ${text}`)
    .join('\n');
  const room = floor.boss_room ?? {};
  // 19階の四門の番人は、4人で1人ぶんと数える（MOD の GateCore）
  const hpInfo = bossHpInfo({
    baseHp: enemy.stats?.hp,
    perExtra: room.hp_per_extra_player,
    minPlayers: room.hp_min_players ?? 1,
    groupSize: bossId === 'gate_core' ? 4 : 1,
    multiplier: bossHpMultiplier,
    examplePlayers: room.max_players ?? null,
  });

  put(
    `bosses/${bossId}`,
    {
      floorNumber: n,
      announced: false,
      releaseAt: null,
      name: enemy.name ?? entityName(bossId),
      imageUrl: '',
      hp: hpInfo.hp,
      hpNote: hpInfo.note,
      basicInfo: typeof enemy.level === 'number' ? `レベル ${enemy.level}` : '',
      attackPatterns,
      specialSkills,
      tips,
      recommendedParty: '',
      gimmickIds: [],
    },
    { availableDay: n },
  );
  source(`bosses/${bossId}`, enemyPath, 'name, level, stats.hp（× 階の boss_room の hp_min_players・hp_per_extra_player の人数の補正 × ServerConfig の enemyHpMultiplier・bossHpMultiplier の初期値）、攻撃名は ja_jp.json の cast.*（みんなで受ける一撃はレイドのボスだけ・状態の合図は除く）、攻略のヒントは boss.*.tip.*');
}

// 奥義の名前は、奥義の公開日時まで出さない。先に公開する文章（職業のゲージの説明など）では「奥義」と書く
for (const [path, doc] of Object.entries(docs)) {
  if (doc.status !== 'published') continue;
  const changed = [];
  for (const [key, value] of Object.entries(doc)) {
    const replaced = replaceNames(value, ultimateNames);
    if (JSON.stringify(replaced) === JSON.stringify(value)) continue;
    doc[key] = replaced;
    changed.push(key);
  }
  if (changed.length > 0) problems.push(`${path}：公開する文章（${changed.join('・')}）に奥義の名前があったので、「奥義」に置き換えました`);
}

// ---------- 書き出し ----------

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'data.json'), JSON.stringify(docs, null, 2));

const entries = Object.entries(docs);
const kinds = [
  ['職業', ([p]) => /^jobs\/[^/]+$/.test(p)],
  ['スキル', ([p]) => p.includes('/skills/')],
  ['生産アイテム', ([p]) => p.includes('/craftables/')],
  ['階（floors）', ([p]) => p.startsWith('floors/')],
  ['階の詳細', ([p]) => p.startsWith('floorDetails/')],
  ['ボス', ([p]) => p.startsWith('bosses/')],
];
const row = ([label, match]) => {
  const list = entries.filter(match);
  const published = list.filter(([, d]) => d.status === 'published').length;
  const draft = list.filter(([, d]) => d.status === 'draft').length;
  const scheduled = list.filter(([, d]) => d.status === 'scheduled').length;
  const hidden = list.filter(([, d]) => d.announced === false).length;
  return `| ${label} | ${list.length} | ${published} | ${scheduled} | ${draft} | ${hidden} |`;
};
const report = [
  '# 本番用の初期データ（MOD から作ったもの）の報告',
  '',
  `- 作成日時：${new Date().toISOString()}`,
  `- MOD：${modRoot}`,
  '',
  '## 件数',
  '',
  '| 種類 | 件数 | 公開 | 公開の予約 | 下書き | 未解放（announced = false） |',
  '| --- | --- | --- | --- | --- | --- |',
  ...kinds.map(row),
  '',
  '## どのファイルから取ったか',
  '',
  '| データ | ファイル | 使った項目 |',
  '| --- | --- | --- |',
  ...sources.map((s) => `| ${s.collection} | ${s.file} | ${s.fields} |`),
  '',
  '## 確認してほしいこと',
  '',
  ...(problems.length ? problems.map((p) => `- ${p}`) : ['- なし']),
  '',
  '## 名前が見つからなかったID（ja_jp.json に名前がない）',
  '',
  ...(unknownNames.size ? [...unknownNames].sort().map((id) => `- ${id}`) : ['- なし']),
  '',
];
await writeFile(join(outDir, 'report.md'), report.join('\n'));
console.log(`${Object.keys(docs).length} 件のデータと報告を ${relative(process.cwd(), outDir)} に書き出しました。`);
