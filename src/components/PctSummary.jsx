import { R$ } from '../utils/formatters'

export default function PctSummary({ pcts, total }) {
  const used = Math.round(pcts.reduce((s, p) => s + (parseFloat(p) || 0), 0) * 100) / 100
  const left = Math.round((100 - used) * 100) / 100
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 12, padding: '8px 12px', borderRadius: 8, background: left < 0 ? 'rgba(239,68,68,0.12)' : 'rgba(255,255,255,0.05)', color: left < 0 ? '#f87171' : '#94a3b8' }}>
      <span>Distribuído: <strong>{used}%</strong>{total > 0 && ` (${R$(total * used / 100)})`}</span>
      <span>{left < 0 ? `⚠️ Passou ${-left}% de 100%` : <>Sobra: <strong>{left}%</strong>{total > 0 && ` (${R$(total * left / 100)})`}</>}</span>
    </div>
  )
}
