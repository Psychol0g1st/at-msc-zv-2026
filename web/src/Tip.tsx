import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { content } from "./lib/content";
import { href } from "./lib/router";

type Open = { el: HTMLElement; rect: DOMRect; kind: "abbr" | "foundation"; id: string };
const GAP = 6;
const EDGE = 8;

/** A rejtett válasz nem árulhatja el a megoldást. */
function target(e: Event): HTMLElement | null {
  const el = e.target instanceof Element ? e.target.closest<HTMLElement>("abbr[data-ab], span[data-found]") : null;
  return el && !el.closest("[data-quiet], details:not([open]) > summary") ? el : null;
}
function rectAt(el: HTMLElement, y: number) {
  const rects = [...el.getClientRects()];
  return rects.find((r) => y >= r.top && y <= r.bottom) ?? rects[0] ?? el.getBoundingClientRect();
}
function opened(el: HTMLElement, y?: number): Open {
  return { el, rect: y === undefined ? el.getBoundingClientRect() : rectAt(el, y), kind: el.hasAttribute("data-found") ? "foundation" : "abbr", id: el.dataset.found ?? el.dataset.ab ?? "" };
}

/** Egyetlen buborék az egész oldalra. */
export function Tip() {
  const [open, setOpen] = useState<Open | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const keyboardOpen = useRef(false);
  const current = useRef<Open | null>(null);
  current.current = open;

  useEffect(() => {
    let timer = 0;
    const later = (fn: () => void, ms: number) => { clearTimeout(timer); timer = window.setTimeout(fn, ms); };
    const close = () => { clearTimeout(timer); setOpen(null); };
    const inside = (node: EventTarget | null) => node instanceof Node && !!box.current?.contains(node);
    const focused = () => inside(document.activeElement) || document.activeElement === current.current?.el;
    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = target(e);
      if (el) later(() => { if (!focused() && el.matches(":hover")) setOpen(opened(el, e.clientY)); }, 120);
      else if (inside(e.target)) clearTimeout(timer);
      else later(() => { if (!focused()) setOpen(null); }, 180);
    };
    const tap = (e: MouseEvent) => {
      if (inside(e.target)) return;
      const el = target(e);
      const touch = (e as PointerEvent).pointerType === "touch";
      if (touch && el && !el.closest("a, button, label, summary")) {
        clearTimeout(timer);
        setOpen(opened(el, e.clientY));
      } else if (touch || !el) close();
    };
    const focusin = (e: FocusEvent) => {
      const el = target(e);
      if (el) { clearTimeout(timer); setOpen(opened(el)); }
      else if (inside(e.target)) clearTimeout(timer);
      else close();
    };
    const focusout = () => later(() => {
      if (!focused() && !box.current?.matches(":hover") && !current.current?.el.matches(":hover")) setOpen(null);
    }, 0);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (inside(document.activeElement)) current.current?.el.focus();
        close();
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      const el = target(e);
      if (!el?.dataset.found) return;
      e.preventDefault();
      clearTimeout(timer);
      keyboardOpen.current = true;
      setOpen(opened(el));
    };
    const leave = () => { if (!focused()) close(); };
    const scroll = (e: Event) => { if (!inside(e.target)) setOpen(null); };
    document.addEventListener("pointerover", over);
    document.addEventListener("click", tap);
    document.addEventListener("focusin", focusin);
    document.addEventListener("focusout", focusout);
    document.addEventListener("keydown", key);
    document.addEventListener("pointerleave", leave);
    document.addEventListener("scroll", scroll, { capture: true, passive: true });
    addEventListener("hashchange", close);
    addEventListener("resize", close);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("click", tap);
      document.removeEventListener("focusin", focusin);
      document.removeEventListener("focusout", focusout);
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("scroll", scroll, { capture: true });
      removeEventListener("hashchange", close);
      removeEventListener("resize", close);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !box.current) return setPos(null);
    const { offsetWidth: w, offsetHeight: h } = box.current;
    const { rect } = open;
    const above = rect.top - h - GAP;
    const height = document.documentElement.clientHeight;
    setPos({
      left: Math.max(EDGE, Math.min(rect.left + rect.width / 2 - w / 2, document.documentElement.clientWidth - w - EDGE)),
      top: Math.max(EDGE, Math.min(above >= EDGE ? above : rect.bottom + GAP, height - h - EDGE)),
    });
  }, [open]);

  useLayoutEffect(() => {
    if (!pos || !open || !keyboardOpen.current) return;
    keyboardOpen.current = false;
    box.current?.querySelector("a")?.focus({ preventScroll: true });
  }, [pos, open]);

  if (!open || !open.el.isConnected || open.el.closest("[data-quiet]")) return null;
  const a = open.kind === "abbr" ? content.abbr[Number(open.id)] : undefined;
  const foundation = open.kind === "foundation" ? content.foundations.find((item) => item.id === open.id) : undefined;
  if (!a && !foundation) return null;
  return (
    <div ref={box} role={foundation ? "dialog" : "tooltip"} aria-label={foundation?.term} style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }} className="fixed z-50 w-max max-w-[min(21rem,calc(100vw-1rem))] max-h-[calc(100vh-1rem)] overflow-auto rounded-md border border-line bg-surface px-3.5 py-2.5 text-left font-sans text-sm font-normal leading-snug text-ink shadow-[0_6px_24px_rgb(0_0_0/0.16)]">
      {a && <><p className="font-semibold">{a.full}</p>{a.hu && <p className="text-accent">{a.hu}</p>}<p className="mt-1.5 text-muted">{a.note}</p></>}
      {foundation && <><p className="font-semibold">{foundation.term}</p><p className="mt-1.5 text-muted">{foundation.short}</p><a className="mt-1.5 inline-block text-accent underline" href={href(`fogalmak/alapok/${encodeURIComponent(foundation.id)}`)}>Részletes magyarázat</a></>}
    </div>
  );
}
