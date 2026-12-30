import { useEffect, useState } from 'react'
import { AlertTriangle, BarChart3, Eye, Printer, Scale } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type DashboardItem, type Dossier, type Trip } from '../api'
import type { Language } from '../i18n'
import { i18n } from '../i18n'

type Props = { language: Language }

export default function GroupDashboard({ language }: Props) {
  const t = i18n[language]
  const [items, setItems] = useState<DashboardItem[]>([])
  const [trips, setTrips] = useState<Trip[]>([])
  const [selectedName, setSelectedName] = useState('')
  const [dossier, setDossier] = useState<Dossier | null>(null)
  const [error, setError] = useState('')

  const refresh = () => api.dashboard().then((data) => setItems(data.centres)).catch((error) => setError(error.message))

  useEffect(() => { refresh() }, [])

  const openEvidence = async (centreId: number, name: string) => {
    try {
      const data = await api.evidence(centreId)
      setTrips(data.trips)
      setSelectedName(name)
      setDossier(null)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not load evidence')
    }
  }

  const createComplaint = async (centreId: number) => {
    try {
      const data = await api.createDossier({
        centre_id: centreId,
        title: language === 'hi' ? 'सही तौल शिकायत प्रपत्र' : 'Sahi Taul Complaint Form',
        trip_ids: trips.map((trip) => trip.id),
      })
      setDossier(data)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not create complaint')
    }
  }

  const chartData = items.map((item) => ({ name: item.centre.district, shortfall: item.total_shortfall_kg }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-bold uppercase tracking-[0.18em] text-leaf">UP / MONITORING</p><h1 className="mt-1 text-3xl font-bold text-ink">{t.dashboardTitle}</h1></div>
        <div className="rounded-2xl bg-mint px-4 py-3 text-sm font-semibold text-emerald-800">{items.reduce((sum, item) => sum + item.trip_count, 0)} {t.trips}</div>
      </div>
      <div role="note" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        <AlertTriangle size={18} className="mt-1 shrink-0" />
        <p>{t.dashboardDemoNotice}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.7fr]">
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-4">{t.centre}</th><th className="px-5 py-4">{t.status}</th><th className="px-5 py-4">{t.risk}</th><th className="px-5 py-4">{t.trips}</th><th className="px-5 py-4"></th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.centre.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-4"><div className="font-bold text-ink">{item.centre.name}</div><div className="text-xs text-slate-400">{item.centre.district}</div></td>
                    <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-bold ${item.centre.status === 'INSPECT' || item.centre.status === 'HIGH_RISK' ? 'bg-red-100 text-red-700' : item.centre.status === 'WATCH' || item.centre.status === 'MONITOR' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{item.centre.status}</span></td>
                    <td className="px-5 py-4"><div className="font-bold text-ink">{item.avg_gap_pct}%</div><div className="text-xs text-slate-400">{item.test_count} {t.tests}</div></td>
                    <td className="px-5 py-4">{item.trip_count}</td>
                    <td className="px-5 py-4 text-right"><button type="button" onClick={() => openEvidence(item.centre.id, item.centre.name)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:border-leaf hover:text-leaf"><Eye size={15} />{t.evidence}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 text-ink"><BarChart3 size={20} className="text-leaf" /><h2 className="font-bold">{t.shortfall}</h2></div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="shortfall" fill="#168344" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {selectedName && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-widest text-leaf">{t.evidence}</p><h2 className="mt-1 text-2xl font-bold text-ink">{selectedName}</h2></div>
              <button type="button" onClick={() => setSelectedName('')} className="rounded-lg border px-3 py-2 text-sm">{t.close}</button>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-3 py-3">ID</th><th className="px-3 py-3">Source</th><th className="px-3 py-3">{t.pairedTest}</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">{t.shortfall} (kg)</th></tr></thead>
                <tbody>{trips.map((trip) => {
                  const pairedTripId = trip.mystery_trip_id ?? trips.find((candidate) => candidate.mystery_trip_id === trip.id)?.id
                  return <tr key={trip.id} className="border-b"><td className="px-3 py-3 font-bold">TRP-{trip.id}</td><td className="px-3 py-3">{trip.source}</td><td className="px-3 py-3">{pairedTripId ? `TRP-${pairedTripId}` : '—'}</td><td className="px-3 py-3">{trip.status}</td><td className="px-3 py-3 font-bold text-red-700">{trip.shortfall_kg.toFixed(2)}</td></tr>
                })}</tbody>
              </table>
            </div>

            {dossier ? (
              <article className="complaint-print mt-6 rounded-xl border border-slate-200 p-6">
                <div className="text-center"><Scale className="mx-auto text-leaf" /><h3 className="mt-2 text-xl font-bold">{t.complaint}</h3></div>
                <p className="mt-5 whitespace-pre-line text-[15px] leading-7 text-slate-800">{dossier.complaint_hi}</p>
                <button type="button" onClick={() => window.print()} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 font-bold text-white no-print"><Printer size={18} />{t.print}</button>
              </article>
            ) : (
              <button type="button" onClick={() => { const item = items.find((entry) => entry.centre.name === selectedName); if (item) void createComplaint(item.centre.id) }} className="mt-6 rounded-xl bg-leaf px-5 py-3 text-sm font-bold text-white">{t.createDossier}</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
