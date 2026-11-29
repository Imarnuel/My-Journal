// Search inside a menu (the owner, 2026-11-29, after Amie's event picker): a plain row at the top of the menu,
// search icon and placeholder, no box of its own, a hairline under it. It has the cursor as soon as the menu
// opens; typing narrows the list; Enter picks the first match; arrows move into the list (menuKeys.ts).
// One rule (DESIGN.md › Menus with search): lists that grow with your journal (pairs, setups, tags, mistakes,
// accounts) and long fixed lists (more than 8 options) have it; short fixed lists don't.
import { useEffect, useRef, type KeyboardEvent } from "react";

/** Does an option match what was typed? Case-insensitive, anywhere in the label. */
export const matches = (label: string, q: string) => !q.trim() || label.toLowerCase().includes(q.trim().toLowerCase());

/** More than this many options in a fixed list, and it gets a search. */
export const SEARCH_FROM = 9;

export function MenuSearch({ value, onChange, placeholder, onEnter, controls, inset = 8, role = "searchbox" }: { value: string; onChange: (v: string) => void; placeholder: string; onEnter?: () => void; controls?: string; inset?: number; role?: "searchbox" | "combobox" }) {
  const input = useRef<HTMLInputElement>(null);
  // After the menu keyboard's own focus move (two frames, as the Pair menu does).
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))));
    return () => (cancelAnimationFrame(a), cancelAnimationFrame(b));
  }, []);
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && onEnter) {
      e.preventDefault();
      onEnter();
    }
  };
  return (
    <label className="kmsearch" style={{ display: "flex", alignItems: "center", gap: "8px", flex: "none", minHeight: "32px", padding: `0 ${inset + 12}px`, margin: `-${inset}px -${inset}px 4px`, borderBottom: "1px solid var(--border-subtle)", cursor: "text" }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", color: "var(--text-3)" }}>
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        ref={input}
        type="text"
        role={role}
        aria-expanded={role === "combobox" ? "true" : undefined}
        aria-autocomplete={role === "combobox" ? "list" : undefined}
        aria-label={placeholder.replace(/…$/, "")}
        aria-controls={controls}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKey}
        style={{ flex: 1, minWidth: 0, font: "inherit", fontSize: "14px", lineHeight: "20px", color: "var(--text-1)", background: "transparent", border: 0, outline: "none", padding: "8px 0", boxShadow: "none" }}
      />
    </label>
  );
}

/** The quiet row when nothing matches. */
export function NoMatches() {
  return <div style={{ fontSize: "14px", lineHeight: "20px", color: "var(--text-3)", padding: "8px 12px" }}>No matches</div>;
}
