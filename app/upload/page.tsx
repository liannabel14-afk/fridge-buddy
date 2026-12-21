"use client";

// 上传小票：拍照/选图 + 选择冰箱，识别时显示等待动画（PRD 2.3、DESIGN 7.10）

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Sticker } from "@/components/AnimalArt";
import { AuthGate } from "@/components/AuthGate";
import { Icon } from "@/components/Icon";
import { PageHead } from "@/components/PageHead";
import { useStore } from "@/lib/store";
import { today } from "@/lib/dates";
import type { Animal, ItemDraft } from "@/lib/types";

export default function Page() {
  return (
    <AuthGate>
      <Upload />
    </AuthGate>
  );
}

function Upload() {
  const { fridges, currentFridgeId, meIn, setDraft, items } = useStore();
  const router = useRouter();
  const [fridgeId, setFridgeId] = useState(currentFridgeId);
  const [preview, setPreview] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const target = fridges.find((f) => f.id === fridgeId)!;
  const myAnimal: Animal = meIn(target)?.animal ?? "cat";

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFailed(false);
    setFile(f);
    setPreview(URL.createObjectURL(f));
    e.target.value = ""; // 同一张图再选一次也能触发
  }

  async function start() {
    if (!file || reading) return;
    setFailed(false);
    setReading(true);
    try {
      const form = new FormData();
      form.append("image", await shrinkImage(file));
      form.append("today", today());
      const res = await fetch("/api/receipts", { method: "POST", body: form });
      if (!res.ok) throw new Error(String(res.status));
      const data: { rows: ItemDraft[] } = await res.json();
      setDraft({ key: crypto.randomUUID(), fridgeId, rows: data.rows });
      router.push("/confirm");
    } catch {
      setReading(false);
      setFailed(true);
    }
  }

  if (reading) return <Reading animal={myAnimal} />;

  return (
    <main className="app">
      <PageHead title="上传小票" />

      <section className="card paper dashed">
        <span className="tape yellow tl" aria-hidden="true" />
        <div className="drop">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="选好的小票照片" className="preview" />
          ) : (
            <>
              <div className="tile" aria-hidden="true">
                <Icon name="receipt" />
              </div>
              <h2 className="h-card">拍下整张小票</h2>
              <p className="body-text">把小票摊平，四个角都拍进去，字清楚就行。照片认完就丢掉，不会保存。</p>
            </>
          )}
          <div className="pick">
            <button className="btn btn-secondary" onClick={() => cameraRef.current?.click()}>
              <Icon name="camera" />
              {preview ? "重拍" : "拍照"}
            </button>
            <button className="btn btn-secondary" onClick={() => albumRef.current?.click()}>
              <Icon name="image" />
              从相册选
            </button>
          </div>
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <input ref={albumRef} type="file" accept="image/*" hidden onChange={onFile} />
        </div>
      </section>

      {failed && (
        <p className="notice" role="alert">
          没认出来，请重拍或手动添加。
        </p>
      )}

      <h2 className="section-title" id="target-label">存进哪个冰箱</h2>
      <div role="radiogroup" aria-labelledby="target-label">
        {fridges.map((f) => {
          const me = meIn(f);
          return (
            <button key={f.id} className="choice" role="radio" aria-checked={f.id === fridgeId} onClick={() => setFridgeId(f.id)}>
              {me && <Sticker animal={me.animal} />}
              <span className="t">
                <b>{f.name}</b>
                <small>
                  {f.type === "personal" ? "个人冰箱" : `${f.members.length} 人共享`} · {items.filter((i) => i.fridge_id === f.id).length} 样
                </small>
              </span>
              <span className="dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="sticky-foot">
        <button className="btn btn-primary btn-block" disabled={!preview} onClick={() => start()}>
          <Icon name="receipt" />
          上传小票
        </button>
      </div>

    </main>
  );
}

/** 识别中：你在这个冰箱里的那只小动物捧着小票左右翻看 */
function Reading({ animal }: { animal: Animal }) {
  return (
    <div className="reading" role="status" aria-live="polite">
      <div className="stage" aria-hidden="true">
        <Sticker animal={animal} />
        <div className="slip paper">
          <i /><i /><i /><i />
        </div>
      </div>
      <p>识别中…</p>
      <p className="hint">正在看小票上买了什么，大概要十几秒</p>
    </div>
  );
}

/**
 * 手机照片动不动就 5–10 MB：先在浏览器里缩到长边 2000px、转成 JPEG 再上传。
 * 字还看得清，又不会超过 AI 的图片上限和 Vercel 的请求大小上限（4.5 MB）。
 */
async function shrinkImage(file: File, maxSide = 2000): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file; // 浏览器解不了（比如 HEIC）就原样上传，交给服务端判断
  }
}

