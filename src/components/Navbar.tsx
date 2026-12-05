import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import type { BranchInfo } from '../data/baelabanData';

interface NavbarProps {
  mode: 'landing' | 'branch';
  activeBranch?: BranchInfo;
  bagItemCount?: number;
  onOpenBag: () => void;
  onNavigate: (path: string) => void;
}

export function Navbar({
  mode,
  activeBranch,
  bagItemCount = 0,
  onOpenBag,
  onNavigate,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
    isAnchor?: boolean
  ) => {
    if (isAnchor) {
      setMobileOpen(false);
      return;
    }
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
    setMobileOpen(false);
    onNavigate(href);
  };

  const navLinks =
    mode === 'branch' && activeBranch
      ? [
          { label: 'Menu', href: '#menu', isAnchor: true },
          { label: 'Branch Info', href: '#branch-details', isAnchor: true },
          { label: 'Craft', href: '#craft', isAnchor: true },
          { label: 'Switch Branch', href: '/', isAnchor: false },
        ]
      : [
          { label: 'Clare Road', href: '/clareroad', isAnchor: false },
          { label: 'Jogeshwari West', href: '/jogeshwari', isAnchor: false },
          { label: 'Our Craft', href: '#craft', isAnchor: true },
          { label: 'Hours', href: '#hours', isAnchor: true },
        ];

  return (
    <header className="sticky top-0 z-40 bg-[#F7F9FC]/95 backdrop-blur-md border-b border-[#0D2B6B]/10">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark + subtle branch context */}
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#081A42] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 rounded inline-flex items-baseline gap-2.5"
        >
          <span>BAE LABAN</span>
          {mode === 'branch' && activeBranch && (
            <span className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-[#123A8C] hidden sm:inline">
              / {activeBranch.shortName}
            </span>
          )}
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#334155]"
        >
          {navLinks.map((link) => (
            <a
              key={link.href + link.label}
              href={link.href}
              onClick={(e) => handleLink(e, link.href, link.isAnchor)}
              className="py-1 whitespace-nowrap shrink-0 hover:text-[#0D2B6B] transition-colors duration-150 relative after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-0 after:bg-[#0D2B6B] hover:after:w-full after:transition-all after:duration-150"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action (Order Bag) + mobile menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBag}
            aria-label={
              bagItemCount > 0
                ? `Open order bag with ${bagItemCount} items`
                : 'Open order bag'
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-lg bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] active:scale-[0.99] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Order Bag</span>
            {bagItemCount > 0 && (
              <span
                data-testid="nav-bag-count"
                className="tabular-nums text-xs font-bold bg-white/18 px-1.5 py-0.5 rounded"
              >
                {bagItemCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={
              mobileOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#0D2B6B]/15 text-[#081A42] hover:bg-[#EDF1F7] transition-colors cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation dropdown */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#0D2B6B]/10 bg-white px-5 py-4"
        >
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href + link.label}
                href={link.href}
                onClick={(e) => handleLink(e, link.href, link.isAnchor)}
                className="py-3 px-2 text-base font-medium text-[#0B1426] hover:text-[#0D2B6B] border-b border-[#0D2B6B]/8 last:border-b-0"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
