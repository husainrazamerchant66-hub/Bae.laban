import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  XCircle,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import type { AdminScope, BranchId, OrderStatus } from '../data/baelabanData';
import {
  formatInr,
  formatIstTimestamp,
  type OrderRecord,
} from '../utils/orderLogic';

interface AdminConsoleProps {
  scope: AdminScope;
  authToken: string | null;
  authScope: AdminScope | null;
  onAuthenticated: (token: string, scope: AdminScope) => void;
  onSignOut: () => void;
  onNavigate: (path: string) => void;
}

interface AuthStatusResponse {
  scope: AdminScope;
  envConfigured: boolean;
  claimed: boolean;
  canSetup: boolean;
}

const SCOPE_LABELS: Record<AdminScope, string> = {
  global: 'All Mumbai Counters',
  clareroad: 'Clare Road Counter',
  jogeshwari: 'Jogeshwari West Counter',
};

const STATUS_META: Record<
  OrderStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  new: {
    label: 'New Order',
    textClass: 'text-[#1D4ED8]',
    bgClass: 'bg-[#EFF6FF] border-[#BFDBFE]',
  },
  preparing: {
    label: 'Preparing',
    textClass: 'text-[#B45309]',
    bgClass: 'bg-[#FFFBEB] border-[#FDE68A]',
  },
  ready: {
    label: 'Ready',
    textClass: 'text-[#15803D]',
    bgClass: 'bg-[#F0FDF4] border-[#BBF7D0]',
  },
  completed: {
    label: 'Completed',
    textClass: 'text-[#475569]',
    bgClass: 'bg-[#F8FAFC] border-[#E2E8F0]',
  },
  cancelled: {
    label: 'Cancelled',
    textClass: 'text-[#B91C1C]',
    bgClass: 'bg-[#FEF2F2] border-[#FECACA]',
  },
};

