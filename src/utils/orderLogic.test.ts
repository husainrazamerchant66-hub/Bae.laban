import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BRANCHES,
  CLAREROAD_MENU_ITEMS,
  FREE_DELIVERY_THRESHOLD,
  JOGESHWARI_MENU_ITEMS,
  MENU_ADDONS,
  STANDARD_DELIVERY_FEE,
  getCategoriesForBranch,
} from '../data/baelabanData.ts';
import {
  buildBagItemKey,
  calculateBagSummary,
  calculateLineItemUnitPrice,
  filterMenuItems,
  formatInr,
  getBranchOpenStatus,
  isItemOrderableOnline,
  updateBagQuantity,
  upsertBagItem,
  validateCheckoutForm,
} from './orderLogic.ts';

test('Clare Road and Jogeshwari share the exact same full menu catalog and extracted PDF photos', () => {
  assert.equal(CLAREROAD_MENU_ITEMS.length, 89);
  assert.equal(JOGESHWARI_MENU_ITEMS.length, CLAREROAD_MENU_ITEMS.length);
  assert.deepEqual(
    getCategoriesForBranch('clareroad'),
    getCategoriesForBranch('jogeshwari')
  );

  for (let i = 0; i < CLAREROAD_MENU_ITEMS.length; i++) {
    const clr = CLAREROAD_MENU_ITEMS[i];
    const jgw = JOGESHWARI_MENU_ITEMS[i];
    assert.equal(clr.name, jgw.name);
    assert.equal(clr.category, jgw.category);
    assert.equal(clr.regularPrice, jgw.regularPrice);
    assert.equal(clr.image, jgw.image);
    assert.ok(clr.image.startsWith('/assets/menu/'));

    const diskPath = path.resolve(process.cwd(), 'public', clr.image.slice(1));
    assert.equal(
      fs.existsSync(diskPath),
      true,
      `Missing extracted menu photo: ${diskPath}`
    );
  }

  const fazea = JOGESHWARI_MENU_ITEMS.find(
    (item) => item.id === 'jgw-fazea-chocolate'
  )!;
  assert.equal(fazea.regularPrice, 450);
  assert.equal(isItemOrderableOnline(fazea), true);

  const hazelnutBar = JOGESHWARI_MENU_ITEMS.find(
    (item) => item.id === 'jgw-hazelnut-bar'
  )!;
  assert.equal(hazelnutBar.regularPrice, null);
  assert.equal(isItemOrderableOnline(hazelnutBar), false);
});

test('filterMenuItems filters unified menu by category and search query accurately', () => {
  const koshariOnly = filterMenuItems(JOGESHWARI_MENU_ITEMS, 'Koshari', '');
  assert.equal(koshariOnly.length, 13);
  assert.ok(koshariOnly.every((item) => item.category === 'Koshari'));

  const alphonsoSearch = filterMenuItems(JOGESHWARI_MENU_ITEMS, 'All', 'alphonso');
  assert.equal(alphonsoSearch.length, 1);
  assert.equal(alphonsoSearch[0].id, 'jgw-mango-bae-koshari');

  const noMatches = filterMenuItems(
    JOGESHWARI_MENU_ITEMS,
    'Dessert Bars',
    'pistachio'
  );
  assert.equal(noMatches.length, 0);
});

test('calculateLineItemUnitPrice sums item price and selected add-ons', () => {
  const qashtutha = JOGESHWARI_MENU_ITEMS.find(
    (item) => item.id === 'jgw-qashtutha-pistachio'
  )!;
  assert.equal(
    calculateLineItemUnitPrice(qashtutha, 'regular', [], MENU_ADDONS),
    420
  );

  const withExtras = calculateLineItemUnitPrice(
    qashtutha,
    'regular',
    ['extra-pistachio', 'extra-kunafa'],
    MENU_ADDONS
  );
  assert.equal(withExtras, 420 + 80 + 50);
});

