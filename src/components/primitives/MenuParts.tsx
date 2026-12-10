// One layout for every choice menu (DESIGN.md › Menus: one layout; the owner, 2026-12-10: the dropdowns "don't look
// quite professional; alignment, spacing, and presentation", then "you've not fixed the dropdown menus" as the
// go-ahead, and "take into account a long label in the dropdown"). References: Linear's status filter, Qatalog,
// Tana, Lightfield, ClickUp, Wrike, Productboard (Mobbin, in DESIGN.md).
//
// Every option has the same columns: an icon where it means something, the name (one line, cut with "…" when
// long, the full name as a tooltip), a muted count where the menu counts, and a check column that is always kept
// free so nothing shifts. "Any …" is a header line above the options, actions sit below a hairline.
import type { MouseEvent, ReactNode } from "react";
import { Link } from "react-router-dom";

/** Menu widths: one for short fixed lists, one for lists with a search (DESIGN.md › Menus: one layout). */
export const MENU_W = 240;
export const MENU_W_SEARCH = 264;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export type MenuIconName = "Taken" | "Running" | "Watched" | "Not filled" | "Analysis" | "Long" | "Short" | "setup" | "account" | "calendar" | "plus";

/** Lucide, 16px, stroke 1.8 (design-tokens/icons/ICONS.md; DESIGN.md › Menus: one layout lists the new ones). */
export function MenuIcon({ name }: { name: MenuIconName }) {
  switch (name) {
    case "Taken": // circle-check
      return (
        <Svg>
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </Svg>
      );
    case "Running": // activity
      return (
        <Svg>
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </Svg>
      );
    case "Watched": // eye
      return (
        <Svg>
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </Svg>
      );
    case "Not filled": // circle-slash
      return (
        <Svg>
          <circle cx="12" cy="12" r="10" />
          <path d="m9 15 6-6" />
        </Svg>
      );
    case "Analysis": // chart-candlestick
      return (
        <Svg>
          <path d="M9 5v4" />
          <rect width="4" height="6" x="7" y="9" rx="1" />
          <path d="M9 15v2" />
          <path d="M17 3v2" />
          <rect width="4" height="8" x="15" y="5" rx="1" />
          <path d="M17 13v3" />
          <path d="M3 3v18h18" />
        </Svg>
      );
    case "Long": // trending-up
      return (
        <Svg>
          <path d="m22 7-8.5 8.5-5-5L2 17" />
          <path d="M16 7h6v6" />
        </Svg>
      );
    case "Short": // trending-down
      return (
        <Svg>
          <path d="m22 17-8.5-8.5-5 5L2 7" />
          <path d="M16 17h6v-6" />
        </Svg>
      );
    case "setup": // book-open (close), as the Setup filter
      return (
        <Svg>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </Svg>
      );
    case "account": // credit-card
      return (
        <Svg>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </Svg>
      );
    case "calendar":
      return (
        <Svg>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </Svg>
      );
    case "plus":
      return (
        <Svg>
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </Svg>
      );
  }
}

function CheckMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

/** A tag or mistake in a menu, drawn as the chip it is in its field (the owner, 2026-12-10: "have the tags in the
 * dropdown just the way they appear in the input"). A long one is cut with "…" inside the chip. */
export function MenuChip({ label, dim }: { label: string; dim?: boolean }) {
  return (
    <span className="pill kmopt-chip">
      <span className="kmopt-name" data-dim={dim ? "" : undefined}>
        {label}
      </span>
    </span>
  );
}

/** A long name is cut with "…": its full name shows as a tooltip, only when it is cut. */
function titleIfCut(e: MouseEvent<HTMLElement>, label: string) {
  const name = e.currentTarget.querySelector<HTMLElement>(".kmopt-name");
  e.currentTarget.title = name && name.scrollWidth > name.clientWidth ? label : "";
}

export type MenuRowProps = {
  label: string;
  /** A short description under the name (Status). */
  hint?: string;
  icon?: ReactNode;
  /** A count, muted, before the check column (Trade log filters). */
  count?: string;
  sel: boolean;
  /** An option that would leave nothing: dimmed, not hidden (Trade log filters). */
  dim?: boolean;
  onPick: () => void;
  onFocus?: (el: HTMLElement) => void;
  /** Extra text after the name, muted (the Pair menu's full names). */
  aside?: string;
  /** Shown as its chip, the way it looks in its field (tags and mistakes). */
  chip?: boolean;
};

/** One option: icon, name (and hint), count, check. */
export function MenuRow({ label, hint, icon, count, sel, dim, onPick, onFocus, aside, chip }: MenuRowProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={sel ? "true" : "false"}
      onClick={onPick}
      onFocus={onFocus ? (e) => onFocus(e.currentTarget) : undefined}
      onMouseEnter={(e) => titleIfCut(e, label)}
      className={hint ? "kit-opt kmopt kmopt-2" : "kit-opt kmopt"}
      data-sel={sel ? "" : undefined}
    >
      {icon ? <span className="kmopt-ic">{icon}</span> : null}
      <span className="kmopt-text">
        {chip ? <MenuChip label={label} dim={dim} /> : (
          <span className="kmopt-name" data-dim={dim ? "" : undefined}>
            {label}
          </span>
        )}
        {hint ? <span className="kmopt-hint">{hint}</span> : null}
      </span>
      {aside ? <span className="kmopt-aside">{aside}</span> : null}
      {count != null && count !== "" ? <span className="kmopt-count num">{count}</span> : null}
      <span className="kmopt-check">{sel ? <CheckMark /> : null}</span>
    </button>
  );
}

/**
 * The line above the options in a filter: "Any setup · 135" while nothing is picked, "1 selected · Clear" once
 * something is. Clear goes back to any.
 */
export function MenuHeader({ any, count, picked, onClear }: { any: string; count?: string; picked: boolean; onClear: () => void }) {
  return (
    <div className="kmhead">
      {picked ? (
        <>
          <span>1 selected</span>
          <span aria-hidden="true">·</span>
          <button type="button" className="kmclear" onClick={onClear}>
            Clear
          </button>
        </>
      ) : (
        <>
          <span>{any}</span>
          {count ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="num">{count}</span>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

/** The hairline between the options and the actions under them. */
export function MenuDivider() {
  return <div role="separator" className="kmdiv" />;
}

/** An action under the options ("New setup", "New account", "Pick dates…"): a link, or a button. */
export function MenuAction({ icon, children, to, onClick }: { icon: ReactNode; children: string; to?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="kmopt-ic">{icon}</span>
      <span className="kmopt-text">
        <span className="kmopt-name">{children}</span>
      </span>
    </>
  );
  return to ? (
    <Link to={to} className="kit-opt kmopt kmact">
      {inner}
    </Link>
  ) : (
    <button type="button" className="kit-opt kmopt kmact" onClick={onClick}>
      {inner}
    </button>
  );
}
