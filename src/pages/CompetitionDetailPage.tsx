import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Calendar, CheckCircle2, HelpCircle, Info, Shield, Trophy, Users } from 'lucide-react'
import { getCompetitionBySlug, type CompetitionSlug } from '../config/competitionsData'
import { useRouter } from '../router/RouterContext'
import { submitCompetitionRegistration } from '../services/checkoutClient'
import { MokshaButton } from '../components/ui/MokshaButton'

export function CompetitionDetailPage({ slug }: { slug: CompetitionSlug }) {
  const { query, navigate } = useRouter()
  const comp = getCompetitionBySlug(slug)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [college, setCollege] = useState('')
  const [city, setCity] = useState('')
  const [participantType, setParticipantType] = useState<'nit-agartala' | 'external-student'>('external-student')
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [customValues, setCustomValues] = useState<Record<string, string>>({})
  const [honeypot, setHoneypot] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null)

  useEffect(() => {
    if (query.get('register') === '1') {
      window.requestAnimationFrame(() => {
        document.getElementById('competition-register-form')?.scrollIntoView({ behavior: 'smooth' })
      })
    }
  }, [query, slug])

  if (!comp) {
    return (
      <div className="min-h-[80svh] pt-28 pb-24 px-5 sm:px-8">
        <div className="container-editorial max-w-2xl space-y-4">
          <h1 className="type-major text-[#FFF0D6]">Competition not found</h1>
          <MokshaButton variant="secondary" onClick={() => navigate('/competitions')}>
            Back to Competitions
          </MokshaButton>
        </div>
      </div>
    )
  }

  const handleFieldChange = (id: string, value: string) => {
    setCustomValues((prev) => ({ ...prev, [id]: value }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)

    if (!fullName.trim() || !email.trim() || !phone.trim() || !college.trim() || !city.trim()) {
      setFeedback({ type: 'error', text: 'Please complete all required participant fields.' })
      return
    }
    if (!consentAccepted) {
      setFeedback({ type: 'error', text: 'Please accept the competition terms and guidelines.' })
      return
    }

    const resolvedCustomFields: Record<string, string> = { ...customValues }
    for (const field of comp.customFields) {
      if (field.type === 'select' && field.options?.length && !resolvedCustomFields[field.id]) {
        resolvedCustomFields[field.id] = field.options[0]
      }
      if (field.required && field.type !== 'file' && !resolvedCustomFields[field.id]?.trim()) {
        setFeedback({ type: 'error', text: `Please provide: ${field.label}.` })
        return
      }
    }

    setSubmitting(true)
    const res = await submitCompetitionRegistration({
      competitionSlug: comp.slug,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      college: college.trim(),
      city: city.trim(),
      participantType,
      consentAccepted,
      customFields: resolvedCustomFields,
      website: honeypot,
    })
    setSubmitting(false)

    if (!res.ok) {
      setFeedback({
        type: 'info',
        text:
          res.error ||
          'Registration for this competition is not yet open. Official dates and submission rules will be confirmed by the organisers.',
      })
      return
    }

    setFeedback({
      type: 'success',
      text: `Registration verified! Reference ID: ${res.referenceId}`,
    })
  }

  return (
    <div className="min-h-[85svh] pt-24 pb-28 px-5 sm:px-8 lg:px-14 xl:px-24">
      <div className="container-editorial max-w-5xl space-y-10">
        <MokshaButton
          variant="text"
          size="sm"
          onClick={() => navigate('/competitions')}
          className="type-meta pl-0"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Competition Directory
        </MokshaButton>

        {/* 1 & 2. Competition Hero & Name */}
        <header className="editorial-surface rounded-md p-7 sm:p-10 space-y-4 border-t-2" style={{ borderTopColor: comp.accentHue }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="type-meta text-[#FFC15A]">
              {comp.index} · {comp.category}
            </span>
            <span className="px-3 py-1 rounded-sm moksha-glass-subtle type-meta text-[#E8C98D]">
              {comp.registrationStatusLabel}
            </span>
          </div>
          <h1 className="type-major text-[#FFF0D6]">{comp.title}</h1>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/90 leading-relaxed max-w-3xl">
            {comp.about}
          </p>
          <div className="pt-2">
            <MokshaButton
              variant="primary"
              size="md"
              onClick={() =>
                document.getElementById('competition-register-form')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="uppercase tracking-[0.14em] text-xs"
            >
              Go to Registration Form
            </MokshaButton>
          </div>
        </header>

        {/* 3–11. Description, Eligibility, Format, Team/Individual, Rules, Deadline, Fee, Prizes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <section className="editorial-surface rounded-sm p-6 space-y-3">
              <h2 className="font-display text-xl text-[#FFF0D6]">About &amp; Description</h2>
              <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                {comp.description}
              </p>
            </section>

            <section className="editorial-surface rounded-sm p-6 space-y-4">
              <h2 className="font-display text-xl text-[#FFF0D6]">Rules &amp; Guidelines</h2>
              <ul className="space-y-2.5 list-disc pl-5 font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                {comp.rules.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </section>

            {/* 12. FAQs */}
            <section className="editorial-surface rounded-sm p-6 space-y-4">
              <h2 className="inline-flex items-center gap-2 font-display text-xl text-[#FFF0D6]">
                <HelpCircle className="w-5 h-5 text-[#FFC15A]" aria-hidden="true" />
                Frequently Asked Questions
              </h2>
              <div className="space-y-4 divide-y divide-[#A98743]/16">
                {comp.faqs.map((faq, idx) => (
                  <div key={idx} className="pt-3 first:pt-0">
                    <h3 className="font-display text-sm text-[#E8C98D]">{faq.question}</h3>
                    <p className="mt-1 font-body text-xs sm:text-sm text-[#D8C5A5]/80">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="lg:col-span-5 space-y-4">
            <div className="editorial-surface rounded-sm p-6 space-y-4">
              <h2 className="font-display text-lg text-[#FFF0D6]">Key Information</h2>
              <dl className="space-y-3 text-xs sm:text-sm">
                <div className="p-3 moksha-glass-subtle rounded-sm">
                  <dt className="inline-flex items-center gap-1.5 type-meta text-[#E8C98D]">
                    <Shield className="w-3.5 h-3.5" aria-hidden="true" /> Eligibility
                  </dt>
                  <dd className="mt-1 text-[#FFF0D6]">{comp.eligibility}</dd>
                </div>
                <div className="p-3 moksha-glass-subtle rounded-sm">
                  <dt className="inline-flex items-center gap-1.5 type-meta text-[#E8C98D]">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" /> Participation Format
                  </dt>
                  <dd className="mt-1 text-[#FFF0D6]">{comp.participationFormat}</dd>
                  <dd className="mt-1 text-[#D8C5A5]/80 text-xs">{comp.teamOrIndividual}</dd>
                </div>
                <div className="p-3 moksha-glass-subtle rounded-sm">
                  <dt className="inline-flex items-center gap-1.5 type-meta text-[#E8C98D]">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> Registration Deadline
                  </dt>
                  <dd className="mt-1 font-mono text-[#FFC15A]">{comp.registrationDeadline}</dd>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 moksha-glass-subtle rounded-sm">
                    <dt className="type-meta text-[#E8C98D]">Fee</dt>
                    <dd className="mt-1 font-mono text-[#FFC15A]">{comp.registrationFee}</dd>
                  </div>
                  <div className="p-3 moksha-glass-subtle rounded-sm">
                    <dt className="inline-flex items-center gap-1 type-meta text-[#E8C98D]">
                      <Trophy className="w-3.5 h-3.5" aria-hidden="true" /> Prizes
                    </dt>
                    <dd className="mt-1 font-mono text-[#FFC15A]">{comp.prizes}</dd>
                  </div>
                </div>
              </dl>
            </div>
          </aside>
        </div>

        {/* 13. Category-Specific Registration Form */}
        <section
          id="competition-register-form"
          className="editorial-surface rounded-sm p-6 sm:p-9 space-y-6 scroll-mt-20"
        >
          <div className="space-y-2">
            <p className="type-meta text-[#FFC15A]">COMPETITION REGISTRATION</p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#FFF0D6]">
              Register for {comp.title}
            </h2>
          </div>

          {comp.registrationStatus !== 'open' && (
            <div className="p-4 rounded-sm border border-[#E8C98D]/35 bg-[#16100B]/65 flex items-start gap-3">
              <Info className="w-5 h-5 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/90 leading-relaxed">
                Official registration for <strong>{comp.title}</strong> is currently marked{' '}
                <strong>TBA / Not Yet Open</strong>. Submissions are disabled until the organising
                committee confirms dates and rules.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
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
              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Full Name *</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Email Address *</span>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Phone Number *</span>
                <input
                  type="tel"
                  required
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Participant Type *</span>
                <select
                  value={participantType}
                  onChange={(e) =>
                    setParticipantType(e.target.value as 'nit-agartala' | 'external-student')
                  }
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                >
                  <option value="external-student">External College / Visitor</option>
                  <option value="nit-agartala">NIT Agartala Student</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">College / Institution *</span>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">City *</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>
            </div>

            {/* Competition-specific fields */}
            <div className="pt-4 border-t border-[#A98743]/20 space-y-4">
              <p className="type-meta text-[#FFC15A]">{comp.title} · Specific Details</p>

              {comp.customFields.map((field) => (
                <label key={field.id} className="block space-y-1.5">
                  <span className="type-meta text-[#E8C98D]">
                    {field.label} {field.required ? '*' : ''}
                  </span>

                  {field.type === 'select' && field.options ? (
                    <select
                      required={field.required}
                      value={customValues[field.id] ?? field.options[0]}
                      onChange={(e) => handleFieldChange(field.id, e.target.value)}
                      className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                    >
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'textarea' ? (
                    <textarea
                      required={field.required}
                      rows={3}
                      maxLength={800}
                      placeholder={field.placeholder}
                      value={customValues[field.id] ?? ''}
                      onChange={(e) => handleFieldChange(field.id, e.target.value)}
                      className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                    />
                  ) : field.type === 'file' ? (
                    <div className="p-3.5 rounded-sm border border-dashed border-[#A98743]/35 bg-[#0C0806]/50 text-xs text-[#D8C5A5]/75">
                      {field.helperText || 'Media uploads open when submissions go live.'}
                    </div>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      required={field.required}
                      min={field.type === 'number' ? 1 : undefined}
                      max={field.type === 'number' ? 50 : undefined}
                      maxLength={field.type === 'text' ? 200 : undefined}
                      placeholder={field.placeholder}
                      value={customValues[field.id] ?? ''}
                      onChange={(e) => handleFieldChange(field.id, e.target.value)}
                      className="w-full bg-[#0C0806]/60 border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                    />
                  )}
                </label>
              ))}
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-1 accent-[#D95C18]"
              />
              <span className="font-body text-xs text-[#D8C5A5]/85 leading-relaxed">
                I confirm that the details provided are accurate and agree to abide by the official
                MOKSHA X &amp; NIT Agartala competition rules.
              </span>
            </label>

            {feedback && (
              <div
                role="status"
                className={`p-4 rounded-sm text-xs sm:text-sm border flex items-start gap-2.5 ${
                  feedback.type === 'success'
                    ? 'border-[#E8C98D]/60 bg-[#15120B] text-[#FFF0D6]'
                    : feedback.type === 'error'
                      ? 'border-[#D95C18]/60 bg-[#26140C] text-[#FFF0D6]'
                      : 'border-[#A98743]/40 bg-[#140E0A] text-[#D8C5A5]'
                }`}
              >
                {feedback.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <MokshaButton
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting || comp.registrationStatus !== 'open'}
              className="uppercase tracking-[0.14em] text-xs disabled:opacity-50"
            >
              {comp.registrationStatus !== 'open'
                ? 'Registration Not Yet Open (TBA)'
                : submitting
                  ? 'Submitting Registration...'
                  : 'Submit Registration'}
            </MokshaButton>
          </form>
        </section>
      </div>
    </div>
  )
}
