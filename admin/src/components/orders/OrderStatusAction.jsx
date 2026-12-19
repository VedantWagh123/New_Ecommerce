/* eslint-disable react/prop-types */
import { CheckCircle2 } from 'lucide-react';
import { ORDER_STATUS, getStatusBadgeStyle } from '../../utils/orderStatus';

const FORWARD_PIPELINE = [
  'Packed',
  'Ready for Pickup',
  'Assigned',
  'Accepted (Delivery)',
  'Picked Up',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Returned',
  'Cancelled',
];

const DELIVERY_TRACKED_STATUSES = [
  'Assigned',
  'Accepted (Delivery)',
  'Picked Up',
  'In Transit',
  'Out for Delivery',
  'Delivered',
];

const TERMINAL_STATUSES = ['Cancelled', 'Delivery Failed', 'Returned'];

const OrderStatusAction = ({ order, onStatusUpdate, onCancelAction, compact = false }) => {
  const currentStatus = order.status || ORDER_STATUS.PACKING;

  if (order.cancelStatus === 'Requested') {
    return (
      <div className={`flex items-center gap-1.5 ${compact ? 'flex-wrap' : ''}`}>
        <button
          type='button'
          onClick={() => onCancelAction(order._id, 'approve')}
          className='px-2.5 py-1.5 bg-[#E11D48] hover:bg-[#BE123C] text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer'
        >
          Approve Cancel
        </button>
        <button
          type='button'
          onClick={() => onCancelAction(order._id, 'reject')}
          className='px-2.5 py-1.5 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#374151] rounded-lg text-[11px] font-bold transition-colors cursor-pointer'
        >
          Reject
        </button>
      </div>
    );
  }

  const isSellerFulfilled = (order.items || []).some(
    (it) =>
      (it.sellerId && it.sellerId !== 'admin') ||
      (it.storeName && it.storeName !== 'Veloura Official')
  );

  if (isSellerFulfilled && (currentStatus === 'Packing' || currentStatus === 'Order Placed')) {
    return (
      <span className='px-3 py-1.5 bg-[#F9FAFB] text-[#6B7280] rounded-lg text-[10px] font-bold border border-[#E5E7EB] uppercase tracking-wider text-center whitespace-nowrap'>
        Pending Seller Acceptance
      </span>
    );
  }

  if (isSellerFulfilled && currentStatus === 'Accepted') {
    return (
      <span className='px-3 py-1.5 bg-[#EEF2FF] text-[#4338CA] rounded-lg text-[10px] font-bold border border-[#C7D2FE] uppercase tracking-wider text-center whitespace-nowrap'>
        Seller Accepted · Packing
      </span>
    );
  }

  if (DELIVERY_TRACKED_STATUSES.includes(currentStatus)) {
    return (
      <div className='flex items-center gap-1.5 flex-wrap'>
        <span className='px-2.5 py-1.5 bg-[#ECFDF5] text-[#059669] rounded-lg text-[11px] font-bold border border-[#A7F3D0] inline-flex items-center gap-1 whitespace-nowrap'>
          <CheckCircle2 className='w-3.5 h-3.5 shrink-0' />
          <span>{currentStatus}</span>
        </span>
        {currentStatus === 'Delivered' && (
          <button
            type='button'
            onClick={() => onStatusUpdate(order._id, 'Returned')}
            className='px-2.5 py-1.5 bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] rounded-lg text-[11px] font-bold transition-colors cursor-pointer'
          >
            Return
          </button>
        )}
        {currentStatus !== 'Delivered' && (
          <button
            type='button'
            onClick={() => onStatusUpdate(order._id, 'Cancelled')}
            className='px-2.5 py-1.5 bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] rounded-lg text-[11px] font-bold transition-colors cursor-pointer'
          >
            Cancel
          </button>
        )}
      </div>
    );
  }

  if (TERMINAL_STATUSES.includes(currentStatus)) {
    return (
      <span
        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border whitespace-nowrap ${getStatusBadgeStyle(currentStatus)}`}
      >
        {currentStatus}
      </span>
    );
  }

  const currentIdx = FORWARD_PIPELINE.indexOf(currentStatus);
  const nextOptions =
    currentIdx >= 0
      ? FORWARD_PIPELINE.slice(currentIdx + 1)
      : currentStatus === 'Packing' || currentStatus === 'Order Placed'
        ? FORWARD_PIPELINE
        : ['Delivered', 'Cancelled'];

  return (
    <select
      value={currentStatus}
      onChange={(e) => onStatusUpdate(order._id, e.target.value)}
      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer focus:outline-none ${getStatusBadgeStyle(currentStatus)}`}
    >
      <option value={currentStatus}>{currentStatus}</option>
      {nextOptions.map((st) => (
        <option key={st} value={st}>
          {st}
        </option>
      ))}
    </select>
  );
};

export default OrderStatusAction;
