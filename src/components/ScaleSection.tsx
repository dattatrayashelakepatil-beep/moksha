import { FESTIVAL_STATS } from '../config/festivalData'
import { AnimatedCounter } from './ui/AnimatedCounter'
import { SectionHeading } from './ui/SectionPrimitives'

export function ScaleSection() {
  return (
    <section
      id="scale"
      data-scene="universe"
      aria-labelledby="scale-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 border-y border-[#A98743]/18 overflow-hidden"
    >
      {/* Translucent warm obsidian-amber veil preserving the live 3D cosmos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 0%, rgba(217, 92, 24, 0.08), rgba(8, 6, 4, 0) 74%)',
        }}
      />

      <div className="container-editorial relative z-10">
        <div className="pb-10 sm:pb-14 border-b border-[#A98743]/18">
          <SectionHeading
            id="scale-heading"
            kicker="01 · Scale"
            title={
              <>
                A Decade of Culture at{' '}
                <span className="text-gold">NIT Agartala</span>
              </>
            }
          />
        </div>

        {/* 4-column architectural stat ledger */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#A98743]/16 border-b border-[#A98743]/18">
          {FESTIVAL_STATS.map((stat) => (
            <div
              key={stat.id}
              className="py-9 sm:py-12 px-4 sm:px-6 lg:px-8 first:pl-0 last:lg:pr-0 flex flex-col justify-between gap-4"
            >
              <span className="type-meta text-[#D95C18] tracking-[0.18em]">
                {stat.label}
              </span>

              <div className="font-display text-4xl sm:text-6xl xl:text-[4.25rem] leading-none tracking-[-0.02em] text-[#FFF0D6]">
                {stat.value !== null ? (
                  <span className="text-gold">
                    <AnimatedCounter target={stat.value} fallback={stat.displayFallback} />
                  </span>
                ) : (
                  <span className="text-[#E8C98D]/85">{stat.displayFallback}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
