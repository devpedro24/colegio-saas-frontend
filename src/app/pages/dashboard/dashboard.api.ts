import {useQuery} from '@tanstack/react-query'
import {useAuth} from '@/app/modules/auth'
import {useImpersonation} from '@/app/modules/impersonation/impersonation.store'
import {api} from '@/lib/api/client'
import type {NotificationRecord} from '@/_metronic/layout/components/header/NotificationRecords'
import type {Trend} from './attendanceTrend.api'
import type {Task} from './PendingTasks'
import type {Summary} from './EnrollmentStatus'
import type {UpcomingEvent} from './UpcomingEvents'
import type {Notice} from './InstitutionalNotices'

export type SchoolSummary = {
  cifras?: {estudiantes: number; docentes: number; grupos: number; niveles: {nombre: string; cantidad: number}[]}
  eventos: UpcomingEvent[]
  avisos?: Notice[]
  pendientes?: Task[]
  matriculas?: Summary
  asistencia?: Trend
  clases?: {aulas: {aula_token: string; materia: string; grupo: string}[]; elegir_grupo: boolean}
  grupos_dirigidos?: {grupo_token: string; grupo: string; grado: string}[]
  ano?: {nombre: string; inicio: string; fin: string} | null
  actividad?: NotificationRecord[]
}

type PlatformSummary = {
  total: number; activos: number; configurando: number; planes_activos: number
  pendientes: {tipo: 'revisar_demo'; cantidad: number}[]
  recientes: {nombre: string; slug: string}[]
  planes: {key: string; nombre: string; cantidad: number}[]
}

export function useDashboardScope() {
  const {currentUser} = useAuth()
  const {activeColegio} = useImpersonation()
  return [currentUser?.id, activeColegio?.slug ?? currentUser?.tenant_channel, currentUser?.role,
    currentUser?.roles, currentUser?.permissions, currentUser?.is_superadmin, currentUser?.institution?.plan?.features]
}

const dashboardCache = {staleTime: 60_000, gcTime: 5 * 60_000, refetchInterval: 5 * 60_000}

export function useSchoolDashboard() {
  const scope = useDashboardScope()
  return useQuery({queryKey: ['school-dashboard', ...scope], ...dashboardCache,
    queryFn: () => api.get<{data: SchoolSummary}>('/dashboard/resumen').then(r => r.data)})
}

export function usePlatformDashboard() {
  const {currentUser} = useAuth()
  return useQuery({queryKey: ['platform-dashboard', currentUser?.id], ...dashboardCache,
    queryFn: () => api.get<{data: PlatformSummary}>('/platform/dashboard/resumen').then(r => r.data)})
}
