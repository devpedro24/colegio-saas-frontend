import {useState} from 'react'

export type RailItem = {
  id: string
  name: string
  initial?: string
  logoUrl?: string
  isPlatform?: boolean
}

export function RailAvatar({item, size, active = false}: {item: RailItem; size: number; active?: boolean}) {
  const [loadedLogo, setLoadedLogo] = useState<string | null>(null)
  const color = item.isPlatform ? 'bg-primary text-inverse-primary' : 'bg-light-primary text-primary'

  return (
    <div
      className={`symbol symbol-${size}px symbol-circle position-relative overflow-hidden`}
      style={active ? {boxShadow: '0 0 0 3px var(--bs-primary)'} : undefined}
      aria-hidden='true'
    >
      <span className={`symbol-label fw-bold ${color}`}>{item.initial ?? item.name.charAt(0).toUpperCase()}</span>
      {item.logoUrl && <img
        src={item.logoUrl}
        alt=''
        loading='lazy'
        className='position-absolute top-0 start-0 w-100 h-100 bg-body p-1'
        style={{objectFit: 'contain', visibility: loadedLogo === item.logoUrl ? 'visible' : 'hidden'}}
        onLoad={() => setLoadedLogo(item.logoUrl ?? null)}
        onError={() => setLoadedLogo(null)}
      />}
    </div>
  )
}
