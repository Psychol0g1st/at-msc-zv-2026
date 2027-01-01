import { useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import { content, type VisualView } from "../lib/content";
import { cx } from "../lib/util";
import { Sketch } from "./Sketch";
import { Baseline, Correlation, FitAndLoss, Margin, MatrixProduct, NormalTails, RankValley, Sigmoid } from "./Plots";

const views = {
  fit: FitAndLoss, rank: RankValley, matrix: MatrixProduct, correlation: Correlation,
  normal: NormalTails, baseline: Baseline, sigmoid: Sigmoid, margin: Margin,
} satisfies Record<VisualView, () => React.ReactNode>;

export const visualsFor = (id: string) => content.visuals.filter((v) => v.subs.includes(id)).sort((a, b) => Number("view" in b) - Number("view" in a));

export function Visualizations({ id, className }: { id: string; className?: string }) {
  const figures = visualsFor(id);
  const [picked, setPicked] = useState<string>();
  const current = figures.find((v) => v.id === picked) ?? figures[0];
  if (!current) return null;
  const View = "view" in current ? views[current.view] : null;
  return <section aria-label="Ábrák és kísérletek" className={cx("min-w-0", className)} data-visual-panel>
    <h2 className="flex items-center gap-2 font-serif text-lg font-semibold"><ChartNoAxesCombined size={19} className="shrink-0 text-accent" aria-hidden />Ábrák és kísérletek</h2>
    {figures.length > 1 && <div role="group" aria-label="Ábra kiválasztása" className="mt-3 flex flex-wrap gap-1.5">
      {figures.map((v) => <button key={v.id} type="button" className={cx("btn min-w-0 px-2.5 py-1 text-left leading-tight", current.id === v.id && "border-accent bg-tint text-accent")} aria-pressed={current.id === v.id} data-visual-choice={v.id} onClick={() => setPicked(v.id)}>{v.title}</button>)}
    </div>}
    <div key={current.id} data-visual={current.id}>
      {"view" in current && View ? <figure className="mt-3 min-w-0 rounded-lg border border-line bg-sunken p-3 sm:p-4">
        <figcaption className="mb-3"><h3 className="font-serif text-lg font-semibold">{current.title}</h3><p className="mt-1 text-sm text-muted">{current.lead}</p></figcaption>
        <View />
        <p className="mt-3 border-t border-line pt-3 text-sm">{current.takeaway}</p>
      </figure> : "kind" in current && <Sketch diagram={current} />}
    </div>
  </section>;
}
