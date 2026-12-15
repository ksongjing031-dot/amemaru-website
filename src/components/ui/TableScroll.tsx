import type { ReactNode } from 'react';
import common from './common.module.css';

/**
 * 横にスクロールする表の枠。
 * スマホでは表が横にはみ出すので、キーボードでも枠に移動して左右に動かせるようにする（読み上げ用の名前も付ける）。
 */
export function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={common.tableWrap} tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  );
}
