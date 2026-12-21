"use client";

// 食物编辑面板：单条新增或编辑，确认页和首页共用（PRD 2.4、DESIGN 7.7）
// 字段顺序：名称 → 数量（− 数字 + ，单位可选）→ 存放方式 → 过期日期

import { useState } from "react";
import { today } from "@/lib/dates";
import { CATEGORY_NAME, CATEGORY_ORDER, FROZEN_MONTHS, expiryAfterStorageChange } from "@/lib/shelfLife";
import type { Category, ItemDraft, Storage } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { PushInlineHint } from "./PushPanel";
import { SegPill } from "@/components/SegPill";

export function blankDraft(): ItemDraft {
  return { name: "", category: "other", quantity: 1, unit: "", storage: "chilled", purchase_date: today() };
}

function fmtQty(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function ItemSheet({
  title,
  initial,
  onSave,
  onRemove,
  onClose,
  existing = false,
}: {
  title: string;
  /** 已经在冰箱里的东西（首页编辑）：改成冷冻时从今天算；新加的东西（手动添加、确认页）从购买日期算 */
  existing?: boolean;
  initial: ItemDraft;
  /** 返回 Promise 时，保存按钮在请求完成前不能再点 */
  onSave: (d: ItemDraft) => void | Promise<void>;
  /** 数量改成 0 并确认后调用；新增时不传 */
  onRemove?: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [qtyText, setQtyText] = useState(fmtQty(initial.quantity));
  const [unit, setUnit] = useState(initial.unit ?? "");
  const [storage, setStorage] = useState<Storage>(initial.storage);
  const [category, setCategory] = useState<Category>(initial.category);
  const [expiry, setExpiry] = useState(initial.expiry_date ?? "");
  const [autoFilled, setAutoFilled] = useState(false);
  const [remind, setRemind] = useState(!!initial.remind);
  const [errors, setErrors] = useState<{ name?: string; qty?: string }>({});
  const [askRemove, setAskRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  function track(r: void | Promise<void>) {
    if (r instanceof Promise) {
      setBusy(true);
      r.finally(() => setBusy(false));
    }
  }

  const qty = Number(qtyText);
  const frozenMonths = FROZEN_MONTHS[category];
  const frozenFrom = existing ? today() : initial.purchase_date;
  const fromLabel = existing || frozenFrom === today() ? "今天" : "购买日期";

  function step(delta: number) {
    const base = Number.isFinite(qty) ? qty : 0;
    const next = Math.round((base + delta) * 100) / 100;
    if (next <= 0) {
      if (onRemove) setAskRemove(true);
      return;
    }
    setQtyText(fmtQty(next));
    setErrors((e) => ({ ...e, qty: undefined }));
  }

  function changeStorage(s: Storage) {
    if (s === storage) return;
    setStorage(s);
    const next = expiryAfterStorageChange(s, category, expiry || undefined, frozenFrom);
    setExpiry(next ?? "");
    setAutoFilled(s === "frozen" && !!frozenMonths);
  }

  // 已经是冷冻时换类别：按新类别重新算默认过期日期（其他类别清空）
  function changeCategory(c: Category) {
    if (c === category) return;
    setCategory(c);
    if (storage === "frozen") {
      const next = expiryAfterStorageChange("frozen", c, expiry || undefined, frozenFrom);
      setExpiry(next ?? "");
      setAutoFilled(!!FROZEN_MONTHS[c]);
    }
  }

  function save() {
    if (busy) return;
    const errs: typeof errors = {};
    if (!name.trim()) errs.name = "写一下这是什么食物";
    if (qtyText.trim() === "" || !Number.isFinite(qty) || qty < 0) errs.qty = "数量要大于 0";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (qty === 0) {
      if (onRemove) setAskRemove(true);
      else setErrors({ qty: "数量要大于 0" });
      return;
    }
    track(onSave({
      ...initial,
      name: name.trim(),
      category,
      quantity: qty,
      unit: unit.trim() || undefined,
      storage,
      expiry_date: expiry || undefined,
      remind: !!expiry && remind,
    }));
  }

  let expiryHint: string;
  if (storage === "frozen" && frozenMonths) {
    expiryHint = autoFilled
      ? `按冷冻 ${frozenMonths} 个月从${fromLabel}算，自动填好了，可以改。`
      : `冷冻默认保存 ${frozenMonths} 个月，可以改。`;
  } else if (storage === "frozen") {
    expiryHint = "这类食物冷冻能放多久因东西而异，自己填一个日期吧。";
  } else {
    expiryHint = "";
  }

  return (
    <>
      <BottomSheet title={title} onClose={onClose}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          <label className="field">
            <span className="label">名称</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="比如：半脱脂牛奶"
              aria-invalid={!!errors.name}
            />
            {initial.receipt_text && <p className="hint">小票原文：<span className="raw">{initial.receipt_text}</span></p>}
            {errors.name && <p className="err">{errors.name}</p>}
          </label>

          <div className="field">
            <span className="label" id="qty-label">数量</span>
            <div className="qty" role="group" aria-labelledby="qty-label">
              <button type="button" className="step" aria-label="减一" onClick={() => step(-1)}>
                <Icon name="minus" />
              </button>
              <input
                className="input num"
                inputMode="decimal"
                value={qtyText}
                onChange={(e) => {
                  setQtyText(e.target.value.replace(/[^\d.]/g, ""));
                  setErrors((er) => ({ ...er, qty: undefined }));
                }}
                aria-label="数量"
                aria-invalid={!!errors.qty}
              />
              <button type="button" className="step" aria-label="加一" onClick={() => step(1)}>
                <Icon name="plus" />
              </button>
              <input
                className="input unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="单位"
                aria-label="单位（可不填）"
              />
            </div>
            {errors.qty && <p className="err">{errors.qty}</p>}
          </div>

          <div className="field">
            <span className="label" id="cat-label">类别</span>
            <div className="seg cats" role="group" aria-labelledby="cat-label">
              <SegPill />
              {CATEGORY_ORDER.map((c) => (
                <button type="button" key={c} aria-pressed={category === c} onClick={() => changeCategory(c)}>
                  {CATEGORY_NAME[c]}
                </button>
              ))}
            </div>
            <p className="hint">肉、禽、鱼、虾贝类放冷冻时，会按类别自动填一个过期日期。</p>
          </div>

          <div className="field">
            <span className="label" id="storage-label">存放方式</span>
            <div className="seg lg storage" role="group" aria-labelledby="storage-label">
              <SegPill />
              <button type="button" className="chilled" aria-pressed={storage === "chilled"} onClick={() => changeStorage("chilled")}>
                <Icon name="fridge" />冷藏
              </button>
              <button type="button" className="frozen" aria-pressed={storage === "frozen"} onClick={() => changeStorage("frozen")}>
                <Icon name="snow" />冷冻
              </button>
            </div>
          </div>

          <label className="field">
            <span className="label">过期日期</span>
            <input
              className="input"
              type="date"
              value={expiry}
              onChange={(e) => {
                setExpiry(e.target.value);
                setAutoFilled(false);
              }}
            />
            {expiryHint && <p className="hint">{expiryHint}</p>}
          </label>

          {expiry && (
            <div className="field">
              <label className="remind-row">
                <span className="t">
                  <Icon name="bell" />
                  快过期时提醒我
                  <small>到期前两天早上 9 点发一条手机通知</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className="toggle"
                  checked={remind}
                  onChange={(e) => setRemind(e.target.checked)}
                />
              </label>
              {remind && <PushInlineHint />}
            </div>
          )}

          <div className="foot">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "保存中…" : "保存"}
            </button>
          </div>
        </form>
      </BottomSheet>

      {askRemove && onRemove && (
        <ConfirmDialog
          title="要把它移出冰箱吗？"
          body={`数量变成 0 了，${name.trim() || "这样东西"}会从清单里移除。`}
          confirmLabel="移出"
          onCancel={() => setAskRemove(false)}
          onConfirm={() => {
            setAskRemove(false);
            track(onRemove());
          }}
        />
      )}
    </>
  );
}
