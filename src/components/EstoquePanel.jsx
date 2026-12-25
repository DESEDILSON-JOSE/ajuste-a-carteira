import { useState, useEffect, useCallback } from 'react'
import { bizAPI } from '../utils/bizAPI'

const num = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0

const TIPOS = {
  inicial: 'Estoque inicial', entrada: 'Entrada', saida: 'Saída',
  ajuste: 'Ajuste de contagem', venda: 'Venda', estorno: 'Venda desfeita',
}

export default function EstoquePanel({ product, userId, reload, addToast, onClose }) {
  const [kind, setKind] = useState('entrada')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [moves, setMoves] = useState(null)
  const [saving, setSaving] = useState(false)
  const stock = num(product.stock)

  const load = useCallback(() => bizAPI.getStockMoves(product.id).then(setMoves)
    .catch(err => { setMoves([]); addToast('Não carregou o histórico: ' + err.message, 'error') }), [product.id, addToast])
  useEffect(() => { load() }, [load])

  const save = async () => {
    if (qty === '' || num(qty) < 0) { addToast('Digite a quantidade', 'error'); return }
    // no ajuste digita-se o que foi contado; o movimento é a diferença
    const delta = kind === 'entrada' ? num(qty) : kind === 'saida' ? -num(qty) : num(qty) - stock
    if (!delta) { addToast('O saldo não muda', 'info'); return }
    if (stock + delta < 0 && !window.confirm('O estoque vai ficar negativo. Continuar?')) return
    setSaving(true)
    try {
      await bizAPI.addStockMove(userId, { product_id: product.id, qty: delta, kind, note: note.trim() || null })
      setQty(''); setNote('')
      await Promise.all([reload(), load()])
      addToast('Estoque atualizado')
    } catch (err) { addToast('Não salvou: ' + err.message, 'error') }
    setSaving(false)
  }

  return (
    <div style={{ paddingBottom: 90 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <button className="btn btn-ghost btn-sm" onClick={onClose}>← Voltar</button>
        <span style={{ fontWeight: 700 }}>📦 {product.name}</span>
      </div>
      <div className="card">
        <div className="card-title">Saldo atual: {stock} {product.unit}</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          {[['entrada', '➕ Entrada'], ['saida', '➖ Saída'], ['ajuste', '🔢 Ajuste']].map(([v, l]) => (
            <button key={v} className={`btn btn-sm ${kind === v ? 'btn-dark' : 'btn-ghost'}`} onClick={() => setKind(v)}>{l}</button>
          ))}
        </div>
        <label className="label" htmlFor="est-qty">{kind === 'ajuste' ? 'Quantidade contada agora' : 'Quantidade'}</label>
        <input id="est-qty" className="input" style={{ marginBottom: 10 }} type="number" inputMode="decimal" min="0" value={qty} onChange={e => setQty(e.target.value)} />
        <label className="label" htmlFor="est-note">Motivo / observação</label>
        <input id="est-note" className="input" style={{ marginBottom: 12 }} placeholder={kind === 'entrada' ? 'Ex.: compra do fornecedor' : kind === 'saida' ? 'Ex.: perda, uso próprio' : 'Ex.: contagem do mês'} value={note} onChange={e => setNote(e.target.value)} />
        <button className="btn btn-dark btn-sm" onClick={save} disabled={saving}>{saving ? '...' : '✓ Lançar'}</button>
      </div>
      <div className="card">
        <div className="card-title">Histórico</div>
        {moves === null ? <div style={{ fontSize: 12, color: '#94a3b8' }}>Carregando...</div>
          : moves.length === 0 ? <div style={{ fontSize: 12, color: '#94a3b8' }}>Sem movimentos ainda</div>
          : moves.map(m => (
            <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <div>
                <div style={{ fontSize: 13 }}>{TIPOS[m.kind] || m.kind}</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{new Date(m.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}{m.note ? ` · ${m.note}` : ''}</div>
              </div>
              <b style={{ color: num(m.qty) > 0 ? '#4ade80' : '#ef4444' }}>{num(m.qty) > 0 ? '+' : ''}{num(m.qty)}</b>
            </div>
          ))}
      </div>
    </div>
  )
}
