// Trade log entries: List view rows and Grid view cards, the row menu (Change date, Exclude / Include in
// stats, Delete) and the drop zone for a trade from MT5 with no charts. Markup from prototype/Main.dc.html.
import { useRef, useState, type ClipboardEvent, type DragEvent, type MouseEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Entry } from "../../lib/types";
import { placeholderKey, type Story } from "../../lib/story";
import { dateTime } from "../../lib/format";
import { isImage, rowFacts, thumbs, type Thumbs } from "../../lib/tradelog";
import { returnFocus } from "./FilterMenu";
import { landingClass } from "../../components/primitives/landing";
import { DetailIcon, type DetailIconName } from "../story/detailIcons";
import { IcBook, IcCalendar, IcChangeDate, IcExcluded, IcImage, IcMic, IcMore, IcStats, IcStatus, IcTrash } from "./icons";

export type RowActions = {
  menuOpen: boolean;
  dateOpen: boolean;
  toggleMenu: () => void;
  openDate: () => void;
  close: () => void;
  saveDate: (date: string, time: string) => void;
  toggleExcluded: () => void;
  remove: () => void;
  addCharts: (files: File[]) => void;
};

const TONE = { profit: "var(--profit)", loss: "var(--loss)", flat: "var(--text-1)", muted: "var(--text-2)" } as const;
const story = (e: Entry) => `/story/${e.id}`;

const closer = (onClick: () => void) => (
  <button type="button" aria-label="Close menu" tabIndex={-1} onClick={onClick} style={{ position: "fixed", inset: 0, zIndex: 4, background: "transparent", border: 0, padding: 0, cursor: "default" }} />
);

const itemStyle = { font: "inherit", fontSize: "14px", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", color: "var(--text-1)", background: "transparent", border: 0, borderRadius: "var(--r-md)", padding: "0 12px", minHeight: "32px", cursor: "pointer", width: "100%" } as const;

function DateDialog({ e, a }: { e: Entry; a: RowActions }) {
  const [draft, setDraft] = useState(`${e.date}T${e.time}`);
  // Same rule as the story's date (DESIGN.md › Date and time): no Save, no Escape to undo, no toast. What's set is
  // kept when the picker closes (click away, Enter or Escape alike), then the row moves to its place.
  const save = () => {
    if (!draft || draft === `${e.date}T${e.time}` || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(draft)) return a.close();
    const [d, t] = draft.split("T");
    a.saveDate(d, t.slice(0, 5));
  };
  return (
    <>
      {closer(save)}
      <div role="dialog" aria-label="Change date" className="kmenu" style={{ position: "absolute", zIndex: 6, top: "calc(100% + 6px)", display: "flex", flexDirection: "column", boxSizing: "border-box", right: 0, width: "260px", gap: "8px", transformOrigin: "top right" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "14px", color: "var(--text-2)" }}>
          Date and time
          <input
            type="datetime-local"
            value={draft}
            onChange={(ev) => setDraft(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter") save();
            }}
            style={{ font: "inherit", fontSize: "14px", color: "var(--text-1)", background: "var(--surface-inset)", border: "1px solid var(--border)", borderRadius: "var(--r-md)", padding: "8px 12px", colorScheme: "dark" }}
          />
        </label>

      </div>
    </>
  );
}

/** The more button and its menu or Change date dialog (one of them at a time). */
function RowMenu({ e, a }: { e: Entry; a: RowActions }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <span style={{ position: "relative", display: "inline-flex" }} onClickCapture={(ev) => (ev.target as HTMLElement).closest(".kmenu") && returnFocus(ref.current)}>
      <button
        ref={ref}
        className="kmore"
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={a.menuOpen || a.dateOpen ? "true" : "false"}
        onClick={a.toggleMenu}
        style={{ width: "32px", height: "32px", border: 0, borderRadius: "var(--r-md)", background: a.menuOpen ? "var(--surface-pressed)" : "transparent", color: "var(--text-1)", cursor: "pointer", fontSize: "16px", letterSpacing: "1px", position: "relative", zIndex: 5, lineHeight: "24px" }}
      >
        <IcMore />
      </button>
      {a.menuOpen ? (
        <>
          {closer(a.close)}
          <div role="menu" aria-label={`${e.pair} actions`} className="kmenu" style={{ position: "absolute", zIndex: 6, top: "calc(100% + 6px)", padding: "8px", display: "flex", flexDirection: "column", gap: "2px", boxSizing: "border-box", right: 0, width: "220px", transformOrigin: "top right" }}>
            <button type="button" role="menuitem" aria-haspopup="dialog" className="kit-opt" onClick={a.openDate} style={itemStyle}>
              <span className="mi">
                <IcChangeDate />
                <span>Change date</span>
              </span>
            </button>
            <button type="button" role="menuitem" className="kit-opt" onClick={a.toggleExcluded} style={itemStyle}>
              <span className="mi">
                <IcStats />
                <span>{e.excluded ? "Include in stats" : "Exclude from stats"}</span>
              </span>
            </button>
            <button type="button" role="menuitem" className="kit-opt" onClick={a.remove} style={{ ...itemStyle, color: "var(--loss)" }}>
              <span className="mi">
                <IcTrash />
                <span>Delete</span>
              </span>
            </button>
          </div>
        </>
      ) : null}
      {a.dateOpen ? <DateDialog e={e} a={a} /> : null}
    </span>
  );
}

