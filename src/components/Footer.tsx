import { ExternalLink } from 'lucide-react';
import type { MouseEvent } from 'react';
import { BRANCHES } from '../data/baelabanData';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const handleLink = (event: MouseEvent<HTMLAnchorElement>, path: string) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onNavigate(path);
  };

  return (
    <footer
      id="hours"
      className="scroll-mt-16 bg-[#081A42] text-white pt-16 pb-12 border-t border-white/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b border-white/12">
          {/* Brand Summary */}
          <div className="lg:col-span-4 space-y-3">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="font-display text-2xl font-bold tracking-[-0.02em] text-white inline-block"
            >
              BAE LABAN
            </a>
            <p className="text-sm leading-[1.7] text-white/75 max-w-sm tracking-[0.01em]">
              Mumbai’s late-night Egyptian dairy dessert house. Chilled
              Qashtutha, Sweet Koshari, Louah, Salankatiya &amp; Fazea Cakes
              poured fresh until 3:00 AM.
            </p>
          </div>

          {/* Both Branches Directory */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-8">
            {BRANCHES.map((branch) => (
              <div key={branch.id} className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-white/60">
                  {branch.code}. {branch.shortName}
                </p>
                <p className="text-sm font-medium text-white leading-[1.6] tracking-[0.01em]">
                  {branch.addressLine1}
                  <br />
                  <span className="text-white/75">{branch.addressLine2}</span>
                </p>
                <p className="text-sm font-semibold text-white/90 tabular-nums">
                  {branch.hoursLabel}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-4">
                  <a
                    href={branch.routePath}
                    onClick={(e) => handleLink(e, branch.routePath)}
                    className="text-sm font-semibold text-white underline underline-offset-4 decoration-white/40 hover:decoration-white transition-colors"
                  >
                    Open Menu
                  </a>
                  <a
                    href={branch.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white transition-colors"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom links */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/60">
          <p>© {new Date().getFullYear()} BAE LABAN Mumbai. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="/clareroad"
              onClick={(e) => handleLink(e, '/clareroad')}
              className="hover:text-white transition-colors"
            >
              Clare Road
            </a>
            <a
              href="/jogeshwari"
              onClick={(e) => handleLink(e, '/jogeshwari')}
              className="hover:text-white transition-colors"
            >
              Jogeshwari West
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
