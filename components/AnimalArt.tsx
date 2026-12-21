// 小动物贴纸：40×40 视框、正脸、圆头、两点眼睛、粉色腮红、扁平填色（DESIGN.md 第 6 节）
import type { Animal } from "@/lib/types";

const EYE = "#3b2f2f";

function Cat() {
  return (
    <>
      <path d="M7 19 L9 4 L19 12 Z M33 19 L31 4 L21 12 Z" fill="#ffb38a" />
      <path d="M10 15 L11 8 L15 12 Z M30 15 L29 8 L25 12 Z" fill="#ffd9c4" />
      <circle cx="20" cy="23" r="14" fill="#ffb38a" />
      <circle cx="14.5" cy="22" r="2" fill={EYE} />
      <circle cx="25.5" cy="22" r="2" fill={EYE} />
      <ellipse cx="11" cy="27" rx="2.6" ry="1.6" fill="#ff8f8f" opacity=".6" />
      <ellipse cx="29" cy="27" rx="2.6" ry="1.6" fill="#ff8f8f" opacity=".6" />
      <path d="M18.5 25.5 h3 l-1.5 1.7 z" fill={EYE} />
      <path d="M20 27.2 q-1.6 2 -3.2 .6 M20 27.2 q1.6 2 3.2 .6" stroke={EYE} strokeWidth="1" fill="none" strokeLinecap="round" />
    </>
  );
}

function Bear() {
  return (
    <>
      <circle cx="9" cy="11" r="6" fill="#c69c72" />
      <circle cx="31" cy="11" r="6" fill="#c69c72" />
      <circle cx="9" cy="11" r="3" fill="#e8c9a6" />
      <circle cx="31" cy="11" r="3" fill="#e8c9a6" />
      <circle cx="20" cy="23" r="14" fill="#c69c72" />
      <ellipse cx="20" cy="27.5" rx="6.5" ry="5" fill="#f1dcc3" />
      <circle cx="14" cy="21" r="2" fill={EYE} />
      <circle cx="26" cy="21" r="2" fill={EYE} />
      <ellipse cx="20" cy="25.8" rx="2.4" ry="1.7" fill={EYE} />
      <ellipse cx="10" cy="26" rx="2.4" ry="1.5" fill="#ff8f8f" opacity=".5" />
      <ellipse cx="30" cy="26" rx="2.4" ry="1.5" fill="#ff8f8f" opacity=".5" />
    </>
  );
}

function Bunny() {
  return (
    <>
      <ellipse cx="14" cy="10" rx="4.5" ry="10" fill="#fff" stroke="#f4b6c9" strokeWidth="1.5" />
      <ellipse cx="26" cy="10" rx="4.5" ry="10" fill="#fff" stroke="#f4b6c9" strokeWidth="1.5" />
      <ellipse cx="14" cy="10" rx="2" ry="6.5" fill="#f9cfdc" />
      <ellipse cx="26" cy="10" rx="2" ry="6.5" fill="#f9cfdc" />
      <circle cx="20" cy="26" r="12.5" fill="#fff" stroke="#f4b6c9" strokeWidth="1.5" />
      <circle cx="15.5" cy="25" r="1.8" fill={EYE} />
      <circle cx="24.5" cy="25" r="1.8" fill={EYE} />
      <ellipse cx="12" cy="29.5" rx="2.4" ry="1.5" fill="#ff8fa8" opacity=".55" />
      <ellipse cx="28" cy="29.5" rx="2.4" ry="1.5" fill="#ff8fa8" opacity=".55" />
      <path d="M18.6 28 h2.8 l-1.4 1.5 z" fill="#ff8fa8" />
    </>
  );
}

/** 小企鹅：沿用 B 稿，去掉了毛线帽 */
function Penguin() {
  return (
    <>
      <ellipse cx="20" cy="22" rx="15" ry="16" fill="#2f4a5e" />
      <path d="M20 13 C 12 8, 7 18, 11 27 C 13 33, 27 33, 29 27 C 33 18, 28 8, 20 13 Z" fill="#fff" />
      <circle cx="15.5" cy="20" r="2" fill="#2f4a5e" />
      <circle cx="24.5" cy="20" r="2" fill="#2f4a5e" />
      <path d="M17.5 23.5 h5 l-2.5 2.6 z" fill="#ffb347" />
      <ellipse cx="12.5" cy="25" rx="2.3" ry="1.4" fill="#ff9aa8" opacity=".6" />
      <ellipse cx="27.5" cy="25" rx="2.3" ry="1.4" fill="#ff9aa8" opacity=".6" />
    </>
  );
}

