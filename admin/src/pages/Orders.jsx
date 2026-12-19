/* eslint-disable react/prop-types */
import { useEffect, useState, useMemo, useContext, useCallback, useRef } from 'react';
import axios from 'axios';
import { backendUrl, currency } from '../App';
import { toast } from 'react-toastify';
import { ALL_STATUSES, ORDER_STATUS } from '../utils/orderStatus';
import AdminOrderModal from '../components/AdminOrderModal';
import { SocketContext } from '../context/SocketContext';
import { useLocation, useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import OrderHubHeader from '../components/orders/OrderHubHeader';
import OrderKpiCards from '../components/orders/OrderKpiCards';
import OrderFilterBar from '../components/orders/OrderFilterBar';
import CustomerOrdersList from '../components/orders/CustomerOrdersList';
import AllOrdersView from '../components/orders/AllOrdersView';

const Orders = ({ token }) => {
  const [orders, setOrders] = useState([]);
  const [wishmasters, setWishmasters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('LATEST');
  const [mainView, setMainView] = useState('CUSTOMERS');
  const [viewMode, setViewMode] = useState('table');
  const [expandedCustomers, setExpandedCustomers] = useState({});
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [orderToDelete, setOrderToDelete] = useState(null);

  const hasAutoExpandedRef = useRef(false);
  const syncTimeoutRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { socket } = useContext(SocketContext);

  const fetchAllOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) return;
      if (!silent) {
        setIsRefreshing(true);
      }
      try {
        const response = await axios.post(
          backendUrl + '/api/order/list',
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (response.data.success) {
          const freshOrders = [...(response.data.orders || [])].sort(
            (a, b) => (b.date || 0) - (a.date || 0)
          );
          setOrders(freshOrders);
          setLastSynced(Date.now());
          setSelectedOrderDetails((prev) =>
            prev ? freshOrders.find((o) => o._id === prev._id) || prev : null
          );
        } else if (!silent) {
          toast.error(response.data.message);
        }
      } catch (error) {
        console.error(error);
        if (!silent) {
          toast.error(error.message || 'Failed to fetch orders');
        }
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [token]
  );

  const fetchWishmasters = useCallback(async () => {
    if (!token) return;
    try {
      const response = await axios.get(
        backendUrl + '/api/user/delivery-partners',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setWishmasters(
          (response.data.partners || []).filter((p) => p.deliveryStatus === 'approved')
        );
      }
    } catch (error) {
      console.error('Error fetching Wishmasters:', error);
    }
  }, [token]);

  const scheduleSilentSync = useCallback(() => {
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }
    syncTimeoutRef.current = setTimeout(() => {
      fetchAllOrders({ silent: true });
    }, 350);
  }, [fetchAllOrders]);

  const deleteOrderHandler = async (orderId) => {
    try {
      const response = await axios.post(
        backendUrl + '/api/order/delete',
        { orderId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success(response.data.message || 'Order deleted successfully');
        setOrders((prev) => prev.filter((ord) => ord._id !== orderId));
        if (selectedOrderDetails && selectedOrderDetails._id === orderId) {
          setSelectedOrderDetails(null);
        }
        setOrderToDelete(null);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Error deleting order');
    }
  };

  const cancelActionHandler = async (orderId, action) => {
    try {
      const url =
        action === 'approve' ? '/api/order/cancel/approve' : '/api/order/cancel/reject';
      const response = await axios.post(
        backendUrl + url,
        { orderId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success(response.data.message);
        fetchAllOrders({ silent: true });
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Error processing cancellation');
    }
  };

  const statusHandler = async (orderId, newStatus, note = '') => {
    try {
      const response = await axios.post(
        backendUrl + '/api/order/status',
        { orderId, status: newStatus, note, updatedBy: 'Admin' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success(`Order status updated to ${newStatus}`);
        setOrders((prev) =>
          prev.map((ord) => (ord._id === orderId ? { ...ord, status: newStatus } : ord))
        );
        if (selectedOrderDetails && selectedOrderDetails._id === orderId) {
          setSelectedOrderDetails((prev) => ({ ...prev, status: newStatus }));
        }
        fetchAllOrders({ silent: true });
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Error updating status');
    }
  };

  const assignWishmasterHandler = async (orderId, partnerId) => {
    try {
      const response = await axios.post(
        backendUrl + '/api/order/assign-wishmaster',
        { orderId, partnerId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success(response.data.message);
        fetchAllOrders({ silent: true });
        setSelectedOrderDetails(response.data.order);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Error assigning wishmaster');
    }
  };

  const handleCopyId = (id, e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    toast.success(`Copied Order ID #${id.slice(-8).toUpperCase()}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleCustomerExpand = (customerId) => {
    setExpandedCustomers((prev) => ({
      ...prev,
      [customerId]: !prev[customerId],
    }));
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
    setPaymentFilter('ALL');
    setPaymentStatusFilter('ALL');
    setWarehouseFilter('ALL');
  };

  // Real-time Socket listeners (debounced silent refresh)
  useEffect(() => {
    if (!socket) return undefined;

    const handleOrderEvent = () => scheduleSilentSync();
    const handleWishmasterEvent = () => fetchWishmasters();

    socket.on('connect', handleOrderEvent);
    socket.on('order-updated', handleOrderEvent);
    socket.on('wishmaster-updated', handleWishmasterEvent);

    return () => {
      socket.off('connect', handleOrderEvent);
      socket.off('order-updated', handleOrderEvent);
      socket.off('wishmaster-updated', handleWishmasterEvent);
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [socket, scheduleSilentSync, fetchWishmasters]);

  // Initial fetch + gentle 30s background heartbeat
  useEffect(() => {
    fetchAllOrders();
    fetchWishmasters();
    const interval = setInterval(() => {
      fetchAllOrders({ silent: true });
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchAllOrders, fetchWishmasters]);

  // Open specific order from notification click
  useEffect(() => {
    if (orders.length > 0 && location.state?.openOrderId) {
      const targetOrder = orders.find((o) => o._id === location.state.openOrderId);
      if (targetOrder) {
        setSelectedOrderDetails(targetOrder);
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [orders, location, navigate]);

  // Group orders by unique customer
  const customerGroups = useMemo(() => {
    const map = {};
    orders.forEach((order) => {
      const email = order.address?.email ? order.address.email.toLowerCase().trim() : '';
      const phone = order.address?.phone ? order.address.phone.trim() : '';
      const userId = order.userId ? String(order.userId).trim() : '';
      const key = userId || email || phone || `guest_${order._id}`;

      if (!map[key]) {
        const firstName = order.address?.firstName || 'Guest';
        const lastName = order.address?.lastName || 'User';

        map[key] = {
          id: key,
          name: order.userProfileName || `${firstName} ${lastName}`.trim(),
          email: order.userProfileEmail || order.address?.email || 'No email provided',
          phone: order.address?.phone || 'No phone provided',
          address: order.address || {},
          karmaScore: order.karmaScore !== undefined ? order.karmaScore : 100,
          orders: [],
        };
      }
      map[key].orders.push(order);
    });

    return Object.values(map).map((cust) => {
      const sortedOrders = [...cust.orders].sort((a, b) => (b.date || 0) - (a.date || 0));
      const totalOrders = sortedOrders.length;
      const totalSpending = sortedOrders
        .filter(
          (o) =>
            o.status !== ORDER_STATUS.CANCELLED && o.status !== ORDER_STATUS.DELIVERY_FAILED
        )
        .reduce((sum, o) => sum + (o.amount || 0), 0);

      const activeOrders = sortedOrders.filter(
        (o) =>
          o.status !== ORDER_STATUS.DELIVERED &&
          o.status !== ORDER_STATUS.CANCELLED &&
          o.status !== ORDER_STATUS.RETURNED &&
          o.status !== ORDER_STATUS.DELIVERY_FAILED
      ).length;

      const reverseRtoOrders = sortedOrders.filter((o) =>
        [
          ORDER_STATUS.CANCELLED,
          ORDER_STATUS.DELIVERY_FAILED,
          ORDER_STATUS.RETURN_REQUESTED,
          ORDER_STATUS.RETURNED,
        ].includes(o.status)
      ).length;

      return {
        ...cust,
        orders: sortedOrders,
        totalOrders,
        totalSpending,
        activeOrders,
        reverseRtoOrders,
      };
    });
  }, [orders]);

  // Derived Real-Time KPI & Per-Status Counts
  const totalOrdersCount = orders.length;
  const packingCount = orders.filter(
    (o) => (o.status || ORDER_STATUS.PACKING) === ORDER_STATUS.PACKING || o.status === 'Order Placed'
  ).length;
  const shippedCount = orders.filter((o) => o.status === ORDER_STATUS.SHIPPED).length;
  const outForDeliveryCount = orders.filter(
    (o) => o.status === ORDER_STATUS.OUT_FOR_DELIVERY
  ).length;
  const deliveredCount = orders.filter((o) => o.status === ORDER_STATUS.DELIVERED).length;
  const cancelledCount = orders.filter((o) => o.status === ORDER_STATUS.CANCELLED).length;
  const cancelRequestsCount = orders.filter((o) => o.cancelStatus === 'Requested').length;

  const totalRevenue = orders
    .filter(
      (o) => o.status !== ORDER_STATUS.CANCELLED && o.status !== ORDER_STATUS.DELIVERY_FAILED
    )
    .reduce((sum, o) => sum + (o.amount || 0), 0);

  const statusCounts = useMemo(() => {
    const counts = { ALL: totalOrdersCount };
    ALL_STATUSES.forEach((st) => {
      if (st === ORDER_STATUS.PACKING) {
        counts[st] = packingCount;
      } else {
        counts[st] = orders.filter((o) => (o.status || ORDER_STATUS.PACKING) === st).length;
      }
    });
    return counts;
  }, [orders, totalOrdersCount, packingCount]);

  // Helper to match an individual order against non-customer filters
  const doesOrderMatchNonSearchFilters = useCallback(
    (order) => {
      const orderStatus = order.status || ORDER_STATUS.PACKING;
      const statusOk =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'CANCEL_REQUEST'
            ? order.cancelStatus === 'Requested'
            : statusFilter === ORDER_STATUS.PACKING
              ? orderStatus === ORDER_STATUS.PACKING || orderStatus === 'Order Placed'
              : orderStatus === statusFilter;

      const paymentOk =
        paymentFilter === 'ALL' ||
        (order.paymentMethod || '').toLowerCase() === paymentFilter.toLowerCase();
      const paymentStatusOk =
        paymentStatusFilter === 'ALL' ||
        (paymentStatusFilter === 'PAID' ? Boolean(order.payment) : !order.payment);
      const warehouseOk =
        warehouseFilter === 'ALL' || order.assignedWarehouse === warehouseFilter;

      return statusOk && paymentOk && paymentStatusOk && warehouseOk;
    },
    [statusFilter, paymentFilter, paymentStatusFilter, warehouseFilter]
  );

  // Filtered & Sorted Customers List
  const filteredCustomers = useMemo(() => {
    const search = searchTerm.toLowerCase().trim();

    return customerGroups
      .map((cust) => {
        const customerInfoMatches =
          !search ||
          cust.name.toLowerCase().includes(search) ||
          cust.email.toLowerCase().includes(search) ||
          cust.phone.toLowerCase().includes(search);

        const matchedOrders = cust.orders.filter((order) => {
          if (!doesOrderMatchNonSearchFilters(order)) return false;
          if (!search || customerInfoMatches) return true;
          const idMatch = (order._id || '').toLowerCase().includes(search);
          const storeMatch = (order.items || []).some((it) =>
            (it.storeName || '').toLowerCase().includes(search)
          );
          return idMatch || storeMatch;
        });

        return {
          ...cust,
          matchedOrders,
        };
      })
      .filter((cust) => cust.matchedOrders.length > 0)
      .sort((a, b) => {
        if (sortBy === 'LATEST') {
          const latestA = a.orders[0]?.date || 0;
          const latestB = b.orders[0]?.date || 0;
          return latestB - latestA;
        }
        if (sortBy === 'HIGH_AMOUNT') return b.totalSpending - a.totalSpending;
        return b.totalOrders - a.totalOrders;
      });
  }, [customerGroups, searchTerm, sortBy, doesOrderMatchNonSearchFilters]);

  // Auto-expand first customer card once when orders finish loading initially
  useEffect(() => {
    if (!hasAutoExpandedRef.current && filteredCustomers.length > 0) {
      hasAutoExpandedRef.current = true;
      setExpandedCustomers({ [filteredCustomers[0].id]: true });
    }
  }, [filteredCustomers]);

  // Filtered & Sorted All Orders List
  const filteredOrders = useMemo(() => {
    const search = searchTerm.toLowerCase().trim();

    return orders
      .filter((order) => {
        if (!doesOrderMatchNonSearchFilters(order)) return false;
        if (!search) return true;

        const orderIdStr = (order._id || '').toLowerCase();
        const custName = `${order.address?.firstName || ''} ${order.address?.lastName || ''}`.toLowerCase();
        const emailStr = (order.address?.email || order.userProfileEmail || '').toLowerCase();
        const phoneStr = (order.address?.phone || '').toLowerCase();
        const storeMatch = (order.items || []).some((it) =>
          (it.storeName || '').toLowerCase().includes(search)
        );

        return (
          orderIdStr.includes(search) ||
          custName.includes(search) ||
          emailStr.includes(search) ||
          phoneStr.includes(search) ||
          storeMatch
        );
      })
      .sort((a, b) => {
        if (sortBy === 'LATEST') return (b.date || 0) - (a.date || 0);
        if (sortBy === 'OLDEST') return (a.date || 0) - (b.date || 0);
        if (sortBy === 'HIGH_AMOUNT') return (b.amount || 0) - (a.amount || 0);
        if (sortBy === 'MOST_ORDERS') {
          const qtyA = (a.items || []).reduce((acc, it) => acc + (it.quantity || 1), 0);
          const qtyB = (b.items || []).reduce((acc, it) => acc + (it.quantity || 1), 0);
          return qtyB - qtyA;
        }
        return (b.date || 0) - (a.date || 0);
      });
  }, [orders, searchTerm, sortBy, doesOrderMatchNonSearchFilters]);

  return (
    <div className='w-full pb-16'>
      <OrderHubHeader
        isRefreshing={isRefreshing}
        lastSynced={lastSynced}
        onRefresh={() => fetchAllOrders({ silent: false })}
        mainView={mainView}
        onChangeMainView={setMainView}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        customersCount={customerGroups.length}
        filteredCustomersCount={filteredCustomers.length}
        ordersCount={orders.length}
        filteredOrdersCount={filteredOrders.length}
      />

      <OrderKpiCards
        totalOrdersCount={totalOrdersCount}
        packingCount={packingCount}
        shippedCount={shippedCount}
        outForDeliveryCount={outForDeliveryCount}
        deliveredCount={deliveredCount}
        cancelledCount={cancelledCount}
        cancelRequestsCount={cancelRequestsCount}
        totalRevenue={totalRevenue}
        currency={currency}
        statusFilter={statusFilter}
        onSelectStatus={setStatusFilter}
      />

      <OrderFilterBar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        warehouseFilter={warehouseFilter}
        onWarehouseChange={setWarehouseFilter}
        paymentFilter={paymentFilter}
        onPaymentChange={setPaymentFilter}
        paymentStatusFilter={paymentStatusFilter}
        onPaymentStatusChange={setPaymentStatusFilter}
        sortBy={sortBy}
        onSortChange={setSortBy}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        statusCounts={statusCounts}
        totalOrdersCount={totalOrdersCount}
        onResetFilters={resetAllFilters}
      />

      {loading ? (
        <div className='flex flex-col gap-3'>
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className='h-24 bg-white/80 animate-pulse rounded-2xl border border-[#E5E7EB]'
            />
          ))}
        </div>
      ) : mainView === 'CUSTOMERS' ? (
        <CustomerOrdersList
          customers={filteredCustomers}
          expandedCustomers={expandedCustomers}
          onToggleExpand={toggleCustomerExpand}
          currency={currency}
          copiedId={copiedId}
          onCopyId={handleCopyId}
          onStatusUpdate={statusHandler}
          onCancelAction={cancelActionHandler}
          onOpenDetails={setSelectedOrderDetails}
          onRequestDelete={setOrderToDelete}
          onResetFilters={resetAllFilters}
        />
      ) : (
        <AllOrdersView
          orders={filteredOrders}
          viewMode={viewMode}
          currency={currency}
          copiedId={copiedId}
          onCopyId={handleCopyId}
          onStatusUpdate={statusHandler}
          onCancelAction={cancelActionHandler}
          onOpenDetails={setSelectedOrderDetails}
          onRequestDelete={setOrderToDelete}
          onResetFilters={resetAllFilters}
        />
      )}

      <AdminOrderModal
        isOpen={Boolean(selectedOrderDetails)}
        onClose={() => setSelectedOrderDetails(null)}
        order={selectedOrderDetails}
        currency={currency}
        onStatusUpdate={statusHandler}
        onDeleteOrder={deleteOrderHandler}
        wishmasters={wishmasters}
        onAssignWishmaster={assignWishmasterHandler}
      />

      {/* Delete Confirmation Modal */}
      {orderToDelete && (
        <div className='fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in'>
          <div className='bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-[#E5E7EB]'>
            <div className='w-14 h-14 rounded-2xl bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center mx-auto border border-[#FECDD3]'>
              <Trash2 className='w-6 h-6' />
            </div>
            <div className='text-center space-y-1'>
              <h3 className='text-lg font-black text-[#111827]'>Delete Order Permanently?</h3>
              <p className='text-xs text-[#6B7280] leading-relaxed'>
                Are you sure you want to delete order{' '}
                <strong className='text-[#111827] font-mono'>
                  #{orderToDelete._id?.slice(-8)?.toUpperCase()}
                </strong>{' '}
                ({orderToDelete.address?.firstName} {orderToDelete.address?.lastName})? This
                action cannot be undone.
              </p>
            </div>

            <div className='flex items-center justify-end gap-3 pt-2'>
              <button
                type='button'
                onClick={() => setOrderToDelete(null)}
                className='flex-1 py-2.5 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] rounded-xl text-xs font-bold transition-all cursor-pointer'
              >
                Cancel
              </button>
              <button
                type='button'
                onClick={() => deleteOrderHandler(orderToDelete._id)}
                className='flex-1 py-2.5 bg-[#E11D48] hover:bg-[#BE123C] text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer'
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Orders;
