import { LOTS } from "@/lib/model/lotProjects";

export function LotSwitcher({ width, onSwitch }: { width: number; onSwitch?: (width: number) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 text-xs font-semibold">
      <span className="text-muted-foreground">Workspace</span>
      <select
        aria-label="Pilih workspace tanah"
        className="min-h-10 cursor-pointer bg-transparent text-primary focus-visible:outline-primary md:min-h-8"
        value={width}
        disabled={!onSwitch}
        onChange={e => onSwitch?.(Number(e.target.value))}
      >
        {LOTS.map(lot => (
          <option className="bg-[#161a21] text-white" key={lot.id} value={lot.width}>
            {lot.width}×17 m · {lot.floors} lantai
          </option>
        ))}
      </select>
    </label>
  );
}
