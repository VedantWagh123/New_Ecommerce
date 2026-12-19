/* eslint-disable react/prop-types */
import {
  Box,
  Package,
  Truck,
  Bike,
  CheckSquare,
  Ban,
  AlertTriangle,
  Coins,
} from 'lucide-react';
import { ORDER_STATUS } from '../../utils/orderStatus';

const OrderKpiCards = ({
  totalOrdersCount,
  packingCount,
  shippedCount,
  outForDeliveryCount,
  deliveredCount,
  cancelledCount,
  cancelRequestsCount,
  totalRevenue,
  currency,
  statusFilter,
  onSelectStatus,
}) => {
  const toggleFilter = (target) => {
    if (statusFilter === target) {
      onSelectStatus('ALL');
    } else {
      onSelectStatus(target);
    }
  };

  const formattedRevenue = Math.round(Number(totalRevenue) || 0).toLocaleString('en-IN');

  const statusCards = [
    {
      key: ORDER_STATUS.PACKING,
      label: 'PACKING',
      value: packingCount,
      icon: Package,
      labelColor: 'text-[#2563EB]',
      iconColor: 'text-[#2563EB]',
      iconBg: 'bg-[#EFF6FF] border-[#DBEAFE]',
      activeRing: 'border-[#3B82F6] ring-2 ring-[#3B82F6]/20 bg-[#F8FAFF]',
    },
    {
      key: ORDER_STATUS.SHIPPED,
      label: 'SHIPPED',
      value: shippedCount,
      icon: Truck,
      labelColor: 'text-[#7C3AED]',
      iconColor: 'text-[#7C3AED]',
      iconBg: 'bg-[#F5F3FF] border-[#EDE9FE]',
      activeRing: 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/20 bg-[#FAF7FF]',
    },
    {
      key: ORDER_STATUS.OUT_FOR_DELIVERY,
      label: 'OUT FOR DELIVERY',
      value: outForDeliveryCount,
      icon: Bike,
      labelColor: 'text-[#EA580C]',
      iconColor: 'text-[#EA580C]',
      iconBg: 'bg-[#FFF7ED] border-[#FFEDD5]',
      activeRing: 'border-[#F97316] ring-2 ring-[#F97316]/20 bg-[#FFFBF7]',
    },
    {
      key: ORDER_STATUS.DELIVERED,
      label: 'DELIVERED',
      value: deliveredCount,
      icon: CheckSquare,
      labelColor: 'text-[#059669]',
      iconColor: 'text-[#10B981]',
      iconBg: 'bg-[#ECFDF5] border-[#D1FAE5]',
      activeRing: 'border-[#10B981] ring-2 ring-[#10B981]/20 bg-[#F3FCF7]',
    },
    {
      key: ORDER_STATUS.CANCELLED,
      label: 'CANCELLED',
      value: cancelledCount,
      icon: Ban,
      labelColor: 'text-[#E11D48]',
      iconColor: 'text-[#E11D48]',
      iconBg: 'bg-[#FFF1F2] border-[#FFE4E6]',
      activeRing: 'border-[#F43F5E] ring-2 ring-[#F43F5E]/20 bg-[#FFF7F8]',
    },
    {
      key: 'CANCEL_REQUEST',
      label: 'CANCEL. REQ.',
      value: cancelRequestsCount,
      icon: AlertTriangle,
      labelColor: 'text-[#D97706]',
      iconColor: 'text-[#F59E0B]',
      iconBg: 'bg-[#FFFBEB] border-[#FEF3C7]',
      activeRing: 'border-[#F59E0B] ring-2 ring-[#F59E0B]/20 bg-[#FFFDF5]',
    },
  ];

  return (
    <div className='grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3 mb-5'>
      {/* 1. Total Hero Card (Dark Indigo Navy) */}
      <button
        type='button'
        onClick={() => onSelectStatus('ALL')}
        className={`text-left rounded-2xl p-4 bg-gradient-to-br from-[#201844] via-[#251E54] to-[#32296E] text-white border transition-all cursor-pointer flex items-center justify-between gap-2 shadow-sm hover:-translate-y-0.5 ${
          statusFilter === 'ALL'
            ? 'border-[#4338CA] ring-2 ring-[#4338CA]/35'
            : 'border-[#312E81]/60 opacity-95 hover:opacity-100'
        }`}
      >
        <div className='min-w-0'>
          <p className='text-[10px] font-bold uppercase tracking-wider text-[#C7D2FE]'>Total</p>
          <p className='text-2xl font-extrabold tracking-tight mt-1 leading-none'>
            {totalOrdersCount}
          </p>
        </div>
        <div className='w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-[#E0E7FF]'>
          <Box className='w-4 h-4' strokeWidth={2} />
        </div>
      </button>

      {/* 2–7. Status KPI Cards */}
      {statusCards.map((card) => {
        const IconComponent = card.icon;
        const isActive = statusFilter === card.key;
        return (
          <button
            key={card.key}
            type='button'
            onClick={() => toggleFilter(card.key)}
            className={`text-left rounded-2xl p-4 border transition-all cursor-pointer flex items-center justify-between gap-2 shadow-2xs hover:-translate-y-0.5 hover:shadow-sm ${
              isActive
                ? card.activeRing
                : 'bg-white border-[#E5E7EB] hover:border-[#D1D5DB]'
            }`}
          >
            <div className='min-w-0'>
              <p className={`text-[9.5px] font-bold uppercase tracking-wider truncate ${card.labelColor}`}>
                {card.label}
              </p>
              <p className='text-2xl font-extrabold text-[#111827] tracking-tight mt-1 leading-none'>
                {card.value}
              </p>
            </div>
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${card.iconBg} ${card.iconColor}`}
            >
              <IconComponent className='w-4 h-4' strokeWidth={2} />
            </div>
          </button>
        );
      })}

      {/* 8. Revenue Mint Card */}
      <div
        className='rounded-2xl p-4 bg-gradient-to-br from-[#ECFBF3] to-[#DCFCE7] border border-[#A7F3D0] shadow-2xs flex items-center justify-between gap-2 col-span-2 sm:col-span-1 hover:-translate-y-0.5 transition-all'
        title={`Verified order revenue (excluding cancelled & failed): ${currency}${Number(totalRevenue || 0).toFixed(2)}`}
      >
        <div className='min-w-0'>
          <p className='text-[10px] font-bold uppercase tracking-wider text-[#047857]'>Revenue</p>
          <p className='text-lg sm:text-xl font-extrabold text-[#065F46] tracking-tight mt-1 leading-none whitespace-nowrap'>
            {currency}{formattedRevenue}
          </p>
        </div>
        <div className='w-9 h-9 rounded-xl bg-white/70 border border-[#A7F3D0] flex items-center justify-center shrink-0 text-[#059669]'>
          <Coins className='w-4 h-4' strokeWidth={2} />
        </div>
      </div>
    </div>
  );
};

export default OrderKpiCards;
