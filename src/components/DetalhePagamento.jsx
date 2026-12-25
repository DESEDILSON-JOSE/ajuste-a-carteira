import { useState } from 'react'
import FechamentoCartao from './FechamentoCartao'
import { CARTAO, periodoDa } from '../utils/fatura'
import { R$, CAT_ICON, fmtDate, ACCOUNT_ICON } from '../utils/formatters'

// Sempre aparecem; as outras formas só quando têm lançamento no período
const PRINCIPAIS = ['Dinheiro', 'Cartão de Crédito', 'Pix', 'Cartão de Débito']

const soma = (lista) => lista.reduce((s, t) => s + (parseFloat(t.value) || 0), 0)
const porData = (a, b) => b.date.localeCompare(a.date) || (a.description || '').localeCompare(b.description || '', 'pt-BR')

function Lista({ titulo, itens, cor, sinal }) {
  if (!itens.length) return null
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13, marginBottom: 4 }}>
        <span>{titulo} ({itens.length})</span>
        <span style={{ color: cor }}>{R$(soma(itens))}</span>
      </div>
      {[...itens].sort(porData).map(t => (
        <div key={t.id} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid rgba(148,163,184,0.2)', fontSize: 13 }}>
          <span style={{ fontSize: 18 }}>{CAT_ICON[t.category] || '📌'}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{t.description}</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>
              {fmtDate(t.date)} · {t.category}{t.type === 'expense' && !t.paid ? ' · pendente' : ''}
            </div>
          </div>
          <div style={{ fontWeight: 700, color: cor, whiteSpace: 'nowrap' }}>{sinal}{R$(t.value)}</div>
        </div>
      ))}
    </div>
  )
}

export default function DetalhePagamento({ txs, fatura }) {
  const [aberta, setAberta] = useState(null)
  const conta = (t) => t.account || 'Dinheiro'
  const outras = [...new Set(txs.map(conta))].filter(c => !PRINCIPAIS.includes(c))

  const daConta = aberta ? txs.filter(t => conta(t) === aberta) : []
  const despesas = daConta.filter(t => t.type === 'expense')
  const receitas = daConta.filter(t => t.type === 'income')
  const categorias = Object.entries(despesas.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + (parseFloat(t.value) || 0)
    return acc
  }, {})).sort((a, b) => b[1] - a[1])

  return (
    <div className="card">
      <div className="card-title">💳 Por Tipo de Pagamento</div>
      <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>Toque em uma forma para ver o que foi gasto.</div>
      {fatura && <FechamentoCartao />}
      {fatura?.dia && <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>Cartão de Crédito: fatura que fecha {periodoDa(fatura.ym, fatura.dia).fecha}, {periodoDa(fatura.ym, fatura.dia).texto}, mais as parcelas e fixos do mês.</div>}
      <div className="g2">
        {[...PRINCIPAIS, ...outras].map(nome => {
          const lista = txs.filter(t => conta(t) === nome)
          const rec = soma(lista.filter(t => t.type === 'income'))
          return (
            <button key={nome} type="button" aria-pressed={aberta === nome}
              className={`btn ${aberta === nome ? 'btn-dark' : 'btn-ghost'}`}
              style={{ display: 'block', textAlign: 'left', padding: '10px 12px', lineHeight: 1.5 }}
              onClick={() => setAberta(aberta === nome ? null : nome)}>
              <div style={{ fontSize: 12 }}>{ACCOUNT_ICON[nome] || '💳'} {nome}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#ef4444' }}>{R$(soma(lista.filter(t => t.type === 'expense')))}</div>
              {rec > 0 && <div style={{ fontSize: 11, color: '#22c55e' }}>+{R$(rec)} recebido</div>}
            </button>
          )
        })}
      </div>

      {aberta && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 800 }}>{ACCOUNT_ICON[aberta] || '💳'} {aberta}</div>
          {!daConta.length && <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 8 }}>Nada lançado neste período.</div>}
          {categorias.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Por categoria</div>
              {categorias.map(([c, v]) => (
                <div key={c} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '3px 0' }}>
                  <span>{CAT_ICON[c] || '📌'} {c}</span><span style={{ fontWeight: 600 }}>{R$(v)}</span>
                </div>
              ))}
            </div>
          )}
          <Lista titulo="Gastos" itens={despesas} cor="#ef4444" sinal="−" />
          <Lista titulo="Recebimentos" itens={receitas} cor="#22c55e" sinal="+" />
        </div>
      )}
    </div>
  )
}
