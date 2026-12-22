"use client";

// 确认页：批量编辑识别结果，确认后才存进冰箱（PRD 2.4）

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { Sticker } from "@/components/AnimalArt";
import { qtyText } from "@/components/FoodList";
import { Icon } from "@/components/Icon";
import { ItemSheet, blankDraft } from "@/components/ItemSheet";
import { PageHead } from "@/components/PageHead";
import { formatCN, formatShort } from "@/lib/dates";
import { SaveDraftError, useStore } from "@/lib/store";
import type { ItemDraft } from "@/lib/types";

export default function Page() {
  return (
    <AuthGate>
      <Confirm />
    </AuthGate>
  );
}

function Confirm() {
  const { draft, setDraft, saveDraft, fridges, meIn } = useStore();
  const router = useRouter();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const saved = useRef(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<{ msg: string; row?: number } | null>(null);

  useEffect(() => {
    // 直接打开确认页（没有识别结果）时回到上传页；刚保存完则不跳
    if (!draft && !saved.current) router.replace("/upload");
  }, [draft, router]);
  if (!draft) return <main className="app" />;

  const fridge = fridges.find((f) => f.id === draft.fridgeId) ?? fridges[0];
  const me = meIn(fridge);
  const rows = draft.rows;
  const purchase = rows[0]?.purchase_date;

  const setRows = (next: ItemDraft[]) => {
    setErr(null);
    setDraft({ ...draft, rows: next });
  };

  async function save() {
    if (saved.current || saving) return; // 正在保存，别重复点
    setSaving(true);
    setErr(null);
    try {
      saved.current = true;
      await saveDraft();
      router.push("/");
    } catch (e) {
      saved.current = false;
      setSaving(false);
      setErr(e instanceof SaveDraftError ? { msg: e.message, row: e.row } : { msg: "出错了，稍后再试" });
    }
  }

  return (
    <main className="app">
      <PageHead title="核对一下" backTo="/upload" />

      <div className="confirm-meta">
        <p className="body-text">
          {rows.length > 0 ? `认出了 ${rows.length} 样食物，点 ✏️ 改名称、数量、存放方式和过期日期。` : "这张图上没认出食物。"}
        </p>
      </div>
      <p className="body-text" style={{ marginTop: 4 }}>
        存进：<b>{fridge.name}</b>
      </p>

      <div className="listhead" style={{ marginTop: 18 }}>
        <h2 className="h-block">识别结果</h2>
        <button className="btn btn-secondary btn-sm" onClick={() => setEditing("new")}>
          <Icon name="plus" />
          手动添加
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="empty" style={{ marginTop: 14 }}>
          {me && <Sticker animal={me.animal} />}
          <p>可能是小票太皱、太暗，或者截图里没有商品。点"手动添加"把买的东西一样样加进来，或者返回换一张图。</p>
        </div>
      ) : (
        <div className="receipt paper" style={{ marginTop: 16 }}>
          <span className="tape tr yellow" aria-hidden="true" />
          <div className="rh">{purchase ? `${formatCN(purchase)} 购买` : "购买日期"} <span className="when">购买日期</span></div>
          {rows.map((r, i) => (
            <div className={`item draft${err?.row === i ? " bad" : ""}`} key={i} aria-invalid={err?.row === i || undefined}>
              <span className="name">
                {r.name}
                <small>
                  {qtyText(r)} ·{" "}
                  <span className={`chip ${r.storage}`}>
                    <Icon name={r.storage === "chilled" ? "fridge" : "snow"} />
                    {r.storage === "chilled" ? "冷藏" : "冷冻"}
                  </span>
                </small>
                {r.receipt_text && <span className="raw">{r.receipt_text}</span>}
              </span>
              {r.expiry_date ? (
                <span className="exp">
                  <b>{formatShort(r.expiry_date)}</b>
                  {r.remind && <Icon name="bell" className="remind-ic" />}到期
                </span>
              ) : (
                <span className="exp none">未填日期</span>
              )}
              <span className="acts">
                <button className="icon-btn" aria-label={`编辑${r.name}`} onClick={() => setEditing(i)}>
                  <Icon name="pen" />
                </button>
                <button className="icon-btn" aria-label={`删除${r.name}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                  <Icon name="bin" />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {err && (
        <p className="notice" role="alert" style={{ marginTop: 14 }}>
          {err.msg}
        </p>
      )}

      <div className="sticky-foot">
        <button className="btn btn-primary btn-block" disabled={rows.length === 0 || saving} onClick={save}>
          <Icon name="check" />
          {saving ? "保存中…" : rows.length > 0 ? `保存 ${rows.length} 样到冰箱` : "保存"}
        </button>
      </div>

      {editing === "new" && (
        <ItemSheet
          title="手动添加"
          initial={{ ...blankDraft(), purchase_date: purchase ?? blankDraft().purchase_date }}
          onClose={() => setEditing(null)}
          onSave={(d) => {
            setRows([...rows, d]);
            setEditing(null);
          }}
        />
      )}
      {typeof editing === "number" && rows[editing] && (
        <ItemSheet
          title="编辑食物"
          initial={rows[editing]}
          onClose={() => setEditing(null)}
          onSave={(d) => {
            setRows(rows.map((r, j) => (j === editing ? d : r)));
            setEditing(null);
          }}
          onRemove={() => {
            setRows(rows.filter((_, j) => j !== editing));
            setEditing(null);
          }}
        />
      )}
    </main>
  );
}
