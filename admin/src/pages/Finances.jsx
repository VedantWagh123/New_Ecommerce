/* eslint-disable react/prop-types */
import { useEffect, useState, useContext, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { backendUrl, currency } from '../App';
import { SocketContext } from '../context/SocketContext';
import {
  Wallet,
  IndianRupee,
  TrendingUp,
  CreditCard,
  CheckCircle,
  Clock,
  XCircle,
  RefreshCw,
  Send,
  Building2,
  X,
  ArrowRight,
  Search,
  AlertCircle,
} from 'lucide-react';

const formatINR = (val = 0) =>
  `${currency}${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const maskAccount = (acc = '') => {
  const s = String(acc || '').trim();
  if (!s) return 'Not Added';
  if (s.length <= 4) return s;
  return `•••• ${s.slice(-4)}`;
};

const Finances = ({ token, role }) => {
  const socketCtx = useContext(SocketContext);
  const socket = socketCtx?.socket;

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [statusTab, setStatusTab] = useState('all');
  const [sellerSearch, setSellerSearch] = useState('');

  const [summary, setSummary] = useState({
    grossSales: 0,
    platformCommission: 0,
    commissionRatePct: 10,
    sellerEarnings: 0,
    totalPaid: 0,
    pendingPayables: 0,
  });
  const [sellerBalances, setSellerBalances] = useState([]);
  const [payouts, setPayouts] = useState([]);

  // Direct Bank Transfer Modal state
  const [payModalSeller, setPayModalSeller] = useState(null);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferMethod, setTransferMethod] = useState('Bank Transfer (IMPS/NEFT)');
  const [transferTxnId, setTransferTxnId] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [transferring, setTransferring] = useState(false);

  const fetchFinances = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await axios.get(`${backendUrl}/api/finance/ledger`, {
        headers: { Authorization: `Bearer ${token}`, token },
      });
      if (res.data.success) {
        setSummary(res.data.summary);
        setSellerBalances(res.data.sellerBalances || []);
        setPayouts(res.data.payouts || []);
      } else if (!silent) {
        toast.error(res.data.message);
      }
    } catch (err) {
      console.error(err);
      if (!silent) toast.error('Failed to load financial data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchFinances();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!socket) return undefined;
    const onLiveRefresh = () => fetchFinances(true);
    socket.on('finance-updated', onLiveRefresh);
    socket.on('order-updated', onLiveRefresh);
    socket.on('seller-updated', onLiveRefresh);
    return () => {
      socket.off('finance-updated', onLiveRefresh);
      socket.off('order-updated', onLiveRefresh);
      socket.off('seller-updated', onLiveRefresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, token]);

  const handleUpdateStatus = async (payoutId, newStatus) => {
    let rejectionNote = 'Processed by Admin';
    if (newStatus === 'rejected') {
      const reason = window.prompt('Optional rejection reason for seller:', 'Bank details mismatch or verification needed');
      if (reason === null) return;
      rejectionNote = reason.trim() || 'Rejected by Admin';
    }

    try {
      setUpdatingId(payoutId);
      const res = await axios.post(
        `${backendUrl}/api/finance/payout/update`,
        { payoutId, status: newStatus, note: rejectionNote },
        { headers: { Authorization: `Bearer ${token}`, token } }
      );
      if (res.data.success) {
        toast.success(res.data.message);
        fetchFinances(true);
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to update payout status');
    } finally {
      setUpdatingId(null);
    }
  };

  const openPayModal = (seller) => {
    setPayModalSeller(seller);
    setTransferAmount(String(seller.netPayableBalance || ''));
    setTransferMethod('Bank Transfer (IMPS/NEFT)');
    setTransferTxnId('');
    setTransferNote('');
  };

  const handleDirectPay = async (e) => {
    e.preventDefault();
    if (!payModalSeller) return;
    const amt = Number(transferAmount);
    if (!amt || amt <= 0) {
      toast.error('Enter a valid positive amount');
      return;
    }

    setTransferring(true);
    try {
      const res = await axios.post(
        `${backendUrl}/api/finance/payout/direct`,
        {
          sellerId: payModalSeller.sellerId,
          amount: amt,
          paymentMethod: transferMethod,
          transactionId: transferTxnId.trim(),
          note: transferNote.trim(),
        },
        { headers: { Authorization: `Bearer ${token}`, token } }
      );
      if (res.data.success) {
        toast.success(res.data.message);
        setPayModalSeller(null);
        fetchFinances(true);
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Transfer failed');
    } finally {
      setTransferring(false);
    }
  };

  const filteredSellers = useMemo(() => {
    const q = sellerSearch.trim().toLowerCase();
    if (!q) return sellerBalances;
    return sellerBalances.filter(
      (s) =>
        s.storeName?.toLowerCase().includes(q) ||
        s.name?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.storeCity?.toLowerCase().includes(q)
    );
  }, [sellerBalances, sellerSearch]);

  const filteredPayouts = useMemo(() => {
    if (statusTab === 'all') return payouts;
    return payouts.filter((p) => p.status === statusTab);
  }, [payouts, statusTab]);

  const pendingReqCount = useMemo(() => payouts.filter((p) => p.status === 'pending').length, [payouts]);

  if (role === 'support' || role === 'marketing') {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="text-center">
          <Wallet className="w-16 h-16 text-rose-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-800">Access Restricted</h2>
          <p className="text-slate-500 mt-2">Only Super Admins can access financial records.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 pb-10 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-[#EDE3D6] shadow-2xs">
        <div className="flex items-center gap-3.5">
          <span className="p-3 rounded-2xl bg-[#E6F6F0] text-[#064E45] border border-[#BFE8D8]">
            <Wallet className="w-6 h-6" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#171717]">Finances &amp; Seller Settlement Ledger</h1>
            <p className="text-xs sm:text-sm text-[#686868] font-medium">
              Real-time platform earnings, seller bank account payouts, and direct Admin-to-Seller transfers.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fetchFinances(false)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF6EF] hover:bg-[#EFE7DC] text-[#064E45] border border-[#E6DACB] font-bold text-xs cursor-pointer self-start md:self-auto transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Ledger</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#EDE3D6] shadow-2xs flex items-start gap-3.5">
          <div className="p-3 bg-[#E0F2FE] text-[#0284C7] rounded-2xl shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#686868]">Gross Platform Sales</p>
            <h3 className="text-xl sm:text-2xl font-black text-[#171717] mt-1 tabular-nums">{formatINR(summary.grossSales)}</h3>
            <p className="text-[11px] font-semibold text-[#8C847A] mt-0.5">From delivered orders</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#064E45] to-[#0B6E61] p-5 rounded-2xl shadow-sm flex items-start gap-3.5 text-white relative overflow-hidden">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
          <div className="p-3 bg-white/15 text-emerald-100 rounded-2xl shrink-0">
            <IndianRupee className="w-6 h-6" />
          </div>
          <div className="relative z-10 min-w-0">
            <p className="text-xs font-bold text-emerald-100">
              Platform Profit ({summary.commissionRatePct || 10}% + Official)
            </p>
            <h3 className="text-xl sm:text-2xl font-black mt-1 text-white tabular-nums">{formatINR(summary.platformCommission)}</h3>
            <p className="text-[11px] font-semibold text-emerald-200 mt-0.5">Commission &amp; admin sales earned</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#FCD9C7] shadow-2xs flex items-start gap-3.5">
          <div className="p-3 bg-[#FFECE4] text-[#E85432] rounded-2xl shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#686868]">Pending Payables</p>
            <h3 className="text-xl sm:text-2xl font-black text-[#171717] mt-1 tabular-nums">{formatINR(summary.pendingPayables)}</h3>
            <p className="text-[11px] font-bold text-[#E85432] mt-0.5">
              {pendingReqCount} payout {pendingReqCount === 1 ? 'request' : 'requests'} pending
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#EDE3D6] shadow-2xs flex items-start gap-3.5">
          <div className="p-3 bg-[#E6F6F0] text-[#059669] rounded-2xl shrink-0">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#686868]">Total Paid to Sellers</p>
            <h3 className="text-xl sm:text-2xl font-black text-[#171717] mt-1 tabular-nums">{formatINR(summary.totalPaid)}</h3>
            <p className="text-[11px] font-semibold text-[#8C847A] mt-0.5">Lifetime completed bank transfers</p>
          </div>
        </div>
      </div>

      {/* Section 1: Seller Balances & Direct Bank Transfers */}
      <div className="bg-white rounded-2xl border border-[#EDE3D6] shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F3ECE2] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[#171717] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#064E45] shrink-0" />
              <span>Seller Payables, Commission &amp; Bank Settlement</span>
            </h2>
            <p className="text-xs text-[#686868] font-medium mt-0.5">
              Breakdown of gross sales, {summary.commissionRatePct || 10}% platform commission deducted, paid payouts, and exact amount to pay each seller.
            </p>
          </div>

          <div className="relative w-full sm:w-60 shrink-0">
            <Search className="w-4 h-4 text-[#8C847A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sellerSearch}
              onChange={(e) => setSellerSearch(e.target.value)}
              placeholder="Search seller store or city..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF6EF] border border-[#E6DACB] rounded-xl outline-none focus:bg-white focus:border-[#064E45]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAF6EF] border-b border-[#EDE3D6] text-[#686868] uppercase tracking-wider text-[10.5px] font-bold">
                <th className="py-3 px-3.5">Seller Store</th>
                <th className="py-3 px-3.5">Bank Account (A/C)</th>
                <th className="py-3 px-3.5">Gross Sales</th>
                <th className="py-3 px-3.5">Commission ({summary.commissionRatePct || 10}%)</th>
                <th className="py-3 px-3.5">Net / Paid</th>
                <th className="py-3 px-3.5">To Pay</th>
                <th className="py-3 px-3.5 text-right">Transfer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EFE6]">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-[#8C847A]">Loading seller ledger...</td>
                </tr>
              ) : filteredSellers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-[#8C847A]">No seller financial records yet.</td>
                </tr>
              ) : (
                filteredSellers.map((s) => {
                  const hasBank = Boolean(s.bankDetails?.accountNumber);
                  const totalPaidSeller = Number(s.completedPayouts || 0) + Number(s.automatedPaid || 0);
                  const commPctEffective = s.grossSales > 0 ? Math.round((s.commissionDeducted / s.grossSales) * 100) : (summary.commissionRatePct || 10);
                  return (
                    <tr key={s.sellerId} className="hover:bg-[#FFF9F2] transition-colors">
                      <td className="py-3 px-3.5">
                        <p className="font-bold text-[#171717] text-[13px]">{s.storeName}</p>
                        <p className="text-[11px] text-[#686868] truncate max-w-[190px]">{s.email}{s.storeCity ? ` • ${s.storeCity}` : ''}</p>
                      </td>
                      <td className="py-3 px-3.5">
                        {hasBank ? (
                          <div className="space-y-0.5">
                            <p className="font-bold text-[#064E45] text-xs whitespace-nowrap">
                              {s.bankDetails.bankName || 'Bank A/C'} • {maskAccount(s.bankDetails.accountNumber)}
                            </p>
                            <p className="text-[10.5px] text-[#686868] font-mono whitespace-nowrap">
                              {s.bankDetails.accountHolder || s.name} • {s.bankDetails.ifscCode || '—'}
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#D97706] bg-[#FEF3C7] px-2.5 py-1 rounded-full whitespace-nowrap">
                            <AlertCircle className="w-3 h-3" /> A/C Missing
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-[#3F3A34] tabular-nums whitespace-nowrap">
                        {formatINR(s.grossSales)}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg tabular-nums">
                          {formatINR(s.commissionDeducted)}
                          <span className="text-[10px] font-bold opacity-80">({commPctEffective}%)</span>
                        </span>
                      </td>
                      <td className="py-3 px-3.5 tabular-nums whitespace-nowrap">
                        <p className="font-bold text-[#171717]">Net: {formatINR(s.totalEarned)}</p>
                        <p className="text-[11px] font-semibold text-[#059669]">Paid: {formatINR(totalPaidSeller)}</p>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={`font-black text-[13px] tabular-nums ${s.netPayableBalance > 0 ? 'text-[#E85432]' : 'text-[#8C847A]'}`}>
                          {formatINR(s.netPayableBalance)}
                        </span>
                        {s.pendingRequestsAmount > 0 && (
                          <span className="block text-[10px] font-semibold text-[#D97706]">
                            ({formatINR(s.pendingRequestsAmount)} req.)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        {s.netPayableBalance > 0 ? (
                          <button
                            type="button"
                            onClick={() => openPayModal(s)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064E45] hover:bg-[#043B34] text-white font-bold text-[11.5px] shadow-2xs transition-colors cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Pay {formatINR(s.netPayableBalance)}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-bold text-[#0E8A6D] bg-[#E6F6F0] px-2.5 py-1 rounded-full">
                            Settled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Seller Payout Requests & History */}
      <div className="bg-white rounded-2xl border border-[#EDE3D6] shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F3ECE2] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[#171717]">Seller Payout Requests &amp; Transfer Ledger</h2>
            <p className="text-xs text-[#686868] font-medium">
              Approve seller withdrawal requests directly to their bank account or inspect completed UTR transactions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[#FAF6EF] p-1 rounded-xl border border-[#E6DACB] text-xs font-bold shrink-0">
            {['all', 'pending', 'completed', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusTab(st)}
                className={`px-2.5 py-1 rounded-lg capitalize transition-colors cursor-pointer ${
                  statusTab === st ? 'bg-[#064E45] text-white' : 'text-[#686868] hover:text-[#171717]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAF6EF] border-b border-[#EDE3D6] text-[#686868] uppercase tracking-wider text-[10.5px] font-bold">
                <th className="py-3 px-4">Seller &amp; Bank A/C</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action / Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EFE6] font-medium text-[#3F3A34]">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-[#8C847A]">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#064E45]" />
                    Loading financial records...
                  </td>
                </tr>
              ) : filteredPayouts.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-[#8C847A]">
                    No payout requests matching this filter.
                  </td>
                </tr>
              ) : (
                filteredPayouts.map((p) => (
                  <tr key={p._id} className="hover:bg-[#FFF9F2] transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-bold text-[#171717]">{p.storeName}</p>
                      <p className="text-xs text-[#686868]">{p.email}</p>
                      <p className="text-[11px] text-[#064E45] font-semibold mt-1">
                        {p.bankDetails?.accountNumber
                          ? `${p.bankDetails.bankName || p.paymentMethod} • ${maskAccount(p.bankDetails.accountNumber)} (${p.bankDetails.ifscCode || 'IFSC'})`
                          : `Method: ${p.paymentMethod}`}
                      </p>
                    </td>
                    <td className="py-4 px-5 font-black text-[#171717] tabular-nums">{formatINR(p.amount)}</td>
                    <td className="py-4 px-5 whitespace-nowrap text-xs text-[#686868]">
                      {new Date(p.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-4 px-5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize border inline-flex items-center gap-1 ${
                          p.status === 'completed'
                            ? 'bg-[#E6F6F0] text-[#065F46] border-[#BFE8D8]'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {p.status === 'completed' && <CheckCircle className="w-3.5 h-3.5" />}
                        {p.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                        {p.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                        {p.status}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right">
                      {p.status === 'pending' ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(p._id, 'completed')}
                            disabled={updatingId === p._id}
                            className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-[#064E45] hover:bg-[#043B34] text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" /> Approve &amp; Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(p._id, 'rejected')}
                            disabled={updatingId === p._id}
                            className="px-3 py-1.5 rounded-xl font-bold text-xs bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-[#686868]">
                          <span className="font-mono font-bold text-[#171717]">
                            {p.transactionId ? `Txn: ${p.transactionId}` : 'Closed'}
                          </span>
                          {p.note && <p className="text-[10.5px] text-[#8C847A] mt-0.5 truncate max-w-[220px] ml-auto">{p.note}</p>}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Direct Admin -> Seller Bank Transfer Modal */}
      {payModalSeller && (
        <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-[#EDE3D6] shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#F3ECE2] pb-3.5">
              <div>
                <h3 className="text-lg font-extrabold text-[#171717]">Transfer to Seller Bank A/C</h3>
                <p className="text-xs text-[#686868]">{payModalSeller.storeName} • {payModalSeller.email}</p>
              </div>
              <button type="button" onClick={() => setPayModalSeller(null)} className="p-1.5 text-[#8C847A] hover:text-[#171717] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Commission & Balance Summary Box */}
            <div className="bg-[#FFFBF6] border border-[#EDE3D6] rounded-2xl p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#5C544B]">
                <span>Gross Delivered Sales</span>
                <span className="tabular-nums font-bold text-[#171717]">{formatINR(payModalSeller.grossSales)}</span>
              </div>
              <div className="flex justify-between font-semibold text-indigo-700">
                <span>Platform Commission ({summary.commissionRatePct || 10}%)</span>
                <span className="tabular-nums font-bold">- {formatINR(payModalSeller.commissionDeducted)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#059669]">
                <span>Already Paid</span>
                <span className="tabular-nums font-bold">- {formatINR(Number(payModalSeller.completedPayouts || 0) + Number(payModalSeller.automatedPaid || 0))}</span>
              </div>
              <div className="flex justify-between font-extrabold text-[#E85432] border-t border-[#EDE3D6] pt-1.5 text-[13px]">
                <span>Balance To Pay Seller</span>
                <span className="tabular-nums">{formatINR(payModalSeller.netPayableBalance)}</span>
              </div>
            </div>

            {/* Verified Bank Details Box */}
            <div className="bg-[#FAF6EF] border border-[#E6DACB] rounded-2xl p-4 space-y-1.5 text-xs">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#064E45]">Beneficiary Bank Account</p>
              {payModalSeller.bankDetails?.accountNumber ? (
                <>
                  <p className="font-extrabold text-[#171717] text-sm">
                    {payModalSeller.bankDetails.accountHolder || payModalSeller.name}
                  </p>
                  <p className="font-mono font-bold text-[#064E45]">
                    A/C: {payModalSeller.bankDetails.accountNumber}
                  </p>
                  <p className="text-[#5C544B] font-semibold">
                    {payModalSeller.bankDetails.bankName || 'Bank'} • IFSC: {payModalSeller.bankDetails.ifscCode || '—'}
                  </p>
                </>
              ) : (
                <p className="text-[#D97706] font-bold">
                  This seller has not saved their Bank Account yet. Ask them to add A/C in Seller Portal &rarr; Earnings.
                </p>
              )}
            </div>

            <form onSubmit={handleDirectPay} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-[#3F3A34] mb-1">
                  Transfer Amount (₹) — Max Payable: {formatINR(payModalSeller.netPayableBalance)}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={payModalSeller.netPayableBalance}
                  required
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl font-black text-sm text-[#171717] outline-none focus:bg-white focus:border-[#064E45]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#3F3A34] mb-1">Method</label>
                  <select
                    value={transferMethod}
                    onChange={(e) => setTransferMethod(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl font-bold text-[#171717] outline-none focus:border-[#064E45]"
                  >
                    <option value="Bank Transfer (IMPS/NEFT)">Bank Transfer (IMPS/NEFT)</option>
                    <option value="UPI Settlement">UPI Settlement</option>
                    <option value="Razorpay Route">Razorpay Route</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#3F3A34] mb-1">UTR / Reference (Optional)</label>
                  <input
                    type="text"
                    value={transferTxnId}
                    onChange={(e) => setTransferTxnId(e.target.value)}
                    placeholder="Auto if blank"
                    className="w-full px-3 py-2.5 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl font-mono font-bold text-[#171717] outline-none focus:bg-white focus:border-[#064E45]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#3F3A34] mb-1">Settlement Note (Optional)</label>
                <input
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Weekly settlement for delivered orders"
                  className="w-full px-3.5 py-2.5 bg-[#FAF6EF] border border-[#E6DACB] rounded-xl font-medium text-[#171717] outline-none focus:bg-white focus:border-[#064E45]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayModalSeller(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF6EF] text-[#4B443C] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferring || !payModalSeller.bankDetails?.accountNumber}
                  className="px-5 py-2.5 rounded-xl bg-[#064E45] hover:bg-[#043B34] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{transferring ? 'Transferring...' : 'Confirm & Transfer'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Finances;
