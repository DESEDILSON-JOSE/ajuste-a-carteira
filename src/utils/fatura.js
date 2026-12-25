// Fatura do mês: compras depois do fechamento dele até o fechamento do mês seguinte.
// Compra feita até o dia do fechamento ainda é do mês anterior. Sem dia definido, vale o calendário.
const ymDe = (ano, mes) => { const d = new Date(ano, mes - 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const somaMes = (ym, n) => ymDe(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) + n)
// dia 31 em mês curto vira o último dia do mês
const diaNoMes = (ym, dia) => Math.min(dia, new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate())
const iso = (ym, dia) => `${ym}-${String(dia).padStart(2, '0')}`

export const CARTAO = 'Cartão de Crédito'
export { somaMes }

export const faturaDe = (data, dia) => {
  const ym = data.slice(0, 7)
  if (!dia) return ym
  return Number(data.slice(8, 10)) <= diaNoMes(ym, dia) ? somaMes(ym, -1) : ym
}

// Parcelas e fixos ficam na fatura do próprio mês. O fechamento só separa as compras do dia a dia.
export const parcelaOuFixo = (t) =>
  t.recurring || Number(t.installments) > 1 || Number(t.installment_total) > 1 || /\(\d+\/\d+\)\s*$/.test(t.description || '')

export const faturaDoLancamento = (t, dia) => faturaDe(t.date, parcelaOuFixo(t) ? null : dia)

export const periodoDa = (ym, dia) => {
  const depois = somaMes(ym, 1)
  const inicio = new Date(iso(ym, diaNoMes(ym, dia)) + 'T12:00:00')
  inicio.setDate(inicio.getDate() + 1)
  const br = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const fim = new Date(iso(depois, diaNoMes(depois, dia)) + 'T12:00:00')
  return { inicio: `${ymDe(inicio.getFullYear(), inicio.getMonth() + 1)}-${String(inicio.getDate()).padStart(2, '0')}`, texto: `compras de ${br(inicio)} a ${br(fim)}`, fecha: br(fim) }
}
