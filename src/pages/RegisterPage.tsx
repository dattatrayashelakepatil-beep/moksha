import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Info, Lock, ShieldAlert, Ticket, Trophy } from 'lucide-react'
import { FEST_PASS_CATEGORIES, REGISTRATION_CONFIG } from '../config/registrationData'
import { useRouter } from '../router/RouterContext'
import { createServerOrder } from '../services/checkoutClient'
import { MokshaButton } from '../components/ui/MokshaButton'

export function RegisterSelectorPage() {
  const { navigate } = useRouter()

  return (
    <div className="min-h-[85svh] pt-24 pb-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604]">
      <div className="container-editorial max-w-4xl">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 type-meta text-[#E8C98D] hover:text-[#FFF0D6] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Homepage
        </button>

        <div className="space-y-3 mb-10">
          <p className="type-meta text-[#FFC15A]">MOKSHA X · REGISTRATION</p>
          <h1 className="type-major text-[#FFF0D6]">Choose Your Registration Path</h1>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85">
            Select whether you want to register for cultural competitions or obtain visitor fest passes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="editorial-surface rounded-sm p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <Trophy className="w-7 h-7 text-[#FFC15A]" aria-hidden="true" />
              <p className="type-meta text-[#E8C98D]">Choice 01</p>
              <h2 className="font-display text-2xl text-[#FFF0D6]">COMPETITION REGISTRATION</h2>
              <p className="font-body text-sm text-[#D8C5A5]/85">
                Explore competitions and register to participate.
              </p>
            </div>
            <MokshaButton
              variant="secondary"
              size="lg"
              onClick={() => navigate('/competitions')}
              className="w-full uppercase tracking-[0.12em] text-xs"
            >
              EXPLORE COMPETITIONS <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
            </MokshaButton>
          </div>

          <div className="editorial-surface rounded-sm p-7 flex flex-col justify-between gap-6 border-[#D95C18]/45">
            <div className="space-y-3">
              <Ticket className="w-7 h-7 text-[#FFC15A]" aria-hidden="true" />
              <p className="type-meta text-[#FFC15A]">Choice 02</p>
              <h2 className="font-display text-2xl text-[#FFF0D6]">FEST PASSES</h2>
              <p className="font-body text-sm text-[#D8C5A5]/85">
                Get access to MOKSHA X as a festival visitor.
              </p>
            </div>
            <MokshaButton
              variant="primary"
              size="lg"
              onClick={() => navigate('/register/passes')}
              className="w-full uppercase tracking-[0.12em] text-xs"
            >
              GET FEST PASSES <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
            </MokshaButton>
          </div>
        </div>
      </div>
    </div>
  )
}

export function RegisterPassesPage() {
  const { navigate } = useRouter()
  const [selectedPassId, setSelectedPassId] = useState(FEST_PASS_CATEGORIES[0].id)
  const [quantity, setQuantity] = useState(1)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [college, setCollege] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const selectedPass =
    FEST_PASS_CATEGORIES.find((p) => p.id === selectedPassId) ?? FEST_PASS_CATEGORIES[0]

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)

    if (!fullName.trim() || !email.trim() || !phone.trim() || !city.trim() || !college.trim()) {
      setFeedback('Please complete all required visitor details.')
      return
    }

    setSubmitting(true)
    const res = await createServerOrder({
      kind: 'fest-pass',
      itemId: selectedPass.id,
      quantity,
      customer: {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        college: college.trim(),
      },
      website: honeypot,
    })
    setSubmitting(false)

    if (!res.ok) {
      setFeedback(
        res.error ||
          'Pass payments are currently disabled until official pass prices and merchant credentials are configured.'
      )
      return
    }

    if (res.orderId && res.status === 'paid') {
      navigate(`/register/success?ref=${encodeURIComponent(res.orderId)}&kind=fest-pass`)
    } else {
      setFeedback('Pass order created and awaiting server-side payment verification.')
    }
  }

  return (
    <div className="min-h-[85svh] pt-24 pb-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604]">
      <div className="container-editorial max-w-5xl space-y-10">
        <button
          type="button"
          onClick={() => navigate('/register')}
          className="inline-flex items-center gap-2 type-meta text-[#E8C98D] hover:text-[#FFF0D6] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Registration Options
        </button>

        <div className="space-y-3">
          <p className="type-meta text-[#FFC15A]">OUTSIDER VISITOR ACCESS · MOKSHA X</p>
          <h1 className="type-major text-[#FFF0D6]">Festival Passes</h1>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85 max-w-3xl leading-relaxed">
            {REGISTRATION_CONFIG.announcementMessage}
          </p>
        </div>

        {/* Announcement Banner */}
        <div className="p-5 rounded-sm border border-[#E8C98D]/40 bg-[#140E0A] flex items-start gap-3">
          <Info className="w-5 h-5 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-base text-[#FFF0D6]">
              {REGISTRATION_CONFIG.announcementTitle}
            </p>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/85">
              Categories below are tentative until official organiser confirmation. Live payment
              checkout stays disabled until verified merchant credentials are configured.
            </p>
          </div>
        </div>

        {/* Pass Categories */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {FEST_PASS_CATEGORIES.map((pass) => {
            const active = pass.id === selectedPassId
            return (
              <button
                key={pass.id}
                type="button"
                onClick={() => setSelectedPassId(pass.id)}
                className={`text-left editorial-surface rounded-sm p-6 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                  active ? 'border-[#FFC15A]' : 'border-[#A98743]/25 hover:border-[#E8C98D]/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-meta text-[#E8C98D]">{pass.statusLabel}</span>
                    <span className="font-mono text-base text-[#FFC15A]">
                      {pass.priceInr !== null ? `₹${pass.priceInr}` : pass.priceDisplay}
                    </span>
                  </div>
                  <h2 className="font-display text-xl text-[#FFF0D6]">{pass.name}</h2>
                  <p className="font-body text-xs text-[#D8C5A5]/80 leading-relaxed">
                    {pass.description}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#A98743]/16 space-y-1 text-[11px] text-[#D8C5A5]/75">
                  <p>
                    <strong>Validity:</strong> {pass.validity}
                  </p>
                  <p>
                    <strong>Entry:</strong> {pass.entryConditions}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        {/* Visitor Registration Form + Visitor Info */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 editorial-surface rounded-sm p-6 sm:p-8 space-y-5"
          >
            <h2 className="font-display text-2xl text-[#FFF0D6]">Visitor Pass Registration</h2>

            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="type-meta text-[#E8C98D]">Full Name *</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Email *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Phone Number *</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">College / Institution *</span>
                <input
                  type="text"
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">City *</span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Number of Passes</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>
            </div>

            {feedback && (
              <div
                role="status"
                className="p-3.5 rounded-sm border border-[#E8C98D]/40 bg-[#140E0A] text-xs text-[#D8C5A5]"
              >
                {feedback}
              </div>
            )}

            <MokshaButton
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting || !REGISTRATION_CONFIG.passesOpen || selectedPass.priceInr === null}
              className="w-full uppercase tracking-[0.14em] text-xs disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
              {!REGISTRATION_CONFIG.passesOpen || selectedPass.priceInr === null
                ? 'Pass Sales Opening Soon (TBA)'
                : submitting
                  ? 'Creating Verified Order...'
                  : 'Proceed to Verified Payment'}
            </MokshaButton>
          </form>

          {/* Visitor Info & Terms */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="editorial-surface rounded-sm p-6 space-y-3">
              <h2 className="font-display text-xl text-[#FFF0D6]">Visitor Information</h2>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#D8C5A5]/85 leading-relaxed">
                <li>
                  <strong className="text-[#E8C98D]">Venue:</strong>{' '}
                  {REGISTRATION_CONFIG.visitorInformation.venue}
                </li>
                <li>
                  <strong className="text-[#E8C98D]">Accommodation:</strong>{' '}
                  {REGISTRATION_CONFIG.visitorInformation.accommodation}
                </li>
                <li>
                  <strong className="text-[#E8C98D]">Meals:</strong>{' '}
                  {REGISTRATION_CONFIG.visitorInformation.food}
                </li>
                <li>
                  <strong className="text-[#E8C98D]">Transport:</strong>{' '}
                  {REGISTRATION_CONFIG.visitorInformation.transport}
                </li>
              </ul>
            </div>

            <div className="editorial-surface rounded-sm p-6 space-y-3">
              <h2 className="font-display text-xl text-[#FFF0D6]">Terms &amp; Conditions</h2>
              <ul className="space-y-2 list-disc pl-4 text-xs text-[#D8C5A5]/80 leading-relaxed">
                {REGISTRATION_CONFIG.termsAndConditions.map((term, i) => (
                  <li key={i}>{term}</li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

export function RegisterSuccessPage() {
  const { query, navigate } = useRouter()
  const ref = query.get('ref')
  const kind = query.get('kind') || 'registration'
  const verified = Boolean(ref && ref.startsWith('MX-'))

  return (
    <div className="min-h-[80svh] pt-28 pb-24 px-5 sm:px-8 bg-[#080604]">
      <div className="container-editorial max-w-2xl editorial-surface rounded-sm p-8 space-y-5">
        {verified ? (
          <>
            <CheckCircle2 className="w-10 h-10 text-[#FFC15A]" aria-hidden="true" />
            <h1 className="font-display text-3xl text-[#FFF0D6]">Confirmed</h1>
            <p className="font-body text-sm text-[#D8C5A5]/90">
              Your verified {kind} reference is <strong className="font-mono text-[#FFC15A]">{ref}</strong>.
            </p>
          </>
        ) : (
          <>
            <ShieldAlert className="w-10 h-10 text-[#E8C98D]" aria-hidden="true" />
            <h1 className="font-display text-3xl text-[#FFF0D6]">Verification Required</h1>
            <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
              No verified payment or registration reference was supplied. Confirmations are only
              issued after server-side verification.
            </p>
          </>
        )}

        <MokshaButton variant="secondary" onClick={() => navigate('/')}>
          Return to Homepage
        </MokshaButton>
      </div>
    </div>
  )
}
