// A Trade log filter: a compact dropdown led by the filter's icon, with a count beside every option
// (computed with the other filters applied) and options that would leave nothing dimmed, not hidden.
// Markup from prototype/Main.dc.html.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { matches, MenuSearch, NoMatches } from "../../components/primitives/MenuSearch";
import { MenuDivider, MenuHeader, MenuRow } from "../../components/primitives/MenuParts";
import { IcChev } from "./icons";

export type Opt = { label: string; count: string; dim: boolean; sel: boolean; pick: () => void; icon?: ReactNode };

/** The "Any …" line above the options (DESIGN.md › Menus: one layout). */
export type AnyLine = { label: string; count: string; picked: boolean; clear: () => void };

type Props = {
  name: string; // "Date", "Pair", ...
  icon: ReactNode;
  label: string; // what the button shows
  aria: string; // "Date: All time"
  active: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  opts: Opt[];
  width: number;
  align?: "left" | "right";
  /** "Any setup · 135", or "1 selected · Clear" once something is picked. */
  any?: AnyLine;
  /** Actions under the options, below a hairline ("Pick dates…"). */
  actions?: ReactNode;
  children?: ReactNode; // Pick dates fields under the actions
  /** Options shown as chips, the way tags and mistakes look in their field. */
  chips?: boolean;
  /** Placeholder of the search at the top ("Search pairs…"), for lists that grow (DESIGN.md › Menus with search). */
  search?: string;
};

/** After choosing closes the menu, focus goes back to its trigger instead of being lost. */
export function returnFocus(trigger: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (trigger && (!document.activeElement || document.activeElement === document.body)) trigger.focus({ preventScroll: true });
  });
}

/** The filter buttons are 8px at the sides, tighter than a field's 12px, so the row reads as one quiet strip
 * (the owner, 2026-11-22: "reduce the horizontal padding on the filter inputs so it looks sleeker"). */
export function FilterMenu({ name, icon, label, aria, active, open, onToggle, onClose, opts, width, align = "left", any, actions, children, search, chips }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!open) setQ("");
  }, [open]);
  const shown = search ? opts.filter((o) => matches(o.label, q)) : opts;
  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <button
        ref={ref}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open ? "true" : "false"}
        aria-label={aria}
        onClick={onToggle}
        className="kfield"
        style={{ font: "inherit", display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "var(--text-1)", background: active || open ? "var(--surface-pressed)" : "transparent", border: `1px solid ${active ? "var(--border-strong)" : "var(--border)"}`, borderRadius: "var(--r-md)", padding: "0 8px", minHeight: "32px", cursor: "pointer", position: "relative", zIndex: 5 }}
      >
        <span style={{ color: "var(--text-2)", display: "flex" }}>{icon}</span>
        <span className="kfilter-label">{label}</span>
        <span style={{ color: "var(--text-3)", display: "flex" }}>
          <IcChev />
        </span>
      </button>
      {open ? (
        <>
          <button type="button" aria-label="Close menu" tabIndex={-1} onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 4, background: "transparent", border: 0, padding: 0, cursor: "default" }} />
          <div
            className="kmenu"
            onClick={() => returnFocus(ref.current)}
            style={{ position: "absolute", zIndex: 6, top: "calc(100% + 6px)", padding: "4px", display: "flex", flexDirection: "column", gap: "2px", boxSizing: "border-box", [align]: 0, width: `${width}px`, transformOrigin: align === "right" ? "top right" : "top left" }}
          >
            {search ? <MenuSearch value={q} onChange={setQ} placeholder={search} onEnter={() => shown[0]?.pick()} inset={4} /> : null}
            {any ? <MenuHeader any={any.label} count={any.count} picked={any.picked} onClear={any.clear} /> : null}
            {search && !shown.length ? <NoMatches /> : null}
            <div role="listbox" aria-label={name} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {shown.map((o) => (
                <MenuRow key={o.label} label={o.label} icon={o.icon} count={o.count} sel={o.sel} dim={o.dim} onPick={o.pick} chip={chips} />
              ))}
            </div>
            {actions ? (
              <>
                <MenuDivider />
                {actions}
              </>
            ) : null}
            {children}
          </div>
        </>
      ) : null}
    </span>
  );
}
