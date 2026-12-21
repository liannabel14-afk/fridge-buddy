"use client";

// 分段切换（.seg）里会滑动的色块：放在 .seg 里当第一个子元素，
// 它会找到 aria-pressed="true" 的按钮，平滑地移到那个按钮下面。

import { useLayoutEffect, useRef, useState } from "react";

type Box = { x: number; y: number; w: number; h: number; tone: string };

export function SegPill() {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const seg = ref.current?.parentElement;
    if (!seg) return;
    const place = () => {
      const on = seg.querySelector<HTMLElement>('button[aria-pressed="true"]');
      if (!on) return setBox(null);
      const tone = on.classList.contains("chilled") ? "chilled" : on.classList.contains("frozen") ? "frozen" : "";
      setBox({ x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight, tone });
    };
    place();
    // 第一次摆好位置之后再开动画，免得页面一打开色块从左上角滑进来
    const t = requestAnimationFrame(() => setAnimate(true));
    const mo = new MutationObserver(place);
    mo.observe(seg, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    const ro = new ResizeObserver(place);
    ro.observe(seg);
    return () => {
      cancelAnimationFrame(t);
      mo.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`seg-pill${box?.tone ? ` ${box.tone}` : ""}${animate ? " animate" : ""}`}
      style={
        box
          ? { width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }
          : { opacity: 0 }
      }
    />
  );
}
