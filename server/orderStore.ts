import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DELIVERY_TIME_SLOTS,
  MENU_ADDONS,
  PICKUP_TIME_SLOTS,
  getBranchById,
  getMenuForBranch,
  type AdminScope,
  type BowlSize,
  type BranchId,
  type FulfillmentType,
  type OrderStatus,
} from '../src/data/baelabanData.ts';
import {
  buildBagItemKey,
  calculateBagSummary,
  calculateLineItemUnitPrice,
  isItemOrderableOnline,
  normalizeIndianPhone,
  validateCheckoutForm,
  type BagItem,
  type OrderRecord,
} from '../src/utils/orderLogic.ts';
import {
  getEnvConfiguredPassword,
  hashPasswordWithScrypt,
  type AdminCredentialsMap,
} from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ORDERS_FILE = path.resolve(DATA_DIR, 'orders.json');
const CREDENTIALS_FILE = path.resolve(DATA_DIR, 'admin-auth.json');

const VALID_STATUSES: readonly OrderStatus[] = [
  'new',
  'preparing',
  'ready',
  'completed',
  'cancelled',
];

let writeQueue: Promise<void> = Promise.resolve();

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function atomicWriteJson(filePath: string, data: unknown): Promise<void> {
  await ensureDataDir();
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe storage path');
  }
  const tempPath = `${resolved}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tempPath, resolved);
}

async function readJsonSafe<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return fallback;
    throw err;
  }
}

export async function loadOrders(): Promise<OrderRecord[]> {
  const rawOrders = await readJsonSafe<OrderRecord[]>(ORDERS_FILE, []);
  if (!Array.isArray(rawOrders)) return [];
  return rawOrders.map((order) => ({
    ...order,
    fulfillmentType:
      order.fulfillmentType === 'delivery' ? 'delivery' : 'pickup',
    deliveryFee:
      typeof order.deliveryFee === 'number' ? order.deliveryFee : 0,
  }));
}

export async function loadAdminCredentials(): Promise<AdminCredentialsMap> {
  const creds = await readJsonSafe<AdminCredentialsMap>(CREDENTIALS_FILE, {});
  return creds && typeof creds === 'object' ? creds : {};
}

export async function getAuthStatusForScope(scope: AdminScope): Promise<{
  scope: AdminScope;
  envConfigured: boolean;
  claimed: boolean;
  canSetup: boolean;
}> {
  const envConfigured = getEnvConfiguredPassword(scope) !== null;
  const creds = await loadAdminCredentials();
  const claimed = Boolean(creds[scope]);
  return {
    scope,
    envConfigured,
    claimed,
    canSetup: !envConfigured && !claimed,
  };
}

export async function claimAdminPasswordForScope(
  scope: AdminScope,
  password: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (typeof password !== 'string' || password.trim().length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Passcode must be at least 6 characters long.',
    };
  }
  if (password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Passcode must be 128 characters or fewer.',
    };
  }

  return enqueueWrite(async () => {
    if (getEnvConfiguredPassword(scope) !== null) {
      return {
        ok: false,
        status: 409,
        error: 'This counter passcode is managed via server configuration.',
      };
    }
    const creds = await loadAdminCredentials();
    if (creds[scope]) {
      return {
        ok: false,
        status: 409,
        error: 'Admin passcode is already claimed. Sign in with your passcode.',
      };
    }

    const { salt, hash } = hashPasswordWithScrypt(password);
    creds[scope] = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };
    await atomicWriteJson(CREDENTIALS_FILE, creds);
    return { ok: true };
  });
}

export interface CreateOrderItemPayload {
  menuItemId: string;
  size?: BowlSize;
  selectedChoice?: string;
  addOnIds?: string[];
  quantity: number;
  notes?: string;
}

export interface CreateOrderPayload {
  branchId: BranchId;
  fulfillmentType?: FulfillmentType;
  customerName: string;
  phone: string;
  pickupSlot: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  items: CreateOrderItemPayload[];
}

export async function createValidatedOrder(
  payload: unknown
): Promise<
  { ok: true; order: OrderRecord } | { ok: false; status: number; error: string }
> {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, status: 400, error: 'Invalid order payload.' };
  }

  const input = payload as Partial<CreateOrderPayload>;
  if (input.branchId !== 'clareroad' && input.branchId !== 'jogeshwari') {
    return { ok: false, status: 400, error: 'Choose a valid Mumbai branch.' };
  }

  const branchId = input.branchId;
  const branch = getBranchById(branchId);

  const fulfillmentType: FulfillmentType =
    input.fulfillmentType === 'delivery' ? 'delivery' : 'pickup';
  const customerName =
    typeof input.customerName === 'string' ? input.customerName.trim() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const pickupSlot =
    typeof input.pickupSlot === 'string' ? input.pickupSlot.trim() : '';
  const deliveryAddress =
    typeof input.deliveryAddress === 'string'
      ? input.deliveryAddress.trim().slice(0, 240)
      : undefined;
  const deliveryLandmark =
    typeof input.deliveryLandmark === 'string'
      ? input.deliveryLandmark.trim().slice(0, 100) || undefined
      : undefined;

  const formCheck = validateCheckoutForm({
    fulfillmentType,
    customerName,
    phone,
    pickupSlot,
    deliveryAddress,
    deliveryLandmark,
  });
  if (!formCheck.valid) {
    const firstError =
      Object.values(formCheck.errors)[0] ?? 'Check your order details.';
    return { ok: false, status: 400, error: firstError };
  }

  const allowedSlots =
    fulfillmentType === 'delivery' ? DELIVERY_TIME_SLOTS : PICKUP_TIME_SLOTS;
  if (!allowedSlots.includes(pickupSlot)) {
    return {
      ok: false,
      status: 400,
      error:
        fulfillmentType === 'delivery'
          ? 'Select a valid delivery window.'
          : 'Select a valid pickup window.',
    };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, status: 400, error: 'Your order bag is empty.' };
  }
  if (input.items.length > 30) {
    return {
      ok: false,
      status: 400,
      error: 'Too many separate lines in one order.',
    };
  }

  const branchMenu = getMenuForBranch(branchId);
  const menuById = new Map(branchMenu.map((item) => [item.id, item]));
  const addOnById = new Map(MENU_ADDONS.map((addon) => [addon.id, addon]));

  const sanitizedItems: BagItem[] = [];

  for (const rawItem of input.items) {
    if (!rawItem || typeof rawItem !== 'object') {
      return { ok: false, status: 400, error: 'Invalid menu item entry.' };
    }
    const menuItem =
      typeof rawItem.menuItemId === 'string'
        ? menuById.get(rawItem.menuItemId)
        : undefined;
    if (!menuItem) {
      return {
        ok: false,
        status: 400,
        error: 'One or more selected desserts are not available at this branch.',
      };
    }
    if (!isItemOrderableOnline(menuItem)) {
      return {
        ok: false,
        status: 400,
        error: `${menuItem.name} is priced directly at the counter.`,
      };
    }

    const quantity = Number(rawItem.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return {
        ok: false,
        status: 400,
        error: `Quantity for ${menuItem.name} must be between 1 and 20.`,
      };
    }

    const requestedSize: BowlSize =
      rawItem.size === 'large' && menuItem.largePrice !== null
        ? 'large'
        : 'regular';

    const requestedAddOnIds = Array.isArray(rawItem.addOnIds)
      ? Array.from(
          new Set(
            rawItem.addOnIds.filter(
              (id): id is string => typeof id === 'string' && addOnById.has(id)
            )
          )
        )
      : [];

    const addOnNames = requestedAddOnIds
      .map((id) => addOnById.get(id)?.name)
      .filter((name): name is string => Boolean(name));

    let selectedChoice: string | undefined;
    if (menuItem.choices && menuItem.choices.length > 0) {
      selectedChoice =
        typeof rawItem.selectedChoice === 'string' &&
        menuItem.choices.includes(rawItem.selectedChoice)
          ? rawItem.selectedChoice
          : menuItem.choices[0];
    }

    const notes =
      typeof rawItem.notes === 'string'
        ? rawItem.notes.trim().slice(0, 120) || undefined
        : undefined;

    const unitPrice = calculateLineItemUnitPrice(
      menuItem,
      requestedSize,
      requestedAddOnIds,
      MENU_ADDONS
    );

    const key = buildBagItemKey(
      menuItem.id,
      requestedSize,
      requestedAddOnIds,
      notes,
      selectedChoice
    );

    sanitizedItems.push({
      key,
      menuItemId: menuItem.id,
      name: menuItem.name,
      size: requestedSize,
      selectedChoice,
      addOnIds: requestedAddOnIds,
      addOnNames,
      unitPrice,
      quantity,
      notes,
    });
  }

  const summary = calculateBagSummary(sanitizedItems, fulfillmentType);
  const nowIso = new Date().toISOString();

  return enqueueWrite(async () => {
    const existingOrders = await loadOrders();
    const existingCodes = new Set(existingOrders.map((o) => o.orderCode));
    const prefix = branchId === 'jogeshwari' ? 'JGW' : 'CLR';

    let orderCode = '';
    for (let attempt = 0; attempt < 15; attempt++) {
      const rand = crypto.randomInt(1000, 9999);
      const candidate = `BL-${prefix}-${rand}`;
      if (!existingCodes.has(candidate)) {
        orderCode = candidate;
        break;
      }
    }
    if (!orderCode) {
      orderCode = `BL-${prefix}-${Date.now().toString().slice(-4)}`;
    }

    const order: OrderRecord = {
      id: crypto.randomUUID(),
      orderCode,
      branchId,
      branchName: branch.shortName,
      fulfillmentType,
      customerName: customerName.slice(0, 80),
      phone: normalizeIndianPhone(phone),
      pickupSlot,
      deliveryAddress:
        fulfillmentType === 'delivery' ? deliveryAddress : undefined,
      deliveryLandmark:
        fulfillmentType === 'delivery' ? deliveryLandmark : undefined,
      items: sanitizedItems,
      subtotal: summary.subtotal,
      gst: summary.gst,
      deliveryFee: summary.deliveryFee,
      total: summary.total,
      status: 'new',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextOrders = [order, ...existingOrders].slice(0, 1000);
    await atomicWriteJson(ORDERS_FILE, nextOrders);
    return { ok: true, order };
  });
}

export async function listOrdersForAdmin(
  scope: AdminScope,
  branchFilter?: string
): Promise<OrderRecord[]> {
  const orders = await loadOrders();
  if (scope !== 'global') {
    return orders.filter((order) => order.branchId === scope);
  }
  if (branchFilter === 'clareroad' || branchFilter === 'jogeshwari') {
    return orders.filter((order) => order.branchId === branchFilter);
  }
  return orders;
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: unknown,
  scope: AdminScope
): Promise<
  { ok: true; order: OrderRecord } | { ok: false; status: number; error: string }
> {
  if (
    typeof nextStatus !== 'string' ||
    !VALID_STATUSES.includes(nextStatus as OrderStatus)
  ) {
    return { ok: false, status: 400, error: 'Invalid order status.' };
  }

  return enqueueWrite(async () => {
    const orders = await loadOrders();
    const index = orders.findIndex((o) => o.id === orderId);
    if (index === -1) {
      return { ok: false, status: 404, error: 'Order ticket not found.' };
    }

    const targetOrder = orders[index];
    if (scope !== 'global' && targetOrder.branchId !== scope) {
      return {
        ok: false,
        status: 403,
        error: 'You do not have permission to update orders for another branch.',
      };
    }

    const updatedOrder: OrderRecord = {
      ...targetOrder,
      status: nextStatus as OrderStatus,
      updatedAt: new Date().toISOString(),
    };
    orders[index] = updatedOrder;
    await atomicWriteJson(ORDERS_FILE, orders);
    return { ok: true, order: updatedOrder };
  });
}
