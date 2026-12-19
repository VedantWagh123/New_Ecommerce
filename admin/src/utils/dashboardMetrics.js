// Utilities & client-side fallback aggregator for Real-Time Admin Dashboard

export const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning, Admin';
  if (hour < 17) return 'Good Afternoon, Admin';
  return 'Good Evening, Admin';
};

export const formatCompactINR = (val = 0) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`;
  if (Math.abs(num) >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (Math.abs(num) >= 1000) {
    const k = num / 1000;
    return Number.isInteger(k) ? `₹${k}K` : `₹${Number(k.toFixed(1))}K`;
  }
  return `₹${Math.round(num)}`;
};

export const formatFullINR = (val = 0) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

export const formatRelativeTime = (timestamp) => {
  if (!timestamp) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - Number(timestamp)) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

const getObjectIdTimestampMs = (id) => {
  if (!id || typeof id !== 'string' || id.length < 8) return Date.now();
  const hexSeconds = id.slice(0, 8);
  const parsed = parseInt(hexSeconds, 16);
  return Number.isNaN(parsed) ? Date.now() : parsed * 1000;
};

const inferCityLabel = (city = '', pincode = '') => {
  const cleanCity = String(city || '').trim();
  const cleanPin = String(pincode || '').trim();
  const lower = cleanCity.toLowerCase();
  if (lower.includes('nagpur') || cleanPin.startsWith('440')) return 'Nagpur';
  if (lower.includes('wardha') || cleanPin.startsWith('442')) return 'Wardha';
  if (lower.includes('dhamangaon') || lower.includes('dhamangoan') || cleanPin === '444709') return 'Dhamangaon';
  if (cleanCity) return cleanCity.charAt(0).toUpperCase() + cleanCity.slice(1);
  return 'Other / Online';
};

const normalizeCategoryLabel = (rawCategory, subCategory = '') => {
  let val = Array.isArray(rawCategory) ? (rawCategory[0] || '') : (rawCategory || '');
  val = String(val || subCategory || 'Others').trim();
  if (!val) return 'Others';
  const lower = val.toLowerCase();
  if (lower === 'men' || lower === "men's fashion") return "Men's Fashion";
  if (lower === 'women' || lower === "women's fashion") return "Women's Fashion";
  if (lower.includes('foot')) return 'Footwear';
  if (lower.includes('accessor')) return 'Accessories';
  if (lower.includes('kid')) return 'Kids';
  return val;
};

export const DISTINCT_STATUS_COLORS = {
  Delivered: '#059669',
  Packing: '#0284C7',
  Packed: '#38BDF8',
  'Ready for Pickup': '#F59E0B',
  'Ready to Ship': '#6366F1',
  Assigned: '#FB923C',
  Accepted: '#8B5CF6',
  'Accepted (Delivery)': '#EC4899',
  'Handed to Logistics': '#14B8A6',
  Shipped: '#1D4ED8',
  'In Transit': '#0F766E',
  'Out for Delivery': '#FF6845',
  Cancelled: '#EF4444',
  'Delivery Failed': '#BE123C',
  'Return Requested': '#A855F7',
  Returned: '#7E22CE',
};

const FALLBACK_PALETTE = ['#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];

// Mirrors backend /api/order/admin-dashboard if remote server hasn't redeployed yet
export const buildFallbackDashboardSummary = ({
  orders = [],
  products = [],
  pendingProducts = [],
  sellers = [],
  deliveryPartners = [],
  notifications = [],
  range = 'ALL',
  startDate = null,
  endDate = null,
}) => {
  const now = Date.now();
  const msInDay = 24 * 60 * 60 * 1000;
  let cutoff = 0;
  let windowEnd = now;
  let prevCutoff = 0;
  let prevWindowEnd = 0;
  let bucketMode = 'month';

  if (startDate != null && endDate != null && Number(endDate) >= Number(startDate)) {
    cutoff = Number(startDate);
    windowEnd = Number(endDate);
    const span = Math.max(msInDay, windowEnd - cutoff);
    prevWindowEnd = cutoff;
    prevCutoff = cutoff - span;
    bucketMode = span <= 36 * 60 * 60 * 1000 ? 'hour' : span <= 65 * msInDay ? 'day' : 'month';
  } else if (range === 'TODAY') {
    const dToday = new Date(now);
    dToday.setHours(0, 0, 0, 0);
    cutoff = dToday.getTime();
    prevWindowEnd = cutoff;
    prevCutoff = cutoff - msInDay;
    bucketMode = 'hour';
  } else if (range === '7D') {
    cutoff = now - 7 * msInDay;
    prevWindowEnd = cutoff;
    prevCutoff = cutoff - 7 * msInDay;
    bucketMode = 'day';
  } else if (range === '30D') {
    cutoff = now - 30 * msInDay;
    prevWindowEnd = cutoff;
    prevCutoff = cutoff - 30 * msInDay;
    bucketMode = 'day';
  } else if (range === '90D') {
    cutoff = now - 90 * msInDay;
    prevWindowEnd = cutoff;
    prevCutoff = cutoff - 90 * msInDay;
    bucketMode = 'day';
  } else if (range === '1Y') {
    cutoff = now - 365 * msInDay;
    prevWindowEnd = cutoff;
    prevCutoff = cutoff - 365 * msInDay;
    bucketMode = 'month';
  } else {
    cutoff = 0;
    prevWindowEnd = now - 30 * msInDay;
    prevCutoff = prevWindowEnd - 30 * msInDay;
    bucketMode = 'month';
  }

  const sortedOrders = [...orders].sort((a, b) => (b.date || 0) - (a.date || 0));

  const productMap = new Map();
  const sellerProductCounts = new Map();
  const approvedProducts = [];
  const catCatalogCounts = new Map();
  let rejectedCount = 0;

  products.forEach((p) => {
    productMap.set(String(p._id), p);
    if (p.sellerId) {
      const sKey = String(p.sellerId);
      sellerProductCounts.set(sKey, (sellerProductCounts.get(sKey) || 0) + 1);
    }
    if (p.approvalStatus === 'rejected') rejectedCount += 1;
    else if (p.approvalStatus !== 'pending') {
      approvedProducts.push(p);
      const cat = normalizeCategoryLabel(p.category, p.subCategory);
      catCatalogCounts.set(cat, (catCatalogCounts.get(cat) || 0) + 1);
    }
  });

  const sellerCityMap = new Map();
  let approvedSellers = 0;
  let pendingSellers = 0;
  let rejectedSellers = 0;
  let currentPeriodSellers = 0;
  let prevPeriodSellers = 0;

  const sellerList = sellers.map((s) => {
    const joinedAt = getObjectIdTimestampMs(String(s._id));
    const firstAddr = Array.isArray(s.addresses) && s.addresses.length > 0 ? s.addresses[0] : {};
    const resolvedCity = inferCityLabel(s.storeCity || firstAddr?.city, s.storePincode || firstAddr?.zipcode);
    const status = s.sellerStatus || 'pending';

    if (status === 'approved') approvedSellers += 1;
    else if (status === 'pending') pendingSellers += 1;
    else if (status === 'rejected') rejectedSellers += 1;

    if ((cutoff === 0 || joinedAt >= cutoff) && joinedAt <= windowEnd) currentPeriodSellers += 1;
    else if (prevCutoff > 0 && joinedAt >= prevCutoff && joinedAt < prevWindowEnd) prevPeriodSellers += 1;

    if (!sellerCityMap.has(resolvedCity)) {
      sellerCityMap.set(resolvedCity, { city: resolvedCity, total: 0, approved: 0, pending: 0, rejected: 0 });
    }
    const ce = sellerCityMap.get(resolvedCity);
    ce.total += 1;
    if (status === 'approved') ce.approved += 1;
    else if (status === 'pending') ce.pending += 1;
    else if (status === 'rejected') ce.rejected += 1;

    return {
      _id: s._id,
      name: s.name,
      email: s.email,
      storeName: s.storeName || s.name || 'Seller Store',
      storeCity: resolvedCity,
      storePincode: s.storePincode || '',
      storePhone: s.storePhone || '',
      storeLogo: s.storeLogo || '',
      sellerStatus: status,
      joinedAt,
      productsCount: sellerProductCounts.get(String(s._id)) || 0,
    };
  });

  const sellersByCity = Array.from(sellerCityMap.values()).sort((a, b) => b.total - a.total);
  const rangedOrders = sortedOrders.filter((o) => {
    const d = o.date || 0;
    return (cutoff === 0 || d >= cutoff) && d <= windowEnd;
  });
  const prevOrders = prevCutoff > 0 ? sortedOrders.filter((o) => (o.date || 0) >= prevCutoff && (o.date || 0) < prevWindowEnd) : [];
  const isCancelled = (o) => o.status === 'Cancelled' || o.status === 'Delivery Failed';

  let totalRevenue = 0;
  let deliveredOrders = 0;
  let activeOrders = 0;
  let cancelledOrders = 0;
  let atRiskOrders = 0;
  const statusCounts = {};
  const statusAmounts = {};
  const paymentBreakdown = { Online: 0, COD: 0 };
  const categoryPerfMap = new Map();
  const uniqueOrderCustomers = new Map();

  const coreHubs = [
    { hubId: 'WH_NAGPUR', label: 'Nagpur Hub', city: 'Nagpur' },
    { hubId: 'WH_WARDHA', label: 'Wardha Hub', city: 'Wardha' },
    { hubId: 'WH_DHAMANGAON', label: 'Dhamangaon Hub', city: 'Dhamangaon' },
  ];
  const hubStatsMap = new Map();
  coreHubs.forEach((h) => {
    hubStatsMap.set(h.hubId, {
      ...h,
      orders: 0,
      revenue: 0,
      sellers: sellerCityMap.get(h.city)?.total || 0,
      wishmasters: 0,
      onlineWishmasters: 0,
    });
  });

  deliveryPartners.forEach((dp) => {
    const city = inferCityLabel(dp.serviceCity);
    const match = Array.from(hubStatsMap.values()).find((h) => h.city.toLowerCase() === city.toLowerCase());
    if (match) {
      match.wishmasters += 1;
      if (dp.isDeliveryOnline) match.onlineWishmasters += 1;
    }
  });

  sortedOrders.forEach((o) => {
    if (o.userId) {
      const uid = String(o.userId);
      const prevTs = uniqueOrderCustomers.get(uid);
      const ts = o.date || now;
      if (!prevTs || ts < prevTs) uniqueOrderCustomers.set(uid, ts);
    }
  });

  rangedOrders.forEach((o) => {
    const st = o.status || 'Packing';
    statusCounts[st] = (statusCounts[st] || 0) + 1;
    statusAmounts[st] = (statusAmounts[st] || 0) + Number(o.amount || 0);

    if (o.paymentMethod === 'COD') paymentBreakdown.COD += 1;
    else paymentBreakdown.Online += 1;

    const cancelled = isCancelled(o);
    if (!cancelled) totalRevenue += Number(o.amount || 0);
    if (st === 'Delivered') deliveredOrders += 1;
    else if (cancelled || st === 'Returned') cancelledOrders += 1;
    else {
      activeOrders += 1;
      if (now - (o.date || now) > 48 * 60 * 60 * 1000 || o.returnStatus === 'Requested' || o.cancelStatus === 'Requested') {
        atRiskOrders += 1;
      }
    }

    let hubKey = o.assignedWarehouse;
    if (!hubKey || !hubStatsMap.has(hubKey)) {
      const cityLabel = inferCityLabel(o.address?.city, o.address?.zipcode);
      const found = Array.from(hubStatsMap.values()).find((h) => h.city.toLowerCase() === cityLabel.toLowerCase());
      hubKey = found ? found.hubId : cityLabel;
    }
    if (!hubStatsMap.has(hubKey)) {
      hubStatsMap.set(hubKey, {
        hubId: hubKey,
        label: hubKey === 'Other / Online' ? 'Other Cities' : `${hubKey} Hub`,
        city: hubKey,
        orders: 0,
        revenue: 0,
        sellers: sellerCityMap.get(hubKey)?.total || 0,
        wishmasters: 0,
        onlineWishmasters: 0,
      });
    }
    const hObj = hubStatsMap.get(hubKey);
    hObj.orders += 1;
    if (!cancelled) hObj.revenue += Number(o.amount || 0);

    if (!cancelled && Array.isArray(o.items)) {
      o.items.forEach((item) => {
        const pFallback = item.productId ? productMap.get(String(item.productId)) : null;
        const cat = normalizeCategoryLabel(item.category || pFallback?.category, item.subCategory || pFallback?.subCategory);
        const qty = Number(item.quantity || 1);
        const rev = Number(item.price || 0) * qty;
        if (!categoryPerfMap.has(cat)) categoryPerfMap.set(cat, { category: cat, revenue: 0, units: 0, productCount: 0 });
        const ce = categoryPerfMap.get(cat);
        ce.revenue += rev;
        ce.units += qty;
      });
    }
  });

  approvedProducts.forEach((p) => {
    const cat = normalizeCategoryLabel(p.category, p.subCategory);
    if (!categoryPerfMap.has(cat)) categoryPerfMap.set(cat, { category: cat, revenue: 0, units: 0, productCount: 0 });
    categoryPerfMap.get(cat).productCount += 1;
  });

  const totalCatRev = Array.from(categoryPerfMap.values()).reduce((s, c) => s + c.revenue, 0);
  const categoryPerformance = Array.from(categoryPerfMap.values())
    .sort((a, b) => b.revenue - a.revenue || b.productCount - a.productCount)
    .slice(0, 5)
    .map((c) => ({ ...c, sharePct: totalCatRev > 0 ? Number(((c.revenue / totalCatRev) * 100).toFixed(1)) : 0 }));

  const periodAStart = cutoff > 0 ? cutoff : now - 30 * msInDay;
  const periodAEnd = windowEnd;
  const periodBSpan = Math.max(7 * msInDay, periodAEnd - periodAStart);
  const periodBEnd = periodAStart;
  const periodBStart = cutoff > 0 ? periodBEnd - periodBSpan : 0;

  const catMonthMap = new Map();
  const ensureCatBucket = (shortName, fullCategory) => {
    if (!catMonthMap.has(shortName)) {
      catMonthMap.set(shortName, { category: shortName, fullCategory, thisMonth: 0, lastMonth: 0, currentOrders: 0, prevOrders: 0 });
    }
    return catMonthMap.get(shortName);
  };
  approvedProducts.forEach((p) => {
    const cat = normalizeCategoryLabel(p.category, p.subCategory);
    ensureCatBucket(cat.replace("'s Fashion", '').replace('Accessories', 'Access.'), cat);
  });

  sortedOrders.forEach((o) => {
    if (isCancelled(o) || !Array.isArray(o.items)) return;
    const oDate = o.date || 0;
    const isPeriodA = oDate >= periodAStart && oDate <= periodAEnd;
    const isPeriodB = !isPeriodA && (periodBStart === 0 ? oDate < periodBEnd : oDate >= periodBStart && oDate < periodBEnd);
    if (!isPeriodA && !isPeriodB) return;

    const seen = new Set();
    o.items.forEach((item) => {
      const pFallback = item.productId ? productMap.get(String(item.productId)) : null;
      const cat = normalizeCategoryLabel(item.category || pFallback?.category, item.subCategory || pFallback?.subCategory);
      const shortName = cat.replace("'s Fashion", '').replace('Accessories', 'Access.');
      const entry = ensureCatBucket(shortName, cat);
      const rev = Number(item.price || 0) * Number(item.quantity || 1);
      if (isPeriodA) {
        entry.thisMonth += rev;
        if (!seen.has(shortName)) entry.currentOrders += 1;
      } else {
        entry.lastMonth += rev;
        if (!seen.has(shortName)) entry.prevOrders += 1;
      }
      seen.add(shortName);
    });
  });
  const categoryMonthlyComparison = Array.from(catMonthMap.values())
    .sort((a, b) => b.thisMonth + b.lastMonth - (a.thisMonth + a.lastMonth))
    .slice(0, 5);

  const salesTrend = [];
  if (bucketMode === 'hour') {
    const startHr = new Date(cutoff || now);
    startHr.setMinutes(0, 0, 0);
    const hrMap = new Map();
    for (let i = 0; i < 12; i++) {
      const ts = startHr.getTime() + i * 2 * 60 * 60 * 1000;
      const dObj = new Date(ts);
      const label = dObj.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
      const entry = { key: i, date: label, fullDate: `${dObj.toDateString()} • ${label}`, revenue: 0, orders: 0, delivered: 0 };
      hrMap.set(i, entry);
      salesTrend.push(entry);
    }
    rangedOrders.forEach((o) => {
      const idx = Math.min(11, Math.max(0, Math.floor(((o.date || now) - startHr.getTime()) / (2 * 60 * 60 * 1000))));
      const bucket = hrMap.get(idx);
      if (!bucket) return;
      bucket.orders += 1;
      if (o.status === 'Delivered') bucket.delivered += 1;
      if (!isCancelled(o)) bucket.revenue += Number(o.amount || 0);
    });
  } else if (bucketMode === 'day') {
    const spanDays = Math.min(92, Math.max(2, Math.ceil((windowEnd - cutoff) / msInDay)));
    const startDay = new Date(windowEnd - (spanDays - 1) * msInDay);
    startDay.setHours(0, 0, 0, 0);
    const dayMap = new Map();
    for (let i = 0; i < spanDays; i++) {
      const ts = startDay.getTime() + i * msInDay;
      const dObj = new Date(ts);
      const key = `${dObj.getFullYear()}-${dObj.getMonth()}-${dObj.getDate()}`;
      const entry = {
        key,
        date: dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        fullDate: dObj.toDateString(),
        revenue: 0,
        orders: 0,
        delivered: 0,
      };
      dayMap.set(key, entry);
      salesTrend.push(entry);
    }
    rangedOrders.forEach((o) => {
      const dObj = new Date(o.date || now);
      const bucket = dayMap.get(`${dObj.getFullYear()}-${dObj.getMonth()}-${dObj.getDate()}`);
      if (!bucket) return;
      bucket.orders += 1;
      if (o.status === 'Delivered') bucket.delivered += 1;
      if (!isCancelled(o)) bucket.revenue += Number(o.amount || 0);
    });
  } else {
    const endD = new Date(windowEnd);
    let startD = cutoff > 0
      ? new Date(cutoff)
      : new Date(rangedOrders.length ? Math.min(...rangedOrders.map((o) => o.date || windowEnd)) : windowEnd - 5 * 30 * msInDay);
    startD = new Date(startD.getFullYear(), startD.getMonth(), 1);
    const minMonthsD = new Date(endD.getFullYear(), endD.getMonth() - 5, 1);
    if (startD > minMonthsD) startD = minMonthsD;

    const monthMap = new Map();
    let cur = new Date(startD.getFullYear(), startD.getMonth(), 1);
    const endMonth = new Date(endD.getFullYear(), endD.getMonth(), 1);
    let guard = 0;
    while (cur <= endMonth && guard < 24) {
      const key = `${cur.getFullYear()}-${cur.getMonth()}`;
      const entry = {
        key,
        date: cur.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        fullDate: cur.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        revenue: 0,
        orders: 0,
        delivered: 0,
      };
      monthMap.set(key, entry);
      salesTrend.push(entry);
      cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      guard += 1;
    }
    rangedOrders.forEach((o) => {
      const dObj = new Date(o.date || now);
      const bucket = monthMap.get(`${dObj.getFullYear()}-${dObj.getMonth()}`);
      if (!bucket) return;
      bucket.orders += 1;
      if (o.status === 'Delivered') bucket.delivered += 1;
      if (!isCancelled(o)) bucket.revenue += Number(o.amount || 0);
    });
  }

  const buildTimestampSparkline = (timestamps, fallbackSeries = []) => {
    const validTs = timestamps.filter((t) => Number.isFinite(t) && t > 0);
    if (validTs.length > 0) {
      const minTs = Math.min(...validTs);
      const maxTs = Math.max(now, ...validTs);
      const span = Math.max(7 * msInDay, maxTs - minTs);
      const step = span / 7;
      const startBase = maxTs - span;
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const edge = startBase + i * step;
        const dObj = new Date(edge);
        pts.push({
          label: dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          value: validTs.filter((t) => t <= edge + 1000).length,
        });
      }
      if (new Set(pts.map((p) => p.value)).size > 1) return pts;
    }
    return fallbackSeries.length ? fallbackSeries : [{ label: 'Total', value: validTs.length }];
  };

  const prevRevenue = prevOrders.filter((o) => !isCancelled(o)).reduce((s, o) => s + Number(o.amount || 0), 0);
  const calcGrowth = (c, p) => (p === 0 ? (c > 0 ? 100 : 0) : Number((((c - p) / p) * 100).toFixed(1)));

  const orderStatusBreakdown = Object.entries(statusCounts)
    .map(([name, value], idx) => ({
      name,
      value,
      amount: Math.round(statusAmounts[name] || 0),
      pct: rangedOrders.length > 0 ? Number(((value / rangedOrders.length) * 100).toFixed(1)) : 0,
      color: DISTINCT_STATUS_COLORS[name] || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length],
    }))
    .sort((a, b) => b.value - a.value);

  const whTotals = new Map();
  coreHubs.forEach((h) => {
    const hs = hubStatsMap.get(h.hubId);
    whTotals.set(h.hubId, { hubId: h.hubId, label: h.label, city: h.city, itemsCount: 0, stockedSkus: 0, lowStockSkus: 0, outOfStockSkus: 0, ordersServed: hs?.orders || 0, onlineWishmasters: hs?.onlineWishmasters || 0 });
  });
  approvedProducts.forEach((p) => {
    if (Array.isArray(p.warehouseInventory) && p.warehouseInventory.length > 0) {
      p.warehouseInventory.forEach((wh) => {
        if (!wh?.warehouseId) return;
        if (!whTotals.has(wh.warehouseId)) {
          const hs = hubStatsMap.get(wh.warehouseId);
          whTotals.set(wh.warehouseId, { hubId: wh.warehouseId, label: wh.warehouseId.replace('WH_', '') + ' Hub', city: wh.warehouseId, itemsCount: 0, stockedSkus: 0, lowStockSkus: 0, outOfStockSkus: 0, ordersServed: hs?.orders || 0, onlineWishmasters: hs?.onlineWishmasters || 0 });
        }
        const e = whTotals.get(wh.warehouseId);
        let qty = Number(wh.stock || 0);
        if (qty === 0 && wh.stockMap && typeof wh.stockMap === 'object') {
          qty = Object.values(wh.stockMap).reduce((s, v) => s + Number(v || 0), 0);
        }
        e.itemsCount += qty;
        if (qty > 0) e.stockedSkus += 1;
        else e.outOfStockSkus += 1;
        if (qty > 0 && qty < 15) e.lowStockSkus += 1;
      });
    } else if (p.stock && typeof p.stock === 'object') {
      const legacyQty = Object.values(p.stock).reduce((s, v) => s + Number(v || 0), 0);
      if (legacyQty > 0) {
        whTotals.forEach((e) => {
          e.itemsCount += Math.round(legacyQty / Math.max(1, whTotals.size));
          e.stockedSkus += 1;
        });
      }
    }
  });

  const approvedCountSafe = Math.max(1, approvedProducts.length);
  const warehouseStockStatus = Array.from(whTotals.values()).map((w) => ({
    ...w,
    totalSkus: approvedProducts.length,
    unallocatedSkus: Math.max(0, approvedProducts.length - w.stockedSkus - w.outOfStockSkus),
    healthPct: Math.min(100, Math.round((w.stockedSkus / approvedCountSafe) * 100)),
  }));

  const recentOrders = rangedOrders.slice(0, 8).map((o) => ({
    ...o,
    shortId: String(o._id).slice(-6).toUpperCase(),
    customerName: `${o.address?.firstName || 'Customer'} ${o.address?.lastName || ''}`.trim(),
    city: inferCityLabel(o.address?.city, o.address?.zipcode),
    hubLabel: inferCityLabel(o.address?.city, o.address?.zipcode),
    itemsCount: Array.isArray(o.items) ? o.items.length : 0,
  }));

  const rawEvents = [];
  rangedOrders.slice(0, 5).forEach((o) => {
    rawEvents.push({
      id: `ord-${o._id}`,
      type: o.status === 'Delivered' ? 'delivered' : 'order',
      title: `Order #${String(o._id).slice(-6).toUpperCase()} (${o.status || 'Packing'})`,
      detail: `${o.address?.firstName || 'Customer'} • ₹${Number(o.amount || 0).toLocaleString('en-IN')}`,
      timestamp: o.date || now,
      route: '/orders',
    });
  });
  sellerList.slice(0, 4).forEach((s) => {
    rawEvents.push({
      id: `sel-${s._id}`,
      type: 'seller',
      title: `Seller ${s.storeName} (${s.sellerStatus})`,
      detail: `${s.storeCity} • ${s.productsCount} products`,
      timestamp: s.joinedAt,
      route: '/sellers',
    });
  });
  notifications.slice(0, 3).forEach((n) => {
    rawEvents.push({
      id: `notif-${n._id}`,
      type: 'alert',
      title: n.title,
      detail: n.message,
      timestamp: n.createdAt || now,
      route: n.orderId ? '/orders' : '/dashboard',
    });
  });

  const revGrowth = calcGrowth(totalRevenue, prevRevenue);
  const topCat = categoryPerformance[0];
  const onlineWishmasters = deliveryPartners.filter((d) => d.isDeliveryOnline).length;
  const approvedWishmasters = deliveryPartners.filter((d) => d.deliveryStatus === 'approved').length;

  const yearSet = new Set([new Date(now).getFullYear()]);
  sortedOrders.forEach((o) => { if (o.date) yearSet.add(new Date(o.date).getFullYear()); });
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  const revenueSpark = salesTrend.slice(-10).map((p) => ({ label: p.date, value: Math.round(p.revenue) }));
  const ordersSpark = salesTrend.slice(-10).map((p) => ({ label: p.date, value: p.orders }));
  const prodCatSparkFallback = Array.from(catCatalogCounts.entries()).map(([label, value]) => ({ label, value }));
  const sellerCitySparkFallback = sellersByCity.map((c) => ({ label: c.city, value: c.total }));
  const customerHubFallback = Array.from(hubStatsMap.values()).filter((h) => h.orders > 0).map((h) => ({ label: h.city, value: h.orders }));

  return {
    success: true,
    isFallback: true,
    generatedAt: now,
    range,
    availableYears,
    kpis: {
      totalRevenue: Math.round(totalRevenue),
      prevRevenue: Math.round(prevRevenue),
      revenueGrowthPct: revGrowth,
      avgOrderValue: rangedOrders.length > 0 ? Math.round(totalRevenue / Math.max(1, rangedOrders.length - cancelledOrders)) : 0,
      totalOrders: rangedOrders.length,
      ordersGrowthPct: calcGrowth(rangedOrders.length, prevOrders.length),
      deliveredOrders,
      activeOrders,
      cancelledOrders,
      atRiskOrders,
      totalProducts: approvedProducts.length,
      allCatalogProducts: products.length,
      pendingProducts: pendingProducts.length,
      rejectedProducts: rejectedCount,
      newProductsInRange: products.length,
      sellersTotal: sellerList.length,
      activeSellers: approvedSellers,
      pendingSellers,
      rejectedSellers,
      sellerCitiesCount: sellersByCity.length,
      sellerGrowthPct: calcGrowth(currentPeriodSellers, prevPeriodSellers),
      totalCustomers: uniqueOrderCustomers.size,
      newCustomersInRange: uniqueOrderCustomers.size,
      deliveryPartnersTotal: deliveryPartners.length,
      approvedWishmasters,
      onlineWishmasters,
      pendingPayouts: 0,
    },
    sparklines: {
      revenue: revenueSpark,
      orders: ordersSpark,
      products: buildTimestampSparkline(
        approvedProducts.map((p) => p.date || getObjectIdTimestampMs(String(p._id))),
        prodCatSparkFallback
      ),
      sellers: buildTimestampSparkline(sellerList.map((s) => s.joinedAt), sellerCitySparkFallback),
      customers: buildTimestampSparkline(Array.from(uniqueOrderCustomers.values()), customerHubFallback),
    },
    salesTrend,
    orderStatusBreakdown,
    paymentBreakdown,
    categoryPerformance,
    categoryMonthlyComparison,
    regionalHubs: Array.from(hubStatsMap.values()).map((h) => ({
      ...h,
      ordersSharePct: Number(((h.orders / (rangedOrders.length || 1)) * 100).toFixed(1)),
    })),
    warehouseStockStatus,
    sellerDirectory: { byCity: sellersByCity, list: sellerList },
    deliveryPartners,
    recentOrders,
    liveActivity: rawEvents.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 8),
    insights: [
      { id: 'sales', tone: revGrowth >= 0 ? 'emerald' : 'coral', text: `Total revenue ₹${Math.round(totalRevenue).toLocaleString('en-IN')} across ${rangedOrders.length} orders`, route: '/analytics' },
      { id: 'category', tone: 'emerald', text: topCat ? `${topCat.category} leading (${topCat.sharePct}% revenue share)` : 'Catalog tracking active', route: '/list' },
      { id: 'risk', tone: (pendingSellers + pendingProducts.length + atRiskOrders) > 0 ? 'coral' : 'emerald', text: `${atRiskOrders} orders active >48h • ${pendingSellers} seller reviews`, route: '/sellers' },
    ],
  };
};
