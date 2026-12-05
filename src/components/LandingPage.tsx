import {
  ArrowRight,
  Clock,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import {
  BRANCHES,
  HERO_MEDIA,
  getMenuForBranch,
} from '../data/baelabanData';
import { getBranchOpenStatus } from '../utils/orderLogic';
import { CraftSection } from './CraftSection';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { ResilientImage } from './ResilientImage';

interface LandingPageProps {
  bagItemCount: number;
  onOpenBag: () => void;
  onNavigate: (path: string) => void;
}

export function LandingPage({
  bagItemCount,
  onOpenBag,
  onNavigate,
}: LandingPageProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0B1426]">
      <Navbar
        mode="landing"
        bagItemCount={bagItemCount}
        onOpenBag={onOpenBag}
        onNavigate={onNavigate}
      />

      <main className="flex-1">
        {/* Hero + Two Mumbai Branch Portals */}
        <section className="pt-8 sm:pt-12 pb-16 sm:pb-20">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
            {/* Compact Editorial Intro Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#123A8C] mb-3">
                  Clare Road · Jogeshwari West · Mumbai
                </p>
                <h1 className="font-display headline-balance text-[clamp(2.35rem,4.1vw,3.75rem)] leading-[1.06] tracking-[-0.025em] font-semibold text-[#081A42] mb-4">
                  Alexandrian milk desserts, poured fresh till 3 AM.
                </h1>
                <p className="text-base sm:text-[17px] leading-[1.65] text-[#334155] max-w-[56ch]">
                  Choose your Mumbai house below to browse the full menu,
                  customize bowls and shakes, and order for quick counter pickup
                  or home delivery (free over ₹799).
                </p>
              </div>

              <div className="lg:col-span-5">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#E8EEF7] border border-[#0D2B6B]/10">
                  <ResilientImage
                    src={HERO_MEDIA.image}
                    alt={HERO_MEDIA.alt}
                    fallbackTitle="BAE LABAN Mumbai"
                    priority
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Two Branch Gateway Options */}
            <div
              id="branches-portal"
              aria-label="Choose a BAE LABAN Mumbai branch"
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              {BRANCHES.map((branch) => {
                const openStatus = getBranchOpenStatus(branch);
                const dishCount = getMenuForBranch(branch.id).length;

                return (
                  <article
                    key={branch.id}
                    data-testid={`landing-branch-${branch.id}`}
                    className="group rounded-2xl bg-white border border-[#0D2B6B]/15 hover:border-[#0D2B6B] p-6 sm:p-8 flex flex-col justify-between transition-all duration-200"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#0D2B6B]/10">
                        <span className="text-xs font-semibold tracking-[0.1em] uppercase text-[#123A8C]">
                          {branch.code}. {branch.neighborhood}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D2B6B] tabular-nums">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {openStatus.statusText} · {branch.hoursLabel}
                          </span>
                        </span>
                      </div>

                      <div className="mt-5 mb-5">
                        <h2 className="font-display text-2xl sm:text-[30px] font-semibold tracking-[-0.02em] text-[#081A42]">
                          {branch.shortName}
                        </h2>
                        <p className="text-sm text-[#334155] leading-[1.6] mt-2">
                          {branch.menuNote}
                        </p>
                      </div>

                      <div className="flex items-start gap-2.5 text-sm text-[#334155] mb-6">
                        <MapPin
                          className="w-4 h-4 text-[#0D2B6B] shrink-0 mt-1"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold text-[#0B1426]">
                            {branch.addressLine1}
                          </p>
                          <p className="text-xs sm:text-sm text-[#5B687D]">
                            {branch.addressLine2}
                          </p>
                        </div>
                      </div>

                      <div className="py-3.5 border-y border-[#0D2B6B]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B687D] mb-7 tabular-nums">
                        <span>{dishCount} Counter Dishes</span>
                        <span>{branch.pickupWaitLabel}</span>
                        <span>{branch.servingAreas}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(branch.routePath)}
                        data-testid={`enter-${branch.id}-btn`}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Open {branch.shortName}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <a
                        href={branch.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl border border-[#0D2B6B]/20 bg-white text-[#081A42] text-sm font-semibold hover:bg-[#F1F5FB] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Maps</span>
                        <ExternalLink
                          className="w-3.5 h-3.5 text-[#123A8C]"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <CraftSection />
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
