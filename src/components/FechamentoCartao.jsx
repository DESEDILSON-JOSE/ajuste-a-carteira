import { useApp } from '../context/AppContext'

export default function FechamentoCartao() {
  const { state, saveClosingDay } = useApp()
  const dia = state.profile?.card_closing_day || ''
  return (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>
      <span>📅 Meu cartão fecha no dia</span>
      <select className="input" style={{ width: 'auto', padding: '6px 10px', appearance: 'auto' }} value={dia}
        onChange={e => saveClosingDay(e.target.value ? Number(e.target.value) : null)}>
        <option value="">não definido</option>
        {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
      </select>
    </label>
  )
}
