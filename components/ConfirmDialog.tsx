"use client";

import { useEffect, useState } from "react";

/** 居中确认弹窗：一句标题 + 一句后果说明 + 取消 / 危险按钮（DESIGN 7.9） */
export function ConfirmDialog({
  title,
  body,
  confirmLabel = "删除",
  onConfirm,
  onCancel,
}: {
  title: string;
  body?: string;
  confirmLabel?: string;
  /** 返回 Promise 时，确认按钮在请求完成前不能再点 */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  function confirm() {
    if (busy) return;
    const r = onConfirm();
    if (r instanceof Promise) {
      setBusy(true);
      r.finally(() => setBusy(false));
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="scrim center" onClick={onCancel}>
      <div
        className="dialog paper"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="dlg-title">{title}</h2>
        {body && <p>{body}</p>}
        <div className="foot">
          <button className="btn btn-secondary" onClick={onCancel} autoFocus>
            取消
          </button>
          <button className="btn btn-danger" onClick={confirm} disabled={busy}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
