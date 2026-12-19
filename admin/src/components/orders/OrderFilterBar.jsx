/* eslint-disable react/prop-types */
import { Search, X, RotateCcw } from 'lucide-react';
import { ALL_STATUSES } from '../../utils/orderStatus';

const OrderFilterBar = ({
  searchTerm,
  onSearchChange,
  warehouseFilter,
  onWarehouseChange,
  paymentFilter,
  onPaymentChange,
  paymentStatusFilter,
  onPaymentStatusChange,
  sortBy,
  onSortChange,
  statusFilter,
  onStatusChange,
  statusCounts,
  totalOrdersCount,
  onResetFilters,
}) => {
  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== 'ALL' ||
    warehouseFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    paymentStatusFilter !== 'ALL';

  return (
    <div className='bg-white p-4 sm:p-5 rounded-2xl border border-[#E5E7EB] shadow-2xs mb-5 space-y-3.5'>
      {/* Top Search & Dropdown Controls */}
      <div className='flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between'>
        <div className='relative flex-1 xl:max-w-md'>
          <Search className='w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none' />
          <input
            type='text'
            placeholder='Search by name, email, phone, order ID...'
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className='w-full border border-[#E5E7EB] rounded-xl py-2.5 pl-10 pr-9 text-xs bg-[#FAFAFA] focus:bg-white focus:ring-2 focus:ring-[#F97316]/15 focus:border-[#FB923C] focus:outline-none font-medium text-[#111827] placeholder:text-[#9CA3AF] transition-all'
          />
          {searchTerm && (
            <button
              type='button'
              onClick={() => onSearchChange('')}
              className='absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#374151] p-0.5 rounded-full hover:bg-gray-100 cursor-pointer'
              aria-label='Clear search'
            >
              <X className='w-3.5 h-3.5' />
            </button>
          )}
        </div>

        <div className='flex items-center gap-2 flex-wrap justify-start xl:justify-end'>
          <select
            value={warehouseFilter}
            onChange={(e) => onWarehouseChange(e.target.value)}
            className='border border-[#E5E7EB] rounded-xl py-2 px-3 text-xs font-semibold bg-[#FAFAFA] hover:bg-white cursor-pointer text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#F97316]/15 focus:border-[#FB923C] transition-all'
          >
            <option value='ALL'>All Hubs</option>
            <option value='WH_NAGPUR'>Nagpur Hub</option>
            <option value='WH_WARDHA'>Wardha Hub</option>
            <option value='WH_DHAMANGAON'>Dhamangaon Hub</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => onPaymentChange(e.target.value)}
            className='border border-[#E5E7EB] rounded-xl py-2 px-3 text-xs font-semibold bg-[#FAFAFA] hover:bg-white cursor-pointer text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#F97316]/15 focus:border-[#FB923C] transition-all'
          >
            <option value='ALL'>All Payment Methods</option>
            <option value='COD'>Cash on Delivery</option>
            <option value='Stripe'>Stripe</option>
            <option value='Razorpay'>Razorpay</option>
          </select>

          <select
            value={paymentStatusFilter}
            onChange={(e) => onPaymentStatusChange(e.target.value)}
            className='border border-[#E5E7EB] rounded-xl py-2 px-3 text-xs font-semibold bg-[#FAFAFA] hover:bg-white cursor-pointer text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#F97316]/15 focus:border-[#FB923C] transition-all'
          >
            <option value='ALL'>All Payment Statuses</option>
            <option value='PAID'>Paid Only</option>
            <option value='PENDING'>Pending Only</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className='border border-[#E5E7EB] rounded-xl py-2 px-3 text-xs font-semibold bg-[#FAFAFA] hover:bg-white cursor-pointer text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#F97316]/15 focus:border-[#FB923C] transition-all'
          >
            <option value='LATEST'>Latest First</option>
            <option value='HIGH_AMOUNT'>Highest Spending</option>
            <option value='MOST_ORDERS'>Most Orders</option>
          </select>

          {hasActiveFilters && (
            <button
              type='button'
              onClick={onResetFilters}
              className='inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#EA580C] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] transition-colors cursor-pointer'
            >
              <RotateCcw className='w-3.5 h-3.5' />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Status Filter Pills */}
      <div className='flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-[#F3F4F6]'>
        <span className='text-[10px] uppercase tracking-wider font-bold text-[#9CA3AF] mr-1 shrink-0'>
          Status:
        </span>

        {['ALL', ...ALL_STATUSES].map((st) => {
          const count = st === 'ALL' ? totalOrdersCount : (statusCounts[st] || 0);
          const isSelected = statusFilter === st;

          return (
            <button
              key={st}
              type='button'
              onClick={() => onStatusChange(st)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 cursor-pointer inline-flex items-center gap-1.5 border ${
                isSelected
                  ? 'bg-[#211A47] text-white border-[#211A47] shadow-2xs'
                  : 'bg-[#F9FAFB] text-[#4B5563] border-[#E5E7EB] hover:bg-[#F3F4F6] hover:text-[#111827]'
              }`}
            >
              <span>{st === 'ALL' ? 'All Statuses' : st}</span>
              <span
                className={`text-[10px] rounded-full font-bold px-1.5 py-0.2 ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-white text-[#6B7280] border border-[#E5E7EB]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default OrderFilterBar;
