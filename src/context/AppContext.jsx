import { createContext, useContext, useReducer, useEffect, useCallback } from 'react'
import { authAPI, profileAPI, txAPI, goalsAPI, lotsAPI, vplAPI, budgetsAPI } from '../utils/api'
import { syncLotMeta } from '../utils/lotMeta'
import { podeLancar } from '../utils/duplicados'
import { SEED_GOALS_TEMPLATE } from '../utils/seedData'
import { translateError, todayStr, toDateStr, addMonths } from '../utils/formatters'

export const AppContext = createContext(null)

const initialState = {
  authLoading: true,
  user: null,
  profile: null,
  activeTab: 'dashboard',
  modal: null,
  modalType: 'expense',
  editingGoal: null,
  selM: new Date().getMonth() + 1,
  selY: new Date().getFullYear(),
  activeLotIdx: 0,
  activeNegTab: 'visao',
  transactions: [],
  goals: [],
  lots: [],
  vplProjects: [],
  budgets: [],
  toasts: [],
  offline: false,
}

function reducer(state, action) {
  switch (action.type) {
    case 'AUTH_LOADING': return { ...state, authLoading: true }
    case 'AUTH_SUCCESS': return { ...state, authLoading: false, user: action.user }
    case 'AUTH_CLEAR': return { ...initialState, authLoading: false }
    case 'RESET_DATA': return { ...state, transactions: [], goals: [], lots: [], vplProjects: [], budgets: [], activeLotIdx: 0 }
    case 'SET_PROFILE': return { ...state, profile: action.profile }
    case 'SET_TAB': return { ...state, activeTab: action.tab }
    case 'SET_MODAL': return { ...state, modal: action.modal, editingGoal: action.editingGoal || null }
    case 'SET_MODAL_TYPE': return { ...state, modalType: action.modalType }
    case 'SET_PERIOD': return { ...state, selM: action.m, selY: action.y }
    case 'SET_LOT_IDX': return { ...state, activeLotIdx: action.idx }
    case 'SET_NEG_TAB': return { ...state, activeNegTab: action.tab }
    case 'SET_TXS': return { ...state, transactions: action.transactions }
    case 'ADD_TX': return { ...state, transactions: [action.tx, ...state.transactions] }
    case 'UPDATE_TX': return { ...state, transactions: state.transactions.map(t => t.id === action.id ? { ...t, ...action.data } : t) }
    case 'DEL_TX': return { ...state, transactions: state.transactions.filter(t => t.id !== action.id) }
    case 'SET_GOALS': return { ...state, goals: action.goals }
    case 'UPDATE_GOAL': return { ...state, goals: state.goals.map(g => g.id === action.goal.id ? action.goal : g) }
    case 'ADD_GOAL': return { ...state, goals: [...state.goals, action.goal] }
    case 'DEL_GOAL': return { ...state, goals: state.goals.filter(g => g.id !== action.id) }
    case 'SET_LOTS': return { ...state, lots: action.lots }
    case 'ADD_LOT': return { ...state, lots: [...state.lots, action.lot] }
    case 'DELETE_LOT': return { ...state, lots: state.lots.filter((_, i) => i !== action.idx), activeLotIdx: 0 }
    case 'UPDATE_LOT':
      return { ...state, lots: state.lots.map((l, i) => i === action.idx ? { ...l, ...action.data } : l) }
    case 'ADD_LOT_ITEM':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, lot_items: [...(l.lot_items || []), action.item] } : l) }
    case 'UPDATE_LOT_ITEM':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, lot_items: (l.lot_items || []).map(item => item.id === action.itemId ? { ...item, ...action.data } : item) } : l) }
    case 'DEL_LOT_ITEM':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, lot_items: (l.lot_items || []).filter(item => item.id !== action.itemId) } : l) }
    case 'ADD_LOT_EXPENSE':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, lot_expenses: [...(l.lot_expenses || []), action.expense] } : l) }
    case 'DEL_LOT_EXPENSE':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, lot_expenses: (l.lot_expenses || []).filter(e => e.id !== action.expId) } : l) }
    case 'UPDATE_LOT_EXPENSE':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, lot_expenses: (l.lot_expenses || []).map(e => e.id === action.expId ? { ...e, ...action.data } : e) } : l) }
    case 'ADD_LOT_WORKER':
      return { ...state, lots: state.lots.map((l, i) => i === action.lotIdx ? { ...l, workers: [...(l.workers || []), action.worker] } : l) }
    case 'UPDATE_WORKER_ITEM':
      return {
        ...state, lots: state.lots.map((l, i) => i !== action.lotIdx ? l : {
          ...l, workers: (l.workers || []).map((w, wi) => wi !== action.workerIdx ? w : {
            ...w, worker_items: (() => {
              const items = w.worker_items || []
              const existing = items.find(x => x.lot_item_ref === action.ref)
              if (existing) return items.map(x => x.lot_item_ref === action.ref ? { ...x, value: action.val } : x)
              return [...items, { lot_item_ref: action.ref, value: action.val, id: `tmp-${Date.now()}` }]
            })(),
          }),
        }),
      }
    case 'UPDATE_LOT_WORKER':
      return {
        ...state, lots: state.lots.map((l, i) => i !== action.lotIdx ? l : {
          ...l, workers: (l.workers || []).map((w, wi) => wi !== action.workerIdx ? w : { ...w, ...action.data }),
        }),
      }
    case 'DEL_LOT_WORKER':
      return {
        ...state, lots: state.lots.map((l, i) => i !== action.lotIdx ? l : {
          ...l, workers: (l.workers || []).filter(w => w.id !== action.workerId),
        }),
      }
    case 'SET_VPL': return { ...state, vplProjects: action.projects }
    case 'ADD_TOAST': return { ...state, toasts: [...state.toasts, action.toast] }
    case 'DEL_TOAST': return { ...state, toasts: state.toasts.filter(t => t.id !== action.id) }
    case 'SET_OFFLINE': return { ...state, offline: action.offline }
    case 'SET_BUDGETS': return { ...state, budgets: action.budgets }
    default: return state
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState)

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random()
    dispatch({ type: 'ADD_TOAST', toast: { id, message, type } })
    setTimeout(() => dispatch({ type: 'DEL_TOAST', id }), 3500)
  }, [])

  const loadUserData = useCallback(async (userId) => {
    try {
      const [profileRes, txs, goals, lots, vpls, budgets] = await Promise.all([
        profileAPI.get(userId),
        txAPI.getAll(userId),
        goalsAPI.getAll(userId),
        lotsAPI.getAll(userId),
        vplAPI.getAll(userId),
        budgetsAPI.getAll(userId),
      ])
      let profileData = profileRes.data
      if (!profileData) {
        await new Promise(r => setTimeout(r, 900))
        const retry = await profileAPI.get(userId)
        profileData = retry.data
      }
      if (profileData) {
        // Auto-set start_month para novos usuários (ou usuários sem start_month definido)
        if (!profileData.start_month) {
          const curMonth = todayStr().slice(0, 7) // 'YYYY-MM'
          profileData = { ...profileData, start_month: curMonth }
          profileAPI.update(userId, { start_month: curMonth }).catch(() => {})
        }
        dispatch({ type: 'SET_PROFILE', profile: profileData })
      }
      dispatch({ type: 'SET_TXS', transactions: txs || [] })
      let finalGoals = goals || []
      if (finalGoals.length === 0) {
        const seeded = await Promise.all(
          SEED_GOALS_TEMPLATE.map(g => goalsAPI.upsert({ ...g, user_id: userId }))
        )
        finalGoals = seeded.filter(Boolean)
      }
      dispatch({ type: 'SET_GOALS', goals: finalGoals })
      syncLotMeta(lots)
      dispatch({ type: 'SET_LOTS', lots: lots || [] })
      // todos os lotes ficam visíveis; abre no mais recente
      dispatch({ type: 'SET_LOT_IDX', idx: Math.max(0, (lots?.length || 0) - 1) })
      dispatch({ type: 'SET_VPL', projects: vpls || [] })
      dispatch({ type: 'SET_BUDGETS', budgets: budgets || [] })
    } catch (err) {
      console.error('loadUserData error:', err)
    }
  }, [])

  useEffect(() => {
    const { data: { subscription } } = authAPI.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        dispatch({ type: 'AUTH_SUCCESS', user: session.user })
        await loadUserData(session.user.id)
      } else {
        dispatch({ type: 'AUTH_CLEAR' })
      }
    })
    return () => subscription.unsubscribe()
  }, [loadUserData])

  useEffect(() => {
    const goOnline = () => {
      dispatch({ type: 'SET_OFFLINE', offline: false })
      addToast('✓ Conexão restaurada', 'success')
    }
    const goOffline = () => dispatch({ type: 'SET_OFFLINE', offline: true })
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => { window.removeEventListener('online', goOnline); window.removeEventListener('offline', goOffline) }
  }, [addToast])

  const login = async (email, password) => {
    const { error } = await authAPI.signIn(email, password)
    if (error) throw new Error(translateError(error))
  }

  const signup = async (email, password, name) => {
    const { error } = await authAPI.signUp(email, password, name)
    if (error) throw new Error(translateError(error))
  }

  const logout = async () => {
    await authAPI.signOut()
    dispatch({ type: 'AUTH_CLEAR' })
  }

  const resetPwd = async (email) => {
    const { error } = await authAPI.resetPassword(email)
    if (error) throw new Error(translateError(error))
  }

  const updatePwd = async (newPwd) => {
    const { error } = await authAPI.updatePassword(newPwd)
    if (error) throw new Error(translateError(error))
  }

  const addTx = async (tx) => {
    try {
      const isCredit = tx.account === 'Cartão de Crédito'
      const installments = isCredit && tx.installments > 1 ? tx.installments : 1
      if (installments > 1) {
        // Divide o valor e distribui parcelas nos meses seguintes
        const parcVal = Math.round((tx.value / installments) * 100) / 100
        const rid = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36))
        const baseDate = new Date(tx.date + 'T12:00:00')
        for (let i = 0; i < installments; i++) {
          const dateStr = toDateStr(addMonths(baseDate, i))
          const parcelaTx = {
            ...tx,
            user_id: state.user.id,
            value: parcVal,
            date: dateStr,
            description: `${tx.description} (${i + 1}/${installments})`,
            installments: installments,
            installment_index: i + 1,
            installment_group_id: rid,
          }
          const saved = await txAPI.add(parcelaTx)
          dispatch({ type: 'ADD_TX', tx: saved })
        }
        addToast(`${installments}x parcelas salvas!`)
        return true
      } else {
        const newTx = { ...tx, user_id: state.user.id }
        const saved = await txAPI.add(newTx)
        dispatch({ type: 'ADD_TX', tx: saved })
        addToast(`Salvo em ${tx.date.split('-').reverse().join('/')}`)
        return saved
      }
    } catch (err) { addToast('Não salvou: ' + err.message, 'error'); return false }
  }

  const updateTx = async (id, data) => {
    dispatch({ type: 'UPDATE_TX', id, data })
    try { await txAPI.update(id, data) }
    catch (err) { addToast('Erro ao atualizar', 'error') }
  }


  const payCardBill = async (ids) => {
    let failed = 0
    for (const id of ids) {
      try {
        await txAPI.update(id, { paid: true })
        dispatch({ type: 'UPDATE_TX', id, data: { paid: true } })
      } catch (err) { failed++ }
    }
    if (failed) addToast(`${failed} lançamento(s) da fatura não foram pagos. Tente de novo.`, 'error')
    else addToast('Fatura do cartão paga! ✅', 'success')
  }

  const deleteTx = async (id) => {
    dispatch({ type: 'DEL_TX', id })
    try { await txAPI.delete(id) }
    catch (err) { addToast('Erro ao excluir', 'error') }
  }

  const addFixo = async (fixoData) => {
    const hoje = todayStr().substring(0, 7)
    if (!podeLancar(state.transactions, { type: 'expense', description: fixoData.description, value: fixoData.value, month: hoje })) {
      addToast('Essa conta já está registrada', 'error')
      return false
    }
    const year = new Date().getFullYear()
    const rid = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36))
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    try {
      const created = []
      for (let m = 0; m < 12; m++) {
        const day = Math.min(fixoData.dueDay, daysInMonth[m])
        const date = `${year}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        const tx = await txAPI.add({
          type: 'expense', description: fixoData.description,
          value: fixoData.value, date, category: fixoData.category,
          account: 'Dinheiro', paid: false, notes: 'Gasto fixo',
          recurring: true, recurring_id: rid, user_id: state.user.id,
        })
        created.push(tx)
      }
      dispatch({ type: 'SET_TXS', transactions: [...created, ...state.transactions] })
      addToast('Gasto fixo adicionado!')
    } catch (err) { addToast(err.message, 'error') }
  }

  const addReceitaFixa = async (data) => {
    const hoje = todayStr().substring(0, 7)
    if (!podeLancar(state.transactions, { type: 'income', description: data.description, value: data.value, month: hoje })) {
      addToast('Essa conta já está registrada', 'error')
      return false
    }
    const year = new Date().getFullYear()
    const rid = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36))
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    try {
      const created = []
      for (let m = 0; m < 12; m++) {
        const day = Math.min(data.receiveDay, daysInMonth[m])
        const date = `${year}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        const tx = await txAPI.add({
          type: 'income', description: data.description,
          value: data.value, date, category: data.category,
          account: 'Dinheiro', paid: true, notes: 'Receita fixa',
          recurring: true, recurring_id: rid, user_id: state.user.id,
        })
        created.push(tx)
      }
      dispatch({ type: 'SET_TXS', transactions: [...created, ...state.transactions] })
      addToast('Receita fixa adicionada!')
    } catch (err) { addToast(err.message, 'error') }
  }

  const deleteRecurringGroup = async (recurringId) => {
    dispatch({ type: 'SET_TXS', transactions: state.transactions.filter(t => t.recurring_id !== recurringId) })
    try {
      await txAPI.deleteByRecurringId(recurringId, state.user.id)
      addToast('Gasto fixo removido!')
    } catch (err) { addToast('Erro ao remover fixo', 'error') }
  }

  const updateFixo = async (recurringId, newData) => {
    const today = new Date()
    const startOfMonth = toDateStr(new Date(today.getFullYear(), today.getMonth(), 1))
    const toUpdate = state.transactions.filter(t => t.recurring_id === recurringId && t.date >= startOfMonth)
    const updated = state.transactions.map(t => {
      if (t.recurring_id !== recurringId || t.date < startOfMonth) return t
      const d = new Date(t.date + 'T12:00:00')
      const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
      const day = Math.min(newData.dueDay || d.getDate(), daysInMonth)
      const newDate = `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      return { ...t, value: newData.value, description: newData.description, category: newData.category, date: newDate }
    })
    dispatch({ type: 'SET_TXS', transactions: updated })
    try {
      await Promise.all(toUpdate.map(t => {
        const d = new Date(t.date + 'T12:00:00')
        const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
        const day = Math.min(newData.dueDay || d.getDate(), daysInMonth)
        const newDate = `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        return txAPI.update(t.id, { value: newData.value, description: newData.description, category: newData.category, date: newDate })
      }))
      addToast('Gasto fixo atualizado (meses futuros)!')
    } catch (err) { addToast('Erro ao atualizar fixo', 'error') }
  }

  const saveBudget = async (id, category, amount) => {
    try {
      const saved = await budgetsAPI.upsert({
        ...(id ? { id } : {}),
        user_id: state.user.id, category, amount,
      })
      dispatch({
        type: 'SET_BUDGETS',
        budgets: state.budgets.some(b => b.id === saved.id)
          ? state.budgets.map(b => b.id === saved.id ? saved : b)
          : [...state.budgets, saved],
      })
      addToast('Planejamento salvo!')
    } catch (err) { addToast(err.message, 'error') }
  }

  const deleteBudget = async (id) => {
    dispatch({ type: 'SET_BUDGETS', budgets: state.budgets.filter(b => b.id !== id) })
    try { await budgetsAPI.delete(id) }
    catch (err) { addToast('Erro ao excluir planejamento', 'error') }
  }

  const updateGoal = async (goal) => {
    try {
      const saved = await goalsAPI.upsert({ ...goal, user_id: state.user.id })
      if (goal.id) dispatch({ type: 'UPDATE_GOAL', goal: saved })
      else dispatch({ type: 'ADD_GOAL', goal: saved })
      addToast('Objetivo salvo!')
    } catch (err) { addToast(err.message, 'error') }
  }

  const deleteGoal = async (id) => {
    dispatch({ type: 'DEL_GOAL', id })
    try { await goalsAPI.delete(id) }
    catch (err) { addToast('Erro ao excluir', 'error') }
  }

  const saveTeam = async (team) => {
    try {
      await profileAPI.update(state.user.id, { faccao_team: team })
      dispatch({ type: 'SET_PROFILE', profile: { ...state.profile, faccao_team: team } })
      return true
    } catch (err) { addToast('Não salvou os participantes: ' + err.message, 'error'); return false }
  }

  const saveClosingDay = async (dia) => {
    try {
      await profileAPI.update(state.user.id, { card_closing_day: dia })
      dispatch({ type: 'SET_PROFILE', profile: { ...state.profile, card_closing_day: dia } })
      addToast(dia ? `Cartão fecha dia ${dia}` : 'Dia de fechamento removido')
    } catch (err) { addToast('Não salvou o dia: ' + err.message, 'error') }
  }

  const addLot = async (name) => {
    try {
      const month = todayStr().slice(0, 7)
      const lot = await lotsAPI.create({ name, user_id: state.user.id, team_size: 5, hours_per_day: 8, work_days: 22, month })
      dispatch({ type: 'ADD_LOT', lot: { ...lot, lot_items: [], lot_expenses: [], workers: [] } })
      dispatch({ type: 'SET_LOT_IDX', idx: state.lots.length })
      addToast('Lote criado!')
      return lot
    } catch (err) { addToast(err.message, 'error') }
  }

  const deleteLot = async (idx) => {
    const lot = state.lots[idx]
    dispatch({ type: 'DELETE_LOT', idx })
    dispatch({ type: 'SET_LOT_IDX', idx: 0 })
    try { await lotsAPI.delete(lot.id) }
    catch (err) { addToast('Erro ao excluir lote', 'error') }
  }

  const updateLot = async (idx, data) => {
    const lot = state.lots[idx]
    dispatch({ type: 'UPDATE_LOT', idx, data })
    try { await lotsAPI.update(lot.id, data) }
    catch (err) { addToast('Erro ao salvar lote', 'error') }
  }

  const addLotItem = async (lotIdx) => {
    const lot = state.lots[lotIdx]
    const pos = (lot.lot_items || []).length
    try {
      const item = await lotsAPI.addItem({
        lot_id: lot.id, user_id: state.user.id,
        ref: `V${String(pos + 1).padStart(3, '0')}`, description: 'Nova peça',
        value: 0, time_per_piece: '01:00:00', quantity: 1, position: pos,
      })
      dispatch({ type: 'ADD_LOT_ITEM', lotIdx, item })
    } catch (err) { addToast(err.message, 'error') }
  }

  const updateLotItem = async (lotIdx, itemId, data) => {
    dispatch({ type: 'UPDATE_LOT_ITEM', lotIdx, itemId, data })
    try { await lotsAPI.updateItem(itemId, data) }
    catch (err) { addToast('Erro ao salvar peça', 'error') }
  }

  const deleteItem = async (lotIdx, itemId) => {
    dispatch({ type: 'DEL_LOT_ITEM', lotIdx, itemId })
    try { await lotsAPI.deleteItem(itemId) }
    catch (err) { addToast('Erro ao excluir peça', 'error') }
  }

  const addExpense = async (lotIdx) => {
    const lot = state.lots[lotIdx]
    try {
      const expense = await lotsAPI.addExpense({
        lot_id: lot.id, user_id: state.user.id,
        description: '', value: 0, date: todayStr(),
        categoria: 'Outros', fornecedor: '', forma_pagamento: 'Pix',
        status: 'pago', observacoes: '',
      })
      dispatch({ type: 'ADD_LOT_EXPENSE', lotIdx, expense })
    } catch (err) { addToast(err.message, 'error') }
  }

  const updateExpense = async (lotIdx, expId, data) => {
    dispatch({ type: 'UPDATE_LOT_EXPENSE', lotIdx, expId, data })
    try { await lotsAPI.updateExpense(expId, data) }
    catch (err) { addToast('Erro ao salvar gasto', 'error') }
  }

  const deleteExpense = async (lotIdx, expId) => {
    dispatch({ type: 'DEL_LOT_EXPENSE', lotIdx, expId })
    try { await lotsAPI.deleteExpense(expId) }
    catch (err) { addToast('Erro ao excluir', 'error') }
  }

  const addWorker = async (lotIdx, name, lotId) => {
    try {
      const worker = await lotsAPI.addWorker({ lot_id: lotId || state.lots[lotIdx].id, user_id: state.user.id, name })
      dispatch({ type: 'ADD_LOT_WORKER', lotIdx, worker: { ...worker, worker_items: [] } })
      return worker
    } catch (err) { addToast(err.message, 'error') }
  }

  const updateWorker = async (lotIdx, workerIdx, workerId, data) => {
    dispatch({ type: 'UPDATE_LOT_WORKER', lotIdx, workerIdx, data })
    try { await lotsAPI.updateWorker(workerId, data) }
    catch (err) { addToast('Erro ao salvar colaborador', 'error') }
  }

  const deleteWorker = async (lotIdx, workerId) => {
    dispatch({ type: 'DEL_LOT_WORKER', lotIdx, workerId })
    try { await lotsAPI.deleteWorker(workerId) }
    catch (err) { addToast('Erro ao excluir colaborador', 'error') }
  }

  const updateWorkerItem = async (lotIdx, workerIdx, ref, val) => {
    dispatch({ type: 'UPDATE_WORKER_ITEM', lotIdx, workerIdx, ref, val })
    const worker = state.lots[lotIdx]?.workers?.[workerIdx]
    if (!worker) return
    const existing = (worker.worker_items || []).find(x => x.lot_item_ref === ref)
    try {
      await lotsAPI.upsertWorkerItem({
        ...(existing ? { id: existing.id } : {}),
        worker_id: worker.id, user_id: state.user.id,
        lot_item_ref: ref, value: val,
      })
    } catch (err) { addToast('Erro ao salvar', 'error') }
  }

  const upsertVPL = async (project) => {
    try {
      const saved = await vplAPI.upsert({ ...project, user_id: state.user.id })
      dispatch({ type: 'SET_VPL', projects: await vplAPI.getAll(state.user.id) })
      addToast('Projeto salvo!')
      return saved
    } catch (err) { addToast(err.message, 'error') }
  }

  const deleteVPL = async (id) => {
    try {
      await vplAPI.delete(id)
      dispatch({ type: 'SET_VPL', projects: await vplAPI.getAll(state.user.id) })
    } catch (err) { addToast(err.message, 'error') }
  }

  const addCustomCategory = async (type, name) => {
    const field = type === 'income' ? 'custom_income_cats' : 'custom_expense_cats'
    const existing = state.profile?.[field] || []
    if (existing.includes(name)) return
    const updated = [...existing, name]
    const newProfile = { ...state.profile, [field]: updated }
    dispatch({ type: 'SET_PROFILE', profile: newProfile })
    try {
      await profileAPI.update(state.user.id, { [field]: updated })
      addToast(`Categoria "${name}" adicionada!`)
    } catch (err) { addToast('Erro ao salvar categoria', 'error') }
  }

  const removeCustomCategory = async (type, name) => {
    const field = type === 'income' ? 'custom_income_cats' : 'custom_expense_cats'
    const existing = state.profile?.[field] || []
    const updated = existing.filter(c => c !== name)
    const newProfile = { ...state.profile, [field]: updated }
    dispatch({ type: 'SET_PROFILE', profile: newProfile })
    try { await profileAPI.update(state.user.id, { [field]: updated }) }
    catch (err) { addToast('Erro ao remover categoria', 'error') }
  }

  const updateIncome = async (val) => {
    const income = parseFloat(val) || 0
    dispatch({ type: 'SET_PROFILE', profile: { ...state.profile, income } })
    try { await profileAPI.update(state.user.id, { income }) }
    catch (err) { addToast('Erro ao salvar renda', 'error') }
  }

  const addFamilyMember = async (name) => {
    const existing = state.profile?.family_members || []
    if (existing.find(m => m.name === name)) return
    const updated = [...existing, { id: Date.now().toString(36), name }]
    const newProfile = { ...state.profile, family_members: updated }
    dispatch({ type: 'SET_PROFILE', profile: newProfile })
    try { await profileAPI.update(state.user.id, { family_members: updated }) }
    catch (err) { addToast('Erro ao salvar membro', 'error') }
  }

  const removeFamilyMember = async (id) => {
    const existing = state.profile?.family_members || []
    const updated = existing.filter(m => m.id !== id)
    const newProfile = { ...state.profile, family_members: updated }
    dispatch({ type: 'SET_PROFILE', profile: newProfile })
    try { await profileAPI.update(state.user.id, { family_members: updated }) }
    catch (err) { addToast('Erro ao remover membro', 'error') }
  }

  const value = {
    state, dispatch, addToast,
    login, signup, logout, resetPwd, updatePwd,
    addTx, updateTx, deleteTx, payCardBill, addFixo, deleteRecurringGroup, updateFixo, addReceitaFixa,
    saveBudget, deleteBudget,
    updateGoal, deleteGoal,
    addLot, updateLot, deleteLot, saveTeam, saveClosingDay,
    addLotItem, updateLotItem, deleteItem,
    addExpense, updateExpense, deleteExpense,
    addWorker, updateWorker, deleteWorker, updateWorkerItem,
    upsertVPL, deleteVPL,
    updateIncome, addCustomCategory, removeCustomCategory,
    addFamilyMember, removeFamilyMember,
    loadUserData,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = () => {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be inside AppProvider')
  return ctx
}
