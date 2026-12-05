import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  DELIVERY_TIME_SLOTS,
  FREE_DELIVERY_THRESHOLD,
  PICKUP_TIME_SLOTS,
  STANDARD_DELIVERY_FEE,
  type BranchInfo,
  type FulfillmentType,
} from '../data/baelabanData';
import {
  calculateBagSummary,
  formatInr,
  validateCheckoutForm,
  type BagItem,
  type CheckoutFormInput,
  type OrderRecord,
} from '../utils/orderLogic';

interface OrderBagDrawerProps {
  isOpen: boolean;
  activeBranch: BranchInfo;
  bagItems: BagItem[];
  fulfillmentType: FulfillmentType;
  confirmedOrder: OrderRecord | null;
  emptyCtaHref?: string;
  emptyCtaLabel?: string;
  onChangeFulfillmentType: (type: FulfillmentType) => void;
  onClose: () => void;
  onUpdateQuantity: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onOrderConfirmed: (order: OrderRecord) => void;
  onResetOrder: () => void;
}

export function OrderBagDrawer({
  isOpen,
  activeBranch,
  bagItems,
  fulfillmentType,
  confirmedOrder,
  emptyCtaHref = '#menu',
  emptyCtaLabel = 'Browse Menu',
  onChangeFulfillmentType,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onOrderConfirmed,
  onResetOrder,
}: OrderBagDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [pickupSlot, setPickupSlot] = useState(
    fulfillmentType === 'delivery'
      ? DELIVERY_TIME_SLOTS[0]
      : PICKUP_TIME_SLOTS[0]
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryLandmark, setDeliveryLandmark] = useState('');
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof CheckoutFormInput, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeSlots =
    fulfillmentType === 'delivery' ? DELIVERY_TIME_SLOTS : PICKUP_TIME_SLOTS;

  useEffect(() => {
    setPickupSlot(
      fulfillmentType === 'delivery'
        ? DELIVERY_TIME_SLOTS[0]
        : PICKUP_TIME_SLOTS[0]
    );
    setFormErrors((prev) => ({
      ...prev,
      pickupSlot: undefined,
      deliveryAddress: undefined,
    }));
  }, [fulfillmentType]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const summary = calculateBagSummary(bagItems, fulfillmentType);
  const progressPct = Math.min(
    100,
    Math.round((summary.subtotal / FREE_DELIVERY_THRESHOLD) * 100)
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const result = validateCheckoutForm({
      fulfillmentType,
      customerName,
      phone,
      pickupSlot,
      deliveryAddress,
      deliveryLandmark,
    });
    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: activeBranch.id,
          fulfillmentType,
          customerName: customerName.trim(),
          phone: phone.trim(),
          pickupSlot,
          deliveryAddress:
            fulfillmentType === 'delivery' ? deliveryAddress.trim() : undefined,
          deliveryLandmark:
            fulfillmentType === 'delivery' && deliveryLandmark.trim()
              ? deliveryLandmark.trim()
              : undefined,
          items: bagItems.map((item) => ({
            menuItemId: item.menuItemId,
            size: item.size,
            selectedChoice: item.selectedChoice,
            addOnIds: item.addOnIds,
            quantity: item.quantity,
            notes: item.notes,
          })),
        }),
      });

      const data = (await response.json()) as {
        order?: OrderRecord;
        error?: string;
      };

      if (!response.ok || !data.order) {
        setSubmitError(
          data.error ?? 'Could not submit order to the counter. Please retry.'
        );
        return;
      }

      onOrderConfirmed(data.order);
      setCustomerName('');
      setPhone('');
      setDeliveryAddress('');
      setDeliveryLandmark('');
      setPickupSlot(
        fulfillmentType === 'delivery'
          ? DELIVERY_TIME_SLOTS[0]
          : PICKUP_TIME_SLOTS[0]
      );
    } catch {
      setSubmitError(
        'Network error reaching the counter. Check connection and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#081A42]/55 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="bag-drawer-title"
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#0D2B6B]/12"
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#0D2B6B]/10 flex items-center justify-between gap-4">
          <div>
            <h2
              id="bag-drawer-title"
              className="font-display text-2xl font-semibold text-[#081A42]"
            >
              {confirmedOrder
                ? confirmedOrder.fulfillmentType === 'delivery'
                  ? 'Delivery Order Sent'
                  : 'Pickup Ticket Sent'
                : `${activeBranch.shortName} Bag`}
            </h2>
            {!confirmedOrder && (
              <p className="text-xs text-[#5B687D] mt-0.5 tabular-nums">
                {summary.itemCount}{' '}
                {summary.itemCount === 1 ? 'item' : 'items'} ·{' '}
                {fulfillmentType === 'delivery'
                  ? 'Home Delivery (Free ₹799+)'
                  : 'Counter Pickup'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order bag"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5B687D] hover:text-[#081A42] hover:bg-[#F1F5FB] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {confirmedOrder ? (
            <div data-testid="order-confirmation-ticket" className="space-y-6">
              <div className="p-5 rounded-2xl bg-[#F1F5FB] border border-[#0D2B6B]/15">
                <div className="flex items-center gap-2.5 text-[#0D2B6B] mb-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-bold uppercase tracking-[0.08em]">
                    Received by {activeBranch.shortName} ·{' '}
                    {confirmedOrder.fulfillmentType === 'delivery'
                      ? 'Home Delivery'
                      : 'Counter Pickup'}
                  </span>
                </div>
                <p
                  data-testid="confirmed-order-code"
                  className="font-display text-2xl font-bold text-[#081A42] tabular-nums"
                >
                  {confirmedOrder.orderCode}
                </p>
                <p className="text-sm text-[#334155] mt-1">
                  Reserved for{' '}
                  <strong className="font-semibold text-[#081A42]">
                    {confirmedOrder.customerName}
                  </strong>{' '}
                  · {confirmedOrder.pickupSlot}
                </p>
              </div>

              {confirmedOrder.fulfillmentType === 'delivery' &&
              confirmedOrder.deliveryAddress ? (
                <div className="space-y-2 pb-5 border-b border-[#0D2B6B]/10">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D]">
                    Delivery Address · Dispatched from {activeBranch.shortName}
                  </p>
                  <p className="text-sm font-medium text-[#081A42] flex items-start gap-2">
                    <MapPin
                      className="w-4 h-4 text-[#0D2B6B] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      {confirmedOrder.deliveryAddress}
                      {confirmedOrder.deliveryLandmark
                        ? ` (${confirmedOrder.deliveryLandmark})`
                        : ''}
                    </span>
                  </p>
                </div>
              ) : (
                <div className="space-y-2 pb-5 border-b border-[#0D2B6B]/10">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D]">
                    Pickup Branch
                  </p>
                  <p className="font-display text-lg font-semibold text-[#081A42]">
                    {activeBranch.fullName}
                  </p>
                  <p className="text-sm text-[#334155] flex items-start gap-2">
                    <MapPin
                      className="w-4 h-4 text-[#0D2B6B] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{activeBranch.fullAddress}</span>
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D] mb-3">
                  Order Receipt
                </p>
                <ul className="divide-y divide-[#0D2B6B]/10 border-y border-[#0D2B6B]/10 text-sm">
                  {confirmedOrder.items.map((entry) => (
                    <li
                      key={entry.key}
                      className="py-3 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-[#081A42]">
                          {entry.quantity} × {entry.name}
                        </p>
                        <p className="text-xs text-[#5B687D]">
                          {entry.size === 'large' ? 'Large Bowl' : 'Regular'}
                          {entry.selectedChoice ? ` · ${entry.selectedChoice}` : ''}
                          {entry.addOnNames.length > 0
                            ? ` · ${entry.addOnNames.join(', ')}`
                            : ''}
                        </p>
                      </div>
                      <span className="font-semibold text-[#081A42] tabular-nums shrink-0">
                        {formatInr(entry.unitPrice * entry.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <dl className="space-y-1.5 pt-4 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-[#334155]">
                    <dt>Subtotal</dt>
                    <dd className="font-medium">
                      {formatInr(confirmedOrder.subtotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-[#334155]">
                    <dt>GST (5%)</dt>
                    <dd className="font-medium">
                      {formatInr(confirmedOrder.gst)}
                    </dd>
                  </div>
                  {confirmedOrder.fulfillmentType === 'delivery' && (
                    <div className="flex items-center justify-between text-[#334155]">
                      <dt>Home Delivery</dt>
                      <dd
                        className={`font-semibold ${
                          confirmedOrder.deliveryFee === 0
                            ? 'text-[#15803D]'
                            : ''
                        }`}
                      >
                        {confirmedOrder.deliveryFee === 0
                          ? 'FREE'
                          : formatInr(confirmedOrder.deliveryFee)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2.5 border-t border-[#0D2B6B]/10 text-base font-bold text-[#081A42]">
                    <dt>
                      {confirmedOrder.fulfillmentType === 'delivery'
                        ? 'Total Payable on Delivery'
                        : 'Total Payable at Counter'}
                    </dt>
                    <dd>{formatInr(confirmedOrder.total)}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-3 pt-2">
                <a
                  href={activeBranch.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] transition-colors"
                >
                  <span>View {activeBranch.shortName} on Maps</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={onResetOrder}
                  className="inline-flex items-center justify-center px-5 py-3 min-h-[44px] rounded-xl border border-[#0D2B6B]/20 text-sm font-semibold text-[#081A42] hover:bg-[#F1F5FB] transition-colors cursor-pointer"
                >
                  Start New Order
                </button>
              </div>
            </div>
          ) : bagItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-12 h-12 rounded-2xl bg-[#F1F5FB] text-[#0D2B6B] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="font-display text-xl font-semibold text-[#081A42] mb-2">
                Your order bag is empty
              </p>
              <p className="text-sm text-[#5B687D] max-w-xs mb-6">
                Add desserts from {activeBranch.shortName} for quick counter
                pickup or home delivery (free over{' '}
                {formatInr(FREE_DELIVERY_THRESHOLD)}).
              </p>
              <a
                href={emptyCtaHref}
                onClick={onClose}
                className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] transition-colors"
              >
                {emptyCtaLabel}
              </a>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Fulfillment Option Selector: Counter Pickup vs Home Delivery */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D]">
                  Order Type
                </p>
                <div
                  role="radiogroup"
                  aria-label="Choose fulfillment option"
                  className="grid grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={fulfillmentType === 'pickup'}
                    data-testid="fulfillment-pickup-btn"
                    onClick={() => onChangeFulfillmentType('pickup')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      fulfillmentType === 'pickup'
                        ? 'border-[#0D2B6B] bg-[#F1F5FB]'
                        : 'border-[#0D2B6B]/15 bg-white hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#081A42]">
                      <Store className="w-4 h-4 text-[#0D2B6B]" aria-hidden="true" />
                      <span>Pickup</span>
                    </div>
                    <p className="text-[11px] text-[#5B687D] mt-1">
                      Counter · 10–15 mins
                    </p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={fulfillmentType === 'delivery'}
                    data-testid="fulfillment-delivery-btn"
                    onClick={() => onChangeFulfillmentType('delivery')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      fulfillmentType === 'delivery'
                        ? 'border-[#0D2B6B] bg-[#F1F5FB]'
                        : 'border-[#0D2B6B]/15 bg-white hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#081A42]">
                      <Truck className="w-4 h-4 text-[#0D2B6B]" aria-hidden="true" />
                      <span>Home Delivery</span>
                    </div>
                    <p className="text-[11px] text-[#15803D] font-semibold mt-1">
                      Free over {formatInr(FREE_DELIVERY_THRESHOLD)}
                    </p>
                  </button>
                </div>

                {/* Live Free Delivery Threshold Indicator */}
                {fulfillmentType === 'delivery' && (
                  <div
                    data-testid="free-delivery-banner"
                    className={`p-3 rounded-xl border text-xs ${
                      summary.isFreeDelivery
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                        : 'bg-[#F7F9FC] border-[#0D2B6B]/12 text-[#334155]'
                    }`}
                  >
                    {summary.isFreeDelivery ? (
                      <p className="font-semibold">
                        You unlocked FREE Home Delivery on this order!
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        <p>
                          Add{' '}
                          <strong className="font-bold text-[#081A42] tabular-nums">
                            {formatInr(summary.freeDeliveryRemaining)}
                          </strong>{' '}
                          more for <strong className="font-bold">FREE</strong>{' '}
                          home delivery ({formatInr(STANDARD_DELIVERY_FEE)} fee
                          under {formatInr(FREE_DELIVERY_THRESHOLD)}).
                        </p>
                        <div className="h-1.5 w-full bg-[#DCE6F5] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0D2B6B] rounded-full transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Active Branch Context Banner */}
              <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#0D2B6B]/10">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#123A8C]">
                  {fulfillmentType === 'delivery'
                    ? `Dispatched from ${activeBranch.shortName}`
                    : `Pickup Counter · ${activeBranch.shortName}`}
                </p>
                <p className="text-xs text-[#334155] mt-1">
                  {fulfillmentType === 'delivery'
                    ? `Serving ${activeBranch.servingAreas}`
                    : `${activeBranch.addressLine1}, ${activeBranch.addressLine2}`}
                </p>
              </div>

              {/* Itemized List */}
              <ul
                data-testid="bag-items-list"
                className="divide-y divide-[#0D2B6B]/10 border-y border-[#0D2B6B]/10"
              >
                {bagItems.map((entry) => (
                  <li key={entry.key} className="py-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-base font-semibold text-[#081A42]">
                          {entry.name}
                        </p>
                        <p className="text-xs text-[#5B687D] mt-0.5">
                          {entry.size === 'large' ? 'Large Bowl' : 'Regular'}
                          {entry.selectedChoice ? ` · ${entry.selectedChoice}` : ''}
                          {entry.addOnNames.length > 0
                            ? ` · ${entry.addOnNames.join(', ')}`
                            : ''}
                        </p>
                        {entry.notes && (
                          <p className="text-xs text-[#123A8C] mt-1">
                            Note: {entry.notes}
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-bold text-[#081A42] tabular-nums whitespace-nowrap">
                        {formatInr(entry.unitPrice * entry.quantity)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#0D2B6B]/18 rounded-lg">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(entry.key, -1)}
                          aria-label={`Decrease quantity of ${entry.name}`}
                          className="w-8 h-8 flex items-center justify-center text-[#081A42] hover:bg-[#F1F5FB] rounded-l-lg cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-[#081A42] tabular-nums">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(entry.key, 1)}
                          aria-label={`Increase quantity of ${entry.name}`}
                          className="w-8 h-8 flex items-center justify-center text-[#081A42] hover:bg-[#F1F5FB] rounded-r-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(entry.key)}
                        aria-label={`Remove ${entry.name} from bag`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#5B687D] hover:text-[#B91C1C] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Totals Breakdown */}
              <dl className="space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-[#334155]">
                  <dt>Subtotal</dt>
                  <dd className="font-medium">{formatInr(summary.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-[#334155]">
                  <dt>GST (5%)</dt>
                  <dd className="font-medium">{formatInr(summary.gst)}</dd>
                </div>
                {fulfillmentType === 'delivery' && (
                  <div className="flex justify-between text-[#334155]">
                    <dt>Home Delivery</dt>
                    <dd
                      data-testid="bag-delivery-fee"
                      className={`font-semibold ${
                        summary.isFreeDelivery ? 'text-[#15803D]' : ''
                      }`}
                    >
                      {summary.isFreeDelivery
                        ? 'FREE'
                        : formatInr(summary.deliveryFee)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-[#081A42] pt-2 border-t border-[#0D2B6B]/10">
                  <dt>
                    {fulfillmentType === 'delivery'
                      ? 'Total Payable on Delivery'
                      : 'Total Payable at Counter'}
                  </dt>
                  <dd data-testid="bag-total-amount">
                    {formatInr(summary.total)}
                  </dd>
                </div>
              </dl>

              {/* Checkout Form */}
              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4 pt-4 border-t border-[#0D2B6B]/10"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D]">
                  {fulfillmentType === 'delivery'
                    ? 'Home Delivery Details · Pay via UPI or Cash on Delivery'
                    : 'Counter Pickup Details · Pay via UPI or Cash'}
                </p>

                {submitError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
                  >
                    {submitError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="pickup-customer-name"
                    className="block text-xs font-semibold text-[#081A42] mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="pickup-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (formErrors.customerName) {
                        setFormErrors((prev) => ({
                          ...prev,
                          customerName: undefined,
                        }));
                      }
                    }}
                    placeholder="e.g. Husain Merchant"
                    aria-invalid={Boolean(formErrors.customerName)}
                    className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                  />
                  {formErrors.customerName && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-[#B91C1C] mt-1"
                    >
                      {formErrors.customerName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pickup-customer-phone"
                    className="block text-xs font-semibold text-[#081A42] mb-1"
                  >
                    Mobile Number (India)
                  </label>
                  <input
                    id="pickup-customer-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (formErrors.phone) {
                        setFormErrors((prev) => ({
                          ...prev,
                          phone: undefined,
                        }));
                      }
                    }}
                    placeholder="e.g. 9820144556"
                    aria-invalid={Boolean(formErrors.phone)}
                    className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                  />
                  {formErrors.phone && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-[#B91C1C] mt-1"
                    >
                      {formErrors.phone}
                    </p>
                  )}
                </div>

                {fulfillmentType === 'delivery' && (
                  <>
                    <div>
                      <label
                        htmlFor="delivery-address-input"
                        className="block text-xs font-semibold text-[#081A42] mb-1"
                      >
                        Delivery Address (Flat, Building, Street)
                      </label>
                      <textarea
                        id="delivery-address-input"
                        rows={2}
                        maxLength={240}
                        value={deliveryAddress}
                        onChange={(e) => {
                          setDeliveryAddress(e.target.value);
                          if (formErrors.deliveryAddress) {
                            setFormErrors((prev) => ({
                              ...prev,
                              deliveryAddress: undefined,
                            }));
                          }
                        }}
                        placeholder="e.g. Flat 402, Noor Residency, Clare Road, Nagpada"
                        aria-invalid={Boolean(formErrors.deliveryAddress)}
                        className="w-full p-3 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                      />
                      {formErrors.deliveryAddress && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-[#B91C1C] mt-1"
                        >
                          {formErrors.deliveryAddress}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="delivery-landmark-input"
                        className="block text-xs font-semibold text-[#081A42] mb-1"
                      >
                        Landmark / Gate Note (Optional)
                      </label>
                      <input
                        id="delivery-landmark-input"
                        type="text"
                        maxLength={100}
                        value={deliveryLandmark}
                        onChange={(e) => setDeliveryLandmark(e.target.value)}
                        placeholder="e.g. Opp. Taj Manjil / Call on arrival"
                        className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="pickup-time-slot"
                    className="block text-xs font-semibold text-[#081A42] mb-1"
                  >
                    {fulfillmentType === 'delivery'
                      ? 'Preferred Delivery Window'
                      : 'Pickup Window'}
                  </label>
                  <select
                    id="pickup-time-slot"
                    value={pickupSlot}
                    onChange={(e) => setPickupSlot(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                  >
                    {activeSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[46px] rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] disabled:opacity-65 active:scale-[0.99] transition-all cursor-pointer tabular-nums"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2
                        className="w-4 h-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Sending to Counter...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {fulfillmentType === 'delivery'
                          ? 'Confirm Delivery Order'
                          : 'Confirm Pickup Order'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatInr(summary.total)}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
