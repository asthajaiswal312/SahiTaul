import { useEffect, useState } from 'react'
import { Activity, Radio, ShieldAlert } from 'lucide-react'
import { api, type Centre, type Trip } from '../api'
import type { Language } from '../i18n'
import { i18n } from '../i18n'

type Props = { language: Language }

export default function JudgeSimulator({ language }: Props) {
  const t = i18n[language]
  const [centres, setCentres] = useState<Centre[]>([])
  const [centreId, setCentreId] = useState<number>(1)
  const [enabled, setEnabled] = useState(false)
  const [trips, setTrips] = useState<Trip[]>([])
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState('')

  const refreshTrips = () => api.trips().then(setTrips).catch((error) => setMessage(error.message))

  useEffect(() => {
    api.centres().then((data) => { setCentres(data); if (data[0]) setCentreId(data[0].id) }).catch((error) => setMessage(error.message))
    void refreshTrips()
  }, [])

  const toggleCheat = async () => {
    try {
      const result = await api.setCheat(centreId, !enabled)
      setEnabled(result.cheating_enabled)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Action failed')
    }
  }

  const stream = async () => {
    setRunning(true)
    setMessage('')
    try {
      await api.setCheat(centreId, true)
      setEnabled(true)
      await api.simulate(centreId, 10)
      for (let index = 0; index < 10; index += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 300))
        await refreshTrips()
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Simulation failed')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
      <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-start gap-3"><ShieldAlert className="text-red-600" /><div><h1 className="text-2xl font-bold text-ink">{t.judgeTitle}</h1><p className="mt-1 text-sm text-slate-500">{t.judgeSubtitle}</p></div></div>
        <label className="mt-7 block text-sm font-bold text-slate-700">{t.centre}
          <select value={centreId} onChange={(event) => setCentreId(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-leaf">
            {centres.map((centre) => <option key={centre.id} value={centre.id}>{centre.name}</option>)}
          </select>
        </label>
        <button type="button" onClick={toggleCheat} className={`mt-4 w-full rounded-xl px-4 py-3 text-sm font-bold ${enabled ? 'bg-red-600 text-white' : 'border border-red-200 text-red-700'}`}>{enabled ? t.disableCheat : t.enableCheat}</button>
        <button type="button" onClick={stream} disabled={running} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-bold text-white disabled:opacity-50"><Radio size={18} />{running ? 'Streaming…' : t.stream}</button>
        {message && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>}
      </section>

      <section className="rounded-3xl bg-slate-950 p-5 text-white shadow-sm sm:p-7">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Activity className="text-emerald-400" /><h2 className="font-bold">{t.liveFeed}</h2></div><span className={`h-2.5 w-2.5 rounded-full ${running ? 'animate-pulse bg-emerald-400' : 'bg-slate-600'}`} /></div>
        <div className="mt-5 max-h-[480px] space-y-3 overflow-y-auto pr-1">
          {trips.map((trip, index) => (
            <div key={`${trip.id}-${index}`} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between"><span className="font-mono text-xs text-emerald-300">TRIP #{trip.id}</span><span className={`text-xs font-bold ${trip.status === 'SHORTFALL' ? 'text-red-400' : 'text-emerald-400'}`}>{trip.status}</span></div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs"><div><p className="text-slate-500">Loaded</p><p className="mt-1 font-bold">{trip.gross_weight ?? '—'} kg</p></div><div><p className="text-slate-500">Tare</p><p className="mt-1 font-bold">{trip.centre_empty_weight ?? '—'} kg</p></div><div><p className="text-slate-500">{t.shortfall}</p><p className="mt-1 font-bold text-amber-300">{trip.shortfall_kg} kg</p></div></div>
            </div>
          ))}
          {!trips.length && <p className="py-16 text-center text-sm text-slate-500">Waiting for evidence…</p>}
        </div>
      </section>
    </div>
  )
}
