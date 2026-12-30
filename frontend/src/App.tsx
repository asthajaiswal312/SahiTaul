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
      <div className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
        <div className="mx-auto flex max-w-7xl items-center justify-end gap-4 px-4 py-1.5 sm:px-6">
          <button type="button" className="hover:text-leaf">{language === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}</button>
          <span className="hidden border-l border-slate-300 pl-4 sm:inline">A- <strong>A</strong> A+</span>
          <button type="button" onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')} className="border-l border-slate-300 pl-4 font-bold text-slate-800">
            {language === 'hi' ? 'हिन्दी | English' : 'English | हिन्दी'}
          </button>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-emerald-100/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <button type="button" onClick={() => setTab('farmer')} className="flex items-center gap-3 text-left">
            <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-amber bg-white text-leaf"><Scale size={24} /></span>
            <span><strong className="block text-xl leading-none text-ink">{t.appName}</strong><small className="mt-1 hidden text-xs font-medium text-slate-500 sm:block">{language === 'hi' ? 'स्वतंत्र गन्ना तौल सत्यापन प्रणाली, उत्तर प्रदेश' : 'Independent Sugarcane Weighing Verification System, Uttar Pradesh'}</small></span>
          </button>
          <span className="hidden rounded border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 md:block">Digital India</span>
        </div>
        <nav className="bg-leaf" aria-label="Main navigation">
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {tabs.map((item) => (
            <button type="button" key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap border-b-4 px-5 py-3 text-sm font-bold transition ${tab === item.id ? 'border-amber bg-emerald-900 text-white' : 'border-transparent text-emerald-50 hover:bg-emerald-800'}`}>
              {item.label}
            </button>
          ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <nav className="mb-4 text-xs text-slate-500" aria-label="Breadcrumb">
          <span>{language === 'hi' ? 'मुखपृष्ठ' : 'Home'}</span>
          <span className="mx-2">/</span>
          <strong className="text-slate-700">{tabs.find((item) => item.id === tab)?.label}</strong>
        </nav>
        {tab === 'farmer' && <FarmerPortal language={language} />}
        {tab === 'dashboard' && <GroupDashboard language={language} />}
        {tab === 'judge' && <JudgeSimulator language={language} />}
      </main>
      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        <p>{language === 'hi' ? 'सही तौल — हैकथॉन प्रोटोटाइप' : 'Sahi Taul — Hackathon Prototype'}</p>
        <p className="mt-1">{language === 'hi' ? 'किसान उत्पादक समूहों द्वारा संचालित • केवल प्रदर्शन हेतु' : 'Illustrative / Demonstration — Operated by Farmer Producer Groups'}</p>
      </footer>
    </div>
  )
}
