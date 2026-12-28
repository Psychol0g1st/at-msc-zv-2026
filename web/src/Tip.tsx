import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { content } from "./lib/content";

type Open = { i: number; rect: DOMRect };
const GAP = 6;
const EDGE = 8;

/** Az a rövidítés, amelyre a mutató került. Rejtett válasz mellett nincs, különben elárulná a megoldást. */
function target(e: Event): HTMLElement | null {
  const el = e.target instanceof Element ? e.target.closest<HTMLElement>("abbr[data-ab]") : null;
  return el && !el.closest("[data-quiet], details:not([open]) > summary") ? el : null;
}
/** Sortörésnél két téglalapja is van: azt vesszük, amelyik a mutató alatt van. */
function rectAt(el: HTMLElement, y: number) {
  const rects = [...el.getClientRects()];
  return rects.find((r) => y >= r.top && y <= r.bottom) ?? rects[0] ?? el.getBoundingClientRect();
}

/** Egyetlen buborék az egész oldalra: egérrel rámutatásra, érintésre koppintásra nyílik. */
export function Tip() {
  const [open, setOpen] = useState<Open | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    const later = (fn: () => void, ms: number) => { clearTimeout(timer); timer = window.setTimeout(fn, ms); };
    const close = () => { clearTimeout(timer); setOpen(null); };
    const inside = (e: Event) => !!box.current?.contains(e.target as Node);

    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = target(e);
      if (el) later(() => { if (el.matches(":hover")) setOpen({ i: Number(el.dataset.ab), rect: rectAt(el, e.clientY) }); }, 120);
      else if (inside(e)) clearTimeout(timer); // a buborékra át lehet menni, onnan másolni is lehet
      else later(() => setOpen(null), 180);
    };
    const tap = (e: MouseEvent) => {
      if (inside(e)) return;
      const el = target(e);
      const touch = (e as PointerEvent).pointerType === "touch";
      if (touch && el && !el.closest("a, button, label, summary")) {
        clearTimeout(timer);
        setOpen({ i: Number(el.dataset.ab), rect: rectAt(el, e.clientY) });
      } else if (touch || !el) close();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    // Az időzítőt nem állítja le: ha görgetés után a mutató alatt marad a szó, a buborék megjelenik.
    const scroll = (e: Event) => { if (!inside(e)) setOpen(null); };

    document.addEventListener("pointerover", over);
    document.addEventListener("click", tap);
    document.addEventListener("keydown", key);
    document.addEventListener("pointerleave", close);
    document.addEventListener("scroll", scroll, { capture: true, passive: true });
    addEventListener("hashchange", close);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("click", tap);
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerleave", close);
      document.removeEventListener("scroll", scroll, { capture: true });
      removeEventListener("hashchange", close);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !box.current) return setPos(null);
    const { offsetWidth: w, offsetHeight: h } = box.current;
    const { rect } = open;
    const above = rect.top - h - GAP;
    setPos({
      left: Math.max(EDGE, Math.min(rect.left + rect.width / 2 - w / 2, document.documentElement.clientWidth - w - EDGE)),
      top: above >= EDGE ? above : rect.bottom + GAP,
    });
  }, [open]);

  if (!open) return null;
  const a = content.abbr[open.i];
  if (!a) return null;
  return (
    <div ref={box} role="tooltip" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }} className="fixed z-50 w-max max-w-[min(21rem,calc(100vw-1rem))] rounded-md border border-line bg-surface px-3.5 py-2.5 text-left font-sans text-sm font-normal leading-snug text-ink shadow-[0_6px_24px_rgb(0_0_0/0.16)]">
      <p className="font-semibold">{a.full}</p>
      {a.hu && <p className="text-accent">{a.hu}</p>}
      <p className="mt-1.5 text-muted">{a.note}</p>
    </div>
  );
}
