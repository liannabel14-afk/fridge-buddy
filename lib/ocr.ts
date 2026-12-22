"use client";

// 在手机浏览器里做 OCR（issue #7）：用 Tesseract.js 把小票照片或线上订单截图读成文字，图片不离开手机。
// 第一次用会从 CDN 下载识别引擎和中英文字库（约 7 MB），浏览器会缓存，之后就快了。
//
// 哪种语言排前面很影响结果：英文优先读英国小票最准，但会漏掉一部分中文商品名；中文优先正好相反。
// 所以先用英文优先读一遍，发现图上有不少汉字，再换中文优先重读一遍，
// 两遍的结果都交给 AI 互相对照（单独一遍偶尔会把 x1 认成 x4）。

import type { Worker } from "tesseract.js";
import { joinReadings, looksChinese, ocrScale } from "./ocrText";

const EN_FIRST = "eng+chi_sim";
const ZH_FIRST = "chi_sim+eng";

let workerPromise: Promise<Worker> | null = null;
let onProgress: ((p: number) => void) | null = null;

async function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const { createWorker } = await import("tesseract.js");
    return createWorker(EN_FIRST, undefined, {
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
 * 预处理：缩到合适的大小（见 ocrScale）、转成灰度并拉高对比度，热敏纸小票会清楚很多。
 * 浏览器解不了的格式（比如部分 HEIC）就原样交给 Tesseract。
 */
async function prepare(file: Blob): Promise<Blob | HTMLCanvasElement> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = ocrScale(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high"; // 默认的缩小算法会让小字发毛
    ctx.filter = "grayscale(1) contrast(1.6)";
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return canvas;
  } catch {
    return file;
  }
}

/** 读出小票或订单截图上的文字；progress 是 0–1 */
export async function readReceiptText(file: Blob, progress?: (p: number) => void): Promise<string> {
  try {
    const [worker, img] = await Promise.all([getWorker(), prepare(file)]);
    onProgress = (p) => progress?.(p * 0.5);
    const first = (await worker.recognize(img)).data.text;
    if (!looksChinese(first)) return first;
    onProgress = (p) => progress?.(0.5 + p * 0.5);
    await worker.reinitialize(ZH_FIRST);
    try {
      const second = (await worker.recognize(img)).data.text;
      return joinReadings(second, first);
    } finally {
      await worker.reinitialize(EN_FIRST); // 下一张可能又是英文小票
    }
  } finally {
    onProgress = null;
  }
}
