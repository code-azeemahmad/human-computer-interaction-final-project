import { ChevronRight } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { Link } from 'react-router'

export interface Crumb {
  label: string
  to: string
}

interface ScreenProps {
  /** The ID used in the report, the design file and design/navigation.json. */
  id: string
  title: string
  trail?: Crumb[]
  /** Shown above the page content, across the full width. S1 uses it for search. */
  band?: ReactNode
  children: ReactNode
}

export function Screen({ id, title, trail, band, children }: ScreenProps) {
  useEffect(() => {
    document.title = `${title} | Gentian Pharmacy`
  }, [title])

  return (
    <main data-screen={id}>
      {band}
      <div className="mx-auto max-w-[1200px] px-4 py-8">
        {trail && (
          <nav aria-label="You are here" className="mb-4">
            <ol className="flex flex-wrap items-center gap-2 text-small">
              {trail.map(({ label, to }) => (
                <li key={to} className="flex items-center gap-2">
                  <Link to={to} className="text-gentian underline underline-offset-4">
                    {label}
                  </Link>
                  <ChevronRight size={16} className="text-ink-soft" aria-hidden />
                </li>
              ))}
              <li aria-current="page">{title}</li>
            </ol>
          </nav>
        )}
        {!band && <h1 className="mb-6 text-title">{title}</h1>}
        {children}
      </div>
    </main>
  )
}
