/* eslint-disable react/prop-types */
import { useEffect, useState, useMemo, useContext, useCallback, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { backendUrl, currency } from '../App';
import { toast } from 'react-toastify';
import { SocketContext } from '../context/SocketContext';
import AdminOrderModal from '../components/AdminOrderModal';
import { getStatusBadgeStyle } from '../utils/orderStatus';
import { formatDateTimeIST, formatTimeIST } from '../utils/formatIST';
import {
  formatCompactINR,
  formatFullINR,
  formatRelativeTime,
  buildFallbackDashboardSummary,
} from '../utils/dashboardMetrics';
import {
  KpiSparkCard,
  HeroGreetingBanner,
  StoreInsightsCard,
  SellerOriginsSection,
} from '../components/dashboard/DashboardWidgets';
import {
  Search,
  RefreshCw,
  Plus,
  ChevronDown,
  ChevronRight,
  IndianRupee,
  ShoppingBag,
  Package,
  Store,
  Users,
  MapPin,
  Clock,
  CheckCircle2,
  Truck,
  Tag,
  BarChart3,
  ShieldCheck,
  AlertCircle,
  MoreHorizontal,
  Flame,
  UserCheck,
  Shirt,
  Footprints,
  Watch,
  Layers,
} from 'lucide-react';
import {
  ComposedChart,
  Area,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const RANGE_OPTIONS = ['ALL', '7D', '30D', '90D', '1Y'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const getPresetLabel = (r) => {
  if (r === 'TODAY') return 'Today';
  if (r === '7D') return 'Last 7 Days';
  if (r === '30D') return 'Last 30 Days';
  if (r === '90D') return 'Last 90 Days';
  if (r === '1Y') return 'Last 12 Months';
  return 'All Time Data';
};

const getCategoryIcon = (name = '') => {
  const lower = name.toLowerCase();
  if (lower.includes('foot')) return Footprints;
  if (lower.includes('accessor')) return Watch;
  if (lower.includes('men') || lower.includes('women') || lower.includes('kid')) return Shirt;
  return Layers;
};

const Dashboard = ({ token }) => {
  const navigate = useNavigate();
  const socketCtx = useContext(SocketContext);
  const socket = socketCtx?.socket;

  const [range, setRange] = useState('ALL');
  const [dateWindow, setDateWindow] = useState({ startDate: null, endDate: null, label: 'All Time Data' });
  const [activeStatusIdx, setActiveStatusIdx] = useState(null);
  const [chartMetric, setChartMetric] = useState('revenue'); // 'revenue' | 'orders' | 'both'
  const [regionTab, setRegionTab] = useState('hubs'); // 'hubs' | 'sellers'
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const searchInputRef = useRef(null);
  const debounceRefreshRef = useRef(null);

  const fetchViaFallbackEndpoints = useCallback(
    async (activeRange, activeStart = null, activeEnd = null) => {
      const config = { headers: { Authorization: `Bearer ${token}`, token } };
      const notifConfig = { headers: { 'x-role': 'admin', Authorization: `Bearer ${token}`, token } };

      const [ordersRes, productsRes, pendingRes, sellersRes, dpRes, notifRes] = await Promise.allSettled([
        axios.post(`${backendUrl}/api/order/list`, {}, config),
        axios.get(`${backendUrl}/api/product/admin-list`, config),
        axios.get(`${backendUrl}/api/product/pending`, config),
        axios.get(`${backendUrl}/api/user/sellers`, config),
        axios.get(`${backendUrl}/api/user/delivery-partners`, config),
        axios.get(`${backendUrl}/api/notification`, notifConfig),
      ]);

      return buildFallbackDashboardSummary({
        orders: ordersRes.status === 'fulfilled' && ordersRes.value.data?.success ? ordersRes.value.data.orders : [],
        products: productsRes.status === 'fulfilled' && productsRes.value.data?.success ? productsRes.value.data.products : [],
        pendingProducts: pendingRes.status === 'fulfilled' && pendingRes.value.data?.success ? pendingRes.value.data.products : [],
        sellers: sellersRes.status === 'fulfilled' && sellersRes.value.data?.success ? sellersRes.value.data.sellers : [],
        deliveryPartners: dpRes.status === 'fulfilled' && dpRes.value.data?.success ? dpRes.value.data.partners : [],
        notifications: notifRes.status === 'fulfilled' && notifRes.value.data?.success ? notifRes.value.data.notifications : [],
        range: activeRange,
        startDate: activeStart,
        endDate: activeEnd,
      });
    },
    [token]
  );

  const fetchDashboard = useCallback(
    async ({ silent = false, targetRange = range, startDate = dateWindow.startDate, endDate = dateWindow.endDate } = {}) => {
      if (!token) return;
      if (!silent) {
        if (!dashboard) setLoading(true);
        else setRefreshing(true);
      }

      try {
        const params = { range: targetRange };
        if (startDate != null && endDate != null) {
          params.startDate = startDate;
          params.endDate = endDate;
        }
        const res = await axios.get(`${backendUrl}/api/order/admin-dashboard`, {
          params,
          headers: { Authorization: `Bearer ${token}`, token },
        });

        if (res.data?.success) {
          setDashboard(res.data);
          setLastSyncedAt(Date.now());
        } else {
          const fallbackData = await fetchViaFallbackEndpoints(targetRange, startDate, endDate);
          setDashboard(fallbackData);
          setLastSyncedAt(Date.now());
        }
      } catch (err) {
        try {
          const fallbackData = await fetchViaFallbackEndpoints(targetRange, startDate, endDate);
          setDashboard(fallbackData);
          setLastSyncedAt(Date.now());
        } catch (fallbackErr) {
          console.error('Dashboard fetch error:', err, fallbackErr);
          if (!silent) toast.error('Failed to load real-time dashboard metrics');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, range, dateWindow.startDate, dateWindow.endDate, dashboard, fetchViaFallbackEndpoints]
  );

  const applyRangePreset = useCallback((presetId) => {
    setRange(presetId);
    setDateWindow({ startDate: null, endDate: null, label: getPresetLabel(presetId) });
  }, []);

  const handleSelectYearMonth = useCallback((yr, mo) => {
    if (mo === 'ALL') {
      const startDate = new Date(yr, 0, 1, 0, 0, 0, 0).getTime();
      const endDate = new Date(yr, 11, 31, 23, 59, 59, 999).getTime();
      setRange('CUSTOM');
      setDateWindow({ startDate, endDate, label: `Year ${yr}` });
    } else {
      const mIdx = Number(mo);
      const startDate = new Date(yr, mIdx, 1, 0, 0, 0, 0).getTime();
      const endDate = new Date(yr, mIdx + 1, 0, 23, 59, 59, 999).getTime();
      setRange('CUSTOM');
      setDateWindow({ startDate, endDate, label: `${MONTH_NAMES[mIdx]} ${yr}` });
    }
  }, []);

  const handleSelectSingleDate = useCallback((dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const startDate = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    const endDate = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    setRange('CUSTOM');
    setDateWindow({
      startDate,
      endDate,
      label: new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    });
  }, []);

  const handleSelectCustomRange = useCallback((fromStr, toStr) => {
    const [y1, m1, d1] = fromStr.split('-').map(Number);
    const [y2, m2, d2] = toStr.split('-').map(Number);
    const startDate = new Date(y1, m1 - 1, d1, 0, 0, 0, 0).getTime();
    const endDate = new Date(y2, m2 - 1, d2, 23, 59, 59, 999).getTime();
    const fmt = (dt) => dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    setRange('CUSTOM');
    setDateWindow({
      startDate,
      endDate,
      label: `${fmt(new Date(y1, m1 - 1, d1))} – ${fmt(new Date(y2, m2 - 1, d2))}`,
    });
  }, []);

  useEffect(() => {
    fetchDashboard({ targetRange: range, startDate: dateWindow.startDate, endDate: dateWindow.endDate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, range, dateWindow.startDate, dateWindow.endDate]);

  // Real-time Socket.io sync across all portals + 30s silent heartbeat
  useEffect(() => {
    const scheduleSilentRefresh = () => {
      if (debounceRefreshRef.current) clearTimeout(debounceRefreshRef.current);
      debounceRefreshRef.current = setTimeout(() => {
        fetchDashboard({ silent: true, targetRange: range, startDate: dateWindow.startDate, endDate: dateWindow.endDate });
      }, 450);
    };

    if (socket) {
      socket.on('order-updated', scheduleSilentRefresh);
      socket.on('product-updated', scheduleSilentRefresh);
      socket.on('seller-updated', scheduleSilentRefresh);
      socket.on('wishmaster-updated', scheduleSilentRefresh);
      socket.on('new-notification', scheduleSilentRefresh);
      socket.on('flashSaleUpdated', scheduleSilentRefresh);
    }

    const heartbeat = setInterval(() => {
      fetchDashboard({ silent: true, targetRange: range, startDate: dateWindow.startDate, endDate: dateWindow.endDate });
    }, 30000);

    return () => {
      if (debounceRefreshRef.current) clearTimeout(debounceRefreshRef.current);
      clearInterval(heartbeat);
      if (socket) {
        socket.off('order-updated', scheduleSilentRefresh);
        socket.off('product-updated', scheduleSilentRefresh);
        socket.off('seller-updated', scheduleSilentRefresh);
        socket.off('wishmaster-updated', scheduleSilentRefresh);
        socket.off('new-notification', scheduleSilentRefresh);
        socket.off('flashSaleUpdated', scheduleSilentRefresh);
      }
    };
  }, [socket, range, dateWindow.startDate, dateWindow.endDate, fetchDashboard]);

  // Ctrl+K shortcut for instant search focus
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Global cross-portal search hits
  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q || !dashboard) return { orders: [], sellers: [] };

    const matchingOrders = (dashboard.recentOrders || [])
      .filter(
        (o) =>
          o.shortId?.toLowerCase().includes(q) ||
          o.customerName?.toLowerCase().includes(q) ||
          o.city?.toLowerCase().includes(q) ||
          o.status?.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchingSellers = (dashboard.sellerDirectory?.list || [])
      .filter(
        (s) =>
          s.storeName?.toLowerCase().includes(q) ||
          s.name?.toLowerCase().includes(q) ||
          s.storeCity?.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q)
      )
      .slice(0, 4);

    return { orders: matchingOrders, sellers: matchingSellers };
  }, [searchTerm, dashboard]);

  // Modal handlers for Recent Orders row quick-inspect
  const handleStatusUpdate = async (orderId, newStatus, note = '') => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/order/status`,
        { orderId, status: newStatus, note, updatedBy: 'Admin' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success(`Order status updated to ${newStatus}`);
        setSelectedOrder((prev) => (prev && prev._id === orderId ? { ...prev, status: newStatus } : prev));
        fetchDashboard({ silent: true });
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message || 'Error updating status');
    }
  };

  const handleAssignWishmaster = async (orderId, partnerId) => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/order/assign-wishmaster`,
        { orderId, partnerId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success(response.data.message);
        setSelectedOrder(response.data.order);
        fetchDashboard({ silent: true });
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message || 'Error assigning wishmaster');
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm('Delete this order permanently?')) return;
    try {
      const response = await axios.post(
        `${backendUrl}/api/order/delete`,
        { orderId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success('Order deleted');
        setSelectedOrder(null);
        fetchDashboard({ silent: true });
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message || 'Delete failed');
    }
  };

  const kpis = dashboard?.kpis || {};
  const sparklines = dashboard?.sparklines || {};
  const salesTrend = dashboard?.salesTrend || [];
  const orderStatusBreakdown = dashboard?.orderStatusBreakdown || [];
  const categoryPerformance = dashboard?.categoryPerformance || [];
  const categoryMonthlyComparison = dashboard?.categoryMonthlyComparison || [];
  const regionalHubs = dashboard?.regionalHubs || [];
  const warehouseStockStatus = dashboard?.warehouseStockStatus || [];
  const sellerDirectory = dashboard?.sellerDirectory || { byCity: [], list: [] };
  const recentOrders = dashboard?.recentOrders || [];
  const liveActivity = dashboard?.liveActivity || [];
  const insights = dashboard?.insights || [];
  const approvedWishmasters = useMemo(
    () => (dashboard?.deliveryPartners || []).filter((p) => p.deliveryStatus === 'approved'),
    [dashboard]
  );

  if (loading && !dashboard) {
    return (
      <div className="space-y-4 pb-10 animate-pulse">
        <div className="h-14 bg-white rounded-2xl border border-[#EDE3D6]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 h-36 bg-[#FAECE0]/60 rounded-2xl" />
          <div className="lg:col-span-4 h-36 bg-white rounded-2xl border border-[#EDE3D6]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-28 bg-white rounded-2xl border border-[#EDE3D6]" />
          ))}
        </div>
        <div className="h-80 bg-white rounded-2xl border border-[#EDE3D6]" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 pb-10 animate-fade-in">
      {/* Top Action & Search Utility Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white rounded-2xl border border-[#EDE3D6] px-4 sm:px-5 py-3 shadow-[0_2px_10px_rgba(6,78,69,0.03)] relative z-30">
        {/* Global Dashboard Search */}
        <div className="relative flex-1 max-w-2xl">
          <Search className="w-4 h-4 text-[#8C847A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search products, orders, sellers, cities, statuses..."
            className="w-full pl-10 pr-16 py-2.5 text-xs sm:text-[13px] font-medium bg-[#FAF6EF] border border-[#E6DACB] rounded-xl outline-none focus:bg-white focus:border-[#064E45] text-[#171717]"
          />
          <span className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#8C847A] bg-white border border-[#E6DACB] px-2 py-0.5 rounded-md">
            Ctrl K
          </span>

          {searchTerm.trim() && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#EDE3D6] rounded-2xl shadow-xl p-3 z-40 space-y-2 max-h-72 overflow-y-auto">
              {searchResults.orders.length === 0 && searchResults.sellers.length === 0 ? (
                <p className="text-xs sm:text-[13px] text-[#8C847A] text-center py-2">No matching recent orders or sellers.</p>
              ) : (
                <>
                  {searchResults.orders.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C847A] px-2 mb-1">Orders</p>
                      {searchResults.orders.map((ord) => (
                        <button
                          key={ord._id}
                          type="button"
                          onClick={() => {
                            setSelectedOrder(ord);
                            setSearchTerm('');
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF6EF] flex items-center justify-between text-xs sm:text-[13px] cursor-pointer"
                        >
                          <span className="font-bold text-[#171717]">
                            #{ord.shortId} • {ord.customerName}
                          </span>
                          <span className="text-[#064E45] font-bold">
                            {currency}{Number(ord.amount || 0).toLocaleString('en-IN')} • {ord.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.sellers.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C847A] px-2 mb-1">Sellers</p>
                      {searchResults.sellers.map((s) => (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => {
                            navigate('/sellers');
                            setSearchTerm('');
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF6EF] flex items-center justify-between text-xs sm:text-[13px] cursor-pointer"
                        >
                          <span className="font-bold text-[#171717]">{s.storeName}</span>
                          <span className="text-[#E85432] font-semibold">{s.storeCity} • {s.sellerStatus}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Controls: Range Pills, Refresh, Quick Add */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-[#FAF6EF] border border-[#E6DACB] p-1 rounded-xl text-xs font-bold">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => applyRangePreset(opt)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  range === opt
                    ? 'bg-[#FF6845] text-white shadow-xs'
                    : 'text-[#686868] hover:text-[#171717]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchDashboard({ targetRange: range, startDate: dateWindow.startDate, endDate: dateWindow.endDate })}
            disabled={refreshing}
            title="Refresh live metrics"
            className="p-2.5 rounded-xl border border-[#E6DACB] bg-white hover:bg-[#FAF6EF] text-[#064E45] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setQuickAddOpen((prev) => !prev)}
              className="bg-[#064E45] hover:bg-[#043B34] text-white text-xs sm:text-[13px] font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Add</span>
              <ChevronDown className="w-4 h-4 opacity-80" />
            </button>

            {quickAddOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white border border-[#EDE3D6] rounded-xl shadow-xl py-1.5 z-50 text-xs sm:text-[13px] font-semibold">
                <button type="button" onClick={() => navigate('/add')} className="w-full text-left px-4 py-2 hover:bg-[#FAF6EF] text-[#171717] cursor-pointer">
                  + Add Product
                </button>
                <button type="button" onClick={() => navigate('/flash-sale')} className="w-full text-left px-4 py-2 hover:bg-[#FAF6EF] text-[#171717] cursor-pointer">
                  + Flash Sale Deal
                </button>
                <button type="button" onClick={() => navigate('/coupons')} className="w-full text-left px-4 py-2 hover:bg-[#FAF6EF] text-[#171717] cursor-pointer">
                  + Create Coupon
                </button>
                <button type="button" onClick={() => navigate('/sellers')} className="w-full text-left px-4 py-2 hover:bg-[#FAF6EF] text-[#171717] cursor-pointer">
                  Manage Sellers ({kpis.pendingSellers || 0} pending)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 1: Greeting Hero + Live Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          <HeroGreetingBanner
            isSocketConnected={Boolean(socket?.connected)}
            lastUpdatedText={lastSyncedAt ? formatTimeIST(lastSyncedAt) : ''}
            availableYears={dashboard?.availableYears || []}
            dateLabel={dateWindow.label}
            range={range}
            onSelectPreset={applyRangePreset}
            onSelectYearMonth={handleSelectYearMonth}
            onSelectSingleDate={handleSelectSingleDate}
            onSelectCustomRange={handleSelectCustomRange}
          />
        </div>
        <div className="lg:col-span-4">
          <StoreInsightsCard insights={insights} onNavigate={navigate} />
        </div>
      </div>

      {/* Row 2: 5-Card Real-Time KPI Row with Hover Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiSparkCard
          title="Total Revenue"
          value={formatFullINR(kpis.totalRevenue)}
          subText={
            range === 'ALL' || range === 'CUSTOM'
              ? `AOV: ${formatFullINR(kpis.avgOrderValue)}`
              : `${kpis.revenueGrowthPct >= 0 ? '+' : ''}${kpis.revenueGrowthPct || 0}% vs prev ${range}`
          }
          deltaPositive={(kpis.revenueGrowthPct || 0) >= 0}
          icon={IndianRupee}
          iconBg="bg-[#FFECE4]"
          iconColor="text-[#E85432]"
          strokeColor="#0E8A6D"
          fillId="kpiRevGrad"
          sparkData={sparklines.revenue || []}
          tooltipMode="currency"
          onClick={() => navigate('/analytics')}
          hoverHint={`AOV: ${formatFullINR(kpis.avgOrderValue)}`}
        />

        <KpiSparkCard
          title="Total Orders"
          value={Number(kpis.totalOrders || 0).toLocaleString('en-IN')}
          subText={`${kpis.deliveredOrders || 0} delivered • ${kpis.activeOrders || 0} active`}
          deltaPositive={(kpis.ordersGrowthPct || 0) >= 0}
          icon={ShoppingBag}
          iconBg="bg-[#FFF1EB]"
          iconColor="text-[#FF6845]"
          strokeColor="#FF6845"
          fillId="kpiOrdGrad"
          sparkData={sparklines.orders || []}
          tooltipMode="count"
          onClick={() => navigate('/orders')}
          hoverHint={`${kpis.ordersGrowthPct >= 0 ? '+' : ''}${kpis.ordersGrowthPct || 0}% vs previous window`}
        />

        <KpiSparkCard
          title="Total Products"
          value={Number(kpis.totalProducts || 0).toLocaleString('en-IN')}
          subText={`${kpis.pendingProducts || 0} pending approvals`}
          deltaPositive={(kpis.pendingProducts || 0) === 0}
          icon={Package}
          iconBg="bg-[#E6F6F0]"
          iconColor="text-[#064E45]"
          strokeColor="#064E45"
          fillId="kpiProdGrad"
          sparkData={sparklines.products || []}
          tooltipMode="count"
          onClick={() => navigate(kpis.pendingProducts > 0 ? '/product-approvals' : '/list')}
          hoverHint={`${kpis.allCatalogProducts || 0} total catalog items`}
        />

        <KpiSparkCard
          title="Active Sellers"
          value={Number(kpis.activeSellers || 0).toLocaleString('en-IN')}
          subText={`${kpis.sellersTotal || 0} total • ${kpis.sellerCitiesCount || 0} cities`}
          deltaPositive={(kpis.pendingSellers || 0) === 0}
          icon={Store}
          iconBg="bg-[#FEF3C7]"
          iconColor="text-[#D97706]"
          strokeColor="#FF7A59"
          fillId="kpiSelGrad"
          sparkData={sparklines.sellers || []}
          tooltipMode="count"
          onClick={() => navigate('/sellers')}
          hoverHint={`Registered across: ${(sellerDirectory.byCity || []).map((c) => `${c.city} (${c.total})`).join(', ') || 'No cities yet'}`}
        />

        <KpiSparkCard
          title="Total Customers"
          value={Number(kpis.totalCustomers || 0).toLocaleString('en-IN')}
          subText={`+${kpis.newCustomersInRange || 0} new • ${kpis.onlineWishmasters || 0}/${kpis.deliveryPartnersTotal || 0} fleet`}
          deltaPositive
          icon={Users}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0369A1]"
          strokeColor="#0E8A6D"
          fillId="kpiCustGrad"
          sparkData={sparklines.customers || []}
          tooltipMode="count"
          onClick={() => navigate('/delivery-partners')}
          hoverHint="Registered customers & active delivery wishmasters"
        />
      </div>

      {/* Row 3+: Main Workspace (Left 9 Cols) + Right Operations Rail (Right 3 Cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT MAIN WORKSPACE */}
        <div className="xl:col-span-9 space-y-4 min-w-0">
          {/* Sub-Row A: Sales & Revenue Overview + Order Status Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Sales & Revenue Overview Area Chart */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#171717]">Sales &amp; Revenue Overview</h2>
                  <p className="text-xs text-[#686868] font-medium mt-0.5">
                    Revenue, orders, and growth in one view (hover points for details)
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={chartMetric}
                    onChange={(e) => setChartMetric(e.target.value)}
                    aria-label="Select chart metric"
                    className="text-xs font-bold bg-[#FAF6EF] border border-[#E6DACB] text-[#171717] rounded-xl px-3 py-1.5 outline-none focus:border-[#064E45] cursor-pointer"
                  >
                    <option value="revenue">Revenue</option>
                    <option value="orders">Orders</option>
                    <option value="both">Revenue + Orders</option>
                  </select>

                  <div className="hidden sm:flex items-center bg-[#FAF6EF] border border-[#E6DACB] p-0.5 rounded-xl text-[11px] font-bold">
                    {['ALL', '7D', '30D', '90D', '1Y'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => applyRangePreset(opt)}
                        className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                          range === opt ? 'bg-[#FF6845] text-white' : 'text-[#686868] hover:text-[#171717]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="h-72 sm:h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={salesTrend} margin={{ top: 10, right: 12, left: -4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="foreverTealArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0E8A6D" stopOpacity={0.42} />
                        <stop offset="95%" stopColor="#0E8A6D" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFE7DC" />
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#686868' }} tickLine={false} axisLine={false} minTickGap={18} />
                    <YAxis
                      yAxisId="left"
                      tick={{ fontSize: 12, fill: '#686868' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (chartMetric === 'orders' ? v : formatCompactINR(v))}
                    />
                    {chartMetric === 'both' && (
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#FF6845' }} tickLine={false} axisLine={false} />
                    )}
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload;
                        return (
                          <div className="bg-[#0B2822] text-white px-4 py-3 rounded-xl shadow-xl border border-emerald-400/20 text-xs sm:text-[13px] space-y-1.5">
                            <p className="font-bold text-emerald-100">{pt.fullDate || label}</p>
                            <p className="font-semibold flex items-center justify-between gap-5">
                              <span className="text-emerald-300">● Revenue:</span>
                              <span className="font-black">{formatFullINR(pt.revenue)}</span>
                            </p>
                            <p className="font-semibold flex items-center justify-between gap-5">
                              <span className="text-[#FF9E80]">● Orders:</span>
                              <span className="font-black">{pt.orders} ({pt.delivered} delivered)</span>
                            </p>
                          </div>
                        );
                      }}
                    />
                    {(chartMetric === 'revenue' || chartMetric === 'both') && (
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue"
                        stroke="#064E45"
                        strokeWidth={3}
                        fill="url(#foreverTealArea)"
                        activeDot={{ r: 6, fill: '#064E45', stroke: '#fff', strokeWidth: 2 }}
                      />
                    )}
                    {chartMetric === 'orders' && (
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="orders"
                        name="Orders"
                        stroke="#FF6845"
                        strokeWidth={3}
                        fill="url(#foreverTealArea)"
                        activeDot={{ r: 6, fill: '#FF6845', stroke: '#fff', strokeWidth: 2 }}
                      />
                    )}
                    {chartMetric === 'both' && (
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="orders"
                        name="Orders"
                        stroke="#FF6845"
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 5, fill: '#FF6845' }}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Order Status Breakdown Donut */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#171717]">Order Status Breakdown</h2>
                  <p className="text-xs text-[#686868] font-medium mt-0.5">
                    {dateWindow.label} • Hover slice or status for full details
                  </p>
                </div>
              </div>

              {/* Quick Delivered / Pending / Cancelled Summary Strip */}
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                <div className="bg-[#E6F6F0] text-[#059669] px-2.5 py-1.5 rounded-xl text-center">
                  <p className="font-extrabold">{kpis.deliveredOrders || 0}</p>
                  <p className="text-[10px] opacity-85">
                    Delivered ({kpis.totalOrders ? Math.round(((kpis.deliveredOrders || 0) / kpis.totalOrders) * 100) : 0}%)
                  </p>
                </div>
                <div className="bg-[#E0F2FE] text-[#0284C7] px-2.5 py-1.5 rounded-xl text-center">
                  <p className="font-extrabold">{kpis.activeOrders || 0}</p>
                  <p className="text-[10px] opacity-85">
                    Pending ({kpis.totalOrders ? Math.round(((kpis.activeOrders || 0) / kpis.totalOrders) * 100) : 0}%)
                  </p>
                </div>
                <div className="bg-[#FEE2E2] text-[#DC2626] px-2.5 py-1.5 rounded-xl text-center">
                  <p className="font-extrabold">{kpis.cancelledOrders || 0}</p>
                  <p className="text-[10px] opacity-85">
                    Cancelled ({kpis.totalOrders ? Math.round(((kpis.cancelledOrders || 0) / kpis.totalOrders) * 100) : 0}%)
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col 2xl:flex-row items-center gap-4 my-auto">
                <div className="w-44 h-44 relative shrink-0 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={orderStatusBreakdown.length ? orderStatusBreakdown : [{ name: 'No Orders', value: 1, pct: 100, amount: 0, color: '#E6DACB' }]}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={76}
                        paddingAngle={3}
                        minAngle={5}
                        dataKey="value"
                        onMouseLeave={() => setActiveStatusIdx(null)}
                      >
                        {(orderStatusBreakdown.length ? orderStatusBreakdown : [{ color: '#E6DACB' }]).map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.color}
                            stroke="#FFFFFF"
                            strokeWidth={activeStatusIdx === idx ? 3 : 1.5}
                            fillOpacity={activeStatusIdx === null || activeStatusIdx === idx ? 1 : 0.35}
                            onMouseEnter={() => setActiveStatusIdx(idx)}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const st = payload[0].payload;
                          return (
                            <div className="bg-[#0B2822] text-white px-4 py-3 rounded-xl shadow-2xl border border-emerald-400/25 text-xs space-y-1.5 z-50">
                              <p className="font-extrabold flex items-center gap-2 text-emerald-100">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                                <span>{st.name}</span>
                              </p>
                              <p className="flex justify-between gap-4 font-semibold">
                                <span className="text-white/75">Orders:</span>
                                <span className="font-black tabular-nums">{st.value} / {kpis.totalOrders || 0}</span>
                              </p>
                              <p className="flex justify-between gap-4 font-semibold">
                                <span className="text-white/75">Share:</span>
                                <span className="font-black text-[#FF9E80] tabular-nums">{st.pct}%</span>
                              </p>
                              <p className="flex justify-between gap-4 font-semibold">
                                <span className="text-white/75">Order Value:</span>
                                <span className="font-black text-emerald-300 tabular-nums">{formatFullINR(st.amount || 0)}</span>
                              </p>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                    {activeStatusIdx !== null && orderStatusBreakdown[activeStatusIdx] ? (
                      <>
                        <span className="text-xl font-black text-[#171717] leading-none">
                          {orderStatusBreakdown[activeStatusIdx].pct}%
                        </span>
                        <span className="text-[9.5px] font-bold text-[#064E45] uppercase mt-1 truncate max-w-[82px]">
                          {orderStatusBreakdown[activeStatusIdx].value} {orderStatusBreakdown[activeStatusIdx].name}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-2xl font-black text-[#171717] leading-none">{kpis.totalOrders || 0}</span>
                        <span className="text-[10px] font-bold text-[#7A7167] uppercase mt-1">Total Orders</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="w-full flex-1 min-w-0 space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar text-xs">
                  {orderStatusBreakdown.length === 0 ? (
                    <p className="text-xs text-[#8C847A]">No orders found in this date scope</p>
                  ) : (
                    orderStatusBreakdown.map((st, idx) => (
                      <div
                        key={st.name}
                        onMouseEnter={() => setActiveStatusIdx(idx)}
                        onMouseLeave={() => setActiveStatusIdx(null)}
                        title={`${st.name}: ${st.value} orders (${st.pct}%) • ${formatFullINR(st.amount || 0)}`}
                        className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                          activeStatusIdx === idx ? 'bg-[#FAF6EF]' : 'hover:bg-[#FAF6EF]/70'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                          <span className="text-[#3F3A34] font-semibold truncate">{st.name}</span>
                        </span>
                        <span className="font-bold text-[#171717] shrink-0 tabular-nums">
                          {st.value} <span className="text-[11px] text-[#7A7167] font-semibold">({st.pct}%)</span>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sub-Row B: 3-Col Analytics Strip (Category Perf, Sales/Sellers by Region, Monthly Category Trend) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
            {/* Category Performance */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#171717]">Category Performance</h3>
                  <p className="text-xs text-[#686868]">Revenue by product category</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/analytics')}
                  className="text-xs font-bold text-[#E85432] hover:text-[#064E45] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  <span>View Details</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                {categoryPerformance.length === 0 ? (
                  <p className="text-xs text-[#8C847A] py-4 text-center">No category sales data yet.</p>
                ) : (
                  categoryPerformance.map((cat) => {
                    const CatIcon = getCategoryIcon(cat.category);
                    return (
                      <div
                        key={cat.category}
                        title={`${cat.category}: ${formatFullINR(cat.revenue)} • ${cat.units} units sold • ${cat.productCount} live SKUs`}
                        className="group space-y-1.5 p-1.5 -mx-1.5 rounded-lg hover:bg-[#FAF6EF] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                          <span className="flex items-center gap-2 font-semibold text-[#2E2A26] min-w-0">
                            <CatIcon className="w-4 h-4 text-[#E85432] shrink-0" />
                            <span className="truncate">{cat.category}</span>
                          </span>
                          <span className="font-bold text-[#171717] tabular-nums shrink-0">
                            {cat.sharePct}%
                            <span className="text-[11px] text-[#7A7167] font-medium ml-1">({formatCompactINR(cat.revenue)})</span>
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#F2ECE2] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#064E45] to-[#10B981] rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(5, cat.sharePct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Sales & Sellers by Region (Hubs) */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#171717]">Sales by Region (Hubs)</h3>
                  <p className="text-xs text-[#686868]">Orders &amp; registered sellers</p>
                </div>

                <div className="flex items-center gap-1 bg-[#FAF6EF] p-0.5 rounded-xl border border-[#E6DACB] text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setRegionTab('hubs')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${regionTab === 'hubs' ? 'bg-[#064E45] text-white' : 'text-[#686868]'}`}
                  >
                    Hubs
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegionTab('sellers')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${regionTab === 'sellers' ? 'bg-[#FF6845] text-white' : 'text-[#686868]'}`}
                  >
                    Sellers
                  </button>
                </div>
              </div>

              <div className="space-y-3 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                {regionTab === 'hubs' ? (
                  regionalHubs.map((hub) => (
                    <div
                      key={hub.hubId}
                      title={`${hub.label}: ${formatFullINR(hub.revenue)} revenue • ${hub.sellers} sellers • ${hub.onlineWishmasters}/${hub.wishmasters} fleet online`}
                      className="space-y-1.5 p-1.5 -mx-1.5 rounded-lg hover:bg-[#FAF6EF] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                        <span className="flex items-center gap-1.5 font-semibold text-[#171717] min-w-0">
                          <MapPin className="w-4 h-4 text-[#E85432] shrink-0" />
                          <span className="truncate">{hub.label}</span>
                        </span>
                        <span className="font-bold text-[#064E45] shrink-0 tabular-nums">
                          {hub.orders} orders <span className="text-[11px] text-[#7A7167]">({hub.ordersSharePct}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#F2ECE2] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#064E45] to-[#14B8A6] rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(5, hub.ordersSharePct)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#7A7167] flex justify-between font-medium">
                        <span>{hub.sellers} registered sellers</span>
                        <span>{formatFullINR(hub.revenue)}</span>
                      </p>
                    </div>
                  ))
                ) : (sellerDirectory.byCity || []).length === 0 ? (
                  <p className="text-xs text-[#8C847A] py-4 text-center">No sellers registered yet.</p>
                ) : (
                  sellerDirectory.byCity.map((c) => {
                    const share = kpis.sellersTotal ? Math.round((c.total / kpis.sellersTotal) * 100) : 0;
                    return (
                      <div key={c.city} className="space-y-1.5 p-1.5 -mx-1.5 rounded-lg hover:bg-[#FAF6EF] transition-colors">
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                          <span className="flex items-center gap-1.5 font-semibold text-[#171717] min-w-0">
                            <Store className="w-4 h-4 text-[#FF6845] shrink-0" />
                            <span className="truncate">{c.city}</span>
                          </span>
                          <span className="font-bold text-[#171717] shrink-0">
                            {c.total} sellers ({c.approved} live)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#F2ECE2] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#FF6845] rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(6, share)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate('/live-map')}
                className="text-xs font-bold text-[#E85432] hover:text-[#064E45] inline-flex items-center gap-0.5 cursor-pointer pt-0.5"
              >
                <span>View Map</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Revenue Trend by Category Grouped BarChart */}
            <div className="lg:col-span-4 md:col-span-2 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] flex flex-col justify-between gap-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#171717]">Revenue Trend by Category</h3>
                  <p className="text-xs text-[#686868]">
                    {range === 'ALL' ? 'Last 30D vs prior sales' : 'Selected window vs prior period'}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 text-[11px] font-bold shrink-0">
                  <span className="flex items-center gap-1 text-[#064E45]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#064E45]" /> Current
                  </span>
                  <span className="flex items-center gap-1 text-[#E85432]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#FF8A6B]" /> Prior
                  </span>
                </div>
              </div>

              <div className="h-56 w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryMonthlyComparison.length ? categoryMonthlyComparison : [{ category: 'No Data', thisMonth: 0, lastMonth: 0, currentOrders: 0, prevOrders: 0 }]}
                    margin={{ top: 8, right: 6, left: -8, bottom: 0 }}
                    barCategoryGap="20%"
                    barGap={4}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFE7DC" />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#5C544B', fontWeight: 600 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#686868' }} tickLine={false} axisLine={false} tickFormatter={(v) => formatCompactINR(v)} allowDecimals={false} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="bg-[#0B2822] text-white px-4 py-3 rounded-xl shadow-2xl border border-emerald-400/20 text-xs space-y-1.5">
                            <p className="font-extrabold text-emerald-100">{row.fullCategory || row.category}</p>
                            <p className="flex justify-between gap-4 font-semibold">
                              <span className="text-emerald-300">● Current Period:</span>
                              <span className="font-black">{formatFullINR(row.thisMonth)} ({row.currentOrders || 0} ord)</span>
                            </p>
                            <p className="flex justify-between gap-4 font-semibold">
                              <span className="text-[#FF9E80]">● Prior Period:</span>
                              <span className="font-black">{formatFullINR(row.lastMonth)} ({row.prevOrders || 0} ord)</span>
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="thisMonth" name="Current" fill="#064E45" radius={[6, 6, 0, 0]} maxBarSize={20} />
                    <Bar dataKey="lastMonth" name="Prior" fill="#FF8A6B" radius={[6, 6, 0, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Sub-Row C: Recent Orders Table + Warehouse Stock Status */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Recent Orders Table */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-[#171717]">Recent Orders</h3>
                  <p className="text-xs text-[#686868] font-medium">Latest customer purchases across all sellers</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/orders')}
                  className="text-xs font-bold text-[#E85432] hover:text-[#064E45] inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>View All Orders</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {recentOrders.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#8C847A]">No orders found yet.</div>
              ) : (
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="border-b border-[#EFE7DC] text-[11px] sm:text-xs font-bold text-[#7A7167] uppercase tracking-wider">
                        <th className="py-2.5 pr-3">Order ID</th>
                        <th className="py-2.5 pr-3">Customer</th>
                        <th className="py-2.5 pr-3">Amount</th>
                        <th className="py-2.5 pr-3">Payment</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5 pr-3">Hub</th>
                        <th className="py-2.5 pr-3">Order Date</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5EFE6] text-xs sm:text-[13px]">
                      {recentOrders.map((ord) => {
                        const initial = (ord.customerName || 'C').charAt(0).toUpperCase();
                        const isOnline = ord.paymentMethod !== 'COD';
                        return (
                          <tr
                            key={ord._id}
                            onClick={() => setSelectedOrder(ord)}
                            className="hover:bg-[#FFF9F2] transition-colors cursor-pointer"
                          >
                            <td className="py-3 pr-3 font-mono font-bold text-[#E85432]">#{ord.shortId}</td>
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <span className="w-7 h-7 rounded-full bg-[#EFE7DC] text-[#4B443C] font-bold text-xs flex items-center justify-center shrink-0">
                                  {initial}
                                </span>
                                <span className="font-semibold text-[#171717] truncate max-w-[140px]">{ord.customerName}</span>
                              </div>
                            </td>
                            <td className="py-3 pr-3 font-extrabold text-[#171717] tabular-nums">
                              {formatFullINR(ord.amount)}
                            </td>
                            <td className="py-3 pr-3">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isOnline ? 'bg-[#E6F6F0] text-[#065F46]' : 'bg-[#FFF0E6] text-[#C2410C]'
                              }`}>
                                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                {isOnline ? ord.paymentMethod || 'Online' : 'COD'}
                              </span>
                            </td>
                            <td className="py-3 pr-3">
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeStyle(ord.status)}`}>
                                {ord.status || 'Packing'}
                              </span>
                            </td>
                            <td className="py-3 pr-3 font-semibold text-[#5C544B]">{ord.hubLabel}</td>
                            <td className="py-3 pr-3 text-[#686868] whitespace-nowrap text-xs">
                              {formatDateTimeIST(ord.date || Date.now())}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOrder(ord);
                                }}
                                aria-label={`Inspect order ${ord.shortId}`}
                                className="p-1.5 rounded-lg hover:bg-[#EFE7DC] text-[#5C544B] cursor-pointer"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Warehouse Stock Status */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] flex flex-col justify-between gap-3.5 min-w-0">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#171717]">Warehouse Stock Status</h3>
                    <p className="text-xs text-[#686868] font-medium">Real-time hub stock &amp; SKU readiness</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/list')}
                    className="text-xs font-bold text-[#E85432] hover:text-[#064E45] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                  >
                    <span>Inventory</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Live Aggregate Units & SKU Strip */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#E6F6F0] border border-[#BFE8D8] rounded-xl px-3 py-2">
                    <p className="text-[10.5px] font-bold text-[#065F46] uppercase">Total Hub Units</p>
                    <p className="text-base font-black text-[#064E45] tabular-nums">
                      {warehouseStockStatus.reduce((s, w) => s + Number(w.itemsCount || 0), 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="bg-[#FFF4EE] border border-[#FCD9C7] rounded-xl px-3 py-2">
                    <p className="text-[10.5px] font-bold text-[#C2410C] uppercase">Active Live SKUs</p>
                    <p className="text-base font-black text-[#E85432] tabular-nums">
                      {kpis.totalProducts || 0} Products
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {warehouseStockStatus.map((wh) => (
                  <div
                    key={wh.hubId}
                    title={`${wh.label}: ${wh.stockedSkus}/${wh.totalSkus || kpis.totalProducts || 0} SKUs stocked • ${wh.lowStockSkus || 0} low stock • ${wh.outOfStockSkus || 0} empty`}
                    className="space-y-2 p-3 rounded-xl bg-[#FFFBF6] border border-[#F1E8DC] hover:border-[#064E45]/35 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs sm:text-[13px]">
                      <span className="flex items-center gap-1.5 font-bold text-[#171717]">
                        <MapPin className="w-4 h-4 text-[#E85432] shrink-0" />
                        <span>{wh.label}</span>
                        {wh.ordersServed > 0 && (
                          <span className="text-[10px] font-bold bg-[#EFE7DC] text-[#4B443C] px-1.5 py-0.5 rounded-md">
                            {wh.ordersServed} ord
                          </span>
                        )}
                      </span>
                      <span className="font-semibold text-[#686868] tabular-nums">
                        {Number(wh.itemsCount || 0).toLocaleString('en-IN')} items{' '}
                        <strong className="text-[#064E45] font-extrabold ml-1">{wh.healthPct}%</strong>
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EDE3D6] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#064E45] to-[#10B981] rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(5, wh.healthPct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#7A7167]">
                      <span>{wh.stockedSkus || 0}/{wh.totalSkus || kpis.totalProducts || 0} SKUs stocked</span>
                      <span className={wh.lowStockSkus > 0 ? 'text-[#E85432] font-bold' : 'text-[#0E8A6D] font-bold'}>
                        {wh.lowStockSkus > 0 ? `${wh.lowStockSkus} low-stock` : `${wh.onlineWishmasters || 0} fleet live`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Dedicated Registered Sellers & City Origins Panel */}
          <SellerOriginsSection sellerDirectory={sellerDirectory} onNavigate={navigate} />
        </div>

        {/* RIGHT REAL-TIME OPERATIONS RAIL */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          {/* Live Activity Feed */}
          <div className="bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#171717]">Live Activity</h3>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#E6F6F0] text-[#065F46] px-2.5 py-0.5 rounded-full border border-[#BFE8D8]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                Live
              </span>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
              {liveActivity.length === 0 ? (
                <p className="text-xs text-[#8C847A] py-4 text-center">Waiting for portal events...</p>
              ) : (
                liveActivity.map((ev) => {
                  const EvIcon =
                    ev.type === 'seller'
                      ? Store
                      : ev.type === 'delivered'
                      ? CheckCircle2
                      : ev.type === 'product'
                      ? Package
                      : ShoppingBag;
                  const evColors =
                    ev.type === 'seller'
                      ? 'bg-[#FEF3C7] text-[#D97706]'
                      : ev.type === 'delivered'
                      ? 'bg-[#E6F6F0] text-[#0E8A6D]'
                      : ev.type === 'product'
                      ? 'bg-[#E0F2FE] text-[#0284C7]'
                      : 'bg-[#FFECE4] text-[#E85432]';

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => navigate(ev.route || '/orders')}
                      title={formatDateTimeIST(ev.timestamp)}
                      className="w-full text-left flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#FAF6EF] transition-colors cursor-pointer group"
                    >
                      <span className={`w-8 h-8 rounded-lg ${evColors} flex items-center justify-center shrink-0 mt-0.5`}>
                        <EvIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-[13px] font-bold text-[#171717] truncate group-hover:text-[#064E45]">{ev.title}</p>
                        <p className="text-[11px] text-[#686868] truncate">{ev.detail}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-[#8C847A] shrink-0 whitespace-nowrap">
                        {formatRelativeTime(ev.timestamp)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Portal Ops & Seller Queue Card */}
          <div className="bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#171717]">Portal Queues &amp; Fleet</h3>
              <button type="button" onClick={() => navigate('/sellers')} className="text-xs font-bold text-[#E85432] hover:underline cursor-pointer">
                View All
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-[13px]">
              <button
                type="button"
                onClick={() => navigate('/sellers')}
                className="w-full p-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F4ECE1] transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#E6F6F0] text-[#064E45] flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[#171717] truncate">Seller Verification</p>
                    <p className="text-[11px] text-[#686868] truncate">{kpis.activeSellers || 0} active across {kpis.sellerCitiesCount || 0} cities</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FF6845] text-white shrink-0">
                  {kpis.pendingSellers || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/delivery-partners')}
                className="w-full p-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F4ECE1] transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#FFECE4] text-[#E85432] flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[#171717] truncate">Delivery Fleet</p>
                    <p className="text-[11px] text-[#686868] truncate">{kpis.onlineWishmasters || 0} online / {kpis.approvedWishmasters || 0} approved</p>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[#0E8A6D] shrink-0">Live</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/product-approvals')}
                className="w-full p-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F4ECE1] transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[#171717] truncate">Product Approvals</p>
                    <p className="text-[11px] text-[#686868] truncate">{kpis.pendingProducts || 0} submissions pending</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#064E45] text-white shrink-0">
                  {kpis.pendingProducts || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/finances')}
                className="w-full p-3 rounded-xl bg-[#FAF6EF] hover:bg-[#F4ECE1] transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
                    <AlertCircle className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[#171717] truncate">Delayed &amp; Payouts</p>
                    <p className="text-[11px] text-[#686868] truncate">
                      {kpis.atRiskOrders || 0} orders &gt;48h • {kpis.pendingPayouts || 0} payouts
                    </p>
                  </div>
                </div>
                <Clock className="w-4 h-4 text-[#8C847A] shrink-0" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('/sellers')}
              className="w-full bg-[#064E45] hover:bg-[#043B34] text-white font-bold text-xs sm:text-[13px] py-3 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>Open Sellers &amp; Ops Hub</span>
            </button>
          </div>

          {/* Quick Actions 2x3 Tile Grid */}
          <div className="bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-3.5">
            <h3 className="text-base font-extrabold text-[#171717]">Quick Actions</h3>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: 'Add Product', icon: Package, color: 'text-[#064E45]', route: '/add' },
                { label: 'Approve Seller', icon: UserCheck, color: 'text-[#E85432]', route: '/sellers', badge: kpis.pendingSellers },
                { label: 'Flash Sale', icon: Flame, color: 'text-[#FF6845]', route: '/flash-sale' },
                { label: 'Orders', icon: ShoppingBag, color: 'text-[#064E45]', route: '/orders', badge: kpis.activeOrders },
                { label: 'Analytics', icon: BarChart3, color: 'text-[#0E8A6D]', route: '/analytics' },
                { label: 'Coupons', icon: Tag, color: 'text-[#E85432]', route: '/coupons' },
              ].map((act) => {
                const ActIcon = act.icon;
                return (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => navigate(act.route)}
                    className="relative p-3 rounded-xl border border-[#EFE7DC] bg-[#FFFDF9] hover:border-[#064E45]/40 hover:bg-[#FAF6EF] transition-all flex flex-col items-center justify-center gap-2 text-center cursor-pointer group"
                  >
                    {act.badge > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 bg-[#FF6845] text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-xs">
                        {act.badge}
                      </span>
                    )}
                    <ActIcon className={`w-5 h-5 ${act.color} group-hover:scale-110 transition-transform`} />
                    <span className="text-[11px] font-bold text-[#2E2A26] leading-tight">{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Order Quick-Inspect Modal */}
      <AdminOrderModal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        order={selectedOrder}
        currency={currency}
        onStatusUpdate={handleStatusUpdate}
        onDeleteOrder={handleDeleteOrder}
        wishmasters={approvedWishmasters}
        onAssignWishmaster={handleAssignWishmaster}
      />
    </div>
  );
};

export default Dashboard;
