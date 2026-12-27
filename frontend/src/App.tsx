import { useState } from 'react'
import { Scale } from 'lucide-react'
import FarmerPortal from './pages/FarmerPortal'
import GroupDashboard from './pages/GroupDashboard'
import JudgeSimulator from './pages/JudgeSimulator'
import { i18n, type Language } from './i18n'

type Tab = 'farmer' | 'dashboard' | 'judge'

export default function App() {
  const [tab, setTab] = useState<Tab>('farmer')
  const [language, setLanguage] = useState<Language>('hi')
  const t = i18n[language]
  const tabs: { id: Tab; label: string }[] = [
    { id: 'farmer', label: t.farmer },
    { id: 'dashboard', label: t.dashboard },
    { id: 'judge', label: t.judge },
  ]

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-emerald-100/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <button type="button" onClick={() => setTab('farmer')} className="flex items-center gap-3 text-left">
            <span className="rounded-xl bg-leaf p-2 text-white"><Scale size={22} /></span>
            <span><strong className="block text-lg leading-none text-ink">{t.appName}</strong><small className="mt-1 hidden text-xs text-slate-500 sm:block">{t.tagline}</small></span>
          </button>
          <button type="button" onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:border-leaf">
            {language === 'hi' ? 'EN' : 'हिंदी'}
          </button>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-3 sm:px-6" aria-label="Main navigation">
          {tabs.map((item) => (
            <button type="button" key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition ${tab === item.id ? 'bg-mint text-leaf' : 'text-slate-500 hover:bg-slate-50'}`}>
              {item.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {tab === 'farmer' && <FarmerPortal language={language} />}
        {tab === 'dashboard' && <GroupDashboard language={language} />}
        {tab === 'judge' && <JudgeSimulator language={language} />}
      </main>
    </div>
  )
}
