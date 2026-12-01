import {useDashboardScope} from './dashboard.api'
import {useQuery} from '@tanstack/react-query'
import {api} from '@/lib/api/client'

export type AttendanceDay = {fecha: string; presentes: number; registradas: number}
export type Trend = {ambito: 'colegio' | 'asignaciones' | 'estudiante'; hoy: string; semanas: [AttendanceDay[], AttendanceDay[]]}

export function attendanceRate(days: AttendanceDay[]) {
  let present = 0
  let recorded = 0
  for (const day of days) {
    present += day.presentes
    recorded += day.registradas
  }
  return recorded ? present / recorded : null
}

export function useAttendanceOnDate(trend: Trend, date: string) {
  const scope = useDashboardScope()
  const recent = trend.semanas.flat().find(day => day.fecha === date)
  const query = useQuery({
    queryKey: ['asistencias', 'tendencia', ...scope, 'dia', date],
    queryFn: async () => {
      const response = await api.get<{data: {dia: AttendanceDay}}>('/asistencias/tendencia?fecha=' + encodeURIComponent(date))
      return response.data.dia
    },
    enabled: !!date && !recent,
    staleTime: 60_000,
  })
  return {day: recent ?? query.data, query}
}
