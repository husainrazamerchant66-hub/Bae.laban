import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import { useState } from 'react';
import { BRANCHES, type BranchId } from '../data/baelabanData';
import { getBranchOpenStatus } from '../utils/orderLogic';

interface BranchesSectionProps {
  activeBranchId: BranchId;
  onNavigate: (path: string) => void;
}

export function BranchesSection({
  activeBranchId,
  onNavigate,
}: BranchesSectionProps) {
  const [copiedBranchId, setCopiedBranchId] = useState<BranchId | null>(null);

  const handleCopyAddress = async (branchId: BranchId, address: string) => {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      // Clipboard fallback silently acknowledged
    }
    setCopiedBranchId(branchId);
    window.setTimeout(() => {
      setCopiedBranchId((current) => (current === branchId ? null : current));
    }, 2200);
  };

  return (
    <section
      id="branch-details"
      className="scroll-mt-16 py-16 sm:py-24 bg-[#F7F9FC] border-t border-[#0D2B6B]/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#123A8C] mb-2.5">
            Two Mumbai Houses
          </p>
          <h2 className="font-display headline-balance text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#081A42] mb-3">
            Clare Road &amp; Jogeshwari West.
          </h2>
          <p className="text-base text-[#334155] leading-[1.65]">
            Need the other side of town? Visit either counter until 3:00 AM or
            switch to our sibling Mumbai storefront directly.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {BRANCHES.map((branch) => {
            const isCurrent = branch.id === activeBranchId;
            const openStatus = getBranchOpenStatus(branch);
            const isCopied = copiedBranchId === branch.id;

            return (
              <article
                key={branch.id}
                data-testid={`branch-card-${branch.id}`}
                className={`rounded-2xl bg-white p-6 sm:p-8 flex flex-col justify-between transition-colors duration-150 ${
                  isCurrent
                    ? 'border-2 border-[#0D2B6B]'
                    : 'border border-[#0D2B6B]/12'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-[#0D2B6B]/10">
                    <span className="text-xs font-semibold tracking-[0.1em] uppercase text-[#5B687D]">
                      {branch.code}. {branch.neighborhood}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D2B6B]">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {openStatus.statusText} · {openStatus.detailText}
                      </span>
                    </span>
                  </div>

                  <div className="mt-5 mb-6">
                    <h3 className="font-display text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[#081A42]">
                      {branch.fullName}
                    </h3>
                    <p className="text-xs font-medium text-[#5B687D] mt-2">
                      {branch.serviceHighlights.join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-start gap-3 mb-6">
                    <MapPin
                      className="w-4 h-4 text-[#0D2B6B] shrink-0 mt-1"
                      aria-hidden="true"
                    />
                    <div className="text-sm text-[#0B1426] leading-[1.6]">
                      <p className="font-semibold">{branch.addressLine1}</p>
                      <p className="text-[#334155]">{branch.addressLine2}</p>
                    </div>
                  </div>

                  <dl className="divide-y divide-[#0D2B6B]/10 border-y border-[#0D2B6B]/10 text-sm mb-7">
                    <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                      <dt className="text-[#5B687D] font-medium">Daily Hours</dt>
                      <dd className="sm:col-span-2 text-[#0B1426] font-semibold tabular-nums">
                        {branch.hoursLabel}
                      </dd>
                    </div>
                    <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                      <dt className="text-[#5B687D] font-medium">
                        Neighborhoods
                      </dt>
                      <dd className="sm:col-span-2 text-[#334155]">
                        {branch.servingAreas}
                      </dd>
                    </div>
                    <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                      <dt className="text-[#5B687D] font-medium">Peak Rush</dt>
                      <dd className="sm:col-span-2 text-[#334155] tabular-nums">
                        {branch.peakHours}
                      </dd>
                    </div>
                    <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                      <dt className="text-[#5B687D] font-medium">
                        Counter Style
                      </dt>
                      <dd className="sm:col-span-2 text-[#334155]">
                        {branch.seatingNote}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {isCurrent ? (
                    <a
                      href="#menu"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#081A42] text-white text-sm font-semibold whitespace-nowrap shrink-0"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Viewing {branch.shortName}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate(branch.routePath)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Open {branch.shortName}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  <a
                    href={branch.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#0D2B6B]/20 bg-white text-[#081A42] text-sm font-semibold hover:bg-[#F1F5FB] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Google Maps</span>
                    <ExternalLink
                      className="w-4 h-4 text-[#123A8C]"
                      aria-hidden="true"
                    />
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopyAddress(branch.id, branch.fullAddress)
                    }
                    aria-label={`Copy address for ${branch.fullName}`}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#334155] hover:text-[#081A42] hover:bg-[#EDF1F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check
                          className="w-4 h-4 text-[#0D2B6B]"
                          aria-hidden="true"
                        />
                        <span>Address Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copy Address</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
