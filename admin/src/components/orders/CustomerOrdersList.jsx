/* eslint-disable react/prop-types */
import {
  Mail,
  Phone,
  MapPin,
  ChevronDown,
  Copy,
  Check,
  Eye,
  Trash2,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { formatDateTimeIST } from '../../utils/formatIST';
import OrderStatusAction from './OrderStatusAction';

const CustomerOrdersList = ({
  customers,
  expandedCustomers,
  onToggleExpand,
  currency,
  copiedId,
  onCopyId,
  onStatusUpdate,
  onCancelAction,
  onOpenDetails,
  onRequestDelete,
  onResetFilters,
}) => {
  if (customers.length === 0) {
    return (
      <div className='p-14 text-center bg-white border border-[#E5E7EB] rounded-2xl space-y-3 shadow-2xs'>
        <div className='w-12 h-12 bg-[#FFF4EB] text-[#EA580C] rounded-2xl flex items-center justify-center mx-auto border border-[#FED7AA]'>
          <Users className='w-5 h-5' />
        </div>
        <h3 className='text-base font-bold text-[#111827]'>No customers found</h3>
        <p className='text-xs text-[#6B7280] max-w-md mx-auto leading-relaxed'>
          We could not find any customers matching your active search query or selected filters.
        </p>
        <button
          type='button'
          onClick={onResetFilters}
          className='bg-[#211A47] hover:bg-[#31296E] text-white text-xs font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer'
        >
          Reset Filters
        </button>
      </div>
    );
  }

  return (
    <div className='space-y-4'>
      {customers.map((cust) => {
        const isExpanded = Boolean(expandedCustomers[cust.id]);
        const displayOrders = cust.matchedOrders || cust.orders;
        const isFilteredSubset = displayOrders.length !== cust.orders.length;

        return (
          <div
            key={cust.id}
            className='bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs overflow-hidden transition-all duration-200 hover:border-[#D1D5DB]'
          >
            {/* Customer Summary Header */}
            <div
              onClick={() => onToggleExpand(cust.id)}
              className='px-4 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 cursor-pointer hover:bg-[#FCFBF9] transition-colors'
            >
              <div className='flex items-start sm:items-center gap-3.5 min-w-0'>
                <div className='w-11 h-11 rounded-full bg-[#211A47] text-white flex items-center justify-center font-bold text-base shrink-0 shadow-2xs'>
                  {cust.name?.[0]?.toUpperCase() || 'C'}
                </div>

                <div className='min-w-0'>
                  <div className='flex items-center gap-2 flex-wrap'>
                    <h3 className='text-sm sm:text-base font-bold text-[#111827]'>
                      {cust.name}
                    </h3>

                    {cust.activeOrders > 0 && (
                      <span className='px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'>
                        {cust.activeOrders} Active {cust.activeOrders === 1 ? 'Order' : 'Orders'}
                      </span>
                    )}

                    {cust.reverseRtoOrders > 0 && (
                      <span className='px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3]'>
                        {cust.reverseRtoOrders} Reverse (RTO)
                      </span>
                    )}

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border inline-flex items-center gap-1 ${
                        cust.karmaScore < 40
                          ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                          : 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]'
                      }`}
                    >
                      <ShieldCheck className='w-3 h-3' />
                      <span>Karma {cust.karmaScore}/100</span>
                    </span>
                  </div>

                  <div className='flex items-center gap-x-4 gap-y-1 text-xs text-[#6B7280] mt-1.5 flex-wrap font-medium'>
                    <span className='inline-flex items-center gap-1.5'>
                      <Mail className='w-3.5 h-3.5 text-[#9CA3AF]' />
                      <span>{cust.email}</span>
                    </span>
                    <span className='inline-flex items-center gap-1.5'>
                      <Phone className='w-3.5 h-3.5 text-[#9CA3AF]' />
                      <span>{cust.phone}</span>
                    </span>
                    {cust.address?.city && (
                      <span className='inline-flex items-center gap-1.5'>
                        <MapPin className='w-3.5 h-3.5 text-[#9CA3AF]' />
                        <span>
                          {cust.address.city}
                          {cust.address.country ? `, ${cust.address.country}` : ''}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className='flex items-center gap-2.5 w-full lg:w-auto justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-[#F3F4F6] flex-wrap'>
                <div className='flex items-center gap-2'>
                  <div className='bg-[#F8FAFC] px-3.5 py-1.5 rounded-xl border border-[#E2E8F0] text-center min-w-[66px]'>
                    <p className='text-[9px] text-[#64748B] uppercase font-bold tracking-wider'>
                      Orders
                    </p>
                    <p className='font-extrabold text-sm text-[#0F172A] leading-tight mt-0.5'>
                      {cust.totalOrders}
                    </p>
                  </div>

                  <div className='bg-[#ECFDF5] px-4 py-1.5 rounded-xl border border-[#A7F3D0] text-center min-w-[96px]'>
                    <p className='text-[9px] text-[#059669] uppercase font-bold tracking-wider'>
                      Revenue
                    </p>
                    <p className='font-extrabold text-sm text-[#047857] leading-tight mt-0.5'>
                      {currency}
                      {cust.totalSpending.toFixed(2)}
                    </p>
                  </div>
                </div>

                <button
                  type='button'
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleExpand(cust.id);
                  }}
                  className='bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#111827] px-3.5 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 border border-[#E5E7EB] cursor-pointer'
                >
                  <span>
                    {isExpanded ? 'Hide Orders' : 'View Orders'} ({displayOrders.length})
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#6B7280] transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Expanded Order History Rows */}
            {isExpanded && (
              <div className='border-t border-[#EFECE6] bg-[#FAF8F5] px-4 py-4 sm:px-6 space-y-2.5'>
                <div className='flex items-center justify-between gap-2 pb-1'>
                  <p className='text-[10px] font-bold text-[#6B7280] uppercase tracking-widest'>
                    Order History ({displayOrders.length}
                    {isFilteredSubset ? ` matching of ${cust.orders.length}` : ''})
                  </p>
                </div>

                <div className='space-y-2.5'>
                  {displayOrders.map((order) => {
                    const itemsCount =
                      order.items?.reduce((acc, item) => acc + (item.quantity || 1), 0) || 0;
                    const shortId = order._id?.slice(-8)?.toUpperCase();
                    const firstItemName = order.items?.[0]?.name || 'Product item';
                    const stores = [
                      ...new Set((order.items || []).map((it) => it.storeName).filter(Boolean)),
                    ];

                    return (
                      <div
                        key={order._id}
                        className='bg-white border border-[#EBE7E0] hover:border-[#D6CFC5] rounded-xl px-4 py-3 shadow-2xs transition-all grid grid-cols-1 lg:grid-cols-12 gap-3 items-center'
                      >
                        {/* ID & Timestamp */}
                        <div className='lg:col-span-3 min-w-0'>
                          <div className='flex items-center gap-1.5 flex-wrap'>
                            <span className='font-mono font-bold text-xs text-[#111827] bg-[#F3F4F6] px-2 py-0.5 rounded-md border border-[#E5E7EB]'>
                              #{shortId}
                            </span>
                            <button
                              type='button'
                              onClick={(e) => onCopyId(order._id, e)}
                              className='p-1 rounded-md text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer'
                              title='Copy full Order ID'
                            >
                              {copiedId === order._id ? (
                                <Check className='w-3.5 h-3.5 text-[#10B981]' />
                              ) : (
                                <Copy className='w-3.5 h-3.5' />
                              )}
                            </button>
                            {stores.length > 0 && (
                              <span className='text-[10px] font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#DBEAFE] px-2 py-0.5 rounded-full truncate max-w-[130px]'>
                                {stores.join(', ')}
                              </span>
                            )}
                          </div>
                          <p className='text-[11px] text-[#6B7280] mt-1 font-medium'>
                            {formatDateTimeIST(order.date)}
                          </p>
                        </div>

                        {/* Product Thumbnails & Item Count */}
                        <div className='lg:col-span-3 flex items-center gap-3 min-w-0'>
                          <div className='flex items-center gap-1.5 shrink-0'>
                            {order.items?.slice(0, 2).map((it, idx) => (
                              <img
                                key={idx}
                                src={it.image?.[0]}
                                alt={it.name}
                                className='w-10 h-11 object-cover rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]'
                                title={`${it.name} x${it.quantity} (${it.size})`}
                              />
                            ))}
                            {order.items?.length > 2 && (
                              <span className='w-8 h-11 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-center font-bold text-[10px] text-[#2563EB]'>
                                +{order.items.length - 2}
                              </span>
                            )}
                          </div>

                          <div className='min-w-0'>
                            <p className='text-xs font-bold text-[#111827]'>
                              {itemsCount} {itemsCount === 1 ? 'Item' : 'Items'}
                            </p>
                            <p className='text-[11px] text-[#6B7280] truncate'>
                              {firstItemName}
                            </p>
                          </div>
                        </div>

                        {/* Amount & Payment Badges */}
                        <div className='lg:col-span-2'>
                          <p className='text-sm font-extrabold text-[#111827]'>
                            {currency}
                            {Number(order.amount || 0).toFixed(2)}
                          </p>
                          <div className='flex items-center gap-1.5 mt-1 flex-wrap'>
                            <span className='font-bold text-[#4B5563] text-[10px] uppercase bg-[#F3F4F6] px-1.5 py-0.5 rounded border border-[#E5E7EB]'>
                              {order.paymentMethod || 'N/A'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${
                                order.payment
                                  ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                                  : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                              }`}
                            >
                              {order.payment ? 'Paid' : 'Pending'}
                            </span>
                          </div>
                        </div>

                        {/* Status Controls + Details + Delete */}
                        <div className='lg:col-span-4 flex items-center justify-start lg:justify-end gap-2 flex-wrap'>
                          <OrderStatusAction
                            order={order}
                            onStatusUpdate={onStatusUpdate}
                            onCancelAction={onCancelAction}
                          />

                          <button
                            type='button'
                            onClick={() => onOpenDetails(order)}
                            className='bg-[#FFFBF7] hover:bg-[#FFF4EB] text-[#1F2937] border border-[#F3DFC8] px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer inline-flex items-center gap-1.5'
                          >
                            <Eye className='w-3.5 h-3.5 text-[#EA580C]' />
                            <span>Details</span>
                          </button>

                          <button
                            type='button'
                            onClick={() => onRequestDelete(order)}
                            className='bg-[#FFF5F5] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] p-1.5 rounded-lg transition-all shadow-2xs cursor-pointer inline-flex items-center justify-center'
                            title='Delete Order Permanently'
                            aria-label='Delete Order Permanently'
                          >
                            <Trash2 className='w-4 h-4' />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default CustomerOrdersList;
