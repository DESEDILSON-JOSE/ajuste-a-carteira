import { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { R$ } from '../utils/formatters'
import { LOT_META_EVENT, readLotMeta, writeLotMeta, lotMonth, lotTotalOf, sameName, teamFromLots } from '../utils/lotMeta'
import PctSummary from './PctSummary'

const small = { fontSize: 12, color: '#94a3b8' }

export default function FaccaoTotal({ month, onOpenLot }) {
  const { state, saveTeam, addWorker, deleteWorker, deleteTx, addToast } = useApp()
  const { lots, profile } = state
  const saved = profile?.faccao_team || []
  const [team, setTeam] = useState(() => saved.length ? saved : teamFromLots(lots))
  const [name, setName] = useState('')
  const [pct, setPct] = useState('')
  const [busy, setBusy] = useState(false)
  const [, setVersion] = useState(0)

  useEffect(() => {
    const refresh = () => setVersion(v => v + 1)
    window.addEventListener(LOT_META_EVENT, refresh)
    return () => window.removeEventListener(LOT_META_EVENT, refresh)
  }, [])

  const monthLots = lots.map((lot, idx) => ({ lot, idx, meta: readLotMeta(lot.id) }))
    .filter(({ lot, meta }) => lotMonth(lot, meta) === month)
  const total = monthLots.reduce((s, { meta }) => s + lotTotalOf(meta), 0)
  const pieces = monthLots.reduce((s, { meta }) => s + (parseInt(meta.qtd_pecas) || 0), 0)

  // Grava o cadastro e deixa todos os lotes do mês com os mesmos participantes e porcentagens
  const apply = async (next, removed = []) => {
    setBusy(true)
    if (await saveTeam(next)) {
      for (const { lot, idx } of monthLots) {
        const pcts = {}, income = {}, txIds = {}
        const meta = readLotMeta(lot.id)
        Object.assign(pcts, meta.worker_pcts); Object.assign(income, meta.worker_income); Object.assign(txIds, meta.worker_tx_ids)
        for (const member of next) {
          let worker = (lot.workers || []).find(w => sameName(w.name, member.name))
          if (!worker) worker = await addWorker(idx, member.name, lot.id)
          if (worker?.id) pcts[worker.id] = parseFloat(member.pct) || 0
        }
        for (const w of (lot.workers || []).filter(w => removed.some(r => sameName(r, w.name)))) {
          if (txIds[w.id]) await deleteTx(txIds[w.id])
          delete pcts[w.id]; delete income[w.id]; delete txIds[w.id]
          await deleteWorker(idx, w.id)
        }
        writeLotMeta(lot.id, { worker_pcts: pcts, worker_income: income, worker_tx_ids: txIds })
      }
      addToast('Participantes salvos nos lotes do mês')
    }
    setBusy(false)
  }

  const add = () => {
    if (!name.trim()) return addToast('Escreva o nome', 'error')
    if (team.some(t => sameName(t.name, name))) return addToast('Essa pessoa já está cadastrada', 'error')
    const next = [...team, { id: Date.now().toString(36), name: name.trim(), pct: parseFloat(pct) || 0 }]
    setTeam(next); setName(''); setPct('')
    apply(next)
  }

  const remove = (member) => {
    if (!window.confirm(`Remover ${member.name} de Facção Total e dos lotes deste mês?`)) return
    const next = team.filter(t => t.id !== member.id)
    setTeam(next)
    apply(next, [member.name])
  }

  const changed = JSON.stringify(team) !== JSON.stringify(saved)

  return (
    <div>
      <div className="card">
        <div className="card-title">🏭 Lotes do mês</div>
        {monthLots.length === 0 && <div style={{ ...small, textAlign: 'center', padding: 10 }}>Nenhum lote neste mês</div>}
        {monthLots.map(({ lot, idx, meta }) => (
          <button key={lot.id} onClick={() => onOpenLot(idx)} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '10px 0', background: 'none', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.06)', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 600, fontSize: 13 }}>{lot.name}</span>
              <span style={small}>{parseInt(meta.qtd_pecas) || 0} pç × {R$(parseFloat(meta.valor_unitario) || 0)}</span>
            </span>
            <span style={{ fontWeight: 700, color: '#4ade80', whiteSpace: 'nowrap' }}>{R$(lotTotalOf(meta))}</span>
          </button>
        ))}
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, fontWeight: 700 }}>
          <span>TOTAL ({monthLots.length} lotes · {pieces} pç)</span>
          <span style={{ color: '#4ade80' }}>{R$(total)}</span>
        </div>
      </div>

      <div className="card">
        <div className="card-title">👥 Participantes</div>
        <div style={{ ...small, marginBottom: 10 }}>Cadastre uma vez. Vale para todos os lotes do mês e para os novos.</div>
        {team.map(m => (
          <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 14 }}>{m.name}</span>
            <input className="input" type="number" inputMode="decimal" aria-label={`Porcentagem de ${m.name}`} value={m.pct || ''} placeholder="0" onChange={e => setTeam(t => t.map(x => x.id === m.id ? { ...x, pct: e.target.value } : x))} style={{ width: 70, marginBottom: 0, flex: 'none' }} />
            <span style={small}>%</span>
            <span style={{ width: 90, textAlign: 'right', fontWeight: 700, color: '#4ade80', fontSize: 13 }}>{R$(total * (parseFloat(m.pct) || 0) / 100)}</span>
            <button onClick={() => remove(m)} disabled={busy} aria-label={`Remover ${m.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}>🗑</button>
          </div>
        ))}
        {team.length > 0 && <PctSummary pcts={team.map(t => t.pct)} total={total} />}
        {team.length > 0 && (changed || monthLots.some(({ lot }) => team.some(t => !(lot.workers || []).some(w => sameName(w.name, t.name))))) && (
          <button className="btn btn-dark btn-full" style={{ marginTop: 8 }} onClick={() => apply(team)} disabled={busy}>{busy ? 'Salvando...' : '✓ Salvar e aplicar nos lotes do mês'}</button>
        )}
        <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
          <input className="input" placeholder="Nome da pessoa" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} style={{ marginBottom: 0, flex: 1, minWidth: 0 }} />
          <input className="input" type="number" inputMode="decimal" placeholder="%" aria-label="Porcentagem do novo participante" value={pct} onChange={e => setPct(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} style={{ marginBottom: 0, width: 70, flex: 'none' }} />
        </div>
        <button className="btn btn-ghost btn-full" style={{ marginTop: 8 }} onClick={add} disabled={busy}>+ Adicionar participante</button>
      </div>
    </div>
  )
}
