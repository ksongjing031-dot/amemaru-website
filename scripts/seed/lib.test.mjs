import { describe, expect, it } from 'vitest';
import { bossHpInfo, changedFields, dateOfDay, isListedSpecialCast, matchesOnly, replaceNames, resolveSeedValue, sameValue } from './lib.mjs';

const SCHEDULE = { day1Date: '2026-12-24', floorReleaseTime: '18:00' };

describe('dateOfDay', () => {
  it('10日目の18時は 2027-01-02 18:00（日本時間）', () => {
    expect(dateOfDay('2026-12-24', 10, '18:00').toISOString()).toBe('2027-01-02T09:00:00.000Z');
  });
});

describe('resolveSeedValue', () => {
  it('$day は日程設定から、その日の階層の解放時刻にする', async () => {
    const value = await resolveSeedValue({ status: 'scheduled', publishAt: { $day: 10 } }, async () => SCHEDULE);
    expect(value).toEqual({ status: 'scheduled', publishAt: new Date('2027-01-02T18:00:00+09:00') });
  });

  it('解放時刻がなければ 18:00', async () => {
    const value = await resolveSeedValue({ $day: 2 }, async () => ({ day1Date: '2026-12-24' }));
    expect(value).toEqual(new Date('2026-12-25T18:00:00+09:00'));
  });

  it('1日目の日付がないと、まちがった日時を入れないよう止める', async () => {
    await expect(resolveSeedValue({ $day: 10 }, async () => ({ day1Date: null }))).rejects.toThrow(/1日目の日付/);
  });

  it('$date はその日時。入れ子や配列の中も直す', async () => {
    const value = await resolveSeedValue({ list: [{ at: { $date: '2026-12-24T18:00:00+09:00' } }] }, async () => SCHEDULE);
    expect(value).toEqual({ list: [{ at: new Date('2026-12-24T18:00:00+09:00') }] });
  });

  it('日程設定は、$day があるときだけ読む', async () => {
    let calls = 0;
    await resolveSeedValue({ a: 1, b: { c: 'x' } }, async () => {
      calls += 1;
      return SCHEDULE;
    });
    expect(calls).toBe(0);
  });
});

describe('matchesOnly', () => {
  it('「/」で終わるものは、その下すべて', () => {
    expect(matchesOnly('jobs/archer/skills/a', ['jobs/'])).toBe(true);
    expect(matchesOnly('floors/1', ['jobs/'])).toBe(false);
  });

  it('「/」で終わらないものは、そのデータだけ（似た名前や下のデータは入らない）', () => {
    expect(matchesOnly('jobs/archer', ['jobs/archer'])).toBe(true);
    expect(matchesOnly('jobs/archer-upper', ['jobs/archer'])).toBe(false);
    expect(matchesOnly('jobs/archer/skills/a', ['jobs/archer'])).toBe(false);
  });

  it('空ならすべて', () => {
    expect(matchesOnly('anything', [])).toBe(true);
  });
});

describe('changedFields', () => {
  const timestamp = (date) => ({ toMillis: () => date.getTime() });
  const at = new Date('2027-01-02T18:00:00+09:00');

  it('指定した項目のうち、値が違うものだけ', () => {
    const existing = { status: 'draft', name: '管理画面で直した名前', publishAt: null };
    const incoming = { status: 'scheduled', name: '元の名前', publishAt: at, ultimate: true };
    expect(changedFields(existing, incoming, ['ultimate', 'status', 'publishAt'])).toEqual(['ultimate', 'status', 'publishAt']);
  });

  it('同じ値は書き換えない（Firestore の Timestamp と Date も比べる。キーの順番は気にしない）', () => {
    const existing = { status: 'scheduled', publishAt: timestamp(at), gauge: { description: 'b', name: 'a' } };
    const incoming = { status: 'scheduled', publishAt: at, gauge: { name: 'a', description: 'b' } };
    expect(changedFields(existing, incoming, ['status', 'publishAt', 'gauge'])).toEqual([]);
  });

  it('初期データにない項目は書き換えない', () => {
    expect(changedFields({ gauge: { name: 'a' } }, { status: 'published' }, ['gauge'])).toEqual([]);
  });

  it('sameValue：ない値と null は同じ', () => {
    expect(sameValue(undefined, null)).toBe(true);
  });
});

describe('replaceNames', () => {
  it('文章の中の名前を「奥義」にする（長い名前から先に）', () => {
    expect(replaceNames({ name: 'ゲージ', description: '技1・秘密の大技で使う。' }, ['秘密の大技'])).toEqual({
      name: 'ゲージ',
      description: '技1・奥義で使う。',
    });
    expect(replaceNames('星の雨と星', ['星の', '星の雨'])).toBe('奥義と星');
  });

  it('1文字の名前は使わない', () => {
    expect(replaceNames('技と技', ['技'])).toBe('技と技');
  });
});

describe('bossHpInfo', () => {
  it('1階のボス：ひとりでも2人ぶん・3人目から1人ごとに増える・倍率1.15', () => {
    const info = bossHpInfo({ baseHp: 24000, perExtra: 0.6, minPlayers: 2, multiplier: 1.15, examplePlayers: 8 });
    expect(info.hp).toBe(44160);
    expect(info.note).toBe('1〜2人のときの値（ひとりでも2人ぶん）。3人目からは1人増えるごとに 16,560 ずつ増えます（8人なら 143,520）');
  });

  it('レイドのボス：6人より少なくても6人ぶん', () => {
    const info = bossHpInfo({ baseHp: 520000, perExtra: 0.5, minPlayers: 6, multiplier: 1.15, examplePlayers: 18 });
    expect(info.hp).toBe(2093000);
    expect(info.note).toBe('1〜6人のときの値（ひとりでも6人ぶん）。7人目からは1人増えるごとに 299,000 ずつ増えます（18人なら 5,681,000）');
  });

  it('4人で1人ぶんと数えるボス', () => {
    const info = bossHpInfo({ baseHp: 100000, perExtra: 0.45, minPlayers: 2, groupSize: 4, multiplier: 1.15, examplePlayers: 30 });
    expect(info.hp).toBe(166750);
    expect(info.note).toBe('1〜8人のときの値（ひとりでも8人ぶん）。9人目からは4人増えるごとに 51,750 ずつ増えます（30人なら 477,250）');
  });

  it('人数の補正がない・HPがないとき', () => {
    expect(bossHpInfo({ baseHp: 1000, perExtra: undefined, multiplier: 1.15 })).toEqual({ hp: 1150, note: '' });
    expect(bossHpInfo({ baseHp: undefined, perExtra: 0.6 })).toEqual({ hp: null, note: '' });
  });
});

describe('isListedSpecialCast', () => {
  it('みんなで受ける一撃は、レイドのボスだけ載せる', () => {
    expect(isListedSpecialCast('share', {})).toBe(false);
    expect(isListedSpecialCast('share', { raid: true })).toBe(true);
  });

  it('よろめいた・無防備になった などの状態は載せない', () => {
    for (const key of ['stagger', 'staggered', 'open', 'kneel', 'falter', 'broken']) expect(isListedSpecialCast(key, { raid: true })).toBe(false);
    expect(isListedSpecialCast('nova_in', {})).toBe(true);
    expect(isListedSpecialCast('roar', {})).toBe(true);
  });
});
