import { useState, type FormEvent } from 'react'
import { ArrowLeft, Info, Lock, ShoppingBag } from 'lucide-react'
import {
  getMerchandiseById,
  MERCHANDISE_CONFIG,
  MERCHANDISE_PRODUCTS,
} from '../config/merchandiseData'
import { useRouter } from '../router/RouterContext'
import { createServerOrder } from '../services/checkoutClient'
import { MokshaButton } from '../components/ui/MokshaButton'

export function MerchandiseDirectoryPage() {
  const { navigate } = useRouter()

  return (
    <div className="min-h-[85svh] pt-24 pb-24 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604]">
      <div className="container-editorial">
        <button
          type="button"
          onClick={() => navigate('/', { scrollToId: 'merchandise' })}
          className="inline-flex items-center gap-2 type-meta text-[#E8C98D] hover:text-[#FFF0D6] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Homepage
        </button>

        <div className="max-w-3xl space-y-3 mb-12">
          <p className="type-meta text-[#FFC15A]">MOKSHA X · OFFICIAL MERCHANDISE</p>
          <h1 className="type-major text-[#FFF0D6]">
            Official <span className="text-gold">Collection</span>
          </h1>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85 leading-relaxed">
            {MERCHANDISE_CONFIG.announcementNote}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {MERCHANDISE_PRODUCTS.map((item) => (
            <article
              key={item.id}
              className="editorial-surface rounded-sm overflow-hidden flex flex-col justify-between"
            >
              <div className="min-h-[240px] bg-gradient-to-br from-[#19120D] to-[#0B0806] border-b border-[#A98743]/20 flex flex-col items-center justify-center p-6 text-center">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.imageAlt} className="w-full h-56 object-cover" />
                ) : (
                  <>
                    <ShoppingBag className="w-8 h-8 text-[#E8C98D]/65 mb-2" aria-hidden="true" />
                    <span className="type-meta text-[#E8C98D]">{item.placeholderLabel}</span>
                  </>
                )}
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-meta text-[#E8C98D]">{item.category}</span>
                    <span className="font-mono text-sm text-[#FFC15A]">
                      {item.priceInr !== null ? `₹${item.priceInr}` : item.priceDisplay}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl text-[#FFF0D6]">{item.name}</h2>
                  <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/85 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#A98743]/18 flex items-center justify-between gap-3">
                  <span className="type-meta text-[#D8C5A5]/75">{item.availabilityLabel}</span>
                  <MokshaButton
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/merchandise/order?product=${encodeURIComponent(item.id)}`)}
                    className="uppercase tracking-[0.12em] text-xs"
                  >
                    Order Now
                  </MokshaButton>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

export function MerchandiseOrderPage() {
  const { query, navigate } = useRouter()
  const initialProduct = getMerchandiseById(query.get('product'))

  const [selectedId, setSelectedId] = useState(initialProduct.id)
  const product = getMerchandiseById(selectedId)

  const [size, setSize] = useState(product.sizes[0] ?? 'M')
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? '')
  const [quantity, setQuantity] = useState(1)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [honeypot, setHoneypot] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null)

  const handleSelectProduct = (nextId: string) => {
    setSelectedId(nextId)
    const nextProduct = getMerchandiseById(nextId)
    setSize(nextProduct.sizes[0] ?? 'M')
    setVariantId(nextProduct.variants[0]?.id ?? '')
  }

  const selectedVariant =
    product.variants.find((v) => v.id === variantId) ?? product.variants[0]

  const totalInr = product.priceInr !== null ? product.priceInr * quantity : null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setFeedback({ type: 'error', text: 'Please fill in your full name, email, and mobile number.' })
      return
    }

    setSubmitting(true)
    const res = await createServerOrder({
      kind: 'merchandise',
      itemId: product.id,
      quantity,
      size,
      variantId: selectedVariant?.id,
      customer: {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
      },
      website: honeypot,
    })
    setSubmitting(false)

    if (!res.ok) {
      setFeedback({
        type: 'info',
        text:
          res.error ||
          'Merchandise checkout is currently disabled until official prices and payment credentials are configured.',
      })
      return
    }

    if (res.orderId && res.status === 'paid') {
      navigate(`/register/success?ref=${encodeURIComponent(res.orderId)}&kind=merchandise`)
    } else {
      setFeedback({
        type: 'info',
        text: 'Order created and awaiting verified payment.',
      })
    }
  }

  return (
    <div className="min-h-[85svh] pt-24 pb-28 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604]">
      <div className="container-editorial max-w-5xl">
        <button
          type="button"
          onClick={() => navigate('/merchandise')}
          className="inline-flex items-center gap-2 type-meta text-[#E8C98D] hover:text-[#FFF0D6] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Merchandise
        </button>

        <div className="mb-8 space-y-2">
          <p className="type-meta text-[#FFC15A]">MOKSHA X · MERCHANDISE ORDERING</p>
          <h1 className="type-major text-[#FFF0D6]">Order Official Merchandise</h1>
        </div>

        {/* Honest Gateway & Price Notice */}
        <div className="mb-8 p-5 rounded-sm border border-[#E8C98D]/35 bg-[#140E0A] flex items-start gap-3">
          <Info className="w-5 h-5 text-[#FFC15A] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-base text-[#FFF0D6]">
              Checkout Preparation Mode — Payments Disabled Until Official Launch
            </p>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/85 leading-relaxed">
              Official pricing and merchant payment gateway credentials are pending confirmation
              from the Board of Cultural Committee. No payment is charged and no raw card details
              are collected here.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Product & Customer Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="editorial-surface rounded-sm p-6 space-y-5">
              <h2 className="font-display text-xl text-[#FFF0D6]">1. Product Selection</h2>

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Select Item</span>
                <select
                  value={selectedId}
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                >
                  {MERCHANDISE_PRODUCTS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.priceInr !== null ? `₹${p.priceInr}` : 'TBA'})
                    </option>
                  ))}
                </select>
              </label>

              <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/80">{product.description}</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="type-meta text-[#E8C98D]">Size</span>
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3 py-2.5 text-sm text-[#FFF0D6]"
                  >
                    {product.sizes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="type-meta text-[#E8C98D]">Colour / Variant</span>
                  <select
                    value={variantId}
                    onChange={(e) => setVariantId(e.target.value)}
                    className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3 py-2.5 text-sm text-[#FFF0D6]"
                  >
                    {product.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="type-meta text-[#E8C98D]">Quantity</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                    className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3 py-2.5 text-sm text-[#FFF0D6]"
                  />
                </label>
              </div>
            </div>

            <div className="editorial-surface rounded-sm p-6 space-y-4">
              <h2 className="font-display text-xl text-[#FFF0D6]">2. Customer Information</h2>

              {/* Honeypot anti-spam field */}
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

              <label className="block space-y-1.5">
                <span className="type-meta text-[#E8C98D]">Full Name *</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="type-meta text-[#E8C98D]">Email Address *</span>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="type-meta text-[#E8C98D]">Mobile Number *</span>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 XXXXX XXXXX"
                    className="w-full bg-[#080604] border border-[#A98743]/35 rounded-sm px-3.5 py-2.5 text-sm text-[#FFF0D6]"
                  />
                </label>
              </div>
            </div>

            <div className="editorial-surface rounded-sm p-6 space-y-3">
              <h2 className="font-display text-xl text-[#FFF0D6]">3. Fulfilment &amp; Collection</h2>
              {MERCHANDISE_CONFIG.fulfilmentOptions.map((opt) => (
                <div key={opt.id} className="p-4 rounded-sm border border-[#A98743]/30 bg-[#080604]">
                  <p className="font-display text-sm text-[#FFC15A]">{opt.label}</p>
                  <p className="mt-1 font-body text-xs text-[#D8C5A5]/80">{opt.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Order Summary & Payment Gate */}
          <div className="lg:col-span-5">
            <div className="editorial-surface rounded-sm p-6 space-y-5 lg:sticky lg:top-24">
              <h2 className="font-display text-xl text-[#FFF0D6]">Order Summary</h2>

              <dl className="space-y-3 text-sm border-y border-[#A98743]/20 py-4">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#D8C5A5]/75">Product</dt>
                  <dd className="text-[#FFF0D6] text-right font-medium">{product.name}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#D8C5A5]/75">Size / Variant</dt>
                  <dd className="text-[#FFF0D6]">
                    {size} · {selectedVariant?.name ?? 'Standard'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#D8C5A5]/75">Quantity</dt>
                  <dd className="text-[#FFF0D6] tabular-nums">{quantity}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#D8C5A5]/75">Availability</dt>
                  <dd className="text-[#FFC15A]">{product.availabilityLabel}</dd>
                </div>
                <div className="flex justify-between gap-3 pt-2 border-t border-[#A98743]/15 font-display text-base">
                  <dt className="text-[#E8C98D]">Total</dt>
                  <dd className="text-[#FFC15A]">
                    {totalInr !== null ? `₹${totalInr.toLocaleString('en-IN')}` : 'TBA'}
                  </dd>
                </div>
              </dl>

              {feedback && (
                <div
                  role="status"
                  className={`p-3.5 rounded-sm text-xs leading-relaxed border ${
                    feedback.type === 'error'
                      ? 'border-[#D95C18]/60 bg-[#26140C] text-[#FFF0D6]'
                      : 'border-[#E8C98D]/40 bg-[#140E0A] text-[#D8C5A5]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <MokshaButton
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting || !MERCHANDISE_CONFIG.storefrontOpen || product.priceInr === null}
                className="w-full uppercase tracking-[0.14em] text-xs disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                {product.priceInr === null || !MERCHANDISE_CONFIG.storefrontOpen
                  ? 'Checkout Pending Official Pricing'
                  : submitting
                    ? 'Verifying Order...'
                    : 'Proceed to Verified Payment'}
              </MokshaButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
