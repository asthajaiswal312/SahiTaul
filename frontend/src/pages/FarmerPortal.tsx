import { useEffect, useState } from 'react'
import { Scale, ShieldCheck, UploadCloud } from 'lucide-react'
import { api, type Centre, type Trolley, type Trip } from '../api'
import type { Language } from '../i18n'
import { i18n } from '../i18n'

type Props = { language: Language }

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

export default function FarmerPortal({ language }: Props) {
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
  const [result, setResult] = useState<Trip | null>(null)
  const [message, setMessage] = useState('')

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
    if (!file) {
      setMessage(language === 'hi' ? 'कृपया स्लिप चुनें' : 'Please choose a slip')
      return
    }
    const form = new FormData()
    form.set('trolley_id', String(trolleyId))
    form.set('centre_id', String(centreId))
    if (gross) form.set('gross_weight', gross)
    if (tare) form.set('centre_empty_weight', tare)
    form.set('file', file)
    try {
      const trip = await api.uploadSlip(form)
      setResult(trip)
      setMessage(language === 'hi' ? 'स्लिप सुरक्षित रूप से अपलोड हुई' : 'Slip uploaded securely')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed')
    }
  }

  const uploadPreset = async (preset: (typeof slipPresets)[number]) => {
    setMessage(language === 'hi' ? 'प्रीसेट अपलोड और एक्सट्रैक्ट हो रहा है…' : 'Uploading and extracting preset…')
    try {
      const response = await fetch(`/slips/${preset.fileName}`)
      if (!response.ok) throw new Error('Could not load sample slip')
      const source = await response.text()
      const cacheSafeSvg = `${source}\n<!-- demo-${Date.now()} -->`
      const demoFile = new File([cacheSafeSvg], preset.fileName, { type: 'image/svg+xml' })
      const matchingCentre = centres.find((centre) => centre.district.toLowerCase().includes(preset.centreDistrict.toLowerCase()))
      const selectedCentreId = matchingCentre?.id || centreId
      setCentreId(selectedCentreId)
      setFile(demoFile)
      setGross('')
      setTare('')

      const form = new FormData()
      form.set('trolley_id', String(trolleyId))
      form.set('centre_id', String(selectedCentreId))
      form.set('file', demoFile)
      const trip = await api.uploadSlip(form)
      setResult(trip)
      setGross(trip.gross_weight ? String(trip.gross_weight) : '')
      setTare(trip.centre_empty_weight ? String(trip.centre_empty_weight) : '')
      setMessage(
        language === 'hi'
          ? `AI एक्सट्रैक्शन सफल: लोडेड ${trip.gross_weight ?? '—'} kg, खाली ${trip.centre_empty_weight ?? '—'} kg`
          : `AI extraction complete: gross ${trip.gross_weight ?? '—'} kg, tare ${trip.centre_empty_weight ?? '—'} kg`,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Preset upload failed')
    }
  }

  const confirm = async () => {
    if (!result) return
    try {
      const trip = await api.confirmTrip({
        trip_id: result.id,
        gross_weight: gross ? Number(gross) : undefined,
        empty_weight: tare ? Number(tare) : undefined,
      })
      setResult(trip)
      setMessage(language === 'hi' ? 'वज़न सत्यापित' : 'Weight confirmed')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Confirmation failed')
    }
  }

  const selectAudit = async () => {
    try {
      const selected = await api.auditSelect(centreId)
      setAudit(selected)
      setTrolleyId(selected.trolley.id)
      setMessage('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Selection failed')
    }
  }

  const submitAudit = async () => {
    if (!outsideGross || !outsideTare) return
    try {
      const trip = await api.auditSubmit({
        trolley_id: trolleyId,
        centre_id: centreId,
        outside_gross_weight: Number(outsideGross),
        outside_empty_weight: Number(outsideTare),
      })
      setResult(trip)
      setMessage(language === 'hi' ? 'स्वतंत्र वज़न दर्ज हुआ' : 'Independent weighing submitted')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Submission failed')
    }
  }

  return (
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
            <select value={centreId} onChange={(event) => setCentreId(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-leaf">
              {centres.map((centre) => <option key={centre.id} value={centre.id}>{centre.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t.trolley}
            <select value={trolleyId} onChange={(event) => setTrolleyId(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-leaf">
              {trolleys.map((trolley) => <option key={trolley.id} value={trolley.id}>{trolley.anonymous_id}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-ink">{t.demoPresets}</p>
              <p className="text-xs text-slate-500">{t.oneClick}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {slipPresets.map((preset) => (
              <button
                key={preset.fileName}
                type="button"
                onClick={() => void uploadPreset(preset)}
                className={`rounded-2xl border border-slate-200 bg-gradient-to-br ${preset.accent} p-4 text-left transition hover:-translate-y-0.5 hover:border-leaf hover:shadow-md`}
              >
                <img src={`/slips/${preset.fileName}`} alt={language === 'hi' ? preset.nameHi : preset.nameEn} className="h-24 w-full rounded-lg border border-slate-100 bg-white object-cover object-top" />
                <span className="mt-3 block text-sm font-bold text-ink">{language === 'hi' ? preset.nameHi : preset.nameEn}</span>
                <span className="mt-1 block text-xs font-semibold text-leaf">One click extract →</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-5 text-center">
          <UploadCloud className="mx-auto text-leaf" size={34} />
          <p className="mt-2 text-sm font-semibold text-ink">{t.upload}</p>
          <p className="mb-3 text-xs text-slate-500">{t.uploadHint}</p>
          <input type="file" accept="image/*,.pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} className="block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-leaf file:px-4 file:py-2 file:text-white" />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">{t.gross} (kg)<input type="number" value={gross} onChange={(event) => setGross(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-leaf" /></label>
          <label className="text-sm font-semibold text-slate-700">{t.tare} (kg)<input type="number" value={tare} onChange={(event) => setTare(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-leaf" /></label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={upload} className="rounded-xl bg-leaf px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700">{t.upload}</button>
          {result && <button type="button" onClick={confirm} className="rounded-xl border border-leaf px-5 py-3 text-sm font-bold text-leaf">{t.confirm}</button>}
        </div>
      </section>

      <aside className="rounded-3xl bg-ink p-5 text-white shadow-sm sm:p-7">
        <div className="flex items-center gap-3"><ShieldCheck className="text-amber" /><h2 className="text-xl font-bold">{t.mysteryTitle}</h2></div>
        <p className="mt-2 text-sm text-emerald-100/70">{t.anonymousId}: {audit?.anonymous_id || '—'}</p>
        <button type="button" onClick={selectAudit} className="mt-5 w-full rounded-xl border border-white/20 px-4 py-3 text-sm font-bold hover:bg-white/10">{t.selectAudit}</button>
        {audit && (
          <div className="mt-5 space-y-3">
            <label className="block text-sm text-emerald-100">{t.gross} (kg)<input type="number" value={outsideGross} onChange={(event) => setOutsideGross(event.target.value)} className="mt-2 w-full rounded-xl border-0 px-4 py-3 text-ink outline-none" /></label>
            <label className="block text-sm text-emerald-100">{t.tare} (kg)<input type="number" value={outsideTare} onChange={(event) => setOutsideTare(event.target.value)} className="mt-2 w-full rounded-xl border-0 px-4 py-3 text-ink outline-none" /></label>
            <button type="button" onClick={submitAudit} className="w-full rounded-xl bg-amber px-4 py-3 text-sm font-bold text-ink">{t.submitAudit}</button>
          </div>
        )}
      </aside>

      {message && <div className="lg:col-span-2 rounded-xl border border-emerald-100 bg-mint px-4 py-3 text-sm font-semibold text-emerald-800">{message}</div>}
    </div>
  )
}
