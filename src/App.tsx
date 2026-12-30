import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  CalendarDays,
  ChevronDown,
  Plus,
  Send,
  Sparkles,
  TrendingUp,
  WalletCards,
  X,
} from 'lucide-react'

type TransactionType = 'income' | 'expense'
type Transaction = {
  id: string
  title: string
  category: string
  amount: number
  type: TransactionType
  date: string
}
type ChatMessage = { id: string; role: 'agent' | 'user'; text: string }

const categories = ['Food', 'Housing', 'Transport', 'Shopping', 'Health', 'Entertainment', 'Salary', 'Other']
const seedTransactions: Transaction[] = [
  { id: '1', title: 'Monthly salary', category: 'Salary', amount: 285000, type: 'income', date: '2026-12-28' },
  { id: '2', title: 'Apartment rent', category: 'Housing', amount: 85000, type: 'expense', date: '2026-12-27' },
  { id: '3', title: 'Weekly groceries', category: 'Food', amount: 24500, type: 'expense', date: '2026-12-26' },
  { id: '4', title: 'Metro card recharge', category: 'Transport', amount: 6000, type: 'expense', date: '2026-12-24' },
  { id: '5', title: 'Freelance project', category: 'Other', amount: 95000, type: 'income', date: '2026-12-22' },
]

const money = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0,
})

function inferCategory(text: string) {
  const value = text.toLowerCase()
  if (/(rent|apartment|mortgage|housing)/.test(value)) return 'Housing'
  if (/(food|grocer|lunch|dinner|coffee|restaurant)/.test(value)) return 'Food'
  if (/(train|bus|uber|taxi|fuel|gas|transport)/.test(value)) return 'Transport'
  if (/(shop|clothes|amazon|shopping)/.test(value)) return 'Shopping'
  if (/(doctor|pharmacy|health|gym)/.test(value)) return 'Health'
  if (/(movie|game|concert|entertainment)/.test(value)) return 'Entertainment'
  if (/(salary|paycheck|income|project|freelance)/.test(value)) return 'Salary'
  return 'Other'
}

