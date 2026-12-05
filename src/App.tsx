import { useEffect, useMemo, useState } from 'react';
import { AdminConsole } from './components/AdminConsole';
import { BranchesSection } from './components/BranchesSection';
import { CraftSection } from './components/CraftSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { ItemCustomizerModal } from './components/ItemCustomizerModal';
import { LandingPage } from './components/LandingPage';
import { MenuSection } from './components/MenuSection';
import { Navbar } from './components/Navbar';
import { OrderBagDrawer } from './components/OrderBagDrawer';
import {
  MENU_ADDONS,
  getBranchById,
  type AdminScope,
  type BowlSize,
  type BranchId,
  type FulfillmentType,
  type MenuItem,
} from './data/baelabanData';
import {
  buildBagItemKey,
  calculateBagSummary,
  calculateLineItemUnitPrice,
  isItemOrderableOnline,
  updateBagQuantity,
  upsertBagItem,
  type BagItem,
  type OrderRecord,
} from './utils/orderLogic';
import { useAppRoute } from './utils/router';

export default function App() {
  const { route, pathname, navigate } = useAppRoute();

  // Separate bag & confirmed ticket per branch storefront
  const [bagsByBranch, setBagsByBranch] = useState<Record<BranchId, BagItem[]>>({
    clareroad: [],
    jogeshwari: [],
  });
  const [confirmedOrdersByBranch, setConfirmedOrdersByBranch] = useState<
    Record<BranchId, OrderRecord | null>
  >({
    clareroad: null,
    jogeshwari: null,
  });
  const [fulfillmentByBranch, setFulfillmentByBranch] = useState<
    Record<BranchId, FulfillmentType>
  >({
    clareroad: 'pickup',
    jogeshwari: 'pickup',
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  // Admin bearer token held strictly in JS memory (never localStorage/sessionStorage)
  const [adminAuth, setAdminAuth] = useState<{
    token: string;
    scope: AdminScope;
  } | null>(null);

  const activeBranchId: BranchId =
    route.view === 'branch' ? route.branchId : 'clareroad';
  const activeBranch = useMemo(
    () => getBranchById(activeBranchId),
    [activeBranchId]
  );

  // Reset branch-specific UI controls only when pathname actually changes
  useEffect(() => {
    setSelectedCategory('All');
    setSearchQuery('');
    setCustomizingItem(null);
    setIsBagOpen(false);
    setAddedFeedback(null);

    if (route.view === 'branch') {
      document.title = `${getBranchById(route.branchId).fullName}`;
    } else if (route.view === 'admin') {
      document.title = `BAE LABAN Admin — ${route.scope.toUpperCase()}`;
    } else {
      document.title = 'BAE LABAN Mumbai — Clare Road & Jogeshwari West';
    }
  }, [pathname]);

  const bagItems = bagsByBranch[activeBranchId];
  const activeFulfillment = fulfillmentByBranch[activeBranchId];
  const confirmedOrder = confirmedOrdersByBranch[activeBranchId];
  const bagSummary = useMemo(
    () => calculateBagSummary(bagItems, activeFulfillment),
    [bagItems, activeFulfillment]
  );

  const showAddedFeedback = (message: string) => {
    setAddedFeedback(message);
    window.setTimeout(() => {
      setAddedFeedback((current) => (current === message ? null : current));
    }, 2800);
  };

  const addItemToBag = (payload: {
    item: MenuItem;
    size: BowlSize;
    selectedChoice?: string;
    addOnIds: string[];
    quantity: number;
    notes?: string;
  }) => {
    if (!isItemOrderableOnline(payload.item)) return;

    const unitPrice = calculateLineItemUnitPrice(
      payload.item,
      payload.size,
      payload.addOnIds,
      MENU_ADDONS
    );
    const addOnNames = payload.addOnIds
      .map((id) => MENU_ADDONS.find((addon) => addon.id === id)?.name)
      .filter((name): name is string => Boolean(name));

    const effectiveSize: BowlSize =
      payload.item.largePrice !== null ? payload.size : 'regular';
    const choiceValue =
      payload.selectedChoice ?? payload.item.choices?.[0] ?? undefined;

    const key = buildBagItemKey(
      payload.item.id,
      effectiveSize,
      payload.addOnIds,
      payload.notes,
      choiceValue
    );

    const targetBranch = payload.item.branchId;
    setConfirmedOrdersByBranch((prev) => ({
      ...prev,
      [targetBranch]: null,
    }));
    setBagsByBranch((prev) => ({
      ...prev,
      [targetBranch]: upsertBagItem(prev[targetBranch], {
        key,
        menuItemId: payload.item.id,
        name: payload.item.name,
        size: effectiveSize,
        selectedChoice: choiceValue,
        addOnIds: payload.addOnIds,
        addOnNames,
        unitPrice,
        quantity: payload.quantity,
        notes: payload.notes?.trim() || undefined,
      }),
    }));

    const sizeSuffix =
      payload.item.largePrice !== null
        ? ` (${effectiveSize === 'large' ? 'Large' : 'Regular'})`
        : '';
    showAddedFeedback(
      `Added ${payload.item.name}${sizeSuffix} to ${getBranchById(targetBranch).shortName} bag`
    );
  };

  const handleQuickAdd = (item: MenuItem) => {
    addItemToBag({
      item,
      size: 'regular',
      selectedChoice: item.choices?.[0],
      addOnIds: [],
      quantity: 1,
    });
  };

  const handleUpdateQuantity = (key: string, delta: number) => {
    setBagsByBranch((prev) => ({
      ...prev,
      [activeBranchId]: updateBagQuantity(prev[activeBranchId], key, delta),
    }));
  };

  const handleRemoveItem = (key: string) => {
    setBagsByBranch((prev) => ({
      ...prev,
      [activeBranchId]: prev[activeBranchId].filter((item) => item.key !== key),
    }));
  };

  const handleOrderConfirmed = (order: OrderRecord) => {
    setConfirmedOrdersByBranch((prev) => ({
      ...prev,
      [activeBranchId]: order,
    }));
    setBagsByBranch((prev) => ({
      ...prev,
      [activeBranchId]: [],
    }));
  };

  const handleResetOrder = () => {
    setConfirmedOrdersByBranch((prev) => ({
      ...prev,
      [activeBranchId]: null,
    }));
    setIsBagOpen(false);
  };

  if (route.view === 'admin') {
    return (
      <AdminConsole
        scope={route.scope}
        authToken={adminAuth?.token ?? null}
        authScope={adminAuth?.scope ?? null}
        onAuthenticated={(token, scope) => setAdminAuth({ token, scope })}
        onSignOut={() => setAdminAuth(null)}
        onNavigate={navigate}
      />
    );
  }

  if (route.view === 'landing') {
    const landingBagBranchId: BranchId =
      bagsByBranch.jogeshwari.length > 0 && bagsByBranch.clareroad.length === 0
        ? 'jogeshwari'
        : 'clareroad';
    const landingBagBranch = getBranchById(landingBagBranchId);
    const landingBagItems = bagsByBranch[landingBagBranchId];
    const totalBagCount =
      calculateBagSummary(bagsByBranch.clareroad).itemCount +
      calculateBagSummary(bagsByBranch.jogeshwari).itemCount;

    return (
      <>
        <LandingPage
          bagItemCount={totalBagCount}
          onOpenBag={() => setIsBagOpen(true)}
          onNavigate={navigate}
        />
        <OrderBagDrawer
          isOpen={isBagOpen}
          activeBranch={landingBagBranch}
          bagItems={landingBagItems}
          fulfillmentType={fulfillmentByBranch[landingBagBranchId]}
          confirmedOrder={confirmedOrdersByBranch[landingBagBranchId]}
          emptyCtaHref="#branches-portal"
          emptyCtaLabel="Choose a Branch"
          onChangeFulfillmentType={(type) =>
            setFulfillmentByBranch((prev) => ({
              ...prev,
              [landingBagBranchId]: type,
            }))
          }
          onClose={() => setIsBagOpen(false)}
          onUpdateQuantity={(key, delta) =>
            setBagsByBranch((prev) => ({
              ...prev,
              [landingBagBranchId]: updateBagQuantity(
                prev[landingBagBranchId],
                key,
                delta
              ),
            }))
          }
          onRemoveItem={(key) =>
            setBagsByBranch((prev) => ({
              ...prev,
              [landingBagBranchId]: prev[landingBagBranchId].filter(
                (item) => item.key !== key
              ),
            }))
          }
          onOrderConfirmed={(order) => {
            setConfirmedOrdersByBranch((prev) => ({
              ...prev,
              [landingBagBranchId]: order,
            }));
            setBagsByBranch((prev) => ({
              ...prev,
              [landingBagBranchId]: [],
            }));
          }}
          onResetOrder={() => {
            setConfirmedOrdersByBranch((prev) => ({
              ...prev,
              [landingBagBranchId]: null,
            }));
            setIsBagOpen(false);
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0B1426]">
      <Navbar
        mode="branch"
        activeBranch={activeBranch}
        bagItemCount={bagSummary.itemCount}
        onOpenBag={() => setIsBagOpen(true)}
        onNavigate={navigate}
      />

      <main className="flex-1">
        <HeroSection activeBranch={activeBranch} onNavigate={navigate} />

        <MenuSection
          activeBranch={activeBranch}
          selectedCategory={selectedCategory}
          searchQuery={searchQuery}
          onSelectCategory={setSelectedCategory}
          onSearchChange={setSearchQuery}
          onQuickAdd={handleQuickAdd}
          onCustomize={setCustomizingItem}
        />

        <BranchesSection
          activeBranchId={activeBranchId}
          onNavigate={navigate}
        />

        <CraftSection />
      </main>

      <Footer onNavigate={navigate} />

      {/* Subtle transient feedback bar on item add */}
      {addedFeedback && !isBagOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm bg-[#081A42] text-white px-4 py-3 rounded-xl shadow-lg border border-white/10 flex items-center justify-between gap-4"
        >
          <span className="text-xs sm:text-sm font-medium">{addedFeedback}</span>
          <button
            type="button"
            onClick={() => setIsBagOpen(true)}
            className="text-xs font-bold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}

      <ItemCustomizerModal
        item={customizingItem}
        branchName={activeBranch.shortName}
        onClose={() => setCustomizingItem(null)}
        onConfirmAdd={addItemToBag}
      />

      <OrderBagDrawer
        isOpen={isBagOpen}
        activeBranch={activeBranch}
        bagItems={bagItems}
        fulfillmentType={activeFulfillment}
        confirmedOrder={confirmedOrder}
        onChangeFulfillmentType={(type) =>
          setFulfillmentByBranch((prev) => ({
            ...prev,
            [activeBranchId]: type,
          }))
        }
        onClose={() => setIsBagOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onOrderConfirmed={handleOrderConfirmed}
        onResetOrder={handleResetOrder}
      />
    </div>
  );
}
