import { DEFAULT_FESTIVAL_DATA } from '../config/festivalData'

export function LegacyAndVoicesSection() {
  return (
    <section id="legacy" data-scene="legacy" className="relative section-shell">
      <div className="container-editorial max-w-4xl">
        <p className="type-meta text-[#E8C98D] mb-3">Archive</p>
        <h2 className="type-section text-[#FFF0D6]">
          A Decade at <span className="text-gold">NIT Agartala</span>
        </h2>
        <p className="mt-4 type-body text-[#D8C5A5] max-w-[48ch]">
          {DEFAULT_FESTIVAL_DATA.dates.note}
        </p>
      </div>
    </section>
  )
}
