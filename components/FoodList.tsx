"use client";

// 首页清单：冷藏 / 冷冻两个分区，每个分区按购买日期分组成"小票"卡片（PRD 2.5、DESIGN 7.3–7.6）

import { formatCN, formatShort, relativeLabel } from "@/lib/dates";
import type { Animal, Fridge, Item, Storage } from "@/lib/types";
import { Sticker } from "./AnimalArt";
import { Icon } from "./Icon";

const ZONE = {
  chilled: { title: "冷藏", icon: "fridge" as const, tape: "pink" },
  frozen: { title: "冷冻", icon: "snow" as const, tape: "blue" },
};

const EMPTY_TEXT: Record<Storage, string> = {
  chilled: "冷藏区还是空的。拍一张购物小票，或者点\u201c手动添加\u201d，东西默认会放进冷藏。",
  frozen: "冷冻区还是空的。添加或编辑食物时，把存放方式选成\u201c冷冻\u201d，它就会出现在这里。",
};

/** 按购买日期分组，新的在上；组内按过期日期从近到远，没填的排最后 */
export function groupByPurchase(items: Item[]): [string, Item[]][] {
  const map = new Map<string, Item[]>();
  for (const it of items) {
    const g = map.get(it.purchase_date) ?? [];
    g.push(it);
    map.set(it.purchase_date, g);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([d, list]) => [
      d,
      list.sort((a, b) => {
        if (!a.expiry_date && !b.expiry_date) return 0;
        if (!a.expiry_date) return 1;
        if (!b.expiry_date) return -1;
        return a.expiry_date.localeCompare(b.expiry_date);
      }),
    ]);
}

export function qtyText(it: Pick<Item, "quantity" | "unit">): string {
  const q = Math.round(it.quantity * 100) / 100;
  return it.unit ? `${q} ${it.unit}` : `×${q}`;
}

export function ZoneSection({
  storage,
  items,
  fridge,
  myId,
  myAnimal,
  onEdit,
  onDelete,
}: {
  storage: Storage;
  items: Item[];
  fridge: Fridge;
  myId: string;
  myAnimal: Animal;
  onEdit: (it: Item) => void;
  onDelete: (it: Item) => void;
}) {
  const z = ZONE[storage];
  const groups = groupByPurchase(items);
  const member = (uid: string) => fridge.members.find((m) => m.user_id === uid);

  return (
    <section aria-label={z.title}>
      <div className={`zone ${storage}`}>
        <span className="badge" aria-hidden="true">
          <Icon name={z.icon} />
        </span>
        <h3>{z.title}</h3>
        <span className="n">{items.length} 样</span>
      </div>

      {groups.length === 0 && (
        <div className="empty">
          <Sticker animal={myAnimal} />
          <p>{EMPTY_TEXT[storage]}</p>
        </div>
      )}

      {groups.map(([date, list], gi) => {
        const rel = relativeLabel(date);
        return (
          <div className="receipt paper" key={date}>
            {gi === 0 && <span className={`tape tr ${z.tape}`} aria-hidden="true" />}
            <div className="rh">
              {formatCN(date)} 购买 <span className={`when ${rel === "今天" ? "" : "old"}`}>{rel}</span>
            </div>
            {list.map((it) => {
              const m = member(it.owner_id);
              const mine = it.owner_id === myId;
              return (
                <div className="item" key={it.id}>
                  {m ? <Sticker animal={m.animal} title={mine ? "我" : m.display_name} /> : <span />}
                  <span className="name">
                    {it.name}
                    <small>
                      {qtyText(it)}
                      {!mine && fridge.type === "shared" && m ? ` · ${m.display_name} 的` : ""}
                    </small>
                  </span>
                  {it.expiry_date ? (
                    <span className="exp">
                      <b>{formatShort(it.expiry_date)}</b>
                      {it.remind && mine && <Icon name="bell" className="remind-ic" />}到期
                    </span>
                  ) : (
                    <span className="exp none">未填日期</span>
                  )}
                  <span className="acts">
                    {mine && (
                      <>
                        <button className="icon-btn" aria-label={`编辑${it.name}`} onClick={() => onEdit(it)}>
                          <Icon name="pen" />
                        </button>
                        <button className="icon-btn" aria-label={`删除${it.name}`} onClick={() => onDelete(it)}>
                          <Icon name="bin" />
                        </button>
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
