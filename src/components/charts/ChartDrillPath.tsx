export type DrillLevel = { id: string; label: string }

export function ChartDrillPath({ levels, onBackTo }: {
  levels: readonly DrillLevel[]; onBackTo: (index: number) => void
}) {
  return <nav className="chart-drill-path" aria-label="Grafik ayrıntı düzeyleri">
    <ol>
      {levels.map((level, index) => <li key={level.id}>
        {index === levels.length - 1
          ? <span aria-current="step">{level.label}</span>
          : <button type="button" className="text-action" onClick={() => onBackTo(index)}>{level.label}</button>}
      </li>)}
    </ol>
  </nav>
}
