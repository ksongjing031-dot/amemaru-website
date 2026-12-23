/**
 * Firestore のセキュリティルールのテスト（Firebase Emulator の中で動かす）
 *   npm run emulators:test
 */
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, Timestamp, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

let env: RulesTestEnvironment;

const ADMIN = 'admin-uid';
const PLAYER = 'player-uid';

const past = () => Timestamp.fromMillis(Date.now() - 60 * 60 * 1000);
const future = () => Timestamp.fromMillis(Date.now() + 60 * 60 * 1000);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-amemaru',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed({ [`admins/${ADMIN}`]: { role: 'admin' } });
});

/** ルールを通さずにデータを入れる */
async function seed(docs: Record<string, Record<string, unknown>>) {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const [path, data] of Object.entries(docs)) {
      await setDoc(doc(db, path), data);
    }
  });
}

const guest = () => env.unauthenticatedContext().firestore();
const player = () => env.authenticatedContext(PLAYER).firestore();
const admin = () => env.authenticatedContext(ADMIN).firestore();

describe('未解放の階層・ボス・ギミックは、通信上も読めない', () => {
  beforeEach(async () => {
    await seed({
      // 未解放（未告知）
      'floors/5': { number: 5, announced: false, releaseAt: null, displayName: '???' },
      'floorDetails/5': { announced: false, releaseAt: null, name: '秘密の階' },
      'bosses/boss5': { floorNumber: 5, announced: false, releaseAt: null, name: '秘密のボス' },
      'gimmicks/gimmick5': { floorNumber: 5, announced: false, releaseAt: null, solution: '正解' },
      // 解放予定（告知済み・公開日時は未来）
      'floors/2': { number: 2, announced: true, releaseAt: future(), displayName: '???' },
      'floorDetails/2': { announced: true, releaseAt: future(), name: '予定の階' },
      'bosses/boss2': { floorNumber: 2, announced: true, releaseAt: future(), name: '予定のボス' },
      'gimmicks/gimmick2': { floorNumber: 2, announced: true, releaseAt: future(), solution: '正解' },
      // 解放済み
      'floors/1': { number: 1, announced: true, releaseAt: past(), displayName: '1階' },
      'floorDetails/1': { announced: true, releaseAt: past(), name: '解放済みの階' },
      'bosses/boss1': { floorNumber: 1, announced: true, releaseAt: past(), name: '解放済みのボス' },
      'gimmicks/gimmick1': { floorNumber: 1, announced: true, releaseAt: past(), solution: '正解' },
    });
  });

  it('未告知の階は、番号の情報も読めない', async () => {
    await assertFails(getDoc(doc(guest(), 'floors/5')));
    await assertFails(getDoc(doc(player(), 'floors/5')));
  });

  it('未告知の階の詳細・ボス・ギミックは読めない', async () => {
    await assertFails(getDoc(doc(guest(), 'floorDetails/5')));
    await assertFails(getDoc(doc(guest(), 'bosses/boss5')));
    await assertFails(getDoc(doc(guest(), 'gimmicks/gimmick5')));
  });

  it('解放予定の階は、番号の情報だけ読めて、詳細・ボス・ギミックは読めない', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'floors/2')));
    await assertFails(getDoc(doc(guest(), 'floorDetails/2')));
    await assertFails(getDoc(doc(guest(), 'bosses/boss2')));
    await assertFails(getDoc(doc(guest(), 'gimmicks/gimmick2')));
  });

  it('解放済みの階は、詳細・ボス・ギミックまで読める', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'floors/1')));
    await assertSucceeds(getDoc(doc(guest(), 'floorDetails/1')));
    await assertSucceeds(getDoc(doc(guest(), 'bosses/boss1')));
    await assertSucceeds(getDoc(doc(guest(), 'gimmicks/gimmick1')));
  });

  it('階の一覧は「告知済み」で絞り込んだときだけ読める', async () => {
    await assertSucceeds(getDocs(query(collection(guest(), 'floors'), where('announced', '==', true))));
    await assertFails(getDocs(collection(guest(), 'floors')));
  });

  it('詳細の一覧は、解放済みに絞り込まないと読めない', async () => {
    await assertFails(getDocs(collection(guest(), 'floorDetails')));
    await assertFails(getDocs(query(collection(guest(), 'bosses'), where('floorNumber', '==', 5))));
  });

  it('管理者は未解放のデータも読める', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'floorDetails/5')));
    await assertSucceeds(getDoc(doc(admin(), 'gimmicks/gimmick5')));
  });
});

