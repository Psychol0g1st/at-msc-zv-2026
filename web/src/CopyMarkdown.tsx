import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cx } from "./lib/util";

// A vágólap API tiltva lehet, különösen fájlból megnyitott oldalon.
function legacyCopy(text: string) {
  const active = document.activeElement as HTMLElement | null;
  const selection = document.getSelection();
  const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
  const input = document.createElement("textarea");
  input.value = text;
  input.readOnly = true;
  input.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.append(input);
  try {
    input.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    input.remove();
    active?.focus({ preventScroll: true });
    selection?.removeAllRanges();
    ranges.forEach((range) => selection?.addRange(range));
  }
}

export function CopyMarkdown({ label, getText, className }: { label: string; getText: () => string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const fallback = useRef<HTMLTextAreaElement>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);
  useEffect(() => { if (manual) fallback.current?.select(); }, [manual]);

  const copy = async () => {
    const text = getText().trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (!legacyCopy(text)) { setManual(text); return; }
    }
    setManual("");
    setCopied(true);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div className={className}>
      <button type="button" className={cx("btn", copied && "text-green")} aria-label={label} title="Másolás Markdown-formátumban" onClick={copy}>
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? "Másolva" : label}
      </button>
      <span role="status" className="sr-only">{copied ? "A Markdown a vágólapon van." : ""}</span>
      {manual && <label className="mt-2 block text-sm text-muted">A böngésző nem engedte a másolást. Másold ki innen:
        <textarea ref={fallback} className="field mt-1 block w-full min-w-0 font-mono" rows={4} readOnly value={manual} />
      </label>}
    </div>
  );
}
