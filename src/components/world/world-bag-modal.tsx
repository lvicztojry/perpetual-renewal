"use client";

import { useMemo, useState } from "react";
import { Hammer, Package, Pin, Sparkles, X } from "lucide-react";
import { ITEM_CATEGORIES, itemMeta, type ItemCategory } from "@/lib/world/items";
import { CRAFT_RECIPES } from "@/lib/world/rules";
import type { WorldState } from "@/lib/world/types";
import { PixelIcon } from "./pixel-icon";
import styles from "./world-modals.module.css";

const RARITY_LABEL = { common: "寻常", uncommon: "精良", rare: "珍贵" } as const;
const CATEGORY_LABEL: Record<ItemCategory, string> = {
  key: "关键物品",
  tool: "工具与摆件",
  material: "制作材料",
  furniture: "家园家具"
};

export function WorldBagModal({
  world,
  templateId,
  placing,
  hotbar,
  busy,
  onClose,
  onArmPlace,
  onToggleHotbar,
  onSalvage,
  onCraftTable,
  onRepairLamp,
  onOriginMaterial,
  onCraftItem
}: {
  world: WorldState;
  templateId: string;
  placing: string | null;
  hotbar: string[];
  busy: boolean;
  onClose: () => void;
  onArmPlace: (itemId: string) => void;
  onToggleHotbar: (itemId: string) => void;
  onSalvage: () => void;
  onCraftTable: () => void;
  onRepairLamp: () => void;
  onOriginMaterial: (itemId: "stone" | "timber") => void;
  onCraftItem: (itemId: "fence" | "lantern_post" | "flower_box") => void;
}) {
  const [category, setCategory] = useState<"all" | "workshop" | ItemCategory>("all");
  const entries = useMemo(
    () => Object.entries(world.inventory)
      .filter(([, count]) => count > 0)
      .map(([id, count]) => ({ id, count, meta: itemMeta(id) })),
    [world.inventory]
  );

  const filtered = useMemo(
    () => category === "all" || category === "workshop" ? entries : entries.filter(e => e.meta.category === category),
    [category, entries]
  );

  const [selectedId, setSelectedId] = useState<string | null>(() => entries[0]?.id ?? null);
  const active = filtered.find(e => e.id === selectedId) ?? filtered[0] ?? null;
  const originAwake = world.abilities.includes("origin");
  const craftAwake = world.abilities.includes("craft");

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="背包" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.modal}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Package size={18} />
            <h2>行囊背包</h2>
            <span className={styles.headerMeta}>共 {entries.length} 种物件</span>
          </div>
          <div className={styles.tabs} role="tablist" aria-label="物品分类">
            {ITEM_CATEGORIES.map(tab => {
              const count = tab.id === "all" ? entries.length : entries.filter(e => e.meta.category === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={category === tab.id}
                  className={styles.tab}
                  data-active={category === tab.id}
                  onClick={() => setCategory(tab.id)}
                >
                  {tab.label}
                  {count > 0 && <small>{count}</small>}
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={category === "workshop"}
              className={styles.tab}
              data-active={category === "workshop"}
              onClick={() => setCategory("workshop")}
            >
              <Hammer size={12} />
              <span>原物·巧物工坊</span>
            </button>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭背包" onClick={onClose}><X size={16} /></button>
        </header>

        {category === "workshop" ? (
          <div className={styles.questDetail}>
            <div className={styles.detailMetaBox}>
              <strong>第一步 ·【原物】凭空造出基础原料</strong>
              <span>当前持有：石块 ×{world.inventory.stone ?? 0} · 旧木料 ×{world.inventory.timber ?? 0}</span>
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                <button type="button" className={styles.primaryBtn} disabled={busy || !originAwake} onClick={() => onOriginMaterial("timber")}>
                  <Sparkles size={13} /><span>原物 · 造旧木料 +1</span>
                </button>
                <button type="button" className={styles.primaryBtn} disabled={busy || !originAwake} onClick={() => onOriginMaterial("stone")}>
                  <Sparkles size={13} /><span>原物 · 造石块 +1</span>
                </button>
                {!originAwake && <small>请先在右下角回响栏觉醒「原物」</small>}
              </div>
            </div>

            <div className={styles.stepList}>
              {(Object.entries(CRAFT_RECIPES) as ["fence" | "lantern_post" | "flower_box", (typeof CRAFT_RECIPES)["fence"]][]).map(([id, recipe]) => {
                const canAfford = Object.entries(recipe.costs).every(([mat, qty]) => (world.inventory[mat] ?? 0) >= qty);
                return (
                  <div key={id} className={styles.stepItem} style={{ alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <PixelIcon itemId={id} size={36} />
                      <div>
                        <strong>{recipe.name}（持有 ×{world.inventory[id] ?? 0}）</strong>
                        <p>{recipe.description}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={canAfford && craftAwake ? styles.primaryBtn : undefined}
                      disabled={busy || !craftAwake || !canAfford}
                      onClick={() => onCraftItem(id)}
                    >
                      {craftAwake ? "巧物打造" : "需觉醒巧物"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        <div className={styles.bagBody}>
          <div className={styles.bagGridWrap}>
            {filtered.length > 0 ? (
              <div className={styles.bagGrid}>
                {filtered.map(item => {
                  const pinned = hotbar.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={styles.slot}
                      data-rarity={item.meta.rarity}
                      data-selected={active?.id === item.id}
                      onClick={() => setSelectedId(item.id)}
                    >
                      {pinned && <span className={styles.slotPin} title="已放入快捷栏"><Pin size={10} /></span>}
                      <PixelIcon itemId={item.id} size={40} className={styles.slotIcon} />
                      <span className={styles.slotName}>{item.meta.name}</span>
                      <span className={styles.slotCount}>×{item.count}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyState}>
                <p>这个分类里还没有物件。</p>
                <small>在地图上点击物件并选择「收进手上」，或用「原物」「巧物」制作后会收纳到这里。</small>
              </div>
            )}
          </div>

          <aside className={styles.detailPane}>
            {active ? (
              <>
                <div className={styles.detailHero} data-rarity={active.meta.rarity}>
                  <PixelIcon itemId={active.id} size={64} />
                  <div>
                    <span className={styles.rarityTag} data-rarity={active.meta.rarity}>
                      {RARITY_LABEL[active.meta.rarity]} · {CATEGORY_LABEL[active.meta.category]}
                    </span>
                    <h3>{active.meta.name}</h3>
                    <small>持有数量：{active.count}</small>
                  </div>
                </div>
                <p className={styles.detailDesc}>{active.meta.description}</p>
                <div className={styles.detailMetaBox}>
                  <strong>获取来源</strong>
                  <span>{active.meta.source}</span>
                </div>
                <div className={styles.detailActions}>
                  {active.meta.placeable && (
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={busy}
                      data-place={active.id}
                      data-armed={placing === active.id}
                      onClick={() => { onArmPlace(active.id); onClose(); }}
                    >
                      {placing === active.id ? "取消放置" : "放置到地图"}
                    </button>
                  )}
                  {active.meta.placeable && (
                    <button type="button" onClick={() => onToggleHotbar(active.id)}>
                      {hotbar.includes(active.id) ? "移出快捷栏" : "放入快捷栏"}
                    </button>
                  )}
                  {active.id === "crate" && templateId === "station" && (
                    <button type="button" disabled={busy} onClick={() => { onSalvage(); }}>拆出旧木料</button>
                  )}
                  {active.id === "timber" && templateId === "room" && (
                    <button
                      type="button"
                      disabled={busy || !world.abilities.includes("craft") || !world.recipes.includes("table")}
                      onClick={() => { onCraftTable(); }}
                    >
                      用巧物制作木桌
                    </button>
                  )}
                  {active.id === "broken_lamp" && (
                    <button type="button" disabled={busy} onClick={() => { onRepairLamp(); onClose(); }}>修好它</button>
                  )}
                </div>
              </>
            ) : (
              <div className={styles.emptyState}>
                <p>点选左侧格中的物件，查看详情与可用操作。</p>
              </div>
            )}
          </aside>
        </div>
        )}
      </div>
    </div>
  );
}
