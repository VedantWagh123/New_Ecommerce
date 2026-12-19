/* eslint-disable react/prop-types */
import {
  Search,
  Copy,
  Check,
  MapPin,
  Store,
  ShieldCheck,
  Eye,
  Trash2,
} from 'lucide-react';
import { formatDateOnlyIST, formatDateTimeIST } from '../../utils/formatIST';
import OrderStatusAction from './OrderStatusAction';

const AllOrdersView = ({
  orders,
  viewMode,
  currency,
  copiedId,
  onCopyId,
  onStatusUpdate,
  onCancelAction,
  onOpenDetails,
  onRequestDelete,
  onResetFilters,
}) => {
  if (orders.length === 0) {
    return (
      <div className='p-14 text-center bg-white border border-[#E5E7EB] rounded-2xl space-y-3 shadow-2xs'>
        <div className='w-12 h-12 bg-[#FFF4EB] text-[#EA580C] rounded-2xl flex items-center justify-center mx-auto border border-[#FED7AA]'>
          <Search className='w-5 h-5' />
        </div>
        <h3 className='text-base font-bold text-[#111827]'>No orders found</h3>
        <p className='text-xs text-[#6B7280] max-w-md mx-auto leading-relaxed'>
          We could not find any orders matching your active search query or status filter.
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

  if (viewMode === 'table') {
    return (
      <div className='bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full text-left border-collapse text-xs'>
            <thead className='bg-[#FAF8F5] text-[#6B7280] uppercase font-bold text-[10px] border-b border-[#E5E7EB] tracking-wider'>
              <tr>
                <th className='py-3.5 px-4 pl-6'>Order & Customer</th>
                <th className='py-3.5 px-4'>Items Purchased</th>
                <th className='py-3.5 px-4'>Amount & Payment</th>
                <th className='py-3.5 px-4'>Fulfillment Status</th>
                <th className='py-3.5 px-4 text-right pr-6'>Actions</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-[#F3F4F6] text-[#111827] font-medium'>
              {orders.map((order) => {
                const itemsCount =
                  order.items?.reduce((acc, item) => acc + (item.quantity || 1), 0) || 0;
                const shortId = order._id?.slice(-8)?.toUpperCase();
                const stores = [
                  ...new Set((order.items || []).map((it) => it.storeName || 'Veloura Official')),
                ];

                return (
                  <tr key={order._id} className='hover:bg-[#FCFBF9] transition-colors group'>
                    <td className='py-4 px-4 pl-6 align-middle'>
                      <div className='flex items-start gap-3'>
                        <div className='w-10 h-10 rounded-full bg-[#211A47] text-white flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs'>
                          {order.address?.firstName?.[0]?.toUpperCase() || 'O'}
                        </div>
                        <div className='min-w-0'>
                          <div className='flex items-center gap-1.5 flex-wrap'>
                            <span className='font-mono font-bold text-xs text-[#111827] bg-[#F3F4F6] px-2 py-0.5 rounded-md border border-[#E5E7EB]'>
                              #{shortId}
                            </span>
                            <button
                              type='button'
                              onClick={(e) => onCopyId(order._id, e)}
                              className='p-1 rounded-md text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer'
                              title='Copy full Order ID'
                            >
                              {copiedId === order._id ? (
                                <Check className='w-3.5 h-3.5 text-[#10B981]' />
                              ) : (
                                <Copy className='w-3.5 h-3.5' />
                              )}
                            </button>
                            <span className='text-[11px] text-[#9CA3AF]'>
                              {formatDateTimeIST(order.date)}
                            </span>
                          </div>

                          <div className='flex items-center gap-2 mt-1 flex-wrap'>
                            <p className='text-xs sm:text-sm font-bold text-[#111827]'>
                              {order.address?.firstName} {order.address?.lastName}
                            </p>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                                order.karmaScore < 40
                                  ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                                  : 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]'
                              }`}
                            >
                              <ShieldCheck className='w-3 h-3' />
                              <span>{order.karmaScore ?? 100}</span>
                            </span>
                          </div>

                          <p className='text-[11px] text-[#6B7280] mt-0.5 inline-flex items-center gap-1.5 flex-wrap'>
                            <span>{order.address?.email}</span>
                            {order.address?.city && (
                              <span className='inline-flex items-center gap-0.5'>
                                <MapPin className='w-3 h-3 text-[#9CA3AF]' />
                                {order.address.city}
                              </span>
                            )}
                          </p>

                          <div className='mt-1.5'>
                            <span className='text-[10px] text-[#1D4ED8] font-bold bg-[#EFF6FF] px-2 py-0.5 rounded-full border border-[#DBEAFE] inline-flex items-center gap-1'>
                              <Store className='w-3 h-3' />
                              <span>{stores.join(', ')}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className='py-4 px-4 align-middle'>
                      <div className='flex items-center gap-2.5'>
                        <div className='flex items-center gap-1 shrink-0'>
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
                        <div>
                          <p className='font-bold text-[#111827] text-xs'>
                            {itemsCount} {itemsCount === 1 ? 'Item' : 'Items'}
                          </p>
                          <p className='text-[11px] text-[#6B7280] truncate max-w-[160px]'>
                            {order.items?.[0]?.name || 'Order items'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className='py-4 px-4 align-middle'>
                      <p className='text-sm font-extrabold text-[#111827]'>
                        {currency}
                        {Number(order.amount || 0).toFixed(2)}
                      </p>
                      <div className='flex items-center gap-1.5 mt-1'>
                        <span className='font-bold text-[#4B5563] text-[10px] uppercase bg-[#F3F4F6] px-1.5 py-0.5 rounded border border-[#E5E7EB]'>
                          {order.paymentMethod || 'N/A'}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                            order.payment
                              ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                              : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                          }`}
                        >
                          {order.payment ? 'Paid' : 'Pending'}
                        </span>
                      </div>
                    </td>

                    <td className='py-4 px-4 align-middle'>
                      <OrderStatusAction
                        order={order}
                        onStatusUpdate={onStatusUpdate}
                        onCancelAction={onCancelAction}
                        compact
                      />
                    </td>

                    <td className='py-4 px-4 text-right pr-6 align-middle'>
                      <div className='flex items-center justify-end gap-2'>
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Cards Grid View
  return (
    <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'>
      {orders.map((order) => {
        const shortId = order._id?.slice(-8)?.toUpperCase();
        const itemsCount =
          order.items?.reduce((acc, item) => acc + (item.quantity || 1), 0) || 0;

        return (
          <div
            key={order._id}
            className='bg-white border border-[#E5E7EB] hover:border-[#D1D5DB] rounded-2xl p-5 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-4'
          >
            <div>
              <div className='flex items-center justify-between gap-2 mb-3'>
                <div className='flex items-center gap-1.5'>
                  <span className='font-mono font-bold text-xs text-[#111827] bg-[#F3F4F6] px-2 py-0.5 rounded-md border border-[#E5E7EB]'>
                    #{shortId}
                  </span>
                  <button
                    type='button'
                    onClick={(e) => onCopyId(order._id, e)}
                    className='p-1 rounded-md text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer'
                    title='Copy full Order ID'
                  >
                    {copiedId === order._id ? (
                      <Check className='w-3.5 h-3.5 text-[#10B981]' />
                    ) : (
                      <Copy className='w-3.5 h-3.5' />
                    )}
                  </button>
                </div>
                <span className='text-[11px] text-[#6B7280] font-medium'>
                  {formatDateOnlyIST(order.date)}
                </span>
              </div>

              <div className='flex items-start gap-3 mb-3.5'>
                <div className='w-10 h-10 rounded-full bg-[#211A47] text-white flex items-center justify-center shrink-0 font-bold text-xs'>
                  {order.address?.firstName?.[0]?.toUpperCase() || 'O'}
                </div>
                <div className='min-w-0'>
                  <h4 className='font-bold text-[#111827] text-sm truncate'>
                    {order.address?.firstName} {order.address?.lastName}
                  </h4>
                  <p className='text-xs text-[#6B7280] truncate inline-flex items-center gap-1 mt-0.5'>
                    <MapPin className='w-3 h-3 shrink-0 text-[#9CA3AF]' />
                    <span>
                      {order.address?.street}, {order.address?.city}
                    </span>
                  </p>
                </div>
              </div>

              <div className='flex items-center justify-between gap-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-[#EFECE6]'>
                <div className='flex items-center gap-1.5'>
                  {order.items?.slice(0, 3).map((it, idx) => (
                    <img
                      key={idx}
                      src={it.image?.[0]}
                      alt={it.name}
                      className='w-10 h-11 object-cover rounded-lg border border-[#E5E7EB] bg-white'
                    />
                  ))}
                  {order.items?.length > 3 && (
                    <span className='text-xs font-bold text-[#2563EB] pl-1'>
                      +{order.items.length - 3}
                    </span>
                  )}
                </div>
                <span className='text-xs font-bold text-[#374151] pr-1'>
                  {itemsCount} {itemsCount === 1 ? 'Item' : 'Items'}
                </span>
              </div>
            </div>

            <div className='space-y-3 pt-3 border-t border-[#F3F4F6]'>
              <div className='flex items-center justify-between gap-2'>
                <div>
                  <p className='text-base font-extrabold text-[#111827]'>
                    {currency}
                    {Number(order.amount || 0).toFixed(2)}
                  </p>
                  <div className='flex items-center gap-1.5 mt-0.5'>
                    <span className='text-[10px] text-[#4B5563] uppercase font-bold'>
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

                <div className='flex items-center gap-1.5'>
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
                    className='bg-[#FFF5F5] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] p-1.5 rounded-lg transition-all shadow-2xs cursor-pointer'
                    title='Delete Order Permanently'
                    aria-label='Delete Order Permanently'
                  >
                    <Trash2 className='w-4 h-4' />
                  </button>
                </div>
              </div>

              <div className='flex justify-end'>
                <OrderStatusAction
                  order={order}
                  onStatusUpdate={onStatusUpdate}
                  onCancelAction={onCancelAction}
                  compact
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AllOrdersView;