function App() {
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('clarity-transactions')
    return saved ? JSON.parse(saved) : seedTransactions
  })
  const [modalOpen, setModalOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(true)
  const [chatInput, setChatInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'welcome', role: 'agent', text: 'Hi! I can add transactions or summarize your spending. Try “spent Rs 2400 on groceries” or “how much did I spend?”' },
  ])

  useEffect(() => {
    localStorage.setItem('clarity-transactions', JSON.stringify(transactions))
  }, [transactions])

  const totals = useMemo(() => {
    const income = transactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
    const expenses = transactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
    return { income, expenses, balance: income - expenses }
  }, [transactions])

  const categoryTotals = useMemo(() => {
    const totalsByCategory = new Map<string, number>()
    transactions.filter((item) => item.type === 'expense').forEach((item) => {
      totalsByCategory.set(item.category, (totalsByCategory.get(item.category) ?? 0) + item.amount)
    })
    return [...totalsByCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [transactions])

  const addTransaction = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const type = form.get('type') as TransactionType
    const amount = Number(form.get('amount'))
    if (!amount || amount <= 0) return
    setTransactions((current) => [{
      id: crypto.randomUUID(),
      title: String(form.get('title')),
      category: String(form.get('category')),
      amount,
      type,
      date: String(form.get('date')),
    }, ...current])
    event.currentTarget.reset()
    setModalOpen(false)
  }

  const handleChat = (event: FormEvent) => {
    event.preventDefault()
    const text = chatInput.trim()
    if (!text) return
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: 'user', text }])
    setChatInput('')

    const amountMatch = text.match(/(?:Rs\.?|PKR|₨)?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/i)
    const wantsIncome = /\b(income|received|earned|salary)\b/i.test(text)
    const wantsExpense = /\b(spent|paid|bought|expense|add)\b/i.test(text)
    let response: string

    if (amountMatch && (wantsExpense || wantsIncome)) {
      const amount = Number(amountMatch[1].replace(/,/g, ''))
      const type: TransactionType = wantsIncome ? 'income' : 'expense'
      const category = inferCategory(text)
      const title = text
        .replace(/\b(spent|paid|bought|add|expense|income|received|earned|salary)\b/gi, '')
        .replace(/(?:Rs\.?|PKR|₨)?\s*\d+(?:,\d{3})*(?:\.\d{1,2})?/gi, '')
        .replace(/\bon\b|\bfor\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
      const transaction: Transaction = {
        id: crypto.randomUUID(),
        title: title || (type === 'income' ? 'Income' : 'Expense'),
        category,
        amount,
        type,
        date: new Date().toISOString().slice(0, 10),
      }
      setTransactions((current) => [transaction, ...current])
      response = `Added ${money.format(amount)} ${type === 'income' ? 'in income' : 'in expenses'} under ${category}.`
    } else if (/how much|total spent|spending|summary/i.test(text)) {
      response = `You’ve spent ${money.format(totals.expenses)} and earned ${money.format(totals.income)}. Your balance is ${money.format(totals.balance)}.`
    } else if (/top|category|categories/i.test(text)) {
      const top = categoryTotals[0]
      response = top
        ? `${top[0]} is your largest expense category at ${money.format(top[1])}.`
        : 'You do not have any expenses yet.'
    } else {
      response = 'I can add an expense like “spent Rs 2400 on groceries”, record income like “received Rs 50000 salary”, or answer “how much did I spend?”'
    }

    setMessages((current) => [...current, { id: crypto.randomUUID(), role: 'agent', text: response }])
  }

  return (
    <main className="app-shell">
      <section className="dashboard">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark"><TrendingUp size={18} /></div>
            <span>clarity</span>
          </div>
          <button className="period-button">This month <ChevronDown size={15} /></button>
          <button className="icon-button" aria-label="Open agent" onClick={() => setChatOpen(true)}><Bot size={20} /></button>
          <button className="avatar" aria-label="Profile">AS</button>
        </header>

        <div className="content">
          <div className="heading-row">
            <div>
              <p className="eyebrow">OVERVIEW</p>
              <h1>Good morning, Alex</h1>
            </div>
            <button className="add-button" onClick={() => setModalOpen(true)}><Plus size={18} /> Add transaction</button>
          </div>

          <div className="metric-grid">
            <article className="metric-card balance-card">
              <div className="metric-label"><WalletCards size={17} /> Total balance</div>
              <strong>{money.format(totals.balance)}</strong>
              <div className="trend positive"><ArrowUpRight size={14} /> 8.2% <span>from last month</span></div>
            </article>
            <article className="metric-card">
              <div className="metric-label"><ArrowDownLeft size={17} /> Income</div>
              <strong>{money.format(totals.income)}</strong>
              <div className="metric-footer">This month</div>
            </article>
            <article className="metric-card">
              <div className="metric-label"><ArrowUpRight size={17} /> Expenses</div>
              <strong>{money.format(totals.expenses)}</strong>
              <div className="metric-footer">This month</div>
            </article>
          </div>

          <div className="lower-grid">
            <article className="panel transactions-panel">
              <div className="panel-header">
                <h2>Recent transactions</h2>
                <button>View all</button>
              </div>
              <div className="transaction-list">
                {transactions.slice(0, 5).map((item) => (
                  <div className="transaction-row" key={item.id}>
                    <div className={`transaction-icon ${item.type}`}>
                      {item.type === 'income' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                    </div>
                    <div className="transaction-name">
                      <strong>{item.title}</strong>
                      <span>{item.category}</span>
                    </div>
                    <div className="transaction-date"><CalendarDays size={14} /> {item.date}</div>
                    <strong className={item.type === 'income' ? 'amount income' : 'amount'}>
                      {item.type === 'income' ? '+' : '-'}{money.format(item.amount)}
                    </strong>
                  </div>
                ))}
              </div>
            </article>

            <article className="panel spending-panel">
              <div className="panel-header"><h2>Spending by category</h2></div>
              <div className="category-list">
                {categoryTotals.map(([category, amount], index) => (
                  <div className="category-row" key={category}>
                    <div className="category-info">
                      <span className={`category-dot dot-${index}`}></span>
                      <span>{category}</span>
                      <strong>{money.format(amount)}</strong>
                    </div>
                    <div className="bar"><div className={`bar-fill dot-${index}`} style={{ width: `${Math.max(8, (amount / (categoryTotals[0]?.[1] || 1)) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </div>
      </section>

      {chatOpen && (
        <aside className="agent-panel">
          <header className="agent-header">
            <div className="agent-title">
              <div className="agent-logo"><Sparkles size={18} /></div>
              <div><strong>Finance agent</strong><span><i></i> Ready to help</span></div>
            </div>
            <button className="close-button" onClick={() => setChatOpen(false)} aria-label="Close agent"><X size={18} /></button>
          </header>
          <div className="chat-messages">
            {messages.map((message) => (
              <div className={`message ${message.role}`} key={message.id}>
                {message.role === 'agent' && <div className="message-avatar"><Bot size={15} /></div>}
                <div className="bubble">{message.text}</div>
              </div>
            ))}
          </div>
          <form className="chat-form" onSubmit={handleChat}>
            <input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ask or add a transaction..." />
            <button aria-label="Send message"><Send size={17} /></button>
          </form>
        </aside>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onMouseDown={() => setModalOpen(false)}>
          <form className="modal" onSubmit={addTransaction} onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header"><h2>Add transaction</h2><button type="button" onClick={() => setModalOpen(false)}><X size={18} /></button></div>
            <label>Title<input name="title" required placeholder="e.g. Weekly groceries" /></label>
            <div className="form-row">
              <label>Amount<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" /></label>
              <label>Type<select name="type"><option value="expense">Expense</option><option value="income">Income</option></select></label>
            </div>
            <div className="form-row">
              <label>Category<select name="category">{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>Date<input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></label>
            </div>
            <button className="submit-button" type="submit">Save transaction</button>
          </form>
        </div>
      )}
    </main>
  )
}

export default App
