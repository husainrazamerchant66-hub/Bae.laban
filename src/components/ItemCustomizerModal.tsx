import { Check, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  MENU_ADDONS,
  type BowlSize,
  type MenuItem,
} from '../data/baelabanData';
import {
  calculateLineItemUnitPrice,
  formatInr,
} from '../utils/orderLogic';
import { ResilientImage } from './ResilientImage';

interface ItemCustomizerModalProps {
  item: MenuItem | null;
  branchName: string;
  onClose: () => void;
  onConfirmAdd: (payload: {
    item: MenuItem;
    size: BowlSize;
    selectedChoice?: string;
    addOnIds: string[];
    quantity: number;
    notes: string;
  }) => void;
}

export function ItemCustomizerModal({
  item,
  branchName,
  onClose,
  onConfirmAdd,
}: ItemCustomizerModalProps) {
  const [size, setSize] = useState<BowlSize>('regular');
  const [selectedChoice, setSelectedChoice] = useState<string | undefined>(
    undefined
  );
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!item) return;
    setSize('regular');
    setSelectedChoice(item.choices?.[0]);
    setSelectedAddOns([]);
    setQuantity(1);
    setNotes('');
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item || item.regularPrice === null) return null;

  const hasLargeOption = item.largePrice !== null;

  const toggleAddOn = (id: string) => {
    setSelectedAddOns((prev) =>
      prev.includes(id)
        ? prev.filter((itemId) => itemId !== id)
        : [...prev, id]
    );
  };

  const unitPrice = calculateLineItemUnitPrice(
    item,
    size,
    selectedAddOns,
    MENU_ADDONS
  );
  const lineTotal = unitPrice * quantity;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#081A42]/55 backdrop-blur-[2px] p-0 sm:p-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customizer-title"
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl border border-[#0D2B6B]/15 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="p-6 pb-4 border-b border-[#0D2B6B]/10 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#123A8C] mb-1">
              {item.category} · {branchName}
            </p>
            <h3
              id="customizer-title"
              className="font-display text-2xl font-semibold text-[#081A42]"
            >
              {item.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item customizer"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5B687D] hover:text-[#081A42] hover:bg-[#F1F5FB] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#EAF0F9] border border-[#0D2B6B]/10">
            <ResilientImage
              src={item.image}
              alt={item.imageAlt ?? item.name}
              fallbackTitle={item.name}
              className="w-full h-full object-cover"
            />
          </div>

          <p className="text-sm leading-[1.6] text-[#334155]">
            {item.description}
          </p>

          {/* Portion / Size Selection */}
          {hasLargeOption ? (
            <div>
              <p className="text-sm font-semibold text-[#081A42] mb-2.5">
                Choose Bowl Size
              </p>
              <div
                className="grid grid-cols-2 gap-3"
                role="radiogroup"
                aria-label="Bowl size"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={size === 'regular'}
                  onClick={() => setSize('regular')}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    size === 'regular'
                      ? 'border-[#0D2B6B] bg-[#F1F5FB]'
                      : 'border-[#0D2B6B]/15 bg-white hover:bg-[#F7F9FC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#081A42]">
                      Regular
                    </span>
                    <span className="text-sm font-bold text-[#081A42] tabular-nums">
                      {formatInr(item.regularPrice)}
                    </span>
                  </div>
                  <p className="text-xs text-[#5B687D] mt-1">Individual bowl</p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={size === 'large'}
                  onClick={() => setSize('large')}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    size === 'large'
                      ? 'border-[#0D2B6B] bg-[#F1F5FB]'
                      : 'border-[#0D2B6B]/15 bg-white hover:bg-[#F7F9FC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#081A42]">
                      Large
                    </span>
                    <span className="text-sm font-bold text-[#081A42] tabular-nums">
                      {formatInr(item.largePrice!)}
                    </span>
                  </div>
                  <p className="text-xs text-[#5B687D] mt-1">Sharing bowl</p>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between py-3 px-4 rounded-xl bg-[#F7F9FC] border border-[#0D2B6B]/10">
              <span className="text-sm font-semibold text-[#081A42]">
                Standard Counter Portion
              </span>
              <span className="text-sm font-bold text-[#081A42] tabular-nums">
                {formatInr(item.regularPrice)}
              </span>
            </div>
          )}

          {/* Optional Fruit / Spread Choice (Louah / Hala Fawaque) */}
          {item.choices && item.choices.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-[#081A42] mb-2.5">
                {item.choiceLabel ?? 'Choose Option'}
              </p>
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                role="radiogroup"
                aria-label={item.choiceLabel ?? 'Choose option'}
              >
                {item.choices.map((choice) => {
                  const active = selectedChoice === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedChoice(choice)}
                      className={`px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0D2B6B] bg-[#F1F5FB] text-[#081A42] font-semibold'
                          : 'border-[#0D2B6B]/15 bg-white text-[#334155] hover:bg-[#F7F9FC]'
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Extra Glazes & Crunch Add-Ons */}
          <div>
            <div className="flex items-baseline justify-between mb-2.5">
              <p className="text-sm font-semibold text-[#081A42]">
                Extra Pours &amp; Crunch
              </p>
              <span className="text-xs text-[#5B687D]">Optional</span>
            </div>

            <div className="divide-y divide-[#0D2B6B]/10 border-y border-[#0D2B6B]/10">
              {MENU_ADDONS.map((addon) => {
                const checked = selectedAddOns.includes(addon.id);
                return (
                  <button
                    key={addon.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleAddOn(addon.id)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F7F9FC] px-1 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center border transition-colors ${
                          checked
                            ? 'bg-[#0D2B6B] border-[#0D2B6B] text-white'
                            : 'border-[#0D2B6B]/30 bg-white'
                        }`}
                      >
                        {checked && (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-sm font-medium text-[#0B1426]">
                        {addon.name}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-[#334155] tabular-nums whitespace-nowrap">
                      +{formatInr(addon.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kitchen Note */}
          <div>
            <label
              htmlFor="customizer-notes"
              className="block text-sm font-semibold text-[#081A42] mb-1.5"
            >
              Counter Note (Optional)
            </label>
            <input
              id="customizer-notes"
              type="text"
              maxLength={120}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Pack kunafa separately for travel"
              className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] placeholder:text-[#64748B] focus:bg-white focus:border-[#0D2B6B]"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-6 pt-4 border-t border-[#0D2B6B]/10 bg-[#F7F9FC] flex items-center justify-between gap-4 sticky bottom-0">
          <div className="inline-flex items-center border border-[#0D2B6B]/20 bg-white rounded-xl">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="w-10 h-10 flex items-center justify-center text-[#081A42] hover:bg-[#F1F5FB] rounded-l-xl cursor-pointer"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <span
              data-testid="customizer-qty"
              className="w-9 text-center text-sm font-bold text-[#081A42] tabular-nums"
            >
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(12, q + 1))}
              aria-label="Increase quantity"
              className="w-10 h-10 flex items-center justify-center text-[#081A42] hover:bg-[#F1F5FB] rounded-r-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onConfirmAdd({
                item,
                size: hasLargeOption ? size : 'regular',
                selectedChoice,
                addOnIds: selectedAddOns,
                quantity,
                notes,
              });
              onClose();
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] active:scale-[0.99] transition-all cursor-pointer tabular-nums"
          >
            <span>Add to Bag</span>
            <span aria-hidden="true">·</span>
            <span>{formatInr(lineTotal)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
