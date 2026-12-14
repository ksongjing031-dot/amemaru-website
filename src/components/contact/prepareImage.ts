import { ATTACHMENT_TYPES, LIMITS } from '../../data/inquiry';

/** 送る準備ができた画像（プレビュー用のURL付き） */
export interface PreparedImage {
  key: string;
  file: Blob;
  name: string;
  previewUrl: string;
  /** 大きすぎたので縮小した */
  resized: boolean;
}

export type PrepareResult = { ok: true; image: PreparedImage } | { ok: false; error: string };

let counter = 0;

function prepared(file: Blob, name: string, resized: boolean): PrepareResult {
  counter += 1;
  return { ok: true, image: { key: `${Date.now()}-${counter}`, file, name, previewUrl: URL.createObjectURL(file), resized } };
}

/** 画像を縦横 maxSide 以内に縮めて JPEG にする（できなければ null） */
async function shrink(file: File, maxSide: number, quality: number): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  } catch {
    return null;
  }
}

/**
 * 選ばれたファイルを確かめる。
 * PNG・JPEG・WebP・GIF だけ受け付ける。5MB を超える画像は、縮小して JPEG にしてから送る。
 */
export async function prepareImage(file: File): Promise<PrepareResult> {
  if (!(ATTACHMENT_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, error: `「${file.name}」は送れません。PNG・JPEG・WebP・GIF の画像を選んでください。` };
  }
  if (file.size <= LIMITS.attachmentBytes) return prepared(file, file.name, false);

  for (const [maxSide, quality] of [
    [2560, 0.85],
    [1920, 0.8],
    [1280, 0.75],
  ] as const) {
    const blob = await shrink(file, maxSide, quality);
    if (blob && blob.size <= LIMITS.attachmentBytes) return prepared(blob, file.name, true);
  }
  return { ok: false, error: `「${file.name}」は大きすぎて送れません。5MB以下の画像を選んでください。` };
}

export function releaseImage(image: PreparedImage) {
  URL.revokeObjectURL(image.previewUrl);
}