export function AdminConsole({
  scope,
  authToken,
  authScope,
  onAuthenticated,
  onSignOut,
  onNavigate,
}: AdminConsoleProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [branchFilter, setBranchFilter] = useState<'all' | BranchId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [mutatingOrderId, setMutatingOrderId] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const isAuthorizedForCurrentScope = Boolean(
    authToken && (authScope === 'global' || authScope === scope)
  );

  // Check whether current scope uses env password or first-run claim setup
  const checkAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`/api/admin/auth/status?scope=${scope}`);
      if (!res.ok) throw new Error('Failed to check auth status');
      const data = (await res.json()) as AuthStatusResponse;
      setAuthStatus(data);
    } catch {
      setAuthError('Could not reach authentication server.');
    } finally {
      setStatusLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    setPassword('');
    setConfirmPassword('');
    setAuthError(null);
    setBranchFilter('all');
    setStatusFilter('all');
    setSelectedOrderId(null);
    void checkAuthStatus();
  }, [scope, checkAuthStatus]);

  const fetchOrders = useCallback(
    async (silent: boolean = false) => {
      if (!authToken || !isAuthorizedForCurrentScope) return;
      if (!silent) setOrdersLoading(true);
      setOrdersError(null);

      try {
        const res = await fetch(`/api/admin/orders?scope=${scope}`, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });

        if (res.status === 401) {
          onSignOut();
          setAuthError('Session expired. Please sign in again.');
          return;
        }

        const data = (await res.json()) as {
          orders?: OrderRecord[];
          error?: string;
        };

        if (!res.ok || !Array.isArray(data.orders)) {
          setOrdersError(data.error ?? 'Failed to load incoming orders.');
          return;
        }

        setOrders(data.orders);
        setLastSyncedAt(new Date().toISOString());
        setSelectedOrderId((prev) => {
          if (prev && data.orders!.some((o) => o.id === prev)) return prev;
          return data.orders![0]?.id ?? null;
        });
      } catch {
        setOrdersError('Connection interrupted while syncing order queue.');
      } finally {
        if (!silent) setOrdersLoading(false);
      }
    },
    [authToken, isAuthorizedForCurrentScope, scope, onSignOut]
  );

  useEffect(() => {
    if (!isAuthorizedForCurrentScope) return;
    void fetchOrders(false);
    const interval = window.setInterval(() => {
      void fetchOrders(true);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [isAuthorizedForCurrentScope, fetchOrders]);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (password.trim().length < 6) {
      setAuthError('Passcode must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passcodes do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        scope?: AdminScope;
        error?: string;
      };
      if (!res.ok || !data.token || !data.scope) {
        setAuthError(data.error ?? 'Could not save passcode.');
        void checkAuthStatus();
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.token, data.scope);
    } catch {
      setAuthError('Network error saving counter passcode.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!password) {
      setAuthError('Enter your counter passcode.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        scope?: AdminScope;
        error?: string;
        canSetup?: boolean;
      };
      if (!res.ok || !data.token || !data.scope) {
        setAuthError(data.error ?? 'Incorrect passcode.');
        if (data.canSetup) void checkAuthStatus();
        return;
      }
      setPassword('');
      onAuthenticated(data.token, data.scope);
    } catch {
      setAuthError('Network error verifying passcode.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUpdateStatus = async (
    orderId: string,
    nextStatus: OrderStatus
  ) => {
    if (!authToken) return;
    setMutatingOrderId(orderId);
    setOrdersError(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = (await res.json()) as {
        order?: OrderRecord;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setOrdersError(data.error ?? 'Could not update order status.');
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === data.order!.id ? data.order! : o))
      );
    } catch {
      setOrdersError('Failed to reach server while updating ticket.');
    } finally {
      setMutatingOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (
        scope === 'global' &&
        branchFilter !== 'all' &&
        order.branchId !== branchFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.phone.includes(q)
      );
    });
  }, [orders, statusFilter, branchFilter, scope, searchQuery]);

  const selectedOrder =
    filteredOrders.find((o) => o.id === selectedOrderId) ??
    filteredOrders[0] ??
    null;

  const kpis = useMemo(() => {
    const activeSet =
      scope === 'global' && branchFilter !== 'all'
        ? orders.filter((o) => o.branchId === branchFilter)
        : orders;

    const countBy = (st: OrderStatus) =>
      activeSet.filter((o) => o.status === st).length;

    const grossRevenue = activeSet
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);

    return {
      newCount: countBy('new'),
      preparingCount: countBy('preparing'),
      readyCount: countBy('ready'),
      completedCount: countBy('completed'),
      grossRevenue,
    };
  }, [orders, scope, branchFilter]);

  const storefrontPath =
    scope === 'global'
      ? '/'
      : scope === 'clareroad'
        ? '/clareroad'
        : '/jogeshwari';

  // ── Unauthenticated Gate ──
  if (!isAuthorizedForCurrentScope) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] text-[#0B1426] flex flex-col">
        <header className="bg-white border-b border-[#0D2B6B]/12">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="font-display text-lg font-bold text-[#081A42] cursor-pointer"
              >
                BAE LABAN
              </button>
              <span className="text-[#CBD5E1]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#123A8C]">
                {SCOPE_LABELS[scope]} Admin
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(storefrontPath)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D2B6B] hover:underline cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Storefront</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#0D2B6B]/15 p-7 sm:p-8">
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#0D2B6B] flex items-center justify-center mb-5">
              {authStatus?.canSetup ? (
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#123A8C] mb-1.5">
              {SCOPE_LABELS[scope]}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#081A42] mb-2">
              {statusLoading
                ? 'Checking counter lock...'
                : authStatus?.canSetup
                  ? 'Set Counter Passcode'
                  : 'Counter Admin Sign In'}
            </h1>
            <p className="text-sm text-[#5B687D] leading-[1.6] mb-6">
              {authStatus?.canSetup
                ? `Create a password to lock the ${SCOPE_LABELS[scope]} order queue. This password is stored hashed on the server.`
                : `Enter the passcode for ${SCOPE_LABELS[scope]} to receive and manage incoming pickup and delivery orders.`}
            </p>

            {authError && (
              <div
                role="alert"
                className="mb-5 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
              >
                {authError}
              </div>
            )}

            {statusLoading ? (
              <div className="h-28 rounded-xl bg-[#F7F9FC] animate-pulse" />
            ) : authStatus?.canSetup ? (
              <form
                onSubmit={handleSetupSubmit}
                data-testid="admin-setup-form"
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="admin-setup-pass"
                    className="block text-xs font-semibold text-[#081A42] mb-1.5"
                  >
                    Create Counter Passcode (min 6 characters)
                  </label>
                  <input
                    id="admin-setup-pass"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter new passcode"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-setup-confirm"
                    className="block text-xs font-semibold text-[#081A42] mb-1.5"
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="admin-setup-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter passcode"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-11 rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authSubmitting
                    ? 'Locking Counter...'
                    : 'Save Passcode & Open Queue'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleLoginSubmit}
                data-testid="admin-login-form"
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="admin-login-pass"
                    className="block text-xs font-semibold text-[#081A42] mb-1.5"
                  >
                    Counter Passcode
                  </label>
                  <input
                    id="admin-login-pass"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter counter passcode"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#0D2B6B]/20 bg-[#F7F9FC] text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-11 rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authSubmitting ? 'Verifying...' : 'Unlock Order Console'}
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-[#0D2B6B]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B687D]">
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className={`hover:text-[#081A42] cursor-pointer ${
                  scope === 'global' ? 'font-bold text-[#081A42]' : ''
                }`}
              >
                All Admin
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/clareroad/admin')}
                className={`hover:text-[#081A42] cursor-pointer ${
                  scope === 'clareroad' ? 'font-bold text-[#081A42]' : ''
                }`}
              >
                Clare Rd Admin
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/jogeshwari/admin')}
                className={`hover:text-[#081A42] cursor-pointer ${
                  scope === 'jogeshwari' ? 'font-bold text-[#081A42]' : ''
                }`}
              >
                Jogeshwari Admin
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ── Authenticated Order Console ──
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0B1426] flex flex-col">
      {/* Top SaaS Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#0D2B6B]/12">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-lg font-bold text-[#081A42] whitespace-nowrap shrink-0 cursor-pointer"
            >
              BAE LABAN
            </button>
            <span className="text-[#CBD5E1]" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-semibold text-[#123A8C] truncate">
              {SCOPE_LABELS[scope]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchOrders(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#0D2B6B]/18 bg-white text-xs font-semibold text-[#081A42] hover:bg-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(storefrontPath)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#0D2B6B]/18 bg-white text-xs font-semibold text-[#081A42] hover:bg-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Storefront</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-[#0D2B6B] text-white text-xs font-semibold hover:bg-[#123A8C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Console switcher + Last sync metadata */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { label: 'All Branches (/admin)', path: '/admin', id: 'global' },
                {
                  label: 'Clare Road (/clareroad/admin)',
                  path: '/clareroad/admin',
                  id: 'clareroad',
                },
                {
                  label: 'Jogeshwari (/jogeshwari/admin)',
                  path: '/jogeshwari/admin',
                  id: 'jogeshwari',
                },
              ] as const
            ).map((item) => {
              const active = scope === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#081A42] text-white border-[#081A42]'
                      : 'bg-white text-[#334155] border-[#0D2B6B]/15 hover:bg-[#F1F5FB]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {lastSyncedAt && (
            <p className="text-xs text-[#5B687D] tabular-nums">
              Synced {formatIstTimestamp(lastSyncedAt)} IST
            </p>
          )}
        </div>

        {/* Flat Single-Elevation KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 bg-white rounded-xl border border-[#0D2B6B]/12 divide-y sm:divide-y-0 sm:divide-x divide-[#0D2B6B]/10">
          <div className="p-4">
            <p className="text-xs font-medium text-[#5B687D]">New Tickets</p>
            <p
              data-testid="kpi-new-count"
              className="font-display text-2xl font-bold text-[#1D4ED8] mt-1 tabular-nums"
            >
              {kpis.newCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-[#5B687D]">Preparing</p>
            <p className="font-display text-2xl font-bold text-[#B45309] mt-1 tabular-nums">
              {kpis.preparingCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-[#5B687D]">Ready for Dispatch</p>
            <p className="font-display text-2xl font-bold text-[#15803D] mt-1 tabular-nums">
              {kpis.readyCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-[#5B687D]">Completed</p>
            <p className="font-display text-2xl font-bold text-[#081A42] mt-1 tabular-nums">
              {kpis.completedCount}
            </p>
          </div>
          <div className="p-4 col-span-2 sm:col-span-1">
            <p className="text-xs font-medium text-[#5B687D]">Active Revenue</p>
            <p className="font-display text-2xl font-bold text-[#081A42] mt-1 tabular-nums">
              {formatInr(kpis.grossRevenue)}
            </p>
          </div>
        </div>

        {ordersError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm font-medium text-[#991B1B]"
          >
            {ordersError}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#0D2B6B]/12">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'new', label: 'New' },
                { id: 'preparing', label: 'Preparing' },
                { id: 'ready', label: 'Ready' },
                { id: 'completed', label: 'Completed' },
                { id: 'cancelled', label: 'Cancelled' },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0D2B6B] text-white'
                      : 'bg-[#F1F5FB] text-[#334155] hover:bg-[#E4ECF8]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            {scope === 'global' && (
              <select
                aria-label="Filter by branch"
                value={branchFilter}
                onChange={(e) =>
                  setBranchFilter(e.target.value as 'all' | BranchId)
                }
                className="h-8 px-2.5 rounded-lg border border-[#0D2B6B]/18 bg-white text-xs font-semibold text-[#081A42]"
              >
                <option value="all">Both Branches</option>
                <option value="clareroad">Clare Road Only</option>
                <option value="jogeshwari">Jogeshwari West Only</option>
              </select>
            )}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#5B687D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket, customer, mobile..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#0D2B6B]/15 bg-[#F7F9FC] text-xs sm:text-sm text-[#0B1426] focus:bg-white focus:border-[#0D2B6B]"
            />
          </div>
        </div>

        {/* Orders Master-Detail Grid */}
        {ordersLoading && orders.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#0D2B6B]/12 p-8 space-y-3">
            <div className="h-10 rounded bg-[#F1F5FB] animate-pulse" />
            <div className="h-10 rounded bg-[#F1F5FB] animate-pulse" />
            <div className="h-10 rounded bg-[#F1F5FB] animate-pulse" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div
            data-testid="admin-empty-orders"
            className="bg-white rounded-xl border border-[#0D2B6B]/12 py-16 px-6 text-center"
          >
            <p className="font-display text-xl font-semibold text-[#081A42] mb-2">
              No pickup or delivery orders in this queue yet
            </p>
            <p className="text-sm text-[#5B687D] max-w-md mx-auto mb-6">
              Orders submitted by guests on{' '}
              {scope === 'global'
                ? '/clareroad and /jogeshwari'
                : `/${scope}`}{' '}
              will appear here automatically.
            </p>
            <button
              type="button"
              onClick={() => onNavigate(storefrontPath)}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#0D2B6B] text-white text-sm font-semibold hover:bg-[#123A8C] transition-colors cursor-pointer"
            >
              Open {SCOPE_LABELS[scope]} Storefront
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Orders Data Table */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-[#0D2B6B]/12 overflow-hidden">
              <div className="overflow-x-auto">
                <table
                  data-testid="admin-orders-table"
                  className="w-full text-left border-collapse text-sm"
                >
                  <thead>
                    <tr className="border-b border-[#0D2B6B]/10 bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5B687D]">
                      <th className="py-3 px-4">Ticket</th>
                      {scope === 'global' && <th className="py-3 px-3">Branch</th>}
                      <th className="py-3 px-3">Guest</th>
                      <th className="py-3 px-3 text-right">Items</th>
                      <th className="py-3 px-3 text-right">Total</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0D2B6B]/10">
                    {filteredOrders.map((order) => {
                      const active = selectedOrder?.id === order.id;
                      const meta = STATUS_META[order.status];
                      const itemCount = order.items.reduce(
                        (sum, item) => sum + item.quantity,
                        0
                      );

                      return (
                        <tr
                          key={order.id}
                          onClick={() => setSelectedOrderId(order.id)}
                          data-testid={`order-row-${order.orderCode}`}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F7F9FC]'
                          }`}
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-mono text-xs font-bold text-[#081A42] tabular-nums">
                              {order.orderCode}
                            </p>
                            <p className="text-[11px] text-[#5B687D] tabular-nums">
                              {formatIstTimestamp(order.createdAt)}
                            </p>
                          </td>
                          {scope === 'global' && (
                            <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-[#123A8C]">
                              {order.branchName}
                            </td>
                          )}
                          <td className="py-3 px-3">
                            <p className="font-semibold text-[#0B1426]">
                              {order.customerName}
                            </p>
                            <p className="text-xs text-[#5B687D] tabular-nums">
                              {order.phone} ·{' '}
                              <span
                                className={
                                  order.fulfillmentType === 'delivery'
                                    ? 'font-semibold text-[#123A8C]'
                                    : ''
                                }
                              >
                                {order.fulfillmentType === 'delivery'
                                  ? 'Delivery'
                                  : 'Pickup'}
                              </span>
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-medium text-[#334155] tabular-nums">
                            {itemCount}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-[#081A42] tabular-nums whitespace-nowrap">
                            {formatInr(order.total)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${meta.bgClass} ${meta.textClass}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Order Inspector */}
            {selectedOrder && (
              <aside
                data-testid="admin-order-inspector"
                className="lg:col-span-5 bg-white rounded-xl border border-[#0D2B6B]/12 p-6 space-y-5 lg:sticky lg:top-24"
              >
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#0D2B6B]/10">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#123A8C]">
                      {selectedOrder.branchName} ·{' '}
                      {selectedOrder.fulfillmentType === 'delivery'
                        ? 'Home Delivery'
                        : 'Counter Pickup'}{' '}
                      · {selectedOrder.pickupSlot}
                    </p>
                    <h2 className="font-mono text-xl font-bold text-[#081A42] mt-1 tabular-nums">
                      {selectedOrder.orderCode}
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded border text-xs font-semibold whitespace-nowrap ${
                      STATUS_META[selectedOrder.status].bgClass
                    } ${STATUS_META[selectedOrder.status].textClass}`}
                  >
                    {STATUS_META[selectedOrder.status].label}
                  </span>
                </div>

                {/* Guest Details */}
                <dl className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div>
                    <dt className="text-[#5B687D]">Guest Name</dt>
                    <dd className="font-semibold text-[#081A42] mt-0.5">
                      {selectedOrder.customerName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5B687D]">Mobile</dt>
                    <dd className="font-semibold text-[#081A42] mt-0.5 tabular-nums">
                      {selectedOrder.phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5B687D]">Placed (IST)</dt>
                    <dd className="font-medium text-[#334155] mt-0.5 tabular-nums">
                      {formatIstTimestamp(selectedOrder.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5B687D]">Payment</dt>
                    <dd className="font-medium text-[#334155] mt-0.5">
                      {selectedOrder.fulfillmentType === 'delivery'
                        ? 'Cash / UPI on Delivery'
                        : 'Pay at Counter'}
                    </dd>
                  </div>
                  {selectedOrder.fulfillmentType === 'delivery' &&
                    selectedOrder.deliveryAddress && (
                      <div className="col-span-2 pt-2 border-t border-[#0D2B6B]/10">
                        <dt className="text-[#5B687D]">Delivery Address</dt>
                        <dd className="font-medium text-[#081A42] mt-0.5">
                          {selectedOrder.deliveryAddress}
                          {selectedOrder.deliveryLandmark
                            ? ` (${selectedOrder.deliveryLandmark})`
                            : ''}
                        </dd>
                      </div>
                    )}
                </dl>

                {/* Line Items */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D] mb-2">
                    Counter Preparation Ticket
                  </p>
                  <ul className="divide-y divide-[#0D2B6B]/10 border-y border-[#0D2B6B]/10 text-sm">
                    {selectedOrder.items.map((item) => (
                      <li
                        key={item.key}
                        className="py-3 flex items-start justify-between gap-3"
                      >
                        <div>
                          <p className="font-semibold text-[#081A42]">
                            {item.quantity} × {item.name}
                          </p>
                          <p className="text-xs text-[#5B687D] mt-0.5">
                            {item.size === 'large' ? 'Large Bowl' : 'Regular'}
                            {item.selectedChoice
                              ? ` · ${item.selectedChoice}`
                              : ''}
                            {item.addOnNames.length > 0
                              ? ` · ${item.addOnNames.join(', ')}`
                              : ''}
                          </p>
                          {item.notes && (
                            <p className="text-xs font-medium text-[#123A8C] mt-1">
                              Note: {item.notes}
                            </p>
                          )}
                        </div>
                        <span className="font-semibold text-[#081A42] tabular-nums whitespace-nowrap">
                          {formatInr(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <dl className="space-y-1.5 pt-3 text-xs sm:text-sm tabular-nums">
                    <div className="flex justify-between text-[#5B687D]">
                      <dt>Subtotal</dt>
                      <dd>{formatInr(selectedOrder.subtotal)}</dd>
                    </div>
                    <div className="flex justify-between text-[#5B687D]">
                      <dt>GST (5%)</dt>
                      <dd>{formatInr(selectedOrder.gst)}</dd>
                    </div>
                    {selectedOrder.fulfillmentType === 'delivery' && (
                      <div className="flex justify-between text-[#5B687D]">
                        <dt>Home Delivery</dt>
                        <dd
                          className={
                            selectedOrder.deliveryFee === 0
                              ? 'font-semibold text-[#15803D]'
                              : ''
                          }
                        >
                          {selectedOrder.deliveryFee === 0
                            ? 'FREE'
                            : formatInr(selectedOrder.deliveryFee)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold text-[#081A42] pt-2 border-t border-[#0D2B6B]/10">
                      <dt>Total Payable</dt>
                      <dd>{formatInr(selectedOrder.total)}</dd>
                    </div>
                  </dl>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 border-t border-[#0D2B6B]/10 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5B687D]">
                    Update Ticket Stage
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={
                        mutatingOrderId === selectedOrder.id ||
                        selectedOrder.status === 'preparing'
                      }
                      onClick={() =>
                        void handleUpdateStatus(selectedOrder.id, 'preparing')
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] text-xs font-semibold hover:bg-[#FEF3C7] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Preparing</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        mutatingOrderId === selectedOrder.id ||
                        selectedOrder.status === 'ready'
                      }
                      onClick={() =>
                        void handleUpdateStatus(selectedOrder.id, 'ready')
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] text-xs font-semibold hover:bg-[#DCFCE7] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ready</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        mutatingOrderId === selectedOrder.id ||
                        selectedOrder.status === 'completed'
                      }
                      onClick={() =>
                        void handleUpdateStatus(selectedOrder.id, 'completed')
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0D2B6B] text-white text-xs font-semibold hover:bg-[#123A8C] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Complete</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        mutatingOrderId === selectedOrder.id ||
                        selectedOrder.status === 'cancelled'
                      }
                      onClick={() =>
                        void handleUpdateStatus(selectedOrder.id, 'cancelled')
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              </aside>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
