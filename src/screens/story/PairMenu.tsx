// The Pair menu (DESIGN.md › Pair picker): search or type, the owner's pairs first, every group in full, and
// Use "…" for anything else. Keyboard follows every other menu (components/primitives/menuKeys.ts): arrows move,
// Enter picks, Escape closes back to the trigger; Enter in the search picks the first row.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MenuSearch } from "../../components/primitives/MenuSearch";
import { pairResults, tidyPair } from "../../lib/instruments";
import { Check, menuBox } from "./parts";

const rowStyle: CSSProperties = {
  font: "inherit", fontSize: "14px", textAlign: "left", display: "flex", alignItems: "center", gap: "8px", color: "var(--text-1)",
  border: 0, borderRadius: "var(--r-md)", padding: "0 12px", minHeight: "34px", cursor: "pointer", width: "100%", flex: "none",
};

export function PairList({ value, yours, onPick, style }: { value: string | null; yours: string[]; onPick: (t: string) => void; style?: CSSProperties }) {
  const [q, setQ] = useState("");
  const res = pairResults(q, yours);
  const first = res.sections[0]?.rows[0]?.t ?? res.use;
  // Keyboard focus can move past the visible rows: keep the focused row in view.
  const show = (el: HTMLElement) => el.scrollIntoView({ block: "nearest" });
  // While more rows sit below the fold, the list's last 24px fade out, so the edge never reads as a cut row.
  const list = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const measure = () => {
    const l = list.current;
    setMore(!!l && l.scrollHeight - l.scrollTop - l.clientHeight > 1);
  };
  useEffect(measure, [q]);
  return (
    <div className="kmenu kpairs" style={{ ...menuBox, width: "280px", padding: "4px", gap: "4px", ...style }}>
      {/* The same search row as every searchable menu (DESIGN.md › Menus with search). */}
      <MenuSearch value={q} onChange={setQ} placeholder="Search or type a pair" onEnter={() => first && onPick(first)} controls="pairlist" inset={4} role="combobox" />
      <div ref={list} onScroll={measure} data-more={more ? "" : undefined} id="pairlist" role="listbox" aria-label="Pair" className="kpairs-list" style={{ display: "flex", flexDirection: "column", gap: "2px", maxHeight: "360px", overflowY: "auto", overscrollBehavior: "contain" }}>
        {res.sections.map((s) => (
          <div key={s.label ?? "matches"} role="group" aria-label={s.label ?? "Matches"} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {s.label ? (
              <div aria-hidden="true" className="kpairs-label" style={{ position: "sticky", top: 0, zIndex: 1, background: "var(--surface-3)", fontSize: "12px", lineHeight: "16px", fontWeight: 500, color: "var(--text-3)", padding: "8px 12px 4px" }}>
                {s.label}
              </div>
            ) : null}
            {s.rows.map((r) => {
              const sel = r.t === value;
              return (
                <button key={r.t} type="button" role="option" aria-selected={sel ? "true" : "false"} className="kit-opt" onClick={() => onPick(r.t)} onFocus={(e) => show(e.currentTarget)} style={{ ...rowStyle, background: sel ? "var(--surface-pressed)" : "transparent" }}>
                  <span style={{ flex: 1, minWidth: 0 }}>{r.t}</span>
                  {r.name ? <span style={{ fontSize: "12px", lineHeight: "16px", color: "var(--text-3)" }}>{r.name}</span> : null}
                  {sel ? <Check /> : null}
                </button>
              );
            })}
          </div>
        ))}
        {res.use ? (
          <button type="button" role="option" aria-selected="false" className="kit-opt" onClick={() => onPick(tidyPair(res.use!))} onFocus={(e) => show(e.currentTarget)} style={{ ...rowStyle, background: "transparent", color: "var(--text-2)" }}>
            {`Use “${res.use}”`}
          </button>
        ) : null}
      </div>
    </div>
  );
}