describe('お知らせ', () => {
  beforeEach(async () => {
    await seed({
      'news/published': { title: '公開', status: 'published', publishAt: past() },
      'news/draft': { title: '下書き', status: 'draft', publishAt: past() },
      'news/scheduled': { title: '予約', status: 'published', publishAt: future() },
    });
  });

  it('公開済みで公開日時を過ぎたものだけ読める', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'news/published')));
    await assertFails(getDoc(doc(guest(), 'news/draft')));
    await assertFails(getDoc(doc(guest(), 'news/scheduled')));
  });

  it('一覧は、公開済み・公開日時で絞り込んだときだけ読める', async () => {
    const now = Timestamp.fromMillis(Date.now() - 60 * 1000);
    await assertSucceeds(
      getDocs(
        query(collection(guest(), 'news'), where('status', '==', 'published'), where('publishAt', '<=', now)),
      ),
    );
    await assertFails(getDocs(collection(guest(), 'news')));
    await assertFails(getDocs(query(collection(guest(), 'news'), where('status', '==', 'published'))));
  });
});

describe('公開を予約したスキル（奥義など）', () => {
  beforeEach(async () => {
    await seed({
      'jobs/knight/skills/normal': { name: 'ふつうのスキル', status: 'published' },
      'jobs/knight/skills/due': { name: '公開日時を過ぎた奥義', status: 'scheduled', publishAt: past(), ultimate: true },
      'jobs/knight/skills/waiting': { name: '公開日時がまだの奥義', status: 'scheduled', publishAt: future(), ultimate: true },
      'jobs/knight/skills/noTime': { name: '公開日時のない予約', status: 'scheduled', ultimate: true },
      'jobs/knight/skills/draft': { name: '下書きの奥義', status: 'draft', publishAt: past(), ultimate: true },
    });
  });

  it('公開日時を過ぎるまでは、1件ずつでも読めない', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'jobs/knight/skills/due')));
    await assertFails(getDoc(doc(guest(), 'jobs/knight/skills/waiting')));
    await assertFails(getDoc(doc(player(), 'jobs/knight/skills/waiting')));
    await assertFails(getDoc(doc(guest(), 'jobs/knight/skills/noTime')));
  });

  it('下書きは、公開日時が過去でも読めない', async () => {
    await assertFails(getDoc(doc(guest(), 'jobs/knight/skills/draft')));
  });

  it('一覧は、予約・公開日時で絞り込んだときだけ読め、まだのものは入らない', async () => {
    const now = Timestamp.fromMillis(Date.now() - 60 * 1000);
    const snapshot = await assertSucceeds(
      getDocs(
        query(
          collection(guest(), 'jobs/knight/skills'),
          where('status', '==', 'scheduled'),
          where('publishAt', '<=', now),
        ),
      ),
    );
    expect(snapshot.docs.map((d) => d.id)).toEqual(['due']);
    // 公開日時で絞り込まないと、まだのものが混ざりうるので断られる
    await assertFails(getDocs(query(collection(guest(), 'jobs/knight/skills'), where('status', '==', 'scheduled'))));
    // 未来の日時で絞り込んでも断られる
    await assertFails(
      getDocs(
        query(
          collection(guest(), 'jobs/knight/skills'),
          where('status', '==', 'scheduled'),
          where('publishAt', '<=', future()),
        ),
      ),
    );
  });

  it('公開済みのスキルの一覧は、これまでどおり読める（予約のものは入らない）', async () => {
    const snapshot = await assertSucceeds(
      getDocs(query(collection(guest(), 'jobs/knight/skills'), where('status', '==', 'published'))),
    );
    expect(snapshot.docs.map((d) => d.id)).toEqual(['normal']);
  });

  it('管理者は、予約中のものも読める', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'jobs/knight/skills/waiting')));
    await assertSucceeds(getDocs(collection(admin(), 'jobs/knight/skills')));
  });
});

