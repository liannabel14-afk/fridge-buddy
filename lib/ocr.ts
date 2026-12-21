"use client";

// 在手机浏览器里做 OCR（issue #7）：用 Tesseract.js 把小票照片上的英文读成文字，照片不离开手机。
// 第一次用会从 CDN 下载识别引擎和英文字库（约 5 MB），浏览器会缓存，之后就快了。

import type { Worker } from "tesseract.js";

let workerPromise: Promise<Worker> | null = null;
let onProgress: ((p: number) => void) | null = null;

async function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const { createWorker } = await import("tesseract.js");
    return createWorker("eng", undefined, {
      logger: (m) => {
        if (m.status === "recognizing text") onProgress?.(m.progress);
      },
    });
  })();
  try {
    return await workerPromise;
  } catch (e) {
    workerPromise = null; // 下载失败就允许下次重试
    throw e;
  }
}

/**
 * 预处理：缩到长边 2000px、转成灰度并拉高对比度，热敏纸小票会清楚很多。
 * 浏览器解不了的格式（比如部分 HEIC）就原样交给 Tesseract。
 */
async function prepare(file: Blob): Promise<Blob | HTMLCanvasElement> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "grayscale(1) contrast(1.6)";
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return canvas;
  } catch {
    return file;
  }
}

/** 读出小票上的文字；progress 是 0–1 */
export async function readReceiptText(file: Blob, progress?: (p: number) => void): Promise<string> {
  onProgress = progress ?? null;
  try {
    const [worker, img] = await Promise.all([getWorker(), prepare(file)]);
    const { data } = await worker.recognize(img);
    return data.text;
  } finally {
    onProgress = null;
  }
}
