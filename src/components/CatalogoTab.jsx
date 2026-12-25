import { useState } from 'react'
import { bizAPI } from '../utils/bizAPI'
import { R$ } from '../utils/formatters'
import EstoquePanel from './EstoquePanel'

// Campos com coluna própria: name, type, price, cost, unit, stock. O restante vai em details.
const num = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0

const UNIDADES = {
  produto: ['un', 'peça', 'par', 'kit', 'pacote', 'caixa', 'rolo', 'm', 'm²', 'kg', 'g', 'L', 'ml'],
  servico: ['serviço', 'peça', 'h', 'dia', 'mês', 'visita', 'un', 'm', 'm²'],
}

const SECOES = {
  produto: [
    ['Identificação', [
      ['name', 'Nome do produto *', 'Ex.: Calça jeans'], ['code', 'Código / Referência', 'Ex.: V4454'],
      ['barcode', 'Código de barras'], ['category', 'Categoria', 'Ex.: Vestuário'],
      ['brand', 'Marca'], ['supplier', 'Fornecedor'],
      ['size', 'Tamanho', 'P, M, G, 38...'], ['color', 'Cor'],
      ['ncm', 'NCM (nota fiscal)'], ['description', 'Descrição', '', 'area'],
    ]],
    ['Preço e custo', [
      ['unit', 'Unidade de venda', '', 'unit'], ['price', 'Preço de venda (R$)', '0,00', 'number'],
      ['purchase_cost', 'Custo de compra ou produção (R$)', '0,00', 'number'], ['extra_cost', 'Embalagem, frete e outros (R$)', '0,00', 'number'],
    ]],
    ['Estoque', [
      ['stock', 'Estoque atual', '0', 'number'], ['min_stock', 'Estoque mínimo', '0', 'number'],
      ['location', 'Onde está guardado'],
    ]],
  ],
  servico: [
    ['Identificação', [
      ['name', 'Nome do serviço *', 'Ex.: Conserto de máquina'], ['code', 'Código'],
      ['category', 'Categoria', 'Ex.: Manutenção'], ['description', 'O que está incluso', '', 'area'],
    ]],
    ['Preço e custo', [
      ['unit', 'Cobrado por', '', 'unit'], ['price', 'Preço cobrado (R$)', '0,00', 'number'],
      ['hours', 'Tempo de execução (horas)', '0', 'number'], ['hour_cost', 'Custo da hora de trabalho (R$)', '0,00', 'number'],
      ['material_cost', 'Material usado (R$)', '0,00', 'number'], ['extra_cost', 'Deslocamento e outros (R$)', '0,00', 'number'],
      ['commission', 'Comissão sobre o preço (%)', '0', 'number'],
    ]],
    ['Prazo e garantia', [
      ['deadline', 'Prazo de entrega', 'Ex.: 3 dias'], ['warranty', 'Garantia', 'Ex.: 90 dias'],
      ['responsible', 'Responsável'], ['notes', 'Observações', '', 'area'],
    ]],
  ],
}

const custoTotal = (type, f) => type === 'produto'
  ? num(f.purchase_cost) + num(f.extra_cost)
  : num(f.material_cost) + num(f.extra_cost) + num(f.hours) * num(f.hour_cost) + num(f.price) * num(f.commission) / 100

const paraForm = (p) => {
  const d = p.details || {}
  const form = { ...d, name: p.name || '', unit: p.unit || 'un', price: String(p.price || ''), stock: String(p.stock || '') }
  // itens antigos só tinham o custo total
  if (!p.details || !Object.keys(p.details).length) form[p.type === 'servico' ? 'material_cost' : 'purchase_cost'] = String(p.cost || '')
  return form
}

