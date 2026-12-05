import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import {
  HERO_MEDIA,
  getMenuForBranch,
  type BranchInfo,
} from '../data/baelabanData';
import { getBranchOpenStatus } from '../utils/orderLogic';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  activeBranch: BranchInfo;
  onNavigate: (path: string) => void;
}

export function HeroSection({ activeBranch, onNavigate }: HeroSectionProps) {
  const openStatus = getBranchOpenStatus(activeBranch);
  const itemCount = getMenuForBranch(activeBranch.id).length;

  const branchFacts = [
    { label: `${itemCount} Counter Dishes`, detail: `Official ${activeBranch.shortName} Menu` },
    { label: 'Open Till 3:00 AM', detail: activeBranch.hoursLabel },
    { label: '100% Fresh Dairy', detail: 'Slow-simmered buffalo milk & qashta' },
    { label: 'Pickup & Delivery', detail: '15-min counter pickup or free delivery ₹799+' },
  ];

  const otherBranch =
    activeBranch.id === 'clareroad'
      ? { label: 'Switch to Jogeshwari West', path: '/jogeshwari' }
      : { label: 'Switch to Clare Road', path: '/clareroad' };

  return (
    <section id="top" className="pt-6 sm:pt-9 pb-12 sm:pb-16">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Subtle branch breadcrumb & switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-[#0D2B6B]/10 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 font-semibold text-[#123A8C] hover:text-[#081A42] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>All Mumbai Branches</span>
          </button>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate(otherBranch.path)}
              className="font-medium text-[#334155] hover:text-[#081A42] transition-colors cursor-pointer"
            >
              {otherBranch.label}
            </button>
          </div>
        </div>

        {/* Main 2-column split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-1 lg:py-2">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#123A8C] mb-3">
                {activeBranch.code}. {activeBranch.neighborhood} Flagship
              </p>

              <h1 className="font-display headline-balance text-[clamp(2.35rem,4vw,3.7rem)] leading-[1.06] tracking-[-0.025em] font-semibold text-[#081A42] mb-4">
                {activeBranch.fullName}
              </h1>

              <p className="text-base sm:text-[17px] leading-[1.65] text-[#334155] max-w-[54ch] mb-6">
                {activeBranch.menuNote}
              </p>

              {/* Branch location & hours summary */}
              <div
                data-testid="hero-active-branch-summary"
                className="mb-8 py-4 border-y border-[#0D2B6B]/10 space-y-2 text-sm text-[#334155]"
              >
                <div className="flex items-start gap-2.5">
                  <MapPin
                    className="w-4 h-4 text-[#0D2B6B] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-[#0B1426] font-medium">
                    {activeBranch.fullAddress}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#5B687D] pl-6">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D2B6B] whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {openStatus.statusText}
                  </span>
                  <span className="whitespace-nowrap">
                    <span aria-hidden="true" className="mr-2">
                      ·
                    </span>
                    {activeBranch.hoursLabel}
                  </span>
                  <span className="whitespace-nowrap">
                    <span aria-hidden="true" className="mr-2">
                      ·
                    </span>
                    {activeBranch.pickupWaitLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href="#menu"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[46px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] active:scale-[0.99] transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <span>Order from {activeBranch.shortName}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href={activeBranch.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[46px] rounded-xl border border-[#0D2B6B]/20 bg-white text-[#081A42] text-sm font-semibold hover:border-[#0D2B6B]/45 hover:bg-[#F1F5FB] transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <span>Google Maps Directions</span>
                <ExternalLink className="w-4 h-4 text-[#123A8C]" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] sm:min-h-[390px] lg:min-h-[440px] rounded-2xl overflow-hidden bg-[#E8EEF7] border border-[#0D2B6B]/10">
              <ResilientImage
                src={HERO_MEDIA.image}
                alt={`${activeBranch.shortName} — ${HERO_MEDIA.alt}`}
                fallbackTitle={activeBranch.fullName}
                priority
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081A42]/85 via-[#081A42]/35 to-transparent px-6 pt-16 pb-5">
                <p className="text-xs font-medium tracking-[0.04em] text-white/80">
                  {activeBranch.shortName} · Poured fresh to order
                </p>
                <p className="font-display text-lg text-white font-semibold mt-0.5">
                  {activeBranch.tagline}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column editorial facts strip */}
        <div className="mt-9 sm:mt-10 pt-6 border-t border-[#0D2B6B]/12 grid grid-cols-2 lg:grid-cols-4 gap-y-5 gap-x-8">
          {branchFacts.map((fact) => (
            <div key={fact.label}>
              <p className="font-display text-lg sm:text-xl font-semibold text-[#081A42] tabular-nums">
                {fact.label}
              </p>
              <p className="text-xs sm:text-sm text-[#5B687D] mt-1">
                {fact.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
