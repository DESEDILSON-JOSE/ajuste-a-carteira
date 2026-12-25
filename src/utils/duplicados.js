// Evita lançar a mesma conta duas vezes: compara nome e valor dentro do mesmo mês
const nome = (s) => (s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\s*\(\d+\/\d+\)\s*$/, '') // tira o "(2/5)" das parcelas
  .replace(/\s+/g, ' ').trim().toLowerCase()

const centavos = (v) => Math.round((parseFloat(v) || 0) * 100)

export const acharDuplicado = (txs, { type, description, value, month }) =>
  (txs || []).find(t =>
    t.type === type &&
    nome(t.description) === nome(description) &&
    centavos(t.value) === centavos(value) &&
    (t.date || '').substring(0, 7) === month)

// true = pode salvar (não há igual, ou a pessoa confirmou que é outra conta)
export const podeLancar = (txs, dados) => {
  const igual = acharDuplicado(txs, dados)
  if (!igual) return true
  const valor = (centavos(igual.value) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const data = igual.date.substring(0, 10).split('-').reverse().join('/')
  return window.confirm(`Essa conta já foi lançada: "${igual.description}", ${valor}, em ${data}.\n\nToque em Cancelar para não duplicar.\nToque em OK só se for outra conta igual.`)
}
