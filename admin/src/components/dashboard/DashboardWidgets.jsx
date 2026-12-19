/* eslint-disable react/prop-types */
import { useState, useMemo, useRef, useEffect } from 'react';
import {
  AreaChart,
  Area,
  YAxis,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from 'recharts';
import {
  Calendar,
  MapPin,
  Store,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  ChevronDown,
  Package,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { formatDateOnlyIST } from '../../utils/formatIST';
import { formatFullINR, getTimeGreeting } from '../../utils/dashboardMetrics';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DashboardChartTooltip = ({ active, payload, label, mode = 'currency' }) => {
  if (!active || !payload || !payload.length) return null;
  const firstPoint = payload[0]?.payload;
  return (
    <div className="bg-[#0B2822] text-white px-4 py-3 rounded-xl shadow-[0_12px_30px_rgba(6,78,69,0.28)] border border-emerald-400/20 text-xs sm:text-[13px] space-y-1.5 pointer-events-none">
      <p className="font-bold text-emerald-100">{firstPoint?.fullDate || label || firstPoint?.label}</p>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-5 font-medium">
          <span className="flex items-center gap-1.5 text-white/85">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.color || '#10B981' }} />
            <span>{entry.name}:</span>
          </span>
          <span className="font-extrabold tabular-nums">
            {mode === 'count' || String(entry.dataKey).toLowerCase().includes('order')
              ? Number(entry.value || 0).toLocaleString('en-IN')
              : formatFullINR(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

export const KpiSparkCard = ({
  title,
  value,
  subText,
  deltaPositive = true,
  icon: Icon,
  iconBg = 'bg-[#FFECE4]',
  iconColor = 'text-[#FF6845]',
  strokeColor = '#0E8A6D',
  fillId = 'kpiGrad',
  sparkData = [],
  tooltipMode = 'currency',
  onClick,
  hoverHint,
}) => {
  return (
    <div
      onClick={onClick}
      title={hoverHint || title}
      className="bg-white rounded-2xl border border-[#EDE3D6] p-4 sm:p-5 shadow-[0_2px_10px_rgba(6,78,69,0.04)] hover:shadow-[0_12px_26px_rgba(6,78,69,0.09)] hover:border-[#064E45]/35 transition-all duration-300 flex flex-col justify-between gap-3 group cursor-pointer min-w-0"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-11 h-11 rounded-full ${iconBg} ${iconColor} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
            <Icon className="w-5 h-5" strokeWidth={2.1} />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-semibold text-[#5E574F] truncate">{title}</p>
            <h3 className="text-2xl sm:text-[26px] font-black text-[#171717] tracking-tight tabular-nums leading-tight mt-0.5">
              {value}
            </h3>
          </div>
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 pt-0.5">
        <p className={`text-xs font-bold flex items-center gap-1 truncate ${deltaPositive ? 'text-[#0E8A6D]' : 'text-[#E85432]'}`}>
          {deltaPositive ? <TrendingUp className="w-3.5 h-3.5 shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 shrink-0" />}
          <span className="truncate">{subText}</span>
        </p>

        <div className="w-24 h-10 shrink-0" onClick={(e) => e.stopPropagation()}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData.length ? sparkData : [{ label: 'Now', value: 0 }]} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.34} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <YAxis
                hide
                domain={[
                  (dataMin) => Math.max(0, Math.floor(dataMin * 0.72)),
                  (dataMax) => Math.ceil(dataMax * 1.12) + 1,
                ]}
              />
              <RechartsTooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload;
                  return (
                    <div className="bg-[#0B2822] text-white px-2.5 py-1.5 rounded-lg text-[11px] font-bold shadow-md whitespace-nowrap">
                      {pt.label}: {tooltipMode === 'currency' ? formatFullINR(pt.value) : pt.value}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={strokeColor}
                strokeWidth={2.2}
                fill={`url(#${fillId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export const HeroGreetingBanner = ({
  isSocketConnected,
  lastUpdatedText,
  availableYears = [],
  dateLabel = 'All Time Data',
  range = 'ALL',
  onSelectPreset,
  onSelectYearMonth,
  onSelectSingleDate,
  onSelectCustomRange,
}) => {
  const [openPicker, setOpenPicker] = useState(false);
  const [pickedYear, setPickedYear] = useState(new Date().getFullYear());
  const [pickedMonth, setPickedMonth] = useState('ALL');
  const [singleDate, setSingleDate] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const popoverRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setOpenPicker(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const yearsList = availableYears.length ? availableYears : [new Date().getFullYear()];

  return (
    <div className="bg-gradient-to-r from-[#FFF9F2] via-[#FDF2E9] to-[#FCE4D8] rounded-2xl border border-[#EDE2D4] px-6 py-5 shadow-[0_2px_12px_rgba(6,78,69,0.03)] relative flex items-center justify-between gap-4 h-full">
      <div className="space-y-2 relative z-20 min-w-0">
        <h1 className="text-2xl sm:text-[28px] font-black text-[#171717] tracking-tight flex items-center gap-2 flex-wrap">
          <span>{getTimeGreeting()}</span>
          <span aria-hidden="true">👋</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#5C544B] font-medium">
          Here&apos;s what&apos;s happening with Forever Fashion across all portals.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1" ref={popoverRef}>
          {/* Interactive Date / Year / Month Selector Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPicker((prev) => !prev)}
              className="inline-flex items-center gap-2 bg-white hover:bg-[#FFFDF9] border border-[#DFD1C0] hover:border-[#064E45] text-[#171717] px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs transition-all cursor-pointer"
              title="Click to filter dashboard by Date, Month, Year, or Custom Range"
            >
              <Calendar className="w-3.5 h-3.5 text-[#FF6845]" />
              <span>{dateLabel}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-[#686868] transition-transform ${openPicker ? 'rotate-180' : ''}`} />
            </button>

            {openPicker && (
              <div className="absolute left-0 top-full mt-2 w-[310px] sm:w-[340px] bg-white border border-[#EDE2D4] rounded-2xl shadow-2xl p-4 z-50 space-y-3.5 text-xs">
                <div className="flex items-center justify-between border-b border-[#F3ECE2] pb-2">
                  <span className="font-extrabold text-[#171717]">Filter by Date / Month / Year</span>
                  {range !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPreset('ALL');
                        setSingleDate('');
                        setFromDate('');
                        setToDate('');
                        setOpenPicker(false);
                      }}
                      className="text-[11px] font-bold text-[#E85432] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset All
                    </button>
                  )}
                </div>

                {/* Quick Presets */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'ALL', label: 'All Time' },
                    { id: 'TODAY', label: 'Today' },
                    { id: '7D', label: 'Last 7D' },
                    { id: '30D', label: 'Last 30D' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onSelectPreset(p.id);
                        setOpenPicker(false);
                      }}
                      className={`py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                        range === p.id ? 'bg-[#064E45] text-white' : 'bg-[#FAF6EF] text-[#4B443C] hover:bg-[#EFE7DC]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Year & Month Selector */}
                <div className="space-y-1.5 pt-1 border-t border-[#F3ECE2]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A7167]">View Whole Year or Month</p>
                  <div className="flex gap-2">
                    <select
                      value={pickedYear}
                      onChange={(e) => setPickedYear(Number(e.target.value))}
                      className="flex-1 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl px-2.5 py-1.5 font-bold text-[#171717] outline-none focus:border-[#064E45]"
                    >
                      {yearsList.map((yr) => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                    <select
                      value={pickedMonth}
                      onChange={(e) => setPickedMonth(e.target.value)}
                      className="flex-1 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl px-2.5 py-1.5 font-bold text-[#171717] outline-none focus:border-[#064E45]"
                    >
                      <option value="ALL">Full Year</option>
                      {MONTHS.map((m, idx) => (
                        <option key={m} value={idx}>{m}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectYearMonth(pickedYear, pickedMonth);
                        setOpenPicker(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#064E45] hover:bg-[#043B34] text-white font-bold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>

                {/* Specific Single Date */}
                <div className="space-y-1.5 pt-1 border-t border-[#F3ECE2]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A7167]">Specific Date</p>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={singleDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSingleDate(val);
                        if (val) {
                          onSelectSingleDate(val);
                          setOpenPicker(false);
                        }
                      }}
                      className="flex-1 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl px-2.5 py-1.5 font-bold text-[#171717] outline-none focus:border-[#064E45]"
                    />
                  </div>
                </div>

                {/* Custom From - To Date Range */}
                <div className="space-y-1.5 pt-1 border-t border-[#F3ECE2]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A7167]">Custom Date Range</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="bg-[#FAF6EF] border border-[#E6DACB] rounded-xl px-2 py-1.5 text-[11px] font-bold text-[#171717] outline-none focus:border-[#064E45]"
                    />
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="bg-[#FAF6EF] border border-[#E6DACB] rounded-xl px-2 py-1.5 text-[11px] font-bold text-[#171717] outline-none focus:border-[#064E45]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!fromDate || !toDate || fromDate > toDate}
                    onClick={() => {
                      onSelectCustomRange(fromDate, toDate);
                      setOpenPicker(false);
                    }}
                    className="w-full py-1.5 rounded-xl bg-[#FF6845] hover:bg-[#E85432] disabled:opacity-45 text-white font-bold cursor-pointer transition-colors"
                  >
                    Apply Date Range
                  </button>
                </div>
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 bg-[#E6F6F0] border border-[#BFE8D8] text-[#065F46] px-3 py-1.5 rounded-full text-xs font-bold">
            <span className={`w-2 h-2 rounded-full ${isSocketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span>{isSocketConnected ? 'Live Store Sync' : 'Live Polling'}</span>
            {lastUpdatedText && <span className="text-[11px] font-medium opacity-75">• {lastUpdatedText}</span>}
          </span>
        </div>
      </div>

      {/* Decorative Shopping Bags & Leaf Motif (Clipped Safely Inside Card Bounds) */}
      <div className="hidden md:flex items-end gap-2 shrink-0 select-none pointer-events-none pr-3 overflow-hidden" aria-hidden="true">
        <svg viewBox="0 0 190 102" className="w-48 h-28">
          <path d="M18 96C6 69 14 42 36 28C40 50 36 76 22 96Z" fill="#0E6B58" opacity="0.88" />
          <path d="M28 98C24 72 38 48 60 40C58 64 46 84 30 98Z" fill="#20947A" opacity="0.72" />
          <rect x="66" y="30" width="56" height="66" rx="9" fill="#FF7A59" />
          <path d="M81 30C81 17 107 17 107 30" stroke="#064E45" strokeWidth="3.8" fill="none" strokeLinecap="round" />
          <text x="94" y="68" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#FFF7ED" letterSpacing="1">FOREVER</text>
          <rect x="124" y="45" width="42" height="51" rx="7" fill="#0B5D4B" />
          <path d="M135 45C135 35 155 35 155 45" stroke="#FF8A6B" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <circle cx="172" cy="24" r="15" fill="#FFD9C8" opacity="0.7" />
        </svg>
      </div>
    </div>
  );
};

export const StoreInsightsCard = ({ insights = [], onNavigate }) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EDE3D6] p-4 sm:p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] flex flex-col justify-between gap-2.5 h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FF6845]" />
          <h3 className="text-base font-extrabold text-[#171717]">Live Insights</h3>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-[#FFECE4] text-[#E85432] px-2.5 py-0.5 rounded-full">
            Realtime
          </span>
        </div>
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#FF6845] to-[#FFB199] text-white flex items-center justify-center text-xs font-black shadow-xs">
          AI
        </div>
      </div>

      <div className="space-y-1.5">
        {insights.map((ins) => (
          <button
            key={ins.id}
            type="button"
            onClick={() => ins.route && onNavigate(ins.route)}
            className="w-full text-left flex items-start gap-2.5 text-xs sm:text-[13px] text-[#3F3A34] hover:bg-[#FFF8EF] p-1.5 rounded-lg transition-colors cursor-pointer group"
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[11px] font-black ${
              ins.tone === 'coral' ? 'bg-[#FFECE4] text-[#E85432]' : 'bg-[#E6F6F0] text-[#0E8A6D]'
            }`}>
              ↗
            </span>
            <span className="font-medium leading-snug flex-1 group-hover:text-[#064E45]">{ins.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const SellerOriginsSection = ({ sellerDirectory, onNavigate }) => {
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const cities = sellerDirectory?.byCity || [];
  const allSellers = useMemo(() => sellerDirectory?.list || [], [sellerDirectory?.list]);

  const filteredSellers = useMemo(() => {
    return allSellers.filter((s) => {
      const cityOk = selectedCity === 'ALL' || s.storeCity === selectedCity;
      const statusOk = statusFilter === 'ALL' || s.sellerStatus === statusFilter;
      return cityOk && statusOk;
    });
  }, [allSellers, selectedCity, statusFilter]);

  return (
    <div className="bg-white rounded-2xl border border-[#EDE3D6] p-5 shadow-[0_2px_10px_rgba(6,78,69,0.03)] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F3ECE2] pb-3.5">
        <div>
          <h3 className="text-lg font-extrabold text-[#171717] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#064E45]" />
            <span>Registered Sellers &amp; Registration Cities</span>
          </h3>
          <p className="text-xs text-[#686868] font-medium mt-0.5">
            Real-time merchant directory across all cities ({allSellers.length} total sellers registered)
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/sellers')}
          className="text-xs font-bold text-[#E85432] hover:text-[#064E45] inline-flex items-center gap-1 self-start sm:self-auto cursor-pointer"
        >
          <span>Manage All Sellers</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* City Summary Pills + Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCity('ALL')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
              selectedCity === 'ALL'
                ? 'bg-[#064E45] text-white border-[#064E45]'
                : 'bg-[#FFF9F2] text-[#4B443C] border-[#E8DDD0] hover:border-[#064E45]/40'
            }`}
          >
            All Cities ({allSellers.length})
          </button>

          {cities.map((c) => (
            <button
              key={c.city}
              type="button"
              onClick={() => setSelectedCity(c.city)}
              title={`${c.approved} approved • ${c.pending} pending • ${c.rejected} rejected`}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border inline-flex items-center gap-1.5 ${
                selectedCity === c.city
                  ? 'bg-[#FF6845] text-white border-[#FF6845]'
                  : 'bg-white text-[#4B443C] border-[#E8DDD0] hover:border-[#FF6845]/50'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{c.city}</span>
              <span className="opacity-80">({c.total})</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-[#FAF6EF] p-1 rounded-xl border border-[#EDE3D6] text-xs font-bold">
          {['ALL', 'approved', 'pending', 'rejected'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-lg capitalize transition-all cursor-pointer ${
                statusFilter === st ? 'bg-[#064E45] text-white' : 'text-[#686868] hover:text-[#171717]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Sellers List */}
      {filteredSellers.length === 0 ? (
        <div className="py-6 text-center text-sm text-[#8C847A] font-medium bg-[#FFFBF6] rounded-xl border border-dashed border-[#E6DACB]">
          No sellers found for this city/status filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
          {filteredSellers.map((seller) => {
            const statusTone =
              seller.sellerStatus === 'approved'
                ? 'bg-[#E6F6F0] text-[#065F46] border-[#BFE8D8]'
                : seller.sellerStatus === 'pending'
                ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                : 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]';

            return (
              <div
                key={seller._id}
                onClick={() => onNavigate('/sellers')}
                className="p-3.5 rounded-xl border border-[#EDE3D6] hover:border-[#064E45]/40 bg-[#FFFDF9] hover:bg-white transition-all flex items-start gap-3 cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E6F6F0] text-[#064E45] font-black text-base flex items-center justify-center shrink-0 border border-[#C6EAE0]">
                  {seller.storeName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-[#171717] truncate group-hover:text-[#064E45]">
                      {seller.storeName}
                    </p>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border shrink-0 ${statusTone}`}>
                      {seller.sellerStatus}
                    </span>
                  </div>

                  <p className="text-xs text-[#686868] truncate">
                    {seller.name} • {seller.email}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-semibold text-[#5C544B]">
                    <span className="inline-flex items-center gap-1 text-[#064E45] truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#FF6845] shrink-0" />
                      <span>
                        {seller.storeCity}
                        {seller.storePincode ? ` (${seller.storePincode})` : ''}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0 text-[#686868]">
                      <Package className="w-3.5 h-3.5" />
                      {seller.productsCount} SKUs
                    </span>
                  </div>

                  <div className="text-[11px] text-[#8C847A] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>Registered {formatDateOnlyIST(seller.joinedAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
