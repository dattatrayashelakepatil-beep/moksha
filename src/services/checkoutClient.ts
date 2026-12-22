export interface CreateOrderPayload {
  kind: 'merchandise' | 'fest-pass'
  itemId: string
  quantity: number
  size?: string
  variantId?: string
  customer: {
    fullName: string
    email: string
    phone: string
    college?: string
    city?: string
  }
  website?: string
}

export interface OrderApiResponse {
  ok: boolean
  configured?: boolean
  orderId?: string
  provider?: string
  amountInr?: number | null
  status?: string
  error?: string
}

export interface CompetitionRegistrationPayload {
  competitionSlug: string
  fullName: string
  email: string
  phone: string
  college: string
  city: string
  participantType: 'nit-agartala' | 'external-student'
  consentAccepted: boolean
  customFields: Record<string, string>
  website?: string
}

export interface CompetitionRegistrationResponse {
  ok: boolean
  referenceId?: string
  status?: string
  error?: string
}

export async function createServerOrder(payload: CreateOrderPayload): Promise<OrderApiResponse> {
  try {
    const res = await fetch('/api/orders/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => null)) as OrderApiResponse | null
    if (!res.ok) {
      return {
        ok: false,
        configured: data?.configured ?? false,
        error: data?.error || `Request failed (${res.status}).`,
      }
    }
    return { ok: true, ...(data ?? {}) }
  } catch {
    return {
      ok: false,
      configured: false,
      error: 'Unable to reach the order service. Please try again later.',
    }
  }
}

export async function submitCompetitionRegistration(
  payload: CompetitionRegistrationPayload
): Promise<CompetitionRegistrationResponse> {
  try {
    const res = await fetch('/api/register/competition', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => null)) as CompetitionRegistrationResponse | null
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || `Registration could not be completed (${res.status}).`,
      }
    }
    return { ok: true, ...(data ?? {}) }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the registration service. Please try again later.',
    }
  }
}
