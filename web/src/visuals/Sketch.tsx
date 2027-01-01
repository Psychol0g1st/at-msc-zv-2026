import { useId } from 'react';

export type SketchDiagram = {
  kind: 'flow' | 'branch' | 'bars' | 'timeline';
  title: string;
  lead: string;
  takeaway: string;
  nodes?: { label: string; note: string }[];
  branches?: { label: string; note: string }[];
  bars?: { label: string; value: number }[];
  unit?: string;
  marks?: { label: string; at: number; note: string }[];
  domain?: [number, number];
};

const card = 'min-w-0 rounded-md border border-line bg-surface px-3 py-2';
const note = 'mt-1 text-sm text-muted';

function Flow({ nodes }: { nodes: NonNullable<SketchDiagram['nodes']> }) {
  return (
    <ol className="ml-3 border-l-2 border-line pl-5">
      {nodes.map((node, i) => (
        <li key={i} className="relative pb-3 last:pb-0">
          <span aria-hidden="true" className="absolute -left-[1.7rem] top-3 h-3 w-3 rounded-full border-2 border-accent bg-surface" />
          <div className={card}><strong>{node.label}</strong><p className={note}>{node.note}</p></div>
        </li>
      ))}
    </ol>
  );
}

function Branch({ root, branches }: { root?: { label: string; note: string }; branches: NonNullable<SketchDiagram['branches']> }) {
  return (
    <div>
      {root && <div className={`${card} border-accent`}><strong>{root.label}</strong><p className={note}>{root.note}</p></div>}
      <ul className="ml-4 border-l-2 border-line pt-3 pl-5">
        {branches.map((branch, i) => (
          <li key={i} className="relative pb-3 last:pb-0">
            <span aria-hidden="true" className="absolute -left-5 top-5 w-5 border-t-2 border-line" />
            <div className={card}><strong>{branch.label}</strong><p className={note}>{branch.note}</p></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ bars, unit }: { bars: NonNullable<SketchDiagram['bars']>; unit?: string }) {
  const min = Math.min(0, ...bars.map(bar => bar.value));
  const max = Math.max(0, ...bars.map(bar => bar.value));
  const range = max - min || 1;
  const zero = ((0 - min) / range) * 100;
  return (
    <ul className="space-y-3">
      {bars.map((bar, i) => {
        const end = ((bar.value - min) / range) * 100;
        return (
          <li key={i}>
            <div className="flex flex-wrap justify-between gap-x-3 text-sm"><strong>{bar.label}</strong><span>{bar.value}{unit ? ` ${unit}` : ''}</span></div>
            <div aria-hidden="true" className="relative mt-1 h-5 rounded-sm bg-sunken">
              <div className="absolute inset-y-0 bg-accent" style={{ left: `${Math.min(zero, end)}%`, width: `${Math.abs(end - zero)}%` }} />
              <div className="absolute inset-y-0 w-px bg-ink" style={{ left: `min(${zero}%, calc(100% - 1px))` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Timeline({ marks, domain, unit }: { marks: NonNullable<SketchDiagram['marks']>; domain?: [number, number]; unit?: string }) {
  const values = marks.map(mark => mark.at);
  const start = domain ? Math.min(...domain, ...values) : Math.min(...values, 0);
  const end = domain ? Math.max(...domain, ...values) : Math.max(...values, 0);
  const range = end - start || 1;
  const format = (value: number) => `${value}${unit ? ` ${unit}` : ''}`;
  return (
    <div>
      <div aria-hidden="true" className="px-2 pt-2">
        <div className="relative h-5">
          <div className="absolute top-2 left-0 right-0 border-t-2 border-line" />
          {marks.map((mark, i) => <span key={i} className="absolute top-1 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-accent" style={{ left: `${((mark.at - start) / range) * 100}%` }} />)}
        </div>
        <div className="flex justify-between gap-2 text-xs text-muted"><span>{format(start)}</span><span>{format(end)}</span></div>
      </div>
      <ol className="mt-3 space-y-2">
        {marks.map((mark, i) => <li key={i} className={card}><div className="flex flex-wrap justify-between gap-x-3"><strong>{mark.label}</strong><span className="text-sm text-accent">{format(mark.at)}</span></div><p className={note}>{mark.note}</p></li>)}
      </ol>
    </div>
  );
}

export function Sketch({ diagram }: { diagram: SketchDiagram }) {
  const titleId = useId();
  return (
    <figure aria-labelledby={titleId} className="my-5 min-w-0 rounded-lg border border-line bg-sunken p-4 text-ink sm:p-5">
      <figcaption className="mb-4"><h3 id={titleId} className="text-lg font-semibold">{diagram.title}</h3><p className="mt-1 text-sm text-muted">{diagram.lead}</p></figcaption>
      {diagram.kind === 'flow' && <Flow nodes={diagram.nodes ?? []} />}
      {diagram.kind === 'branch' && <Branch root={diagram.nodes?.[0]} branches={diagram.branches ?? []} />}
      {diagram.kind === 'bars' && <Bars bars={diagram.bars ?? []} unit={diagram.unit} />}
      {diagram.kind === 'timeline' && <Timeline marks={diagram.marks ?? []} domain={diagram.domain} unit={diagram.unit} />}
      <p className="mt-4 border-l-2 border-accent pl-3 text-sm font-semibold">{diagram.takeaway}</p>
    </figure>
  );
}

export default Sketch;
