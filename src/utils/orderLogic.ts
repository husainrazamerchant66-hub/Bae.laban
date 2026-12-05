import {
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  type BowlSize,
  type BranchId,
  type BranchInfo,
  type FulfillmentType,
  type MenuAddOn,
  type MenuItem,
  type OrderStatus,
} from '../data/baelabanData.ts';

export interface BagItem {
  key: string;
  menuItemId: string;
  name: string;
  size: BowlSize;
  selectedChoice?: string;
  addOnIds: string[];
  addOnNames: string[];
  unitPrice: number;
  quantity: number;
  notes?: string;
}

export interface BagSummary {
  itemCount: number;
  subtotal: number;
  gst: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  freeDeliveryRemaining: number;
  isFreeDelivery: boolean;
  total: number;
}

export interface BranchOpenStatus {
  isOpen: boolean;
  statusText: string;
  detailText: string;
}

export interface CheckoutFormInput {
  fulfillmentType: FulfillmentType;
  customerName: string;
  phone: string;
  pickupSlot: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  branchId: BranchId;
  branchName: string;
  fulfillmentType: FulfillmentType;
  customerName: string;
  phone: string;
  pickupSlot: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  items: BagItem[];
  subtotal: number;
  gst: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function isItemOrderableOnline(item: MenuItem): boolean {
  return typeof item.regularPrice === 'number' && item.regularPrice > 0;
}

export function filterMenuItems(
  items: MenuItem[],
  category: string,
  query: string
): MenuItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    const haystack =
      `${item.name} ${item.subtitle} ${item.description} ${item.layers} ${item.category} ${item.tag ?? ''}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function calculateLineItemUnitPrice(
  item: MenuItem,
  size: BowlSize,
  addOnIds: string[],
  allAddOns: MenuAddOn[]
): number {
  const regular = item.regularPrice ?? 0;
  const basePrice =
    size === 'large' && item.largePrice !== null ? item.largePrice : regular;
  const addOnMap = new Map(allAddOns.map((addon) => [addon.id, addon.price]));
  const extrasTotal = addOnIds.reduce(
    (sum, id) => sum + (addOnMap.get(id) ?? 0),
    0
  );
  return basePrice + extrasTotal;
}

export function buildBagItemKey(
  menuItemId: string,
  size: BowlSize,
  addOnIds: string[],
  notes?: string,
  selectedChoice?: string
): string {
  const sortedAddOns = [...addOnIds].sort().join(',');
  const cleanNotes = (notes ?? '').trim().toLowerCase();
  const cleanChoice = (selectedChoice ?? '').trim().toLowerCase();
  return `${menuItemId}__${size}__${cleanChoice}__${sortedAddOns}__${cleanNotes}`;
}

export function upsertBagItem(bag: BagItem[], nextItem: BagItem): BagItem[] {
  const existingIndex = bag.findIndex((entry) => entry.key === nextItem.key);
  if (existingIndex === -1) {
    return [...bag, nextItem];
  }
  return bag.map((entry, idx) =>
    idx === existingIndex
      ? { ...entry, quantity: entry.quantity + nextItem.quantity }
      : entry
  );
}

export function updateBagQuantity(
  bag: BagItem[],
  key: string,
  delta: number
): BagItem[] {
  return bag
    .map((entry) =>
      entry.key === key ? { ...entry, quantity: entry.quantity + delta } : entry
    )
    .filter((entry) => entry.quantity > 0);
}

export function calculateBagSummary(
  bag: BagItem[],
  fulfillmentType: FulfillmentType = 'pickup'
): BagSummary {
  const itemCount = bag.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = bag.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const gst = Math.round(subtotal * 0.05);
  const isFreeDelivery = subtotal >= FREE_DELIVERY_THRESHOLD;
  const freeDeliveryRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const deliveryFee =
    fulfillmentType === 'delivery' && subtotal > 0 && !isFreeDelivery
      ? STANDARD_DELIVERY_FEE
      : 0;

  return {
    itemCount,
    subtotal,
    gst,
    deliveryFee,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
    freeDeliveryRemaining,
    isFreeDelivery,
    total: subtotal + gst + deliveryFee,
  };
}

/**
 * Computes whether a branch is open at the given instant in Mumbai IST (UTC+5:30).
 * Supports overnight late-night hours (e.g. 16:00 to 03:00 next day).
 */
export function getBranchOpenStatus(
  branch: BranchInfo,
  now: Date = new Date()
): BranchOpenStatus {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const istMinutes = (utcMinutes + 330) % (24 * 60);

  const openMinutes = branch.openHourIst * 60 + branch.openMinuteIst;
  const closeMinutes = branch.closeHourIst * 60 + branch.closeMinuteIst;

  const isOvernight = closeMinutes <= openMinutes;
  const isOpen = isOvernight
    ? istMinutes >= openMinutes || istMinutes < closeMinutes
    : istMinutes >= openMinutes && istMinutes < closeMinutes;

  const formatClock = (h: number, m: number) => {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    const minStr = m.toString().padStart(2, '0');
    return `${hour12}:${minStr} ${suffix}`;
  };

  if (isOpen) {
    return {
      isOpen: true,
      statusText: 'Open Now',
      detailText: `Serving until ${formatClock(branch.closeHourIst, branch.closeMinuteIst)} IST`,
    };
  }

  return {
    isOpen: false,
    statusText: `Opens at ${formatClock(branch.openHourIst, branch.openMinuteIst)}`,
    detailText: `Nightly until ${formatClock(branch.closeHourIst, branch.closeMinuteIst)} IST`,
  };
}

export function normalizeIndianPhone(rawPhone: string): string {
  const digitsOnly = rawPhone.replace(/\D/g, '');
  return digitsOnly.length === 12 && digitsOnly.startsWith('91')
    ? digitsOnly.slice(2)
    : digitsOnly;
}

export function validateCheckoutForm(
  input: CheckoutFormInput
): CheckoutValidationResult {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};
  const trimmedName = input.customerName.trim();
  const normalizedPhone = normalizeIndianPhone(input.phone);

  if (trimmedName.length < 2) {
    errors.customerName =
      input.fulfillmentType === 'delivery'
        ? 'Please enter the recipient name for delivery.'
        : 'Please enter your name for the pickup counter.';
  }

  if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }

  if (!input.pickupSlot.trim()) {
    errors.pickupSlot =
      input.fulfillmentType === 'delivery'
        ? 'Choose a preferred delivery window.'
        : 'Choose a preferred pickup window.';
  }

  if (input.fulfillmentType === 'delivery') {
    const address = (input.deliveryAddress ?? '').trim();
    if (address.length < 10) {
      errors.deliveryAddress =
        'Enter your flat/building name and street address for home delivery.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generatePickupOrderCode(
  branchId: string,
  now: Date = new Date()
): string {
  const prefix = branchId === 'jogeshwari' ? 'JGW' : 'CLR';
  const suffix = String((now.getTime() % 9000) + 1000);
  return `BL-${prefix}-${suffix}`;
}

export function formatIstTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}
