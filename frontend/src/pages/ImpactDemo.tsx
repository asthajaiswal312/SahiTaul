import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, FileText, Scale, ShieldCheck } from 'lucide-react'
import type { Language } from '../i18n'
import { i18n } from '../i18n'

type Props = {
  language: Language
  onOpenFarmer: () => void
  onOpenDashboard: () => void
}

const outside = { gross: 9100, tare: 1600, net: 7500 }
const centre = { gross: 8950, tare: 1600, net: 7350 }
const difference = outside.net - centre.net

export default function ImpactDemo({ language, onOpenFarmer, onOpenDashboard }: Props) {
  const t = i18n[language]
  const [step, setStep] = useState(0)
  const steps = [t.impactOutside, t.impactCentre, t.impactCompare, t.impactReview]
  const icons = [Scale, FileText, ShieldCheck, ClipboardCheck]
  const currentTitle = steps[step - 1]
  const isHindi = language === 'hi'

  const weightCard = (label: string, weight: typeof outside, receipt: string) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold text-slate-800">{label}</p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-600">{receipt}</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-slate-500">{t.impactGross}</dt><dd className="mt-1 font-semibold">{weight.gross.toLocaleString()} kg</dd></div>
        <div><dt className="text-slate-500">{t.impactTare}</dt><dd className="mt-1 font-semibold">{weight.tare.toLocaleString()} kg</dd></div>
      </dl>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-sm font-bold text-slate-700">{t.impactNet}</span>
        <strong className="text-xl text-emerald-800">{weight.net.toLocaleString()} kg</strong>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl bg-emerald-950 text-white shadow-sm">
        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-emerald-100">
              <ShieldCheck size={15} /> {isHindi ? 'काल्पनिक, डेटा-सुरक्षित डेमो' : 'Illustrative, data-safe demo'}
            </span>
            <h1 className="mt-5 max-w-2xl text-3xl font-extrabold leading-tight sm:text-4xl">{t.impactTitle}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-100 sm:text-base">{t.impactSubtitle}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-white/10 px-3 py-2 font-mono">DEMO-AUDIT-024</span>
              <span className="rounded-lg bg-white/10 px-3 py-2 font-mono">FRM-DEMO-04</span>
              <span className="rounded-lg bg-white/10 px-3 py-2 font-mono">DEMO-CENTRE-01</span>
              <span className="rounded-lg bg-white/10 px-3 py-2">{isHindi ? 'कोई वास्तविक रिकॉर्ड नहीं' : 'No real records'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">{t.impactSampleResult}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <strong className="text-5xl font-extrabold tracking-tight">{difference}</strong>
              <span className="text-lg font-bold text-emerald-100">kg</span>
            </div>
            <p className="mt-1 text-sm text-emerald-100">{t.impactDifference}</p>
            <div className="mt-5 space-y-3" aria-label={isHindi ? 'तौल का दृश्य मिलान' : 'Visual weight comparison'}>
              <div>
                <div className="mb-1 flex justify-between text-xs text-emerald-100"><span>{t.impactOutside}</span><span>{outside.net.toLocaleString()} kg</span></div>
                <div className="h-2.5 rounded-full bg-white/15"><div className="h-2.5 w-full rounded-full bg-amber-300" /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-emerald-100"><span>{t.impactCentre}</span><span>{centre.net.toLocaleString()} kg</span></div>
                <div className="h-2.5 rounded-full bg-white/15"><div className="h-2.5 w-[98%] rounded-full bg-emerald-300" /></div>
              </div>
            </div>
            <p className="mt-4 rounded-xl bg-black/15 px-3 py-2 text-xs leading-5 text-emerald-50">{t.impactNotice}</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{isHindi ? 'कैसे काम करता है' : 'How it works'}</p>
            <h2 className="mt-1 text-xl font-bold text-ink sm:text-2xl">{step === 0 ? t.impactTitle : currentTitle}</h2>
          </div>
          {step > 0 && <p className="text-sm font-semibold text-slate-500">{t.impactStep} {step} {t.impactOf} {steps.length}</p>}
        </div>

        <ol className="mt-6 grid gap-2 sm:grid-cols-4" aria-label={isHindi ? 'डेमो चरण' : 'Demo steps'}>
          {steps.map((label, index) => {
            const StepIcon = icons[index]
            const stepNumber = index + 1
            const active = step === stepNumber
            const complete = step > stepNumber
            return (
              <li key={label}>
                <button
                  type="button"
                  disabled={stepNumber > step + 1}
                  onClick={() => setStep(stepNumber)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : complete ? 'border-emerald-100 bg-white text-emerald-800' : 'border-slate-200 bg-white text-slate-500'}`}
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${active ? 'bg-emerald-800 text-white' : complete ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100'}`}>
                    {complete ? <Check size={16} /> : <StepIcon size={16} />}
                  </span>
                  <span className="font-semibold">{label}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="mt-6 min-h-56 rounded-2xl bg-slate-50 p-4 sm:p-6">
          {step === 0 && (
            <div className="flex h-full min-h-48 flex-col items-start justify-center">
              <h3 className="text-lg font-bold text-ink">{isHindi ? 'एक उदाहरण से शुरुआत करें' : 'Start with one illustrative trip'}</h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{t.impactNotice}</p>
              <p className="mt-2 text-sm text-slate-600">{t.impactNoSave}</p>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm leading-6 text-slate-600">{isHindi ? 'उदाहरण में ट्रॉली का स्वतंत्र तराजू पर वज़न दर्ज होता है।' : 'In this example, the trolley is weighed independently before reaching the purchase centre.'}</p>
              {weightCard(t.impactOutside, outside, 'OUT-DEMO-024')}
            </div>
          )}
          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm leading-6 text-slate-600">{isHindi ? 'केन्द्र की पर्ची उसी गुमनाम ट्रॉली आईडी से मिलाई जाती है।' : 'The centre slip is matched using the same anonymous trolley ID.'}</p>
              {weightCard(t.impactCentre, centre, 'SLIP-DEMO-208')}
            </div>
          )}
          {step === 3 && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-emerald-100 bg-white p-5">
                <p className="text-sm font-bold text-slate-700">{t.impactCompare}</p>
                <p className="mt-4 font-mono text-sm text-slate-600">{outside.net.toLocaleString()} kg − {centre.net.toLocaleString()} kg</p>
                <p className="mt-2 text-4xl font-extrabold text-amber-700">{difference} kg</p>
                <p className="mt-2 text-sm font-semibold text-amber-800">{t.impactThreshold}</p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <p className="font-bold text-amber-950">{isHindi ? 'समीक्षा आवश्यक' : 'Needs human review'}</p>
                <p className="mt-2 text-sm leading-6 text-amber-900">{t.impactThresholdHint}</p>
                <p className="mt-3 text-sm leading-6 text-slate-700">{t.impactPairWindow}</p>
              </div>
            </div>
          )}
          {step === 4 && (
            <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 font-bold text-ink"><ClipboardCheck size={18} className="text-emerald-700" />{t.impactReview}</div>
                <p className="mt-3 text-sm leading-6 text-slate-600">{t.impactReviewHint}</p>
                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">{t.impactNoSave}</p>
              </div>
              <button type="button" onClick={onOpenDashboard} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">
                {t.impactOpenDashboard}<ArrowRight size={17} />
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {step > 0 && <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft size={16} />{t.impactPrevious}</button>}
            {step < steps.length && <button type="button" onClick={() => setStep((value) => Math.min(steps.length, value + 1))} className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900">{step === 0 ? t.impactStart : t.impactNext}<ArrowRight size={16} /></button>}
            {step === steps.length && <button type="button" onClick={() => setStep(0)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">{t.impactRestart}</button>}
          </div>
          <button type="button" onClick={onOpenFarmer} className="rounded-xl px-3 py-2 text-sm font-bold text-emerald-800 underline-offset-4 hover:underline">{t.impactOpenFarmer}</button>
        </div>
      </section>
    </div>
  )
}
