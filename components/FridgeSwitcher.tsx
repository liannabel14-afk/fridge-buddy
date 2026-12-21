"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { Sticker } from "./AnimalArt";
import { BottomSheet } from "./BottomSheet";
import { Icon } from "./Icon";

/** 顶部冰箱切换器：在个人冰箱和各个共享冰箱之间切换 */
export function FridgeSwitcher({ onClose }: { onClose: () => void }) {
  const { fridges, currentFridgeId, switchFridge, meIn, items, user } = useStore();
  return (
    <BottomSheet title="切换冰箱" onClose={onClose}>
      <ul className="fridge-list">
        {fridges.map((f) => {
          const me = meIn(f);
          const mine = items.filter((i) => i.fridge_id === f.id && i.owner_id === user?.id).length;
          const total = items.filter((i) => i.fridge_id === f.id).length;
          const on = f.id === currentFridgeId;
          return (
            <li key={f.id}>
              <button
                className="fridge-opt"
                aria-current={on ? "true" : undefined}
                onClick={() => {
                  switchFridge(f.id);
                  onClose();
                }}
              >
                {me && <Sticker animal={me.animal} />}
                <span className="t">
                  <b>{f.name}</b>
                  <small>
                    {f.type === "personal"
                      ? `只有你能看到 · ${total} 样`
                      : `${f.members.length} 人共享 · 共 ${total} 样，你的 ${mine} 样`}
                  </small>
                </span>
                {on && <Icon name="check" className="tick" />}
              </button>
            </li>
          );
        })}
      </ul>
      <Link href="/settings?new=1" className="btn btn-secondary btn-block" style={{ marginTop: 16 }} onClick={onClose}>
        <Icon name="plus" />
        新建或加入共享冰箱
      </Link>
    </BottomSheet>
  );
}
