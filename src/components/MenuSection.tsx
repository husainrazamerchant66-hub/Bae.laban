import { Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  getCategoriesForBranch,
  getMenuForBranch,
  type BranchInfo,
  type MenuItem,
} from '../data/baelabanData';
import {
  filterMenuItems,
  formatInr,
  isItemOrderableOnline,
} from '../utils/orderLogic';
import { ResilientImage } from './ResilientImage';

interface MenuSectionProps {
  activeBranch: BranchInfo;
  selectedCategory: string;
  searchQuery: string;
  onSelectCategory: (category: string) => void;
  onSearchChange: (query: string) => void;
  onQuickAdd: (item: MenuItem) => void;
  onCustomize: (item: MenuItem) => void;
}

export function MenuSection({
  activeBranch,
  selectedCategory,
  searchQuery,
  onSelectCategory,
  onSearchChange,
  onQuickAdd,
  onCustomize,
}: MenuSectionProps) {
  const branchItems = getMenuForBranch(activeBranch.id);
  const branchCategories = getCategoriesForBranch(activeBranch.id);
  const filteredItems = filterMenuItems(
    branchItems,
    selectedCategory,
    searchQuery
  );
  const featuredItems = filteredItems.filter((item) => item.featured);
  const counterItems = filteredItems.filter((item) => !item.featured);

  // Group counter ledger items by category when viewing 'All' or multiple categories
  const groupedCounterSections = branchCategories
    .filter((cat) => cat !== 'All')
    .map((category) => ({
      category,
      items: counterItems.filter((item) => item.category === category),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <section
      id="menu"
      className="scroll-mt-16 py-16 sm:py-24 bg-white border-t border-[#0D2B6B]/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* Section header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#123A8C] mb-2.5">
              {activeBranch.shortName} Counter Menu
            </p>
            <h2 className="font-display headline-balance text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#081A42]">
              Crafted for midnight cravings.
            </h2>
          </div>

          <div
            data-testid="menu-branch-indicator"
            className="text-sm text-[#5B687D] flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums"
          >
            <span>
              Pickup or Home Delivery (Free ₹799+) from{' '}
              <strong className="font-semibold text-[#081A42]">
                {activeBranch.shortName}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{branchItems.length} items</span>
          </div>
        </div>

        {/* Category filter tabs + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-8 border-b border-[#0D2B6B]/10">
          <div
            role="tablist"
            aria-label="Filter menu by category"
            className="flex items-center gap-1.5 overflow-x-auto pb-2 lg:pb-0 -mx-1 px-1"
          >
            {branchCategories.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectCategory(category)}
                  className={`px-3.5 py-2 min-h-[40px] text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0D2B6B] text-white'
                      : 'bg-[#F1F5FB] text-[#334155] hover:bg-[#E4ECF8] hover:text-[#081A42]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-80 shrink-0">
            <label htmlFor="menu-search-input" className="sr-only">
              Search desserts
            </label>
            <Search
              className="w-4 h-4 text-[#5B687D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="menu-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search fazea, koshari, louah, shake..."
              className="w-full h-11 pl-10 pr-9 rounded-lg border border-[#0D2B6B]/15 bg-[#F7F9FC] text-sm text-[#0B1426] placeholder:text-[#64748B] focus:bg-white focus:border-[#0D2B6B] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear dessert search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5B687D] hover:text-[#081A42] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Empty state */}
        {filteredItems.length === 0 ? (
          <div
            data-testid="menu-empty-state"
            className="py-20 text-center max-w-md mx-auto"
          >
            <p className="font-display text-2xl font-semibold text-[#081A42] mb-2">
              No desserts match that filter
            </p>
            <p className="text-sm text-[#5B687D] mb-6">
              Try clearing your search or switching back to the full{' '}
              {activeBranch.shortName} menu.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onSearchChange('');
              }}
              className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] transition-colors cursor-pointer"
            >
              Reset Menu Filters
            </button>
          </div>
        ) : (
          <div className="mt-10 space-y-16">
            {/* Tier 1: Featured Photographed House Signatures */}
            {featuredItems.length > 0 && (
              <div>
                <div className="flex items-baseline justify-between mb-6">
                  <h3 className="font-display text-2xl font-semibold text-[#081A42]">
                    House Signatures
                  </h3>
                  <span className="text-xs font-medium text-[#5B687D] tabular-nums">
                    {featuredItems.length}{' '}
                    {featuredItems.length === 1 ? 'signature' : 'signatures'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {featuredItems.map((item) => {
                    const orderable = isItemOrderableOnline(item);
                    return (
                      <article
                        key={item.id}
                        className="group flex flex-col bg-[#F7F9FC] rounded-2xl border border-[#0D2B6B]/10 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAF0F9]">
                          {item.image && (
                            <ResilientImage
                              src={item.image}
                              alt={item.imageAlt ?? item.name}
                              fallbackTitle={item.name}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                          )}
                        </div>

                        <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-medium text-[#5B687D] mb-2">
                              <span className="uppercase tracking-[0.08em] text-[#123A8C] font-semibold">
                                {item.category}
                              </span>
                              {item.tag && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.tag}</span>
                                </>
                              )}
                            </div>

                            <div className="flex items-baseline justify-between gap-4">
                              <h4 className="font-display text-xl sm:text-2xl font-semibold text-[#081A42]">
                                {item.name}
                              </h4>
                              <span className="text-base font-bold text-[#081A42] tabular-nums whitespace-nowrap shrink-0">
                                {item.regularPrice !== null
                                  ? formatInr(item.regularPrice)
                                  : 'Counter'}
                              </span>
                            </div>

                            <p className="text-sm leading-[1.6] text-[#334155] mt-2.5">
                              {item.description}
                            </p>

                            <p className="text-xs text-[#5B687D] mt-3 pt-3 border-t border-[#0D2B6B]/8">
                              {item.layers}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-1">
                            <span className="text-xs text-[#5B687D] tabular-nums">
                              {item.largePrice !== null
                                ? `Large ${formatInr(item.largePrice)}`
                                : item.servesNote}
                            </span>
                            {orderable && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onCustomize(item)}
                                  aria-label={`Customize ${item.name}`}
                                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-[#0D2B6B]/20 bg-white text-[#081A42] text-xs font-semibold hover:bg-[#EDF2FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <SlidersHorizontal
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Customize</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onQuickAdd(item)}
                                  aria-label={`Add ${item.name} to bag`}
                                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0D2B6B] text-white text-xs font-semibold hover:bg-[#123A8C] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Plus
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Add</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tier 2: Full Counter Menu Ledger grouped cleanly by category */}
            {groupedCounterSections.length > 0 && (
              <div className="space-y-12">
                {groupedCounterSections.map((group) => (
                  <div key={group.category}>
                    <div className="flex items-baseline justify-between mb-4">
                      <h3 className="font-display text-2xl font-semibold text-[#081A42]">
                        {group.category}
                      </h3>
                      <span className="text-xs font-medium text-[#5B687D] tabular-nums">
                        {group.items.length}{' '}
                        {group.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 border-t border-[#0D2B6B]/12">
                      {group.items.map((item) => {
                        const orderable = isItemOrderableOnline(item);
                        return (
                          <article
                            key={item.id}
                            className="py-5 border-b border-[#0D2B6B]/12 flex items-start gap-4 sm:gap-5"
                          >
                            <div className="w-24 sm:w-28 aspect-[4/3] rounded-xl overflow-hidden bg-[#EAF0F9] border border-[#0D2B6B]/10 shrink-0 mt-0.5">
                              <ResilientImage
                                src={item.image}
                                alt={item.imageAlt ?? item.name}
                                fallbackTitle={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B687D] mb-1">
                                  <span className="uppercase tracking-[0.08em] font-semibold text-[#123A8C]">
                                    {item.subtitle}
                                  </span>
                                  {item.tag && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-[#081A42] font-semibold">
                                        {item.tag}
                                      </span>
                                    </>
                                  )}
                                  {item.largePrice !== null && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">
                                        Large {formatInr(item.largePrice)}
                                      </span>
                                    </>
                                  )}
                                </div>

                                <div className="flex items-baseline justify-between gap-3">
                                  <h4 className="font-display text-lg font-semibold text-[#081A42]">
                                    {item.name}
                                  </h4>
                                  <span className="text-base font-bold text-[#081A42] tabular-nums whitespace-nowrap shrink-0">
                                    {item.regularPrice !== null
                                      ? formatInr(item.regularPrice)
                                      : 'Counter Priced'}
                                  </span>
                                </div>

                                <p className="text-sm text-[#334155] leading-[1.55] mt-1">
                                  {item.description}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2.5">
                                <span className="text-xs text-[#5B687D]">
                                  {item.counterPricedNote ?? item.servesNote}
                                </span>
                                {orderable ? (
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onCustomize(item)}
                                      aria-label={`Customize ${item.name}`}
                                      className="px-3 py-2 min-h-[38px] rounded-lg border border-[#0D2B6B]/20 text-xs font-semibold text-[#081A42] hover:bg-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      Customize
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onQuickAdd(item)}
                                      aria-label={`Add ${item.name} to bag`}
                                      className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[38px] rounded-lg bg-[#0D2B6B] text-white text-xs font-semibold hover:bg-[#123A8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Add</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs font-semibold text-[#123A8C] whitespace-nowrap">
                                    Order at counter
                                  </span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