describe('書き込みは管理者だけ', () => {
  const targets = [
    'news/n1',
    'ruleSections/r1',
    'systems/party',
    'faqs/f1',
    'modpackVersions/v1',
    'modVersions/m1',
    'jobs/knight',
    'jobs/knight/skills/s1',
    'jobs/weaponsmith/craftables/c1',
    'siteContent/home',
    'siteContentDrafts/home',
    'floors/1',
    'floorDetails/1',
    'bosses/b1',
    'gimmicks/g1',
  ];

  it.each(targets)('%s：一般の人は書き込めない', async (path) => {
    await assertFails(setDoc(doc(guest(), path), { status: 'published' }));
    await assertFails(setDoc(doc(player(), path), { status: 'published' }));
  });

  it.each(targets)('%s：管理者は書き込める', async (path) => {
    await assertSucceeds(setDoc(doc(admin(), path), { status: 'draft' }));
  });
});

describe('公開・非公開', () => {
  beforeEach(async () => {
    await seed({
      'jobs/knight': { nameJa: 'ナイト', status: 'published' },
      'jobs/knight-upper': { nameJa: '上位職', status: 'draft' },
      'jobs/knight/skills/s1': { name: 'スキル', status: 'published' },
      'jobs/knight/skills/s2': { name: '上位職のスキル', status: 'draft' },
      'siteContent/home': { catchCopy: '公開版' },
      'siteContentDrafts/home': { catchCopy: '下書き' },
    });
  });

  it('下書きは読めない', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'jobs/knight')));
    await assertFails(getDoc(doc(guest(), 'jobs/knight-upper')));
    await assertSucceeds(getDoc(doc(guest(), 'jobs/knight/skills/s1')));
    await assertFails(getDoc(doc(guest(), 'jobs/knight/skills/s2')));
  });

  it('一覧は公開済みで絞り込んだときだけ読める', async () => {
    await assertSucceeds(getDocs(query(collection(guest(), 'jobs'), where('status', '==', 'published'))));
    await assertFails(getDocs(collection(guest(), 'jobs')));
  });

  it('MOD本体（amemaru）の jar：公開済みだけ読め、一覧は公開済みで絞り込んだときだけ読める', async () => {
    await seed({
      'modVersions/latest': { version: '0.3.1', status: 'published', isLatest: true },
      'modVersions/next': { version: '0.4.0', status: 'draft', isLatest: false },
    });
    await assertSucceeds(getDoc(doc(guest(), 'modVersions/latest')));
    await assertFails(getDoc(doc(guest(), 'modVersions/next')));
    await assertSucceeds(getDocs(query(collection(guest(), 'modVersions'), where('status', '==', 'published'))));
    await assertFails(getDocs(collection(guest(), 'modVersions')));
    await assertSucceeds(getDoc(doc(admin(), 'modVersions/next')));
  });

  it('siteContent は全員が読め、siteContentDrafts は管理者だけ', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'siteContent/home')));
    await assertFails(getDoc(doc(guest(), 'siteContentDrafts/home')));
    await assertFails(getDoc(doc(player(), 'siteContentDrafts/home')));
    await assertSucceeds(getDoc(doc(admin(), 'siteContentDrafts/home')));
  });
});

describe('管理者の登録', () => {
  it('本人は自分の登録を読めるが、他人の登録は読めない', async () => {
    await assertSucceeds(getDoc(doc(admin(), `admins/${ADMIN}`)));
    await assertFails(getDoc(doc(player(), `admins/${ADMIN}`)));
    await assertFails(getDoc(doc(guest(), `admins/${ADMIN}`)));
  });

  it('誰も admins に書き込めない（管理者自身も）', async () => {
    await assertFails(setDoc(doc(player(), `admins/${PLAYER}`), { role: 'admin' }));
    await assertFails(setDoc(doc(admin(), `admins/${PLAYER}`), { role: 'admin' }));
  });
});

describe('問い合わせ', () => {
  beforeEach(async () => {
    await seed({ 'inquiries/AML-20261224-ABCDEF': { category: 'bug', content: '内容', status: 'new' } });
  });

  it('一般の人は読めない（ログインしていても）', async () => {
    await assertFails(getDoc(doc(guest(), 'inquiries/AML-20261224-ABCDEF')));
    await assertFails(getDoc(doc(player(), 'inquiries/AML-20261224-ABCDEF')));
    await assertFails(getDocs(collection(guest(), 'inquiries')));
  });

  it('管理者は読める', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'inquiries/AML-20261224-ABCDEF')));
  });
});

describe('ルールに書いていない場所', () => {
  it('誰も読み書きできない', async () => {
    await assertFails(getDoc(doc(guest(), 'unknown/x')));
    await assertFails(setDoc(doc(admin(), 'unknown/x'), { a: 1 }));
  });
});
