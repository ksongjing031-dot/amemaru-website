import { describe, expect, it } from 'vitest';
import { jarFileName, pickLatest } from './api';

describe('pickLatest（最新版のえらび方）', () => {
  it('「最新版にする」がオンのものを選ぶ', () => {
    const list = [
      { id: 'new', isLatest: false },
      { id: 'chosen', isLatest: true },
    ];
    expect(pickLatest(list)?.id).toBe('chosen');
  });

  it('オンのものがなければ、いちばん新しいもの（先頭）', () => {
    expect(pickLatest([{ id: 'a', isLatest: false }, { id: 'b', isLatest: false }])?.id).toBe('a');
    expect(pickLatest([])).toBeNull();
  });
});

describe('jarFileName（ダウンロードした jar の名前）', () => {
  it('URL の最後から jar の名前を取り出す', () => {
    expect(
      jarFileName('https://github.com/ksongjing031-dot/amemaru-lost-connection/releases/download/v0.3.1/amemaru-1.20.1-0.3.1.jar'),
    ).toBe('amemaru-1.20.1-0.3.1.jar');
    expect(jarFileName('https://github.com/a/b/releases/latest/download/amemaru%201.jar?x=1')).toBe('amemaru 1.jar');
  });

  it('jar でなければ null', () => {
    expect(jarFileName('https://github.com/a/b/releases/download/v1/pack.zip')).toBeNull();
    expect(jarFileName('')).toBeNull();
  });
});
