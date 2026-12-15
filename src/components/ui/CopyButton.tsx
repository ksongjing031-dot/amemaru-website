import { useState } from 'react';

/** 文字をクリップボードにコピーするボタン */
export function CopyButton({ text, label = 'コピー' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // クリップボードが使えない環境では、選択してコピーしてもらう
      window.prompt('この文字をコピーしてください', text);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button type="button" className="button" onClick={copy} aria-live="polite">
      {copied ? 'コピーしました' : label}
    </button>
  );
}
