import { describe, expect, it } from 'vitest';
import {
  attachmentNames,
  buildInquiryPayload,
  countChars,
  EMPTY_FORM,
  generateInquiryId,
  ID_ALPHABET,
  INQUIRY_ID_PATTERN,
  jstYmd,
  parseJstDateTime,
  validateInquiryForm,
  type InquiryForm,
} from './inquiry';

const valid: InquiryForm = {
  ...EMPTY_FORM,
  category: 'question',
  playerName: 'Steve_01',
  body: '倉庫のページの増やし方を教えてください。',
  agreed: true,
};

describe('問い合わせ番号', () => {
  it('AML-YYYYMMDD-XXXXXX の形で、日付は日本時間', () => {
    // 2026-12-24 00:30 JST = 2026-12-23 15:30 UTC
    const id = generateInquiryId(new Date('2026-12-23T15:30:00Z'));
    expect(id).toMatch(INQUIRY_ID_PATTERN);
    expect(id.startsWith('AML-20261224-')).toBe(true);
  });

  it('紛らわしい文字（0・O・1・I・L）を使わない', () => {
    expect(ID_ALPHABET).not.toMatch(/[01ILO]/);
    for (let i = 0; i < 200; i++) {
      expect(generateInquiryId().slice(-6)).not.toMatch(/[01ILO]/);
    }
  });

  it('文字の出やすさに偏りが出ないよう、範囲外の乱数は捨てる', () => {
    // 248 以上は捨て、0 は 2、30 は Z になる
    const bytes = [255, 248, 0, 30, 31, 62, 1, 2, 250, 3, 4, 5];
    const id = generateInquiryId(new Date('2026-12-24T03:00:00Z'), () => new Uint8Array(bytes));
    expect(id).toBe('AML-20261224-2Z2234');
  });

  it('日本時間の日付', () => {
    expect(jstYmd(new Date('2026-12-31T15:00:00Z'))).toBe('20270101');
  });
});

describe('入力の検証', () => {
  it('正しい入力なら問題なし', () => {
    expect(validateInquiryForm(valid)).toEqual({});
  });

  it('必須項目が空ならエラー', () => {
    const errors = validateInquiryForm(EMPTY_FORM);
    expect(Object.keys(errors).sort()).toEqual(['agreed', 'body', 'category', 'playerName']);
  });

  it('プレイヤー名は英数字とアンダースコア、3〜16文字', () => {
    expect(validateInquiryForm({ ...valid, playerName: 'ab' }).playerName).toBeDefined();
    expect(validateInquiryForm({ ...valid, playerName: 'a'.repeat(17) }).playerName).toBeDefined();
    expect(validateInquiryForm({ ...valid, playerName: 'あいう' }).playerName).toBeDefined();
    expect(validateInquiryForm({ ...valid, playerName: 'abc' }).playerName).toBeUndefined();
    expect(validateInquiryForm({ ...valid, playerName: ' Alex_99 ' }).playerName).toBeUndefined();
  });

  it('内容は10〜3000文字（前後の空白は数えない）', () => {
    expect(validateInquiryForm({ ...valid, body: '短い' }).body).toContain('10文字以上');
    expect(validateInquiryForm({ ...valid, body: `   ${'あ'.repeat(9)}   ` }).body).toBeDefined();
    expect(validateInquiryForm({ ...valid, body: 'あ'.repeat(10) }).body).toBeUndefined();
    expect(validateInquiryForm({ ...valid, body: 'あ'.repeat(3000) }).body).toBeUndefined();
    expect(validateInquiryForm({ ...valid, body: 'あ'.repeat(3001) }).body).toContain('3000文字まで');
  });

  it('絵文字は2文字と数える（Security Rules と同じ数え方）', () => {
    expect(countChars('😀😀')).toBe(4);
    expect(validateInquiryForm({ ...valid, body: '😀'.repeat(1500) }).body).toBeUndefined();
    expect(validateInquiryForm({ ...valid, body: '😀'.repeat(1501) }).body).toBeDefined();
    expect(validateInquiryForm({ ...valid, body: '😀'.repeat(5) }).body).toBeUndefined();
  });

  it('違反報告では、対象のプレイヤー名が必須', () => {
    const report = { ...valid, category: 'report' as const };
    expect(validateInquiryForm(report).targetPlayer).toBeDefined();
    expect(validateInquiryForm({ ...report, targetPlayer: 'bad name' }).targetPlayer).toBeDefined();
    expect(validateInquiryForm({ ...report, targetPlayer: 'Griefer_1' })).toEqual({});
  });

  it('返信先は1行', () => {
    expect(validateInquiryForm({ ...valid, replyTo: 'a\nb' }).replyTo).toBeDefined();
  });

  it('発生日時の形', () => {
    expect(parseJstDateTime('2026-12-24T21:30')?.toISOString()).toBe('2026-12-24T12:30:00.000Z');
    expect(parseJstDateTime('2026/12/24 21:30')).toBeNull();
    expect(validateInquiryForm({ ...valid, occurredAt: 'きのう' }).occurredAt).toBeDefined();
  });
});

describe('送る内容', () => {
  it('空の任意項目は送らず、前後の空白を除く', () => {
    const payload = buildInquiryPayload({ ...valid, playerName: ' Steve_01 ', relatedPlayers: '  ' });
    expect(payload).toEqual({
      category: 'question',
      playerName: 'Steve_01',
      body: '倉庫のページの増やし方を教えてください。',
      status: 'new',
      agreedToPrivacy: true,
    });
  });

  it('バグ報告の項目は bug にまとめる', () => {
    const payload = buildInquiryPayload({ ...valid, category: 'bug', bugSteps: '1. 倉庫を開く', bugFrequency: 'always' });
    expect(payload.bug).toEqual({ steps: '1. 倉庫を開く', frequency: 'always' });
    expect(payload.report).toBeUndefined();
  });

  it('ほかのカテゴリーでは、バグ報告・違反報告の項目を送らない', () => {
    const payload = buildInquiryPayload({ ...valid, bugSteps: '残っていた入力', targetPlayer: 'Someone' });
    expect(payload.bug).toBeUndefined();
    expect(payload.report).toBeUndefined();
  });

  it('違反報告は report にまとめる', () => {
    const payload = buildInquiryPayload({ ...valid, category: 'report', targetPlayer: 'Griefer_1', violation: '暴言' });
    expect(payload.report).toEqual({ targetPlayer: 'Griefer_1', violation: '暴言' });
  });

  it('添付ファイルの名前', () => {
    expect(attachmentNames(['image/png', 'image/jpeg', 'image/webp'])).toEqual(['1.png', '2.jpg', '3.webp']);
    expect(buildInquiryPayload(valid, ['1.png']).attachments).toEqual(['1.png']);
  });
});
