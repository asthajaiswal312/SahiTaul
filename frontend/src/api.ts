export type Centre = {
  id: number
  name: string
  district: string
  state: string
  latitude?: number | null
  longitude?: number | null
  status: string
  risk_score: number
  cheating_enabled: boolean
}

export type Trolley = {
  id: number
  anonymous_id: string
  centre_id: number | null
  baseline_empty_weight: number
  registered: boolean
}

export type Trip = {
  id: number
  trolley_id: number
  centre_id: number
  gross_weight: number | null
  centre_empty_weight: number | null
  centre_cane_weight: number | null
  outside_empty_weight: number | null
  outside_gross_weight: number | null
  outside_cane_weight: number | null
  shortfall_kg: number
  mystery_trip_id: number | null
  slip_url: string | null
  status: string
  source: string
  complaint_hint: string | null
  created_at: string
  confirmed_at: string | null
}

export type DashboardItem = {
  centre: Centre
  trip_count: number
  verified_count: number
  shortfall_count: number
  total_shortfall_kg: number
  test_count: number
  avg_gap_pct: number
}

export type Dossier = {
  id: number
  centre_id: number
  title: string
  complaint_hi: string
  evidence_json: string | null
  status: string
  created_at: string
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || ''

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, options)
  if (!response.ok) {
    const body = await response.json().catch(() => ({ detail: response.statusText }))
    throw new Error(body.detail || `Request failed (${response.status})`)
  }
  return response.json()
}

export const api = {
  centres: () => request<Centre[]>('/api/centres'),
  trolleys: (centreId?: number) => request<Trolley[]>(`/api/trolleys${centreId === undefined ? '' : `?centre_id=${centreId}`}`),
  dashboard: () => request<{ centres: DashboardItem[] }>('/api/dashboard'),
  evidence: (centreId: number) => request<{ centre: Centre; trips: Trip[] }>(`/api/evidence/${centreId}`),
  auditSelect: (centreId: number) => request<{ trolley: Trolley; anonymous_id: string }>(`/api/audit/select?centre_id=${centreId}`),
  auditSubmit: (payload: { trolley_id: number; centre_id: number; outside_gross_weight: number; outside_empty_weight: number }) =>
    request<Trip>('/api/audit/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  uploadSlip: (payload: FormData) => request<Trip>('/api/trips/upload', { method: 'POST', body: payload }),
  confirmTrip: (payload: { trip_id: number; gross_weight?: number; empty_weight?: number; cane_weight?: number; mystery_trip_id?: number }) =>
    request<Trip>('/api/trips/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  setCheat: (centreId: number, enabled: boolean) =>
    request<{ centre_id: number; cheating_enabled: boolean }>(`/api/judge/set-cheat?centre_id=${centreId}&enabled=${enabled}`, { method: 'POST' }),
  simulate: (centreId: number, tripCount: number) =>
    request<{ centre_id: number; cheating_enabled: boolean; created_trip_count: number }>(`/api/judge/simulate?centre_id=${centreId}&trip_count=${tripCount}`, { method: 'POST' }),
  createDossier: (payload: { centre_id: number; title: string; trip_ids: number[] }) =>
    request<Dossier>('/api/dossiers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  dossiers: () => request<Dossier[]>('/api/dossiers'),
  trips: () => request<Trip[]>('/api/trips'),
}