/** Drop zone that is also a file picker (behaviour kit, "File drops"); paste works while it has focus. */
function DropZone({ a, grid, tile }: { a: RowActions; grid?: boolean; tile?: boolean }) {
  const [over, setOver] = useState(false);
  const images = (list: FileList | null | undefined) => [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
  const onDrop = (ev: DragEvent) => {
    ev.preventDefault();
    setOver(false);
    const f = images(ev.dataTransfer?.files);
    if (f.length) a.addCharts(f);
  };
  const onPaste = (ev: ClipboardEvent) => {
    const f = images(ev.clipboardData?.files);
    if (f.length) {
      ev.preventDefault();
      a.addCharts(f);
    }
  };
  const base = { minWidth: 0, border: "1.5px dashed var(--border-strong)", borderRadius: "var(--r-md)", color: "var(--text-1)", cursor: "copy", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "14px", fontWeight: 500, background: over ? "var(--surface-hover)" : undefined } as const;
  return (
    <label
      className="kdrop"
      onDragOver={(ev) => {
        ev.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      onPaste={onPaste}
      title={tile ? "Drop, paste or choose charts" : undefined}
      style={grid || tile ? { ...base, position: "relative", aspectRatio: "16 / 9", ...(tile ? { color: "var(--text-2)" } : {}) } : { ...base, position: "relative", flex: 2, aspectRatio: "32 / 9" }}
    >
      <IcImage />
      {/* A row's tile is a chart's size: the words are for screen readers and the tooltip (DESIGN.md › Trade log rows). */}
      <span className={tile ? "ksr" : undefined}>Drop, paste or choose charts</span>
      {grid || tile ? null : <span style={{ fontSize: "12px", lineHeight: "16px", fontWeight: 400, color: "var(--text-3)" }}>It still counts</span>}
      <input
        type="file"
                title=""
        accept="image/*"
        multiple
        onChange={(ev) => {
          const f = images(ev.target.files);
          if (f.length) a.addCharts(f);
          ev.target.value = "";
        }}
        // The whole zone is the picker: the input covers it, invisible (a click anywhere opens it).
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, padding: 0, opacity: 0, cursor: "pointer" }}
      />
    </label>
  );
}

function Chart({ c }: { c: string }) {
  if (isImage(c)) return <img src={c} alt="Your chart" loading="lazy" decoding="async" style={{ display: "block", width: "100%", aspectRatio: "16 / 9", objectFit: "contain", borderRadius: "var(--r-md)" }} />;
  return (
    <svg viewBox="0 0 320 180" aria-hidden="true" style={{ display: "block", width: "100%", height: "auto" }}>
      <use href={`#${c}`} />
    </svg>
  );
}

function DirChip({ e }: { e: Entry }) {
  if (e.status === "Analysis")
    return <span className="kchip" style={{ color: "var(--voice)", borderColor: "var(--voice-border)" }}>Analysis</span>;
  if (!e.dir) return null;
  return <span className="kchip">{e.dir}</span>;
}


/**
 * A click anywhere on an entry opens its story (owner's request, DESIGN.md). Clicks on the entry's own
 * controls (links, buttons, the drop zone, menus) keep their own action, and selecting text opens nothing.
 * Keyboard users open it with the pair link, which stays the entry's one tab stop for this.
 */
function useOpenOnClick(to: string) {
  const nav = useNavigate();
  return (ev: MouseEvent<HTMLElement>) => {
    if (ev.defaultPrevented || ev.button !== 0) return;
    const t = ev.target as HTMLElement;
    if (t.closest('a, button, input, label, textarea, select, [role="menu"], [role="dialog"], [role="listbox"], .kmenu')) return;
    if (window.getSelection()?.toString()) return;
    nav(to);
  };
}

/**
 * An entry without charts shows the drop zone, except a very short trade: the prompt above the list already
 * asks one question about it, and it isn't asked for charts anywhere (DESIGN.md › Very short trade).
 */
const asksCharts = (e: Entry, t: Thumbs) => t.n === 0 && !e.shortTrade;

export function ListRow({ e, a, fresh, acct = true }: { e: Entry; a: RowActions; fresh?: boolean; acct?: boolean }) {
  // Calm rows (the owner, 2026-11-29, after journaling apps on Mobbin): the pair line, one quiet line of details,
  // your tags, and one chart. The usual is left unsaid: no
  // "Taken", "Followed" or "Unsorted"; the account only when there's more than one. DESIGN.md › Trade log rows.
  const f = rowFacts(e);
  const t = thumbs(e);
  const open = useOpenOnClick(story(e));
  const analysis = e.status === "Analysis";
  const setup = !analysis && e.setup && e.setup !== "Unsorted" ? e.setup : "";
  // Your notes stay on the story (the owner, 2026-11-29: "remove" the line of your words). An analysis keeps its
  // plan, as it always had: it's the analysis itself.
  const words = analysis ? (e.plan ?? "").trim() : "";
  // Each detail says what it is (the owner, 2026-12-10: "watched", the setup and the account "can't be recognized
  // for their role"): the status sits beside the direction, where a taken trade shows its R, and the setup and
  // account carry the same icons as on the story page. DESIGN.md › Trade log rows: what each detail is.
  const meta: { k: string; text: string; icon?: DetailIconName }[] = [
    { k: "when", text: f.when },
    { k: "setup", text: setup, icon: "setup" as const },
    { k: "acct", text: f.hasAcct && (acct || e.also) ? f.acct : "", icon: "account" as const },
    { k: "mt5", text: f.mt5 },
    { k: "excl", text: e.excluded ? "Excluded from stats" : "" },
  ].filter((m) => m.text);
  const slot = f.res || f.statusLabel;
  const lead = t.list[t.list.length - 1];
  const more = t.n > 1 ? `+${t.n - 1} ${t.n - 1 === 1 ? "chart" : "charts"}` : "";
  return (
    <li className={fresh ? "krow trow kjrow kbatch" : "krow trow kjrow"} onClick={open}>
      <div className="kjrow-text">
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <Link to={story(e)} className="num" style={{ fontSize: "14px", fontWeight: 500, textDecoration: "none" }}>
            {e.pair}
          </Link>
          <DirChip e={e} />
          <span className="num" style={{ fontSize: "14px", fontWeight: 500, color: TONE[f.resTone] }}>
            {slot}
          </span>
        </div>
        {words ? (
          <span className="kjrow-words" title={words}>
            {words}
          </span>
        ) : null}
        <span className="kjrow-meta num">
          <span className="kjrow-one">
            {meta.map((m, i) => (
              <span key={m.k} className="kjrow-fact">
                {i ? <span className="kjrow-sep" aria-hidden="true">·</span> : null}
                {m.icon ? (
                  <span className="kjrow-ic" title={m.icon === "setup" ? "Setup" : "Account"}>
                    <DetailIcon name={m.icon} />
                    <span className="ksr">{m.icon === "setup" ? "Setup: " : "Account: "}</span>
                  </span>
                ) : null}
                {m.text}
              </span>
            ))}
          </span>
        </span>
        {!analysis && e.tags.length ? (
          // Tags as quiet filled chips, so each reads as one thing at a glance (the owner, 2026-12-10, picking A: "A is
          // better"). DESIGN.md › Trade log rows: tags.
          <span className="kjrow-meta kjrow-tagline">
            <span className="ksr">Tags:</span>
            <span className="kjrow-tags">
              {e.tags.map((t, i) => (
                <span key={t} className="kjrow-tag">
                  {t}
                  {i < e.tags.length - 1 ? <span className="ksr">, </span> : null}
                </span>
              ))}
            </span>
          </span>
        ) : null}
      </div>
      <div className="kjrow-chart">
        {lead ? (
          <div key={lead} className={`chart${landingClass(lead)}`}>
            <Chart c={lead} />
          </div>
        ) : asksCharts(e, t) ? (
          <DropZone a={a} tile />
        ) : null}
      </div>
      <span className="kjrow-more">{more}</span>
      <div className="trow-act kjrow-act">
        {f.noNote ? (
          <Link to={story(e)} className="btn btn-q kjrow-note" style={{ padding: "0 12px", fontWeight: 500 }} aria-label={`Add a note to ${e.pair}, ${f.when}`}>
            <IcMic />
            <span className="kjrow-note-t">Add a note</span>
          </Link>
        ) : null}
        <RowMenu e={e} a={a} />
      </div>
    </li>
  );
}

export function GridCard({ e, a, fresh }: { e: Entry; a: RowActions; fresh?: boolean }) {
  const f = rowFacts(e);
  const t = thumbs(e);
  const open = useOpenOnClick(story(e));
  return (
    <li className={fresh ? "card tcard kbatch" : "card tcard"} onClick={open} style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", padding: "12px", borderRadius: "var(--r-card)", minWidth: 0 }}>
      {asksCharts(e, t) ? <DropZone a={a} grid /> : null}
      {t.grid ? (
        <span key={t.grid} className={`chart${landingClass(t.grid)}`} style={{ display: "block" }}>
          <Chart c={t.grid} />
        </span>
      ) : asksCharts(e, t) ? null : (
        // A card that isn't asked for charts (a very short trade) keeps the chart's place, drawn as the Dashboard's
        // empty setup thumbnail, so its pair line and "…" line up with the cards beside it (first ui-polish audit).
        <span aria-hidden="true" style={{ display: "block", aspectRatio: "16 / 9", borderRadius: "var(--r-md)", border: "1px dashed var(--border)", boxSizing: "border-box" }} />
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <Link to={story(e)} style={{ fontSize: "14px", fontWeight: 500, textDecoration: "none", color: "var(--text-1)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {e.pair}
          </Link>
          <DirChip e={e} />
        </span>
        <span className="num" style={{ fontSize: "14px", fontWeight: 500, color: TONE[f.resTone], whiteSpace: "nowrap" }}>
          {f.gres}
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <span style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
          <span className="kfact kfact-s">
            <span className="kfact-ic">
              <IcCalendar s={14} />
            </span>
            <span className="ksr">Date:</span>
            <span className="kfact-t" title={f.when}>
              {f.when}
            </span>
          </span>
          {e.excluded ? (
            <span className="kfact kfact-s">
              <span className="kfact-ic">
                <IcExcluded />
              </span>
              <span className="kfact-t" title="Excluded from stats">
                Excluded from stats
              </span>
            </span>
          ) : null}
          {f.gridSetup && e.setup !== "Unsorted" ? (
            <span className="kfact kfact-s">
              <span className="kfact-ic">
                <IcBook s={14} />
              </span>
              <span className="ksr">Setup:</span>
              <span className="kfact-t" title={f.gridLine}>
                {f.gridLine}
              </span>
            </span>
          ) : e.status === "Analysis" && f.gridLine ? (
            // An analysis says "Before trading" with the status icon, as its list row does (first ui-polish audit).
            <span className="kfact kfact-s">
              <span className="kfact-ic">
                <IcStatus s={14} />
              </span>
              <span className="ksr">Status:</span>
              <span className="kfact-t" title={f.gridLine}>
                {f.gridLine}
              </span>
            </span>
          ) : null}
        </span>
        <RowMenu e={e} a={a} />
      </div>
    </li>
  );
}

/**
 * The new story you left without saving (DESIGN.md › Saved draft): one at most, at the top of the list whatever the
 * filters and sort, never counted. "Draft" sits where a result or status goes; a click opens it where you left off
 * (New chart story resumes it). Its menu has Delete only, with Undo.
 */
export type DraftActions = { menuOpen: boolean; toggleMenu: () => void; close: () => void; remove: () => void };

function DraftMenu({ a }: { a: DraftActions }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <span style={{ position: "relative", display: "inline-flex" }} onClickCapture={(ev) => (ev.target as HTMLElement).closest(".kmenu") && returnFocus(ref.current)}>
      <button
        ref={ref}
        className="kmore"
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={a.menuOpen ? "true" : "false"}
        onClick={a.toggleMenu}
        style={{ width: "32px", height: "32px", border: 0, borderRadius: "var(--r-md)", background: a.menuOpen ? "var(--surface-pressed)" : "transparent", color: "var(--text-1)", cursor: "pointer", fontSize: "16px", letterSpacing: "1px", position: "relative", zIndex: 5, lineHeight: "24px" }}
      >
        <IcMore />
      </button>
      {a.menuOpen ? (
        <>
          {closer(a.close)}
          <div role="menu" aria-label="Draft actions" className="kmenu" style={{ position: "absolute", zIndex: 6, top: "calc(100% + 6px)", padding: "8px", display: "flex", flexDirection: "column", gap: "2px", boxSizing: "border-box", right: 0, width: "220px", transformOrigin: "top right" }}>
            <button type="button" role="menuitem" className="kit-opt" onClick={a.remove} style={{ ...itemStyle, color: "var(--loss)" }}>
              <span className="mi">
                <IcTrash />
                <span>Delete</span>
              </span>
            </button>
          </div>
        </>
      ) : null}
    </span>
  );
}

const draftName = (s: Story) => s.pair || "New chart story";
/** The draft's latest chart: an image you added, or (sample journal) the drawing a saved story of it would show. */
const draftLead = (s: Story) => {
  const c = s.charts[s.charts.length - 1];
  return c && !isImage(c) ? placeholderKey(s.dir, s.r) : c;
};

function DraftChip({ s }: { s: Story }) {
  if (s.status === "Analysis") return <span className="kchip" style={{ color: "var(--voice)", borderColor: "var(--voice-border)" }}>Analysis</span>;
  return s.dir ? <span className="kchip">{s.dir}</span> : null;
}

export function DraftRow({ s, a, acct }: { s: Story; a: DraftActions; acct: boolean }) {
  const open = useOpenOnClick("/new");
  const when = dateTime(s.date, s.time);
  const setup = s.status !== "Analysis" && s.setup && s.setup !== "Unsorted" ? s.setup : "";
  const meta: { k: string; text: string; icon?: DetailIconName }[] = [
    { k: "when", text: when },
    { k: "setup", text: setup, icon: "setup" as const },
    { k: "acct", text: acct ? s.account : "", icon: "account" as const },
  ].filter((m) => m.text);
  const n = s.charts.length;
  const lead = draftLead(s);
  return (
    <li className="krow trow kjrow kdraft" onClick={open}>
      <div className="kjrow-text">
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <Link to="/new" className="num" style={{ fontSize: "14px", fontWeight: 500, textDecoration: "none" }}>
            {draftName(s)}
          </Link>
          <DraftChip s={s} />
          <span style={{ fontSize: "14px", fontWeight: 500, color: "var(--text-2)" }}>Draft</span>
        </div>
        <span className="kjrow-meta num">
          <span className="kjrow-one">
            {meta.map((m, i) => (
              <span key={m.k} className="kjrow-fact">
                {i ? <span className="kjrow-sep" aria-hidden="true">·</span> : null}
                {m.icon ? (
                  <span className="kjrow-ic" title={m.icon === "setup" ? "Setup" : "Account"}>
                    <DetailIcon name={m.icon} />
                    <span className="ksr">{m.icon === "setup" ? "Setup: " : "Account: "}</span>
                  </span>
                ) : null}
                {m.text}
              </span>
            ))}
          </span>
        </span>
        {s.status !== "Analysis" && s.tags.length ? (
          <span className="kjrow-meta kjrow-tagline">
            <span className="ksr">Tags:</span>
            <span className="kjrow-tags">
              {s.tags.map((t, i) => (
                <span key={t} className="kjrow-tag">
                  {t}
                  {i < s.tags.length - 1 ? <span className="ksr">, </span> : null}
                </span>
              ))}
            </span>
          </span>
        ) : null}
      </div>
      <div className="kjrow-chart">
        {lead ? (
          <div className="chart">
            <Chart c={lead} />
          </div>
        ) : null}
      </div>
      <span className="kjrow-more">{n > 1 ? `+${n - 1} ${n - 1 === 1 ? "chart" : "charts"}` : ""}</span>
      <div className="trow-act kjrow-act">
        <DraftMenu a={a} />
      </div>
    </li>
  );
}

export function DraftCard({ s, a }: { s: Story; a: DraftActions }) {
  const open = useOpenOnClick("/new");
  const when = dateTime(s.date, s.time);
  const lead = draftLead(s);
  return (
    <li className="card tcard kdraft" onClick={open} style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", padding: "12px", borderRadius: "var(--r-card)", minWidth: 0 }}>
      {lead ? (
        <span className="chart" style={{ display: "block" }}>
          <Chart c={lead} />
        </span>
      ) : (
        <span aria-hidden="true" style={{ display: "block", aspectRatio: "16 / 9", borderRadius: "var(--r-md)", border: "1px dashed var(--border)", boxSizing: "border-box" }} />
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <Link to="/new" style={{ fontSize: "14px", fontWeight: 500, textDecoration: "none", color: "var(--text-1)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {draftName(s)}
          </Link>
          <DraftChip s={s} />
        </span>
        <span style={{ fontSize: "14px", fontWeight: 500, color: "var(--text-2)", whiteSpace: "nowrap" }}>Draft</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
        <span className="kfact kfact-s">
          <span className="kfact-ic">
            <IcCalendar s={14} />
          </span>
          <span className="ksr">Date:</span>
          <span className="kfact-t" title={when}>
            {when}
          </span>
        </span>
        <DraftMenu a={a} />
      </div>
    </li>
  );
}
