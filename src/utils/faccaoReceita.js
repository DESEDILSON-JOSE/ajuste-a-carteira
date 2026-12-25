// Participante com "Enviar para Receitas" ligado tem UMA receita por mês,
// com o total que ele ganha em todos os lotes daquele mês.
import { useState, useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext'
import { todayStr, MONTHS } from './formatters'
import { LOT_META_EVENT, readLotMeta, lotMonth, lotTotalOf } from './lotMeta'

export const receitaMarker = (member, month) => `faccao:${member.id}:${month}`

// Lançamentos do botão antigo, que era por lote
export const legacyReceitas = (member, month, monthLots, transactions) => {
  const ids = monthLots.flatMap(({ meta }) => Object.values(meta.worker_tx_ids || {}))
  const prefix = `facção – ${member.name}`.toLowerCase()
  return transactions.filter(t => {
    if (t.notes !== 'Receita de facção') return false
    const desc = (t.description || '').toLowerCase()
    if (desc !== prefix && !desc.startsWith(prefix + ' (')) return false
    return ids.includes(t.id) || (t.date || '').startsWith(month)
  })
}

export default function useFaccaoReceita() {
  const { state, addTx, updateTx, deleteTx } = useApp()
  const { lots, profile, transactions } = state
  const [tick, setTick] = useState(0)
  const running = useRef(false)

  useEffect(() => {
    const refresh = () => setTick(t => t + 1)
    window.addEventListener(LOT_META_EVENT, refresh)
    return () => window.removeEventListener(LOT_META_EVENT, refresh)
  }, [])

  useEffect(() => {
    const members = (profile?.faccao_team || []).filter(m => m.receita)
    if (!members.length) return
    // espera a digitação terminar antes de lançar
    const timer = setTimeout(async () => {
      if (running.current) return setTick(t => t + 1)
      running.current = true
      const month = todayStr().slice(0, 7)
      const total = lots.reduce((sum, lot) => {
        const meta = readLotMeta(lot.id)
        return lotMonth(lot, meta) === month ? sum + lotTotalOf(meta) : sum
      }, 0)
      const label = `${MONTHS[Number(month.slice(5)) - 1]}/${month.slice(0, 4)}`
      for (const member of members) {
        const value = Math.round(total * (parseFloat(member.pct) || 0)) / 100
        const [current, ...extras] = transactions.filter(t => t.notes === receitaMarker(member, month))
        for (const t of extras) await deleteTx(t.id)
        if (value <= 0) { if (current) await deleteTx(current.id) }
        else if (!current) {
          await addTx({ type: 'income', description: `Facção – ${member.name} · ${label}`, value, date: todayStr(), category: 'Negócio', account: 'Pix', paid: true, notes: receitaMarker(member, month) })
        } else if (Math.abs(parseFloat(current.value) - value) >= 0.01) {
          await updateTx(current.id, { value })
        }
      }
      running.current = false
    }, 900)
    return () => clearTimeout(timer)
  }, [lots, profile?.faccao_team, transactions, tick]) // eslint-disable-line
}
