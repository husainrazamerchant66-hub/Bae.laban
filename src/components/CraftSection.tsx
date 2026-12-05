import { useState } from 'react';
import {
  CRAFT_LAYERS,
  CRAFT_MEDIA,
  GUEST_VOICES,
} from '../data/baelabanData';
import { ResilientImage } from './ResilientImage';

export function CraftSection() {
  const [activeLayerIndex, setActiveLayerIndex] = useState(0);
  const currentLayer = CRAFT_LAYERS[activeLayerIndex];

  return (
    <section
      id="craft"
      className="scroll-mt-16 py-16 sm:py-24 bg-white border-t border-[#0D2B6B]/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        {/* 2-column craft split with balanced height */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left architectural patisserie photograph */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[340px] sm:min-h-[440px] rounded-2xl overflow-hidden bg-[#E8EEF7] border border-[#0D2B6B]/10">
              <ResilientImage
                src={CRAFT_MEDIA.image}
                alt={CRAFT_MEDIA.alt}
                fallbackTitle="BAE LABAN Counter Craft"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081A42]/85 via-[#081A42]/30 to-transparent px-6 pt-16 pb-5">
                <p className="text-xs font-medium tracking-[0.04em] text-white/80">
                  Every night from 4:00 PM to 3:00 AM
                </p>
                <p className="font-display text-lg font-semibold text-white mt-0.5">
                  Hand-poured pistachio &amp; qashta at our marble bars
                </p>
              </div>
            </div>
          </div>

          {/* Right interactive 4-layer bowl anatomy */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#123A8C] mb-2.5">
                The Alexandrian Dairy Craft
              </p>
              <h2 className="font-display headline-balance text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#081A42] mb-4">
                Four textures in every chilled bowl.
              </h2>
              <p className="text-base text-[#334155] leading-[1.65] mb-8">
                A true Egyptian milk bowl is built on contrast: cold dairy
                against crisp ghee-toasted pastry, and airy whipped cream under
                heavy nut glazes. Select a layer below to inspect how we build
                each order.
              </p>

              {/* Interactive layer tabs */}
              <div
                role="tablist"
                aria-label="Inspect BAE LABAN dessert layers"
                className="border-t border-[#0D2B6B]/12"
              >
                {CRAFT_LAYERS.map((layer, index) => {
                  const selected = index === activeLayerIndex;
                  return (
                    <button
                      key={layer.index}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveLayerIndex(index)}
                      className={`w-full text-left py-4 px-3 border-b border-[#0D2B6B]/12 flex items-baseline justify-between gap-4 transition-colors duration-150 cursor-pointer ${
                        selected
                          ? 'bg-[#F1F5FB] text-[#081A42]'
                          : 'bg-transparent text-[#334155] hover:bg-[#F7F9FC]'
                      }`}
                    >
                      <span className="font-display text-lg font-semibold">
                        <span className="text-[#123A8C] mr-2.5 tabular-nums text-sm font-sans font-bold">
                          {layer.index}.
                        </span>
                        {layer.title}
                      </span>
                      <span className="text-xs font-medium text-[#5B687D] whitespace-nowrap shrink-0">
                        {layer.temperature}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active layer detail panel */}
            <div
              role="tabpanel"
              aria-label={currentLayer.title}
              className="mt-6 pt-6 border-t border-[#0D2B6B]/15"
            >
              <p className="text-sm font-semibold text-[#081A42] mb-1.5">
                {currentLayer.summary}
              </p>
              <p className="text-sm leading-[1.65] text-[#334155] mb-3">
                {currentLayer.detail}
              </p>
              <p className="text-xs font-semibold text-[#123A8C]">
                Sourcing · {currentLayer.origin}
              </p>
            </div>
          </div>
        </div>

        {/* Attributable guest voices adjacent to craft claims */}
        <div className="mt-16 pt-12 border-t border-[#0D2B6B]/10 grid grid-cols-1 md:grid-cols-2 gap-10">
          {GUEST_VOICES.map((voice) => (
            <blockquote key={voice.author} className="flex flex-col justify-between gap-4">
              <p className="font-display text-lg sm:text-xl leading-[1.5] text-[#081A42]">
                “{voice.quote}”
              </p>
              <footer className="text-xs sm:text-sm text-[#5B687D]">
                <strong className="font-semibold text-[#081A42]">
                  {voice.author}
                </strong>
                <span aria-hidden="true"> · </span>
                <span>{voice.role}</span>
                <span aria-hidden="true"> · </span>
                <span>{voice.branchLabel}</span>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
