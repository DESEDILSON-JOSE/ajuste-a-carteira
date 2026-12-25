// Dados do lote (cliente, quantidade, valores, datas, porcentagens).
// Ficam no aparelho para a tela responder na hora e são salvos no banco (lots.meta)
// para aparecerem iguais no celular e no computador.
import { lotsAPI } from './api'

export const LOT_META_EVENT = 'lot-meta-changed'
const key = (id) => `lot_meta_${id}`
const dirtyKey = (id) => `lot_meta_dirty_${id}`
const syncedKey = (id) => `lot_meta_synced_${id}`
const timers = {}

const get = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const set = (k, v) => { try { localStorage.setItem(k, v) } catch {} }
const del = (k) => { try { localStorage.removeItem(k) } catch {} }

export const readLotMeta = (lotId) => {
  try { return JSON.parse(get(key(lotId)) || '{}') } catch { return {} }
}

const push = async (lotId) => {
  const sent = get(key(lotId))
  try {
    await lotsAPI.update(lotId, { meta: readLotMeta(lotId) })
    if (get(key(lotId)) === sent) del(dirtyKey(lotId))
  } catch (e) { console.error('Lote não sincronizado', e) }
}

export const writeLotMeta = (lotId, updates) => {
  const next = { ...readLotMeta(lotId), ...updates }
  set(key(lotId), JSON.stringify(next))
  set(dirtyKey(lotId), '1')
  set(syncedKey(lotId), '1')
  clearTimeout(timers[lotId])
  timers[lotId] = setTimeout(() => push(lotId), 500)
  window.dispatchEvent(new Event(LOT_META_EVENT))
  return next
}

const filled = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null))

// Chamado ao carregar os lotes
export const syncLotMeta = (lots) => {
  (lots || []).forEach(lot => {
    const local = readLotMeta(lot.id)
    const remote = lot.meta || {}
    const hasLocal = Object.keys(local).length > 0
    const hasRemote = Object.keys(remote).length > 0
    if (get(dirtyKey(lot.id))) { push(lot.id); return }
    if (!get(syncedKey(lot.id)) && hasLocal) {
      // primeira vez neste aparelho: junta o que foi digitado aqui com o que está no banco
      const merged = { ...local, ...filled(remote) }
      for (const k of ['worker_pcts', 'worker_income', 'worker_tx_ids']) {
        if (local[k] || remote[k]) merged[k] = { ...local[k], ...remote[k] }
      }
      set(key(lot.id), JSON.stringify(merged))
      set(syncedKey(lot.id), '1')
      if (JSON.stringify(merged) !== JSON.stringify(remote)) { set(dirtyKey(lot.id), '1'); push(lot.id) }
      return
    }
    if (hasRemote) { set(key(lot.id), JSON.stringify(remote)); set(syncedKey(lot.id), '1') }
    else if (hasLocal) { set(dirtyKey(lot.id), '1'); push(lot.id) }
  })
}

// Mês do lote: data de entrada; sem ela, o mês em que foi criado
export const lotMonth = (lot, meta = readLotMeta(lot.id)) =>
  (meta.entry_date || lot.month || lot.created_at || '').substring(0, 7)

export const lotTotalOf = (meta) =>
  (parseInt(meta.qtd_pecas) || 0) * (parseFloat(meta.valor_unitario) || 0)

export const sameName = (a, b) => (a || '').toLowerCase().trim() === (b || '').toLowerCase().trim()

// Participantes já cadastrados dentro de lotes antigos (um por nome, com a última porcentagem)
export const teamFromLots = (lots) => {
  const team = []
  lots.forEach(l => {
    const pcts = readLotMeta(l.id).worker_pcts || {}
    ;(l.workers || []).forEach(w => {
      const found = team.find(t => sameName(t.name, w.name))
      const pct = parseFloat(pcts[w.id]) || 0
      if (!found) team.push({ id: w.id, name: w.name, pct })
      else if (pct) found.pct = pct
    })
  })
  return team
}
