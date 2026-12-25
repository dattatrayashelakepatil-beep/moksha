import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export interface RouterContextValue {
  pathname: string
  search: string
  query: URLSearchParams
  navigate: (to: string, options?: { replace?: boolean; scrollToId?: string }) => void
}

const RouterContext = createContext<RouterContextValue | null>(null)

function getRouteMeta(pathname: string): { title: string; description: string } {
  if (pathname === '/merchandise') {
    return {
      title: 'Merchandise · MOKSHA X | NIT Agartala',
      description: 'Official MOKSHA X 10th Edition merchandise showcase and campus collection details.',
    }
  }
  if (pathname === '/merchandise/order') {
    return {
      title: 'Order Merchandise · MOKSHA X | NIT Agartala',
      description: 'Select sizes, variants, and review your MOKSHA X official merchandise order.',
    }
  }
  if (pathname === '/competitions') {
    return {
      title: 'Competitions · MOKSHA X | NIT Agartala',
      description: 'Explore MOKSHA X competitions: NLC Debate, MUN, Short Film, Dance, Open Mic, and NITA Got Latent.',
    }
  }
  if (pathname.startsWith('/competitions/')) {
    return {
      title: 'Competition Registration · MOKSHA X | NIT Agartala',
      description: 'Official competition rules, eligibility, and registration for MOKSHA X at NIT Agartala.',
    }
  }
  if (pathname.startsWith('/events/')) {
    return {
      title: 'Festival Events · MOKSHA X | NIT Agartala',
      description: 'Discover MOKSHA X main attractions: Pro-Nite, DJ Night, Stand-Up, Elegancia, Aaveg, and Malhar.',
    }
  }
  if (pathname === '/register') {
    return {
      title: 'Register · MOKSHA X | NIT Agartala',
      description: 'Choose Competition Registration or Outsider Fest Passes for MOKSHA X.',
    }
  }
  if (pathname === '/register/passes') {
    return {
      title: 'Fest Passes · MOKSHA X | NIT Agartala',
      description: 'Outsider visitor pass information and registration for MOKSHA X at NIT Agartala.',
    }
  }
  if (pathname === '/register/success') {
    return {
      title: 'Registration Status · MOKSHA X | NIT Agartala',
      description: 'Verified registration and order confirmation status for MOKSHA X.',
    }
  }
  return {
    title: 'MOKSHA X · The 10th Edition | NIT Agartala',
    description:
      'MOKSHA X — The 10th Edition of the Annual Socio-Cultural Festival of NIT Agartala. A Decade of Culture. A New Era Rises.',
  }
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
    search: typeof window !== 'undefined' ? window.location.search || '' : '',
  }))

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const meta = getRouteMeta(locationState.pathname)
    document.title = meta.title
    const descEl = document.querySelector('meta[name="description"]')
    if (descEl) {
      descEl.setAttribute('content', meta.description)
    }
  }, [locationState.pathname])

  const navigate = useCallback(
    (to: string, options?: { replace?: boolean; scrollToId?: string }) => {
      if (typeof window === 'undefined') return
      const url = new URL(to, window.location.origin)
      const nextPath = url.pathname || '/'
      const nextSearch = url.search || ''

      if (nextPath !== locationState.pathname || nextSearch !== locationState.search) {
        if (options?.replace) {
          window.history.replaceState({}, '', `${nextPath}${nextSearch}`)
        } else {
          window.history.pushState({}, '', `${nextPath}${nextSearch}`)
        }
        setLocationState({ pathname: nextPath, search: nextSearch })
      }

      if (options?.scrollToId) {
        const targetId = options.scrollToId
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            window.dispatchEvent(new CustomEvent('moksha:fly-to-station', { detail: targetId }))
            const target = document.getElementById(targetId)
            if (target) {
              target.scrollIntoView({ behavior: 'smooth' })
            }
          })
        })
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      }
    },
    [locationState.pathname, locationState.search]
  )

  const value = useMemo<RouterContextValue>(
    () => ({
      pathname: locationState.pathname,
      search: locationState.search,
      query: new URLSearchParams(locationState.search),
      navigate,
    }),
    [locationState.pathname, locationState.search, navigate]
  )

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext)
  if (!ctx) {
    throw new Error('useRouter must be used within a RouterProvider')
  }
  return ctx
}
