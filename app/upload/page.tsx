"use client";

// 上传小票：拍照/选图 + 选择冰箱，识别时显示等待动画（PRD 2.3、DESIGN 7.10）

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Sticker } from "@/components/AnimalArt";
import { AuthGate } from "@/components/AuthGate";
import { Icon } from "@/components/Icon";
import { PageHead } from "@/components/PageHead";
import { mockRecognized } from "@/lib/mock";
import { useStore } from "@/lib/store";
import type { Animal } from "@/lib/types";

type Outcome = "ok" | "empty" | "fail";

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
  const [outcome, setOutcome] = useState<Outcome>("ok");
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const target = fridges.find((f) => f.id === fridgeId)!;
  const myAnimal: Animal = meIn(target)?.animal ?? "cat";

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFailed(false);
    setPreview(URL.createObjectURL(f));
  }

  function start(o: Outcome = outcome) {
    setFailed(false);
    setReading(true);
    // 前端阶段：假装 AI 读了 2.4 秒
    setTimeout(() => {
      setReading(false);
      if (o === "fail") {
        setFailed(true);
        return;
      }
      setDraft({ fridgeId, rows: o === "empty" ? [] : mockRecognized() });
      router.push("/confirm");
    }, 2400);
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

      <div className="demo-bar">
        <span>演示识别结果</span>
        {(["ok", "empty", "fail"] as const).map((o) => (
          <button key={o} onClick={() => { setOutcome(o); start(o); }}>
            {o === "ok" ? "正常" : o === "empty" ? "一样都没认出" : "识别失败"}
          </button>
        ))}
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
      <p>正在看小票上买了什么…</p>
    </div>
  );
}
