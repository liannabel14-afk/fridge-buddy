"use client";

import { useEffect } from "react";

/** 底部弹出面板：上圆角 22、顶部把手、遮罩（DESIGN 7.7） */
export function BottomSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="scrim bottom" onClick={onClose}>
      <div
        className="sheet paper"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="handle" aria-hidden="true" />
        <h2 id="sheet-title" className="h-card">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
