/* eslint-disable react/prop-types */
import { Package, RefreshCw, Users, ClipboardList, Table2, LayoutGrid } from 'lucide-react';
import { formatTimeIST } from '../../utils/formatIST';

const OrderHubHeader = ({
  isRefreshing,
  lastSynced,
  onRefresh,
  mainView,
  onChangeMainView,
  viewMode,
  onChangeViewMode,
  customersCount,
  filteredCustomersCount,
  ordersCount,
  filteredOrdersCount,
}) => {
  return (
    <div className='space-y-4 mb-5'>
      {/* ─── Command Banner Card ─── */}
      <div className='relative overflow-hidden rounded-2xl border border-[#EFE6DD] bg-white px-5 py-4 sm:px-6 sm:py-5 shadow-xs'>
        {/* Subtle Peach Wave Artwork on Right */}
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-y-0 right-0 w-72 sm:w-96 overflow-hidden'
        >
          <svg
            viewBox='0 0 400 140'
            fill='none'
            preserveAspectRatio='none'
            className='h-full w-full'
          >
            <defs>
              <linearGradient id='orderWaveGrad1' x1='0' y1='0' x2='1' y2='1'>
                <stop offset='0%' stopColor='#FFF7ED' stopOpacity='0.15' />
                <stop offset='60%' stopColor='#FFEDD5' stopOpacity='0.75' />
                <stop offset='100%' stopColor='#FDBA74' stopOpacity='0.48' />
              </linearGradient>
              <linearGradient id='orderWaveGrad2' x1='0' y1='0' x2='1' y2='1'>
                <stop offset='0%' stopColor='#FED7AA' stopOpacity='0.2' />
                <stop offset='100%' stopColor='#FB923C' stopOpacity='0.28' />
              </linearGradient>
            </defs>
            <path
              d='M80,140 C165,115 215,48 310,45 C355,44 382,25 400,10 L400,140 Z'
              fill='url(#orderWaveGrad1)'
            />
            <path
              d='M150,140 C225,120 275,78 345,76 C375,75 390,62 400,52 L400,140 Z'
              fill='url(#orderWaveGrad2)'
            />
          </svg>
        </div>

        <div className='relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div className='flex items-start sm:items-center gap-3.5 min-w-0'>
            <div className='w-11 h-11 rounded-2xl bg-[#FFF4EB] border border-[#FED7AA] flex items-center justify-center text-[#EA580C] shrink-0 shadow-2xs'>
              <Package className='w-5 h-5' strokeWidth={2.1} />
            </div>

            <div className='min-w-0'>
              <div className='flex items-center gap-2.5 flex-wrap'>
                <h2 className='text-lg sm:text-2xl font-extrabold text-[#111827] tracking-tight'>
                  Order Fulfillment Hub
                </h2>
                <span className='inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'>
                  <span className='w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse' />
                  Live Sync
                  {lastSynced ? (
                    <span className='text-[10px] font-medium text-[#047857]/80 pl-1 border-l border-[#A7F3D0]'>
                      {formatTimeIST(lastSynced)}
                    </span>
                  ) : null}
                </span>
              </div>
              <p className='text-xs text-[#6B7280] mt-0.5 font-medium'>
                Customer-wise order breakdown, dispatch updates, and tracking audit logs
              </p>
            </div>
          </div>

          <button
            type='button'
            onClick={onRefresh}
            disabled={isRefreshing}
            className='inline-flex items-center gap-2 bg-white/95 hover:bg-[#FFF7ED] text-[#1F2937] border border-[#FDBA74] hover:border-[#EA580C] px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-70'
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#EA580C] ${isRefreshing ? 'animate-spin' : ''}`}
              strokeWidth={2.2}
            />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh Orders'}</span>
          </button>
        </div>
      </div>

      {/* ─── View Tabs & Layout Toggle ─── */}
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-2.5 flex-wrap'>
          <button
            type='button'
            onClick={() => onChangeMainView('CUSTOMERS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer ${
              mainView === 'CUSTOMERS'
                ? 'bg-white text-[#9A3412] border-[1.5px] border-[#F97316] shadow-xs'
                : 'bg-white text-[#374151] border border-[#E5E7EB] hover:bg-[#F9FAFB] hover:border-[#D1D5DB]'
            }`}
          >
            <Users
              className={`w-4 h-4 ${mainView === 'CUSTOMERS' ? 'text-[#EA580C]' : 'text-[#6B7280]'}`}
              strokeWidth={2}
            />
            <span>
              Customers ({customersCount}
              {filteredCustomersCount !== customersCount ? ` · ${filteredCustomersCount} shown` : ''})
            </span>
          </button>

          <button
            type='button'
            onClick={() => onChangeMainView('ALL_ORDERS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer ${
              mainView === 'ALL_ORDERS'
                ? 'bg-white text-[#9A3412] border-[1.5px] border-[#F97316] shadow-xs'
                : 'bg-white text-[#374151] border border-[#E5E7EB] hover:bg-[#F9FAFB] hover:border-[#D1D5DB]'
            }`}
          >
            <ClipboardList
              className={`w-4 h-4 ${mainView === 'ALL_ORDERS' ? 'text-[#EA580C]' : 'text-[#4B5563]'}`}
              strokeWidth={2}
            />
            <span>
              All Orders ({ordersCount}
              {filteredOrdersCount !== ordersCount ? ` · ${filteredOrdersCount} shown` : ''})
            </span>
          </button>
        </div>

        {mainView === 'ALL_ORDERS' && (
          <div className='inline-flex items-center bg-white p-1 rounded-xl border border-[#E5E7EB] shadow-2xs text-xs font-semibold'>
            <button
              type='button'
              onClick={() => onChangeViewMode('table')}
              className={`px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#211A47] text-white shadow-2xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <Table2 className='w-3.5 h-3.5' />
              <span>Table</span>
            </button>
            <button
              type='button'
              onClick={() => onChangeViewMode('grid')}
              className={`px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#211A47] text-white shadow-2xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <LayoutGrid className='w-3.5 h-3.5' />
              <span>Cards</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderHubHeader;