test('calculateBagSummary applies pickup (0 fee), delivery fee under ₹799, and FREE delivery at ₹799+', () => {
  const key = buildBagItemKey(
    'jgw-fazea-chocolate',
    'regular',
    [],
    undefined,
    undefined
  );
  let bag = upsertBagItem([], {
    key,
    menuItemId: 'jgw-fazea-chocolate',
    name: 'Fazea Chocolate',
    size: 'regular',
    addOnIds: [],
    addOnNames: [],
    unitPrice: 450,
    quantity: 1,
  });

  // Counter pickup -> no delivery fee
  const pickupSummary = calculateBagSummary(bag, 'pickup');
  assert.equal(pickupSummary.subtotal, 450);
  assert.equal(pickupSummary.gst, 23);
  assert.equal(pickupSummary.deliveryFee, 0);
  assert.equal(pickupSummary.total, 473);

  // Home delivery below ₹799 -> charges standard delivery fee
  const underThresholdDelivery = calculateBagSummary(bag, 'delivery');
  assert.equal(underThresholdDelivery.isFreeDelivery, false);
  assert.equal(
    underThresholdDelivery.freeDeliveryRemaining,
    FREE_DELIVERY_THRESHOLD - 450
  );
  assert.equal(underThresholdDelivery.deliveryFee, STANDARD_DELIVERY_FEE);
  assert.equal(
    underThresholdDelivery.total,
    450 + 23 + STANDARD_DELIVERY_FEE
  );

  // Add second item -> subtotal ₹900 >= ₹799 -> FREE home delivery
  bag = upsertBagItem(bag, {
    key,
    menuItemId: 'jgw-fazea-chocolate',
    name: 'Fazea Chocolate',
    size: 'regular',
    addOnIds: [],
    addOnNames: [],
    unitPrice: 450,
    quantity: 1,
  });

  const freeDeliverySummary = calculateBagSummary(bag, 'delivery');
  assert.equal(freeDeliverySummary.itemCount, 2);
  assert.equal(freeDeliverySummary.subtotal, 900);
  assert.equal(freeDeliverySummary.gst, 45);
  assert.equal(freeDeliverySummary.isFreeDelivery, true);
  assert.equal(freeDeliverySummary.freeDeliveryRemaining, 0);
  assert.equal(freeDeliverySummary.deliveryFee, 0);
  assert.equal(freeDeliverySummary.total, 945);
  assert.equal(formatInr(freeDeliverySummary.total), '₹945');

  bag = updateBagQuantity(bag, key, -2);
  assert.equal(bag.length, 0);
});

test('getBranchOpenStatus handles Mumbai IST overnight hours past midnight', () => {
  const jogeshwari = BRANCHES.find((b) => b.id === 'jogeshwari')!;
  const clareRoad = BRANCHES.find((b) => b.id === 'clareroad')!;

  const lateAfternoon = new Date(Date.UTC(2026, 11, 4, 11, 0, 0));
  assert.equal(getBranchOpenStatus(jogeshwari, lateAfternoon).isOpen, true);
  assert.equal(getBranchOpenStatus(clareRoad, lateAfternoon).isOpen, false);

  const lateNight = new Date(Date.UTC(2026, 11, 4, 20, 0, 0));
  assert.equal(getBranchOpenStatus(jogeshwari, lateNight).isOpen, true);
  assert.equal(getBranchOpenStatus(clareRoad, lateNight).isOpen, true);

  const earlyMorning = new Date(Date.UTC(2026, 11, 4, 22, 30, 0));
  assert.equal(getBranchOpenStatus(jogeshwari, earlyMorning).isOpen, false);
  assert.equal(getBranchOpenStatus(clareRoad, earlyMorning).isOpen, false);
});

test('validateCheckoutForm enforces required delivery address only for home delivery', () => {
  const invalidPickup = validateCheckoutForm({
    fulfillmentType: 'pickup',
    customerName: ' ',
    phone: '12345',
    pickupSlot: '',
  });
  assert.equal(invalidPickup.valid, false);
  assert.ok(invalidPickup.errors.customerName);
  assert.ok(invalidPickup.errors.phone);
  assert.ok(invalidPickup.errors.pickupSlot);
  assert.equal(invalidPickup.errors.deliveryAddress, undefined);

  const validPickup = validateCheckoutForm({
    fulfillmentType: 'pickup',
    customerName: 'Husain Merchant',
    phone: '+91 98201 44556',
    pickupSlot: 'Ready in 15 mins (Express)',
  });
  assert.equal(validPickup.valid, true);

  const missingAddressDelivery = validateCheckoutForm({
    fulfillmentType: 'delivery',
    customerName: 'Husain Merchant',
    phone: '9820144556',
    pickupSlot: 'ASAP (30–45 mins)',
    deliveryAddress: 'short',
  });
  assert.equal(missingAddressDelivery.valid, false);
  assert.ok(missingAddressDelivery.errors.deliveryAddress);

  const validDelivery = validateCheckoutForm({
    fulfillmentType: 'delivery',
    customerName: 'Husain Merchant',
    phone: '9820144556',
    pickupSlot: 'ASAP (30–45 mins)',
    deliveryAddress: 'Flat 402, Noor Residency, Clare Road, Mumbai 400008',
  });
  assert.equal(validDelivery.valid, true);
});
