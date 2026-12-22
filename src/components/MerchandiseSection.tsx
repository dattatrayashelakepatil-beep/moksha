import { ArrowUpRight, ShoppingBag } from 'lucide-react'
import { MERCHANDISE_PRODUCTS, type MerchandiseProduct } from '../config/merchandiseData'
import { useRouter } from '../router/RouterContext'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'
import { SectionHeading } from './ui/SectionPrimitives'

function ProductVisual({ product, large = false }: { product: MerchandiseProduct; large?: boolean }) {
  if (product.imageUrl) {
    return (
      <img
        src={product.imageUrl}
        alt={product.imageAlt}
        loading="lazy"
        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
      />
    )
  }

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#19120D]/45 via-[#0D0A08]/35 to-[#1E130B]/45 border-b border-[#A98743]/16 ${
        large ? 'min-h-[320px] sm:min-h-[400px]' : 'min-h-[200px]'
      }`}
    >
      <ShoppingBag className="w-7 h-7 text-[#E8C98D]/55 mb-2.5" aria-hidden="true" />
      <p className="type-meta text-[#E8C98D]/85 tracking-[0.16em]">{product.placeholderLabel}</p>
    </div>
  )
}

export function MerchandiseSection() {
  const { navigate } = useRouter()
  const [featured, ...secondary] = MERCHANDISE_PRODUCTS

  const handleOrder = (productId: string) => {
    soundEngine.playUiCue('cta')
    navigate(`/merchandise/order?product=${encodeURIComponent(productId)}`)
  }

  return (
    <section
      id="merchandise"
      aria-labelledby="merchandise-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24"
    >
      <div className="container-editorial">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 sm:mb-14">
          <SectionHeading
            id="merchandise-heading"
            kicker="02 · Merchandise"
            title={
              <>
                Wear the <span className="text-gold">10th Edition</span>
              </>
            }
          />

          <MokshaButton
            variant="secondary"
            size="md"
            onClick={() => {
              soundEngine.playUiCue('cta')
              navigate('/merchandise')
            }}
            className="self-start lg:self-auto uppercase tracking-[0.14em] text-xs shrink-0"
          >
            Lookbook <ArrowUpRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
          </MokshaButton>
        </div>

        {/* Asymmetric fashion-editorial showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Flagship Featured Piece */}
          {featured && (
            <article className="lg:col-span-7 group editorial-surface rounded-md overflow-hidden flex flex-col justify-between">
              <div className="relative overflow-hidden">
                <ProductVisual product={featured} large />
              </div>

              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="type-meta text-[#E8C98D]">{featured.category}</p>
                    <h3 className="mt-1 font-display text-2xl sm:text-3xl text-[#FFF0D6]">
                      {featured.name}
                    </h3>
                  </div>
                  <p className="font-mono text-base text-[#FFC15A]">
                    {featured.priceInr !== null ? `₹${featured.priceInr}` : featured.priceDisplay}
                  </p>
                </div>

                <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                  {featured.description}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#A98743]/16">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      {featured.sizes.map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 text-[11px] font-mono border border-[#A98743]/25 text-[#FFF0D6]/85"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {featured.variants.map((v) => (
                        <span
                          key={v.id}
                          title={v.name}
                          className="inline-block w-3.5 h-3.5 rounded-full border border-[#E8C98D]/55"
                          style={{ backgroundColor: v.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <MokshaButton
                    variant="primary"
                    size="md"
                    onClick={() => handleOrder(featured.id)}
                    className="uppercase tracking-[0.14em] text-xs"
                  >
                    Order
                  </MokshaButton>
                </div>
              </div>
            </article>
          )}

          {/* Secondary Editorial Pieces */}
          <div className="lg:col-span-5 flex flex-col gap-6 lg:gap-8">
            {secondary.map((item) => (
              <article
                key={item.id}
                className="group editorial-surface rounded-sm overflow-hidden flex-1 flex flex-col justify-between"
              >
                <div className="grid grid-cols-1 sm:grid-cols-5 h-full">
                  <div className="sm:col-span-2 relative overflow-hidden">
                    <ProductVisual product={item} />
                  </div>
                  <div className="sm:col-span-3 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="type-meta text-[#E8C98D]">{item.category}</span>
                        <span className="font-mono text-sm text-[#FFC15A]">
                          {item.priceInr !== null ? `₹${item.priceInr}` : item.priceDisplay}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-xl text-[#FFF0D6]">{item.name}</h3>
                      <p className="mt-2 font-body text-xs sm:text-sm text-[#D8C5A5]/80 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-end pt-3 border-t border-[#A98743]/14">
                      <MokshaButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOrder(item.id)}
                        className="uppercase tracking-[0.12em] text-[11px]"
                      >
                        Order
                      </MokshaButton>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
