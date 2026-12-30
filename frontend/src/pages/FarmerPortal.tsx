import { useEffect, useState } from 'react'
import { Scale, ShieldCheck, UploadCloud } from 'lucide-react'
import { api, type Centre, type Trolley, type Trip } from '../api'
import type { Language } from '../i18n'
import { i18n } from '../i18n'

type Props = { language: Language; onOpenDashboard: () => void }

const slipPresets = [
  {
    nameHi: 'बीजपुर मानक पर्ची',
    nameEn: 'Bijnor Standard Slip',
    centreDistrict: 'Bijnor',
    fileName: 'bijnor-standard.svg',
    accent: 'from-emerald-50 to-white',
  },
  {
    nameHi: 'मुरादाबाद मुद्रित पर्ची',
    nameEn: 'Moradabad Printed Slip',
    centreDistrict: 'Moradabad',
    fileName: 'moradabad-print.svg',
    accent: 'from-amber-50 to-white',
  },
  {
    nameHi: 'बागपत डिजिटल पर्ची',
    nameEn: 'Baghpat Digital Slip',
    centreDistrict: 'Baghpat',
    fileName: 'baghpat-slip.svg',
    accent: 'from-sky-50 to-white',
  },
] as const

export default function FarmerPortal({ language, onOpenDashboard }: Props) {
  const t = i18n[language]
  const [centres, setCentres] = useState<Centre[]>([])
  const [trolleys, setTrolleys] = useState<Trolley[]>([])
  const [centreId, setCentreId] = useState<number>(1)
  const [trolleyId, setTrolleyId] = useState<number>(1)
  const [gross, setGross] = useState('')
  const [tare, setTare] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [outsideGross, setOutsideGross] = useState('')
  const [outsideTare, setOutsideTare] = useState('')
  const [audit, setAudit] = useState<{ trolley: Trolley; anonymous_id: string } | null>(null)
  const [auditResult, setAuditResult] = useState<Trip | null>(null)
  const [auditSubmitting, setAuditSubmitting] = useState(false)
  const [auditSelecting, setAuditSelecting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<Trip | null>(null)
  const [message, setMessage] = useState('')
  const [messageIsError, setMessageIsError] = useState(false)
  const auditPairLocked = Boolean(audit && (!result?.confirmed_at || !auditResult))

  useEffect(() => {
    Promise.all([api.centres(), api.trolleys()])
      .then(([centreData, trolleyData]) => {
        setCentres(centreData)
        setTrolleys(trolleyData)
        if (centreData[0]) setCentreId(centreData[0].id)
        if (trolleyData[0]) setTrolleyId(trolleyData[0].id)
      })
      .catch((error) => setMessage(error.message))
  }, [])

  const upload = async () => {
    setMessage('')
    setMessageIsError(false)
    if (!file) {
      setMessage(language === 'hi' ? 'कृपया स्लिप चुनें' : 'Please choose a slip')
      setMessageIsError(true)
      return
    }
    if (gross && tare && (Number(gross) <= Number(tare) || Number(tare) < 0)) {
      setMessage(language === 'hi' ? 'लोडेड वज़न खाली ट्रॉली वज़न से अधिक होना चाहिए।' : 'Gross weight must be greater than tare weight.')
      setMessageIsError(true)
      return
    }
    const form = new FormData()
    form.set('trolley_id', String(trolleyId))
    form.set('centre_id', String(centreId))
    if (gross) form.set('gross_weight', gross)
    if (tare) form.set('centre_empty_weight', tare)
    form.set('file', file)
    setUploading(true)
    try {
      const trip = await api.uploadSlip(form)
      setResult(trip)
      setMessage(t.uploadReceipt)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed')
      setMessageIsError(true)
    } finally {
      setUploading(false)
    }
  }

  const uploadPreset = async (preset: (typeof slipPresets)[number]) => {
    setMessage(language === 'hi' ? 'डेमो पर्ची अपलोड और पढ़ी जा रही है…' : 'Uploading and reading demo slip…')
    setMessageIsError(false)
    setUploading(true)
    try {
      const response = await fetch(`/slips/${preset.fileName}`)
      if (!response.ok) throw new Error('Could not load sample slip')
      const source = await response.text()
      const demoFile = new File([source], preset.fileName, { type: 'image/svg+xml' })
      const matchingCentre = centres.find((centre) => centre.district.toLowerCase().includes(preset.centreDistrict.toLowerCase()))
      const selectedCentreId = matchingCentre?.id || centreId
      const matchingTrolley = trolleys.find((trolley) => trolley.id === trolleyId && trolley.centre_id === selectedCentreId)
        || trolleys.find((trolley) => trolley.centre_id === selectedCentreId)
        || trolleys.find((trolley) => trolley.centre_id === null)
      if (!matchingTrolley) throw new Error(language === 'hi' ? 'इस केन्द्र के लिए ट्रॉली उपलब्ध नहीं है।' : 'No trolley is available for this centre.')
      setCentreId(selectedCentreId)
      setTrolleyId(matchingTrolley.id)
      setFile(demoFile)
      setGross('')
      setTare('')
      setResult(null)

      const form = new FormData()
      form.set('trolley_id', String(matchingTrolley.id))
      form.set('centre_id', String(selectedCentreId))
      form.set('file', demoFile)
      const trip = await api.uploadSlip(form)
      setResult(trip)
      setGross(trip.gross_weight ? String(trip.gross_weight) : '')
      setTare(trip.centre_empty_weight ? String(trip.centre_empty_weight) : '')
      setMessage(
        language === 'hi'
          ? `पर्ची से वज़न पढ़े गए: लोडेड ${trip.gross_weight ?? '—'} kg, खाली ${trip.centre_empty_weight ?? '—'} kg। पुष्टि से पहले जाँचें।`
          : `Slip values extracted: gross ${trip.gross_weight ?? '—'} kg, tare ${trip.centre_empty_weight ?? '—'} kg. Review before confirming.`,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Preset upload failed')
      setMessageIsError(true)
    } finally {
      setUploading(false)
    }
  }

  const confirm = async () => {
    if (!result || confirming) return
    setMessage('')
    setMessageIsError(false)
    const grossWeight = Number(gross)
    const tareWeight = Number(tare)
    if (!Number.isFinite(grossWeight) || !Number.isFinite(tareWeight) || grossWeight <= 0 || tareWeight < 0 || grossWeight <= tareWeight) {
      setMessage(language === 'hi' ? 'कृपया पर्ची के अनुसार सही लोडेड और खाली वज़न दर्ज करें।' : 'Enter valid slip gross and tare weights; gross must be greater than tare.')
      setMessageIsError(true)
      return
    }
    setConfirming(true)
    try {
      const trip = await api.confirmTrip({
        trip_id: result.id,
        gross_weight: grossWeight,
        empty_weight: tareWeight,
        mystery_trip_id: auditResult?.id,
      })
      setResult(trip)
      setMessage(language === 'hi' ? 'पर्ची की पुष्टि हो गई।' : 'Slip confirmed successfully.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Confirmation failed')
      setMessageIsError(true)
    } finally {
      setConfirming(false)
    }
  }

  const selectAudit = async () => {
    setAuditSelecting(true)
    setMessage('')
    setMessageIsError(false)
    try {
      const selected = await api.auditSelect(centreId)
      setAudit(selected)
      setAuditResult(null)
      setResult(null)
      setOutsideGross('')
      setOutsideTare('')
      setTrolleyId(selected.trolley.id)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Selection failed')
      setMessageIsError(true)
    } finally {
      setAuditSelecting(false)
    }
  }

  const submitAudit = async () => {
    setMessage('')
    setMessageIsError(false)
    if (!outsideGross || !outsideTare) {
      setMessage(language === 'hi' ? 'बाहरी तौल के लिए लोडेड और खाली वजन दर्ज करें' : 'Enter both outside gross and tare weights')
      setMessageIsError(true)
      return
    }
    const grossWeight = Number(outsideGross)
    const tareWeight = Number(outsideTare)
    if (!Number.isFinite(grossWeight) || !Number.isFinite(tareWeight) || grossWeight <= 0 || tareWeight < 0) {
      setMessage(language === 'hi' ? 'कृपया सही और धनात्मक वज़न दर्ज करें' : 'Enter valid positive weights')
      setMessageIsError(true)
      return
    }
    if (tareWeight >= grossWeight) {
      setMessage(language === 'hi' ? 'खाली वजन लोडेड वजन से कम होना चाहिए' : 'Tare weight must be lower than gross weight')
      setMessageIsError(true)
      return
    }
    setAuditSubmitting(true)
    try {
      const trip = await api.auditSubmit({
        trolley_id: audit?.trolley.id ?? trolleyId,
        centre_id: centreId,
        outside_gross_weight: grossWeight,
        outside_empty_weight: tareWeight,
      })
      setAuditResult(trip)
      setMessage(
        language === 'hi'
          ? `स्वतंत्र वज़न दर्ज हुआ — अनुमानित गन्ना ${trip.outside_cane_weight?.toFixed(2) ?? '—'} kg। अब ऊपर या इस ट्रॉली के लिए क्रय केन्द्र पर्ची अपलोड करें।`
          : `Independent weighing submitted — cane weight ${trip.outside_cane_weight?.toFixed(2) ?? '—'} kg. Now upload the purchase-centre slip for this trolley.`,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Submission failed')
      setMessageIsError(true)
    } finally {
      setAuditSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="farmer-guide-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">{language === 'hi' ? 'किसान सहायता' : 'Farmer guide'}</p>
            <h2 id="farmer-guide-title" className="mt-1 text-xl font-bold text-ink">{language === 'hi' ? 'अपनी तौल सुरक्षित रूप से दर्ज करें' : 'Record your weighing step by step'}</h2>
          </div>
          <button type="button" onClick={onOpenDashboard} className="rounded-lg border border-leaf px-3 py-2 text-sm font-bold text-leaf hover:bg-mint">{t.viewDashboard}</button>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="font-bold text-ink">{t.regularStepsTitle}</h3>
            <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm leading-6 text-slate-600">
              <li>{t.regularStepOne}</li>
              <li>{t.regularStepTwo}</li>
              <li>{t.regularStepThree}</li>
            </ol>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <h3 className="font-bold text-ink">{t.mysteryStepsTitle}</h3>
            <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm leading-6 text-slate-600">
              <li>{t.mysteryStepOne}</li>
              <li>{t.mysteryStepTwo}</li>
              <li>{t.mysteryStepThree}</li>
            </ol>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
      <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-7 flex items-start gap-4">
          <div className="rounded-2xl bg-mint p-3 text-leaf"><Scale size={26} /></div>
          <div>
            <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t.farmerTitle}</h1>
            <p className="mt-1 text-sm text-slate-500">{t.farmerSubtitle}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">
            {t.centre}
              <select value={centreId} disabled={auditPairLocked} onChange={(event) => {
                const nextCentreId = Number(event.target.value)
                const nextTrolley = trolleys.find((trolley) => trolley.centre_id === nextCentreId) || trolleys.find((trolley) => trolley.centre_id === null)
                setCentreId(nextCentreId)
                if (nextTrolley) setTrolleyId(nextTrolley.id)
                setAudit(null)
                setAuditResult(null)
                setResult(null)
                setMessage('')
              }} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-leaf disabled:bg-slate-100 disabled:text-slate-500">
              {centres.map((centre) => <option key={centre.id} value={centre.id}>{centre.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t.trolley}
            <select value={trolleyId} disabled={auditPairLocked} onChange={(event) => { setTrolleyId(Number(event.target.value)); setAudit(null); setAuditResult(null); setResult(null); setMessage('') }} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-leaf disabled:bg-slate-100 disabled:text-slate-500">
              {trolleys.filter((trolley) => trolley.centre_id === centreId || trolley.centre_id === null).map((trolley) => <option key={trolley.id} value={trolley.id}>{trolley.anonymous_id}</option>)}
            </select>
            <span className="mt-1 block text-xs font-normal text-slate-500">{auditPairLocked ? t.lockedTrolleyHelper : t.trolleyHelper}</span>
          </label>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-ink">{t.demoPresets}</p>
              <p className="text-xs text-slate-500">{language === 'hi' ? 'बिना असली पर्ची के डेमो प्रवाह आज़माएँ' : 'Try the workflow with a sample slip'}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {slipPresets.map((preset) => (
              <button
                key={preset.fileName}
                type="button"
                onClick={() => void uploadPreset(preset)}
                disabled={uploading || (auditPairLocked && !centres.find((centre) => centre.id === centreId)?.district.toLowerCase().includes(preset.centreDistrict.toLowerCase()))}
                className={`rounded-2xl border border-slate-200 bg-gradient-to-br ${preset.accent} p-4 text-left transition hover:-translate-y-0.5 hover:border-leaf hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <img src={`/slips/${preset.fileName}`} alt={language === 'hi' ? preset.nameHi : preset.nameEn} className="h-24 w-full rounded-lg border border-slate-100 bg-white object-cover object-top" />
                <span className="mt-3 block text-sm font-bold text-ink">{language === 'hi' ? preset.nameHi : preset.nameEn}</span>
                <span className="mt-1 block text-xs font-semibold text-leaf">{language === 'hi' ? 'डेमो पर्ची चुनें →' : 'Use sample slip →'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-5 text-center">
          <UploadCloud className="mx-auto text-leaf" size={34} />
          <p className="mt-2 text-sm font-semibold text-ink">{t.upload}</p>
          <p className="mb-3 text-xs text-slate-500">{t.uploadHint}</p>
          <p className="mb-3 text-left text-xs leading-5 text-amber-800">{t.photoOcrHint}</p>
          <input type="file" accept="image/*,.pdf" disabled={uploading} onChange={(event) => setFile(event.target.files?.[0] || null)} className="block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-leaf file:px-4 file:py-2 file:text-white disabled:opacity-50" />
          {file && <p className="mt-2 text-xs font-semibold text-leaf">{file.name}</p>}
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-bold text-ink">{t.extractedTitle}</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">{t.extractedHint}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">{t.gross} (kg)<input type="number" value={gross} onChange={(event) => setGross(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-leaf" /></label>
          <label className="text-sm font-semibold text-slate-700">{t.tare} (kg)<input type="number" value={tare} onChange={(event) => setTare(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-leaf" /></label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => void upload()} disabled={uploading || confirming} className="rounded-xl bg-leaf px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60">{uploading ? t.uploading : t.upload}</button>
          {result && !result.confirmed_at && <button type="button" onClick={() => void confirm()} disabled={confirming || uploading} className="rounded-xl border border-leaf px-5 py-3 text-sm font-bold text-leaf disabled:cursor-wait disabled:opacity-60">{confirming ? t.confirming : t.confirm}</button>}
        </div>
        </div>
        {result?.confirmed_at && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4" role="status">
            <p className="font-bold text-emerald-800">{result.outside_cane_weight !== null ? t.pairedReceipt : (language === 'hi' ? 'पर्ची सत्यापित' : 'Slip verified')}</p>
            <p className="mt-1 text-sm text-slate-700">{language === 'hi' ? 'गन्ने का वज़न' : 'Cane weight'}: {result.centre_cane_weight?.toFixed(2) ?? '—'} kg</p>
            {result.outside_cane_weight !== null && <p className="mt-1 text-sm text-slate-700">{t.shortfall}: {result.shortfall_kg.toFixed(2)} kg</p>}
            <button type="button" onClick={onOpenDashboard} className="mt-3 rounded-lg bg-leaf px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700">{t.viewDashboard}</button>
          </div>
        )}
      </section>

      <aside className="rounded-3xl bg-ink p-5 text-white shadow-sm sm:p-7">
        <div className="flex items-center gap-3"><ShieldCheck className="text-amber" /><h2 className="text-xl font-bold">{t.mysteryTitle}</h2></div>
        <p className="mt-3 text-sm leading-6 text-emerald-100/80">
          {language === 'hi'
            ? 'गुप्त सत्यापन किसान को स्वतंत्र तराजू पर तौल कराता है। बाद में क्रय केन्द्र पर्ची से मिलान होकर कम तौल का प्रमाण बनता है।'
            : 'Mystery verification weighs the selected trolley on an independent scale. It is later paired with the purchase-centre slip to create shortfall evidence.'}
        </p>
        <p className="mt-2 text-sm text-emerald-100/70">{t.anonymousId}: {audit?.anonymous_id || '—'}</p>
        <button type="button" onClick={() => void selectAudit()} disabled={auditSelecting || auditSubmitting} className="mt-5 w-full rounded-xl border border-white/20 px-4 py-3 text-sm font-bold hover:bg-white/10 disabled:cursor-wait disabled:opacity-60">{auditSelecting ? (language === 'hi' ? 'किसान चुना जा रहा है…' : 'Selecting farmer…') : t.selectAudit}</button>
        {audit && (
          <div className="mt-5 space-y-3">
            <p className="text-xs leading-5 text-emerald-100/80">{language === 'hi' ? 'चयनित गुमनाम आईडी की ट्रॉली को क्रय केन्द्र जाने से पहले बाहरी तराजू पर तौलें।' : 'Weigh the selected anonymous trolley on an independent scale before taking it to the purchase centre.'}</p>
            <label className="block text-sm text-emerald-100">{t.gross} (kg)<input type="number" value={outsideGross} onChange={(event) => setOutsideGross(event.target.value)} className="mt-2 w-full rounded-xl border-0 px-4 py-3 text-ink outline-none" /></label>
            <label className="block text-sm text-emerald-100">{t.tare} (kg)<input type="number" value={outsideTare} onChange={(event) => setOutsideTare(event.target.value)} className="mt-2 w-full rounded-xl border-0 px-4 py-3 text-ink outline-none" /></label>
            {outsideGross && outsideTare && Number(outsideTare) < Number(outsideGross) && (
              <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3">
                <p className="text-xs text-emerald-100">{language === 'hi' ? 'बाहरी तराजू का अनुमानित गन्ना वज़न' : 'Estimated cane weight on outside scale'}</p>
                <p className="mt-1 text-lg font-bold text-amber">{(Number(outsideGross) - Number(outsideTare)).toFixed(2)} kg</p>
              </div>
            )}
            <button type="button" onClick={() => void submitAudit()} disabled={auditSubmitting} className="w-full rounded-xl bg-amber px-4 py-3 text-sm font-bold text-ink disabled:cursor-wait disabled:opacity-60">
              {auditSubmitting ? (language === 'hi' ? 'दर्ज हो रहा है…' : 'Submitting…') : t.submitAudit}
            </button>
          </div>
        )}
        {auditResult && (
          <div className="mt-5 rounded-xl border border-emerald-300/30 bg-emerald-900/30 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">Step 1 / 2</p>
            <p className="mt-2 text-sm">{language === 'hi' ? 'बाहरी वज़न सुरक्षित रूप से दर्ज हुआ' : 'Independent weighing recorded'}</p>
            <p className="mt-1 text-lg font-bold text-amber">{auditResult.outside_cane_weight?.toFixed(2)} kg</p>
            <p className="mt-3 text-xs leading-5 text-emerald-100">
              {language === 'hi'
                ? 'अब ऊपर ट्रॉली के लिए क्रय केन्द्र पर्ची अपलोड करें। पुष्टि करने पर दोनों तौल का मिलान होगा।'
                : 'Now upload the purchase-centre slip for this trolley above. Confirm it to pair both weighings.'}
            </p>
          </div>
        )}
      </aside>

      {message && <div role={messageIsError ? 'alert' : 'status'} aria-live="polite" className={`lg:col-span-2 rounded-xl border px-4 py-3 text-sm font-semibold ${messageIsError ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-100 bg-mint text-emerald-800'}`}>{message}</div>}
      </div>
    </div>
  )
}
