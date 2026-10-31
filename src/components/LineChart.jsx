import { useState } from 'react'
import { formatDate } from '../lib/dates'

// Gráfico de linha simples em SVG. points: [{ date: 'YYYY-MM-DD', value: number }]
export default function LineChart({ points, unit = '', height = 190 }) {
  const [selected, setSelected] = useState(points.length - 1)
  if (points.length === 0) return null

  const W = 340
  const H = height
  const pad = { top: 18, right: 16, bottom: 26, left: 40 }
  const values = points.map((p) => p.value)
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (min === max) {
    min -= 1
    max += 1
  }
  const range = max - min
  min -= range * 0.1
  max += range * 0.1

  const x = (i) =>
    points.length === 1 ? (pad.left + W - pad.right) / 2 : pad.left + (i * (W - pad.left - pad.right)) / (points.length - 1)
  const y = (v) => pad.top + (1 - (v - min) / (max - min)) * (H - pad.top - pad.bottom)

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ')
  const area = `${line} L${x(points.length - 1)},${H - pad.bottom} L${x(0)},${H - pad.bottom} Z`
  const ticks = [max, (max + min) / 2, min]
  const sel = points[Math.min(selected, points.length - 1)]
  const fmt = (v) => Number(v.toFixed(1)).toLocaleString('pt-BR')

  return (
    <div className="chart">
      <div className="chart__value">
        <strong>{fmt(sel.value)} {unit}</strong>
        <span className="muted"> em {formatDate(sel.date)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart__svg" role="img" aria-label="Gráfico de evolução">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className="chart__grid" />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" className="chart__label">{fmt(t)}</text>
          </g>
        ))}
        <path d={area} className="chart__area" />
        <path d={line} className="chart__line" />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.value)}
            r={i === selected ? 6 : 4}
            className={`chart__dot ${i === selected ? 'chart__dot--active' : ''}`}
            onClick={() => setSelected(i)}
          />
        ))}
        <text x={x(0)} y={H - 6} textAnchor="start" className="chart__label">
          {formatDate(points[0].date, { day: '2-digit', month: 'short' })}
        </text>
        {points.length > 1 && (
          <text x={x(points.length - 1)} y={H - 6} textAnchor="end" className="chart__label">
            {formatDate(points[points.length - 1].date, { day: '2-digit', month: 'short' })}
          </text>
        )}
      </svg>
    </div>
  )
}
