import { useState } from 'react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { COMPETITIONS } from '../config/competitionsData'
import { useRouter } from '../router/RouterContext'
import { MokshaButton } from '../components/ui/MokshaButton'

export function CompetitionsPage() {
  const { navigate } = useRouter()
  const [selectedCategory, setSelectedCategory] = useState<string>('All')

  const categories = ['All', ...COMPETITIONS.map((c) => c.category)]
  const visible =
    selectedCategory === 'All'
      ? COMPETITIONS
      : COMPETITIONS.filter((c) => c.category === selectedCategory)

  return (
    <div className="min-h-[85svh] pt-24 pb-28 px-5 sm:px-8 lg:px-14 xl:px-24">
      <div className="container-editorial">
        <MokshaButton
          variant="text"
          size="sm"
          onClick={() => navigate('/', { scrollToId: 'competitions' })}
          className="type-meta mb-6 pl-0"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Homepage
        </MokshaButton>

        <div className="max-w-3xl space-y-3 mb-10">
          <p className="type-meta text-[#FFC15A]">MOKSHA X · COMPETITIONS DIRECTORY</p>
          <h1 className="type-major text-[#FFF0D6]">
            Compete at <span className="text-gold">MOKSHA X</span>
          </h1>
          <p className="font-body text-sm sm:text-base text-[#D8C5A5]/85 leading-relaxed">
            Discover all six official competition categories. Open any competition to view
            eligibility, format, rules, FAQs, and category-specific registration.
          </p>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2 mb-10">
          {categories.map((cat) => {
            const active = selectedCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-[5px] type-meta transition-all cursor-pointer border min-h-[40px] ${
                  active
                    ? 'bg-[#D95C18]/85 text-[#FFF0D6] border-[#F07822] shadow-[0_4px_14px_rgba(217,92,24,0.28)]'
                    : 'moksha-glass-subtle text-[#D8C5A5] hover:border-[#E8C98D]/55 hover:text-[#FFF0D6]'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((comp) => (
            <article
              key={comp.id}
              className="editorial-surface rounded-sm p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-meta text-[#FFC15A]">{comp.index} · {comp.category}</span>
                  <span className="type-meta text-[#E8C98D]">{comp.registrationStatusLabel}</span>
                </div>
                <h2 className="font-display text-2xl text-[#FFF0D6]">{comp.title}</h2>
                <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                  {comp.shortIntro}
                </p>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-[#A98743]/16">
                <MokshaButton
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(comp.route)}
                  className="flex-1 uppercase tracking-[0.12em] text-[11px]"
                >
                  View Details
                </MokshaButton>
                <MokshaButton
                  variant="primary"
                  size="sm"
                  onClick={() => navigate(`${comp.route}?register=1`)}
                  className="flex-1 uppercase tracking-[0.12em] text-[11px]"
                >
                  Register <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                </MokshaButton>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
