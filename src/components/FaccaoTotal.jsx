import { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { R$ } from '../utils/formatters'
import { LOT_META_EVENT, readLotMeta, writeLotMeta, lotMonth, lotTotalOf, sameName, teamFromLots } from '../utils/lotMeta'
import PctSummary from './PctSummary'
import { receitaMarker, legacyReceitas } from '../utils/faccaoReceita'

const small = { fontSize: 12, color: '#94a3b8' }

export default function FaccaoTotal({ month, onOpenLot }) {
  const { state, saveTeam, addWorker, deleteWorker, deleteTx, addToast } = useApp()
  const { transactions } = state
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

  // Liga/desliga o envio do total do mês desta pessoa para as Receitas
  const toggleReceita = async (member) => {
    const active = !member.receita
    const next = team.map(t => t.id === member.id ? { ...t, receita: active } : t)
    const mine = transactions.filter(t => t.notes === receitaMarker(member, month))
    const old = legacyReceitas(member, month, monthLots, transactions)
    if (active) {
      if (total * (parseFloat(member.pct) || 0) <= 0) addToast('Sem valor ainda: será lançado quando houver porcentagem e lotes', 'info')
      if (old.length && !window.confirm(`${member.name} já tem ${old.length} lançamento(s) de facção neste mês (${R$(old.reduce((s, t) => s + (parseFloat(t.value) || 0), 0))}). Eles serão substituídos por um só, com o total do mês. Continuar?`)) return
    }
    setBusy(true)
    if (await saveTeam(next)) {
      setTeam(next)
      for (const t of active ? old : [...old, ...mine]) await deleteTx(t.id)
      if (!active) addToast(`${member.name} saiu das Receitas do mês`)
    }
    setBusy(false)
  }

  const remove = (member) => {
    if (!window.confirm(`Remover ${member.name} de Facção Total e dos lotes deste mês?`)) return
    const next = team.filter(t => t.id !== member.id)
    setTeam(next)
    transactions.filter(t => t.notes === receitaMarker(member, month)).forEach(t => deleteTx(t.id))
    apply(next, [member.name])
  }

  const changed = JSON.stringify(team) !== JSON.stringify(saved)

  return (
    <div>
      <div className="card">
        <div className="card-title">🧵 Produção Geral do Mês</div>
        <div className="scroll-x">
          <table className="tbl">
            <thead><tr><th>REF</th><th>Produção</th><th>Cliente</th><th>Qtd</th><th>Vl/Pç</th><th>Total</th></tr></thead>
            <tbody>
              {monthLots.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', ...small, padding: '10px 0' }}>Nenhum lote neste mês</td></tr>
              )}
              {monthLots.map(({ lot, idx, meta }) => {
                const ref = lot.name.split(' - ')[0] || lot.name
                const prod = lot.name.split(' - ').slice(1).join(' - ') || lot.name
                const qty = parseInt(meta.qtd_pecas) || 0
                const unit = parseFloat(meta.valor_unitario) || 0
                return (
                  <tr key={lot.id} onClick={() => onOpenLot(idx)} style={{ cursor: 'pointer' }}>
                    <td style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>{ref}</td>
                    <td style={{ fontSize: 11 }}>{prod}</td>
                    <td style={{ fontSize: 11 }}>{meta.client || '—'}</td>
                    <td style={{ fontSize: 11 }}>{qty || '—'}</td>
                    <td style={{ fontSize: 11 }}>{unit > 0 ? R$(unit) : '—'}</td>
                    <td style={{ fontWeight: 700, color: '#4ade80', fontSize: 12 }}>{lotTotalOf(meta) > 0 ? R$(lotTotalOf(meta)) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5} style={{ textAlign: 'right', fontWeight: 600, fontSize: 12 }}>TOTAL DO MÊS</td>
                <td style={{ fontWeight: 700, color: '#4ade80' }}>{R$(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-title">👥 Participantes</div>
        <div style={{ ...small, marginBottom: 10 }}>Cadastre uma vez. Vale para todos os lotes do mês e para os novos.</div>
        {team.map(m => (
          <div key={m.id} style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 14 }}>{m.name}</span>
            <input className="input" type="number" inputMode="decimal" aria-label={`Porcentagem de ${m.name}`} value={m.pct || ''} placeholder="0" onChange={e => setTeam(t => t.map(x => x.id === m.id ? { ...x, pct: e.target.value } : x))} style={{ width: 70, marginBottom: 0, flex: 'none' }} />
            <span style={small}>%</span>
            <span style={{ width: 90, textAlign: 'right', fontWeight: 700, color: '#4ade80', fontSize: 13 }}>{R$(total * (parseFloat(m.pct) || 0) / 100)}</span>
            <button onClick={() => remove(m)} disabled={busy} aria-label={`Remover ${m.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}>🗑</button>
          </div>
          <button onClick={() => toggleReceita(m)} disabled={busy} aria-pressed={!!m.receita} style={{ fontSize: 11, padding: '5px 12px', borderRadius: 20, border: 'none', cursor: 'pointer', background: m.receita ? 'rgba(74,222,128,0.2)' : 'rgba(255,255,255,0.08)', color: m.receita ? '#4ade80' : '#94a3b8', fontWeight: m.receita ? 700 : 400 }}>
            {m.receita ? '💰 Nas Receitas: ligado' : '➕ Enviar para Receitas'}
          </button>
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
