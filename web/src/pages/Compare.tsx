import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { content, type Matrix } from "../lib/content";
import { cx } from "../lib/util";
import { Page, Section, Title } from "../ui";

function Table({ m, hide }: { m: Matrix; hide: boolean }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full min-w-[44rem] border-collapse text-sm">
        <thead>
          <tr>{m.columns.map((c) => <th key={c} scope="col" className="border-b border-line px-4 py-3 text-left font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody>
          {m.rows.map((r, ri) => (
            <tr key={ri} className="border-b border-line last:border-0">
              {r.map((cell, ci) => {
                const key = `${ri}-${ci}`;
                if (ci === 0) return <th key={key} scope="row" className="px-4 py-3 text-left align-top font-semibold">{cell}</th>;
                const covered = hide && !open.has(key);
                return (
                  <td key={key} className={cx("align-top", covered ? "p-1.5" : "px-4 py-3")}>
                    {covered ? <button type="button" onClick={() => setOpen(new Set(open).add(key))} aria-label={`${r[0]}, ${m.columns[ci]}: megmutatás`} className="block min-h-11 w-full rounded-sm bg-sunken hover:bg-tint" /> : cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Compare() {
  const [hide, setHide] = useState(false);
  return (
    <Page>
      <Title lead="Ami hasonlít, azt keveri össze az ember. Takard el a cellákat, mondd ki, mi van alattuk, és csak utána kattints.">Összehasonlítás</Title>
      <button type="button" className="btn" aria-pressed={hide} onClick={() => setHide(!hide)}>{hide ? <><Eye size={17} /> Mindent mutat</> : <><EyeOff size={17} /> Cellák eltakarása</>}</button>
      {content.matrices.map((m) => (
        <Section key={m.id} title={m.title}><Table key={String(hide)} m={m} hide={hide} /></Section>
      ))}
    </Page>
  );
}
