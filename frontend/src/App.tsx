import { useEffect, useState } from 'react'
import { Scale } from 'lucide-react'
import ImpactDemo from './pages/ImpactDemo'
import FarmerPortal from './pages/FarmerPortal'
import GroupDashboard from './pages/GroupDashboard'
import JudgeSimulator from './pages/JudgeSimulator'
import { i18n, type Language } from './i18n'

type Tab = 'impact' | 'farmer' | 'dashboard' | 'judge'

export default function App() {
  const [tab, setTab] = useState<Tab>('impact')
  const [language, setLanguage] = useState<Language>('hi')
  const [baseFontSize, setBaseFontSize] = useState(16)
  const t = i18n[language]
  const tabs: { id: Tab; label: string }[] = [
    { id: 'impact', label: t.impact },
    { id: 'farmer', label: t.farmer },
    { id: 'dashboard', label: t.dashboard },
    { id: 'judge', label: t.judge },
  ]

  useEffect(() => {
    const previousFontSize = document.documentElement.style.fontSize
    document.documentElement.style.fontSize = `${baseFontSize}px`
    return () => { document.documentElement.style.fontSize = previousFontSize }
  }, [baseFontSize])

  return (
    <div className="min-h-screen">
      <div className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
        <div className="mx-auto flex max-w-7xl items-center justify-end gap-4 px-4 py-1.5 sm:px-6">
          <a href="#main-content" className="hover:text-leaf">{language === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}</a>
          <span className="hidden items-center gap-1 border-l border-slate-300 pl-4 sm:inline-flex" aria-label={language === 'hi' ? 'अक्षर का आकार' : 'Text size'}>
            <button type="button" aria-label={language === 'hi' ? 'अक्षर छोटा करें' : 'Decrease text size'} disabled={baseFontSize <= 14} onClick={() => setBaseFontSize((size) => Math.max(14, size - 2))} className="rounded px-1 font-semibold hover:bg-slate-200 disabled:opacity-40">A-</button>
            <button type="button" aria-label={language === 'hi' ? 'सामान्य अक्षर आकार' : 'Reset text size'} onClick={() => setBaseFontSize(16)} className="rounded px-1 font-bold hover:bg-slate-200">A</button>
            <button type="button" aria-label={language === 'hi' ? 'अक्षर बड़ा करें' : 'Increase text size'} disabled={baseFontSize >= 20} onClick={() => setBaseFontSize((size) => Math.min(20, size + 2))} className="rounded px-1 font-semibold hover:bg-slate-200 disabled:opacity-40">A+</button>
          </span>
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
            <button type="button" key={item.id} onClick={() => setTab(item.id)} aria-current={tab === item.id ? 'page' : undefined} className={`whitespace-nowrap border-b-4 px-5 py-3 text-sm font-bold transition ${tab === item.id ? 'border-amber bg-emerald-900 text-white' : 'border-transparent text-emerald-50 hover:bg-emerald-800'}`}>
              {item.label}
            </button>
          ))}
          </div>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 outline-none sm:px-6 sm:py-8">
        <nav className="mb-4 text-xs text-slate-500" aria-label="Breadcrumb">
          <span>{language === 'hi' ? 'मुखपृष्ठ' : 'Home'}</span>
          <span className="mx-2">/</span>
          <strong className="text-slate-700">{tabs.find((item) => item.id === tab)?.label}</strong>
        </nav>
        {tab === 'impact' && <ImpactDemo language={language} onOpenFarmer={() => setTab('farmer')} onOpenDashboard={() => setTab('dashboard')} />}
        <div hidden={tab !== 'farmer'}>
          <FarmerPortal language={language} onOpenDashboard={() => setTab('dashboard')} />
        </div>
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
