// OCR 用到的纯函数，方便测试（浏览器部分在 lib/ocr.ts）。

/** OCR 出来的文字里有不少汉字：说明是中文订单，不是英国小票里偶尔认错的一两个字 */
export function looksChinese(text: string): boolean {
  const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return han >= 10 && han >= latin * 0.15;
}

/**
 * OCR 前把图缩到多大（只缩小不放大）。
 * 一般的照片和截图缩到长边 2000px；很长的滚动截图如果也这样缩，字会小到读不出来，
 * 所以改成保证宽度有 900px，再用总像素封顶（iPhone 的 canvas 最多约 1600 万像素）。
 */
export function ocrScale(width: number, height: number): number {
  const byLongSide = 2000 / Math.max(width, height);
  const byWidth = 900 / width;
  const byArea = Math.sqrt(16_000_000 / (width * height));
  return Math.min(1, byArea, Math.max(byLongSide, byWidth));
}

/** 同一张图读了两遍：去掉空行后拼在一起，标清楚是两遍，免得 AI 当成买了两份 */
export function joinReadings(main: string, other: string): string {
  const tidy = (t: string) => t.replace(/\n\s*\n+/g, "\n").trim();
  return `【第 1 遍】\n${tidy(main)}\n【第 2 遍】\n${tidy(other)}`;
}