/** 小狗：奶油色圆头、垂耳、一侧眼圈 */
function Dog() {
  return (
    <>
      <circle cx="20" cy="23" r="14" fill="#f3d6a8" />
      <path d="M8.5 11 C 3 12, 2.5 22, 5.5 27 C 7.5 29, 10 27, 10.5 24 Z" fill="#a8744a" />
      <path d="M31.5 11 C 37 12, 37.5 22, 34.5 27 C 32.5 29, 30 27, 29.5 24 Z" fill="#a8744a" />
      <ellipse cx="25.5" cy="20.5" rx="4.2" ry="3.8" fill="#e3b47c" />
      <ellipse cx="20" cy="28" rx="6.5" ry="4.8" fill="#fff6e6" />
      <circle cx="14.5" cy="21" r="2" fill={EYE} />
      <circle cx="25.5" cy="21" r="2" fill={EYE} />
      <ellipse cx="20" cy="26" rx="2.3" ry="1.6" fill={EYE} />
      <path d="M20 27.4 v1.4 M20 28.8 q-1.5 1.4 -2.8 .3 M20 28.8 q1.5 1.4 2.8 .3" stroke={EYE} strokeWidth="1" fill="none" strokeLinecap="round" />
      <ellipse cx="10.5" cy="27" rx="2.4" ry="1.5" fill="#ff8f8f" opacity=".55" />
      <ellipse cx="29.5" cy="27" rx="2.4" ry="1.5" fill="#ff8f8f" opacity=".55" />
    </>
  );
}

/** 仓鼠：金黄色圆脸、小圆耳、白色鼓腮帮 */
function Hamster() {
  return (
    <>
      <circle cx="10" cy="11" r="5" fill="#e8a352" />
      <circle cx="30" cy="11" r="5" fill="#e8a352" />
      <circle cx="10" cy="11" r="2.6" fill="#ffc9b8" />
      <circle cx="30" cy="11" r="2.6" fill="#ffc9b8" />
      <ellipse cx="20" cy="23.5" rx="15.5" ry="13.5" fill="#f2b866" />
      <path d="M6 27 C 8 35, 32 35, 34 27 C 30 23, 24 24.5, 20 24.5 C 16 24.5, 10 23, 6 27 Z" fill="#fff6e8" />
      <circle cx="14.5" cy="21" r="2" fill={EYE} />
      <circle cx="25.5" cy="21" r="2" fill={EYE} />
      <ellipse cx="20" cy="25.3" rx="1.6" ry="1.1" fill="#f08a9a" />
      <path d="M20 26.4 q-1.4 1.6 -2.6 .4 M20 26.4 q1.4 1.6 2.6 .4" stroke={EYE} strokeWidth="1" fill="none" strokeLinecap="round" />
      <ellipse cx="10.5" cy="27.5" rx="2.6" ry="1.6" fill="#ff8f8f" opacity=".55" />
      <ellipse cx="29.5" cy="27.5" rx="2.6" ry="1.6" fill="#ff8f8f" opacity=".55" />
    </>
  );
}

const ART: Record<Animal, () => React.ReactElement> = {
  cat: Cat,
  bear: Bear,
  bunny: Bunny,
  penguin: Penguin,
  dog: Dog,
  hamster: Hamster,
};

export function AnimalSvg({ animal, className }: { animal: Animal; className?: string }) {
  const A = ART[animal];
  return (
    <svg viewBox="0 0 40 40" className={className ?? "ani"} aria-hidden="true">
      <A />
    </svg>
  );
}

/** 白色圆底贴纸 */
export function Sticker({
  animal,
  size,
  title,
  className = "",
  style,
}: {
  animal: Animal;
  size?: number;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={`sticker ${className}`}
      title={title}
      style={size ? { width: size, height: size, ...style } : style}
      role={title ? "img" : undefined}
      aria-label={title}
    >
      <AnimalSvg animal={animal} />
    </span>
  );
}