export default function CatalogoTab({ biz }) {
  const { products, userId, reload, addToast } = biz
  const [edit, setEdit] = useState(null) // { id, type, form }
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState('todos')
  const [search, setSearch] = useState('')
  const [stockId, setStockId] = useState(null)
  const [onlyLow, setOnlyLow] = useState(false)

  const novo = (type) => setEdit({ id: null, type, form: { unit: type === 'produto' ? 'un' : 'serviço' } })
  const set = (k, v) => setEdit(e => ({ ...e, form: { ...e.form, [k]: v } }))

  // sem mínimo definido, só avisa quando acaba
  const emFalta = (p) => p.type === 'produto' && num(p.stock) <= num(p.details?.min_stock)
  const itens = products.filter(p => p.type === 'produto')
  const valorCusto = itens.reduce((s, p) => s + Math.max(num(p.stock), 0) * num(p.cost), 0)
  const valorVenda = itens.reduce((s, p) => s + Math.max(num(p.stock), 0) * num(p.price), 0)
  const faltando = itens.filter(emFalta).length

  const term = search.trim().toLowerCase()
  const filtered = products.filter(p =>
    (filter === 'todos' || p.type === filter) &&
    (!onlyLow || emFalta(p)) &&
    (!term || [p.name, p.details?.code, p.details?.category, p.details?.barcode].some(v => (v || '').toLowerCase().includes(term))))

  const save = async () => {
    const { id, type, form } = edit
    if (!form.name?.trim()) { addToast('Digite o nome', 'error'); return }
    const { name, unit, price, stock, ...details } = form
    const data = {
      name: name.trim(), type, unit, details,
      price: num(price), cost: Math.round(custoTotal(type, form) * 100) / 100,
    }
    setSaving(true)
    try {
      if (id) await bizAPI.updateProduct(id, data)
      else {
        // o saldo só muda por movimento, para ficar no histórico
        const created = await bizAPI.addProduct(userId, { ...data, stock: 0 })
        if (type === 'produto' && num(stock)) await bizAPI.addStockMove(userId, { product_id: created.id, qty: num(stock), kind: 'inicial' })
      }
      setEdit(null)
      await reload()
      addToast(id ? 'Alterações salvas' : `${type === 'produto' ? 'Produto' : 'Serviço'} cadastrado`)
    } catch (err) { addToast('Não salvou: ' + err.message, 'error') }
    setSaving(false)
  }

  const remove = async (p) => {
    if (!window.confirm(`Remover "${p.name}" do catálogo?`)) return
    try {
      await bizAPI.softDeleteProduct(p.id)
      await reload()
      addToast('Item removido')
    } catch (err) { addToast('Não removeu: ' + err.message, 'error') }
  }

  const renderField = ([key, label, placeholder, kind]) => {
    const value = edit.form[key] ?? ''
    const id = `cat-${key}`
    return (
      <div key={key} style={kind === 'area' || key === 'name' ? { gridColumn: '1 / -1' } : { minWidth: 0 }}>
        <label className="label" htmlFor={id}>{label}</label>
        {kind === 'unit' ? (
          <select id={id} className="input" value={value} onChange={e => set(key, e.target.value)}>
            {[...new Set([...UNIDADES[edit.type], value].filter(Boolean))].map(u => <option key={u} value={u}>{u}</option>)}
          </select>
        ) : kind === 'area' ? (
          <textarea id={id} className="input" rows={2} value={value} onChange={e => set(key, e.target.value)} />
        ) : (
          <input id={id} className="input" type={kind === 'number' ? 'number' : 'text'} inputMode={kind === 'number' ? 'decimal' : undefined} placeholder={placeholder} value={value} onChange={e => set(key, e.target.value)} />
        )}
      </div>
    )
  }

  const stockProduct = products.find(p => p.id === stockId)
  if (stockProduct) return <EstoquePanel product={stockProduct} userId={userId} reload={reload} addToast={addToast} onClose={() => setStockId(null)} />

  if (edit) {
    const cost = custoTotal(edit.type, edit.form)
    const price = num(edit.form.price)
    const profit = price - cost
    return (
      <div className="card" style={{ marginBottom: 90 }}>
        <div className="card-title">{edit.id ? '✏️ Editar' : '➕ Novo'} {edit.type === 'produto' ? 'produto' : 'serviço'}</div>
        {SECOES[edit.type].map(([titulo, campos]) => (
          <div key={titulo} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#60a5fa', margin: '6px 0 8px' }}>{titulo}</div>
            <div className="g2" style={{ gap: 8 }}>{campos.filter(c => !(edit.id && c[0] === 'stock')).map(renderField)}</div>
          </div>
        ))}
        <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 12, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span>Custo total: <b>{R$(cost)}</b></span>
          <span>Lucro: <b style={{ color: profit >= 0 ? '#4ade80' : '#ef4444' }}>{R$(profit)}</b></span>
          {price > 0 && <span>Margem: <b>{(profit / price * 100).toFixed(1)}%</b></span>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-dark btn-sm" onClick={save} disabled={saving}>{saving ? '...' : '✓ Salvar'}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}>Cancelar</button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ paddingBottom: 90 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button className="btn btn-sm btn-dark" style={{ flex: 1 }} onClick={() => novo('produto')}>➕ Cadastrar produto</button>
        <button className="btn btn-sm btn-dark" style={{ flex: 1 }} onClick={() => novo('servico')}>➕ Cadastrar serviço</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        {[['todos', 'Todos'], ['produto', '📦 Produtos'], ['servico', '🔧 Serviços']].map(([v, l]) => (
          <button key={v} className={`btn btn-sm ${filter === v ? 'btn-dark' : 'btn-ghost'}`} onClick={() => setFilter(v)}>{l}</button>
        ))}
      </div>
      {itens.length > 0 && (
        <div className="card" style={{ marginBottom: 10 }}>
          <div className="card-title">📊 Estoque</div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13, color: '#94a3b8', marginBottom: 8 }}>
            <span>Valor no custo: <b style={{ color: '#f1f5f9' }}>{R$(valorCusto)}</b></span>
            <span>Valor de venda: <b style={{ color: '#4ade80' }}>{R$(valorVenda)}</b></span>
          </div>
          <button className={`btn btn-sm ${onlyLow ? 'btn-dark' : 'btn-ghost'}`} onClick={() => setOnlyLow(v => !v)}>⚠️ Repor: {faltando} {faltando === 1 ? 'produto' : 'produtos'}</button>
        </div>
      )}
      {products.length > 0 && <input className="input" style={{ marginBottom: 10 }} placeholder="🔍 Buscar por nome, código ou categoria" value={search} onChange={e => setSearch(e.target.value)} />}

      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
          <div style={{ fontSize: 40 }}>📦</div>
          <div style={{ marginTop: 8, fontWeight: 600 }}>{products.length ? 'Nada encontrado' : 'Nenhum item cadastrado'}</div>
        </div>
      ) : filtered.map(p => {
        const d = p.details || {}
        const margem = num(p.price) > 0 ? (num(p.price) - num(p.cost)) / num(p.price) * 100 : null
        const baixo = emFalta(p)
        return (
          <div key={p.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)', padding: '12px 14px', marginBottom: 8, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{p.type === 'servico' ? '🔧' : '📦'} {p.name}</div>
              <div style={{ display: 'flex', gap: 14, fontSize: 13, flexWrap: 'wrap', marginTop: 4 }}>
                <span style={{ color: '#4ade80', fontWeight: 600 }}>{R$(p.price)}</span>
                {num(p.cost) > 0 && <span style={{ color: '#94a3b8' }}>Custo: {R$(p.cost)}</span>}
                {margem !== null && <span style={{ color: margem >= 30 ? '#4ade80' : '#f59e0b' }}>{margem.toFixed(0)}% margem</span>}
              </div>
              <div style={{ fontSize: 11, color: baixo ? '#f59e0b' : '#94a3b8', marginTop: 3 }}>
                {[d.code, d.category, p.unit, p.type === 'produto' ? `Estoque: ${num(p.stock)}${baixo ? (num(p.stock) <= 0 ? ' ⚠️ zerado' : ' ⚠️ baixo') : ''}` : d.deadline].filter(Boolean).join(' · ')}
              </div>
            </div>
            {p.type === 'produto' && <button onClick={() => setStockId(p.id)} aria-label={`Estoque de ${p.name}`} className="btn btn-ghost btn-sm" style={{ fontSize: 11 }}>Estoque</button>}
            <button onClick={() => setEdit({ id: p.id, type: p.type === 'servico' ? 'servico' : 'produto', form: paraForm(p) })} aria-label={`Editar ${p.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15 }}>✏️</button>
            <button onClick={() => remove(p)} aria-label={`Remover ${p.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontSize: 16 }}>🗑</button>
          </div>
        )
      })}
    </div>
  )
}
