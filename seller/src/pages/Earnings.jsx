import React, { useEffect, useState, useContext } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { SocketContext } from '../context/SocketContext';
import { Building2, PlusCircle, X, RefreshCw, CheckCircle2, Clock, XCircle, Edit3 } from 'lucide-react';

const currency = '₹';

const formatINR = (val = 0) =>
  `${currency}${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const Earnings = ({ token }) => {
  const socketCtx = useContext(SocketContext);
  const socket = socketCtx?.socket;

  const [summary, setSummary] = useState({
    totalEarnings: 0,
    pendingEarnings: 0,
    completedPayouts: 0,
    pendingPayouts: 0,
    availableBalance: 0,
    commissionRatePct: 10,
  });
  const [bankDetails, setBankDetails] = useState({
    accountHolder: '',
    accountNumber: '',
    bankName: '',
    ifscCode: '',
  });
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showBankModal, setShowBankModal] = useState(false);
  const [bankForm, setBankForm] = useState({
    accountHolder: '',
    accountNumber: '',
    bankName: '',
    ifscCode: '',
  });
  const [savingBank, setSavingBank] = useState(false);

  const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

  const fetchEarnings = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const response = await axios.get(`${backendUrl}/api/seller/earnings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.success) {
        setSummary(response.data.summary);
        setPayouts(response.data.payouts || []);
        const b = response.data.bankDetails || {};
        const cleanBank = {
          accountHolder: b.accountHolder || '',
          accountNumber: b.accountNumber || '',
          bankName: b.bankName || '',
          ifscCode: b.ifscCode || '',
        };
        setBankDetails(cleanBank);
        setBankForm(cleanBank);
      } else if (!silent) {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      if (!silent) toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchEarnings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!socket) return undefined;
    const onLiveUpdate = () => fetchEarnings(true);
    socket.on('finance-updated', onLiveUpdate);
    socket.on('order-updated', onLiveUpdate);
    return () => {
      socket.off('finance-updated', onLiveUpdate);
      socket.off('order-updated', onLiveUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, token]);

  const handleSaveBankDetails = async (e) => {
    e.preventDefault();
    if (!bankForm.accountNumber.trim() || !bankForm.ifscCode.trim() || !bankForm.accountHolder.trim()) {
      toast.error('Please fill Account Holder, Account Number, and IFSC Code');
      return;
    }
    setSavingBank(true);
    try {
      const response = await axios.post(
        `${backendUrl}/api/seller/profile/update`,
        {
          bankDetails: {
            accountHolder: bankForm.accountHolder.trim(),
            accountNumber: bankForm.accountNumber.trim(),
            bankName: bankForm.bankName.trim(),
            ifscCode: bankForm.ifscCode.trim().toUpperCase(),
          },
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success('Bank Account saved for payouts!');
        setShowBankModal(false);
        fetchEarnings(true);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    const amt = Number(payoutAmount);
    if (!amt || amt <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    if (amt > summary.availableBalance + 0.01) {
      toast.error('Requested amount exceeds available balance');
      return;
    }

    const payload = { amount: amt };
    if (!bankDetails.accountNumber) {
      if (!bankForm.accountNumber.trim() || !bankForm.ifscCode.trim()) {
        toast.error('Please fill your Bank Account Number & IFSC Code first');
        return;
      }
      payload.bankDetails = {
        accountHolder: bankForm.accountHolder.trim(),
        accountNumber: bankForm.accountNumber.trim(),
        bankName: bankForm.bankName.trim(),
        ifscCode: bankForm.ifscCode.trim().toUpperCase(),
      };
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${backendUrl}/api/seller/earnings/payout`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        toast.success(response.data.message);
        setShowPayoutModal(false);
        setPayoutAmount('');
        fetchEarnings(true);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const hasBankAccount = Boolean(bankDetails.accountNumber);

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Earnings &amp; Payout Ledger</h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Track gross earnings (after {summary.commissionRatePct || 10}% platform fee), manage your Bank A/C, and request transfers from Admin.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchEarnings(false)}
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            title="Refresh Ledger"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setPayoutAmount(summary.availableBalance > 0 ? String(summary.availableBalance) : '');
              setShowPayoutModal(true);
            }}
            className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-md cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Request Bank Payout</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Available Balance</span>
          <span className="text-2xl font-black text-emerald-700 tabular-nums">{formatINR(summary.availableBalance)}</span>
          <span className="text-[11px] text-emerald-600 font-bold block mt-1">Ready for Withdrawal</span>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Requested / Processing</span>
          <span className="text-2xl font-black text-amber-600 tabular-nums">{formatINR(summary.pendingPayouts || 0)}</span>
          <span className="text-[11px] text-amber-600 font-semibold block mt-1">Awaiting Admin Approval</span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Total Delivered Earnings</span>
          <span className="text-2xl font-black text-slate-900 tabular-nums">{formatINR(summary.totalEarnings)}</span>
          <span className="text-[11px] text-slate-400 font-medium block mt-1">Net Seller Share</span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">In-Transit Escrow</span>
          <span className="text-2xl font-black text-slate-900 tabular-nums">{formatINR(summary.pendingEarnings)}</span>
          <span className="text-[11px] text-indigo-600 font-medium block mt-1">Active Undelivered Orders</span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Completed Transfers</span>
          <span className="text-2xl font-black text-blue-700 tabular-nums">{formatINR(summary.completedPayouts)}</span>
          <span className="text-[11px] text-blue-600 font-medium block mt-1">Credited to Bank A/C</span>
        </div>
      </div>

      {/* Connected Payout Bank Account Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${hasBankAccount ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-600'}`}>
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Payout Destination Bank Account (A/C)</h3>
            {hasBankAccount ? (
              <p className="text-xs text-slate-600 mt-1 font-medium">
                <strong className="text-slate-900">{bankDetails.accountHolder}</strong> • {bankDetails.bankName || 'Bank'} • A/C:{' '}
                <span className="font-mono font-bold text-slate-900">•••• {String(bankDetails.accountNumber).slice(-4)}</span> • IFSC:{' '}
                <span className="font-mono font-bold">{bankDetails.ifscCode}</span>
              </p>
            ) : (
              <p className="text-xs text-amber-700 font-semibold mt-1">
                No bank account linked yet. Add your Bank A/C so Admin can transfer payouts directly!
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowBankModal(true)}
          className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>{hasBankAccount ? 'Update Bank A/C' : 'Add Bank A/C'}</span>
        </button>
      </div>

      {/* Payout History Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Payout Transaction History</h2>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading payout records...</div>
        ) : payouts.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No payout requests or transfers yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Request / Payout ID</th>
                  <th className="py-3.5 px-6">Amount</th>
                  <th className="py-3.5 px-6">Bank A/C &amp; Method</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6">Ref &amp; Note</th>
                  <th className="py-3.5 px-6">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {payouts.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/80">
                    <td className="py-4 px-6 font-bold text-slate-900 font-mono">
                      PAY-{String(p._id).slice(-6).toUpperCase()}
                    </td>
                    <td className="py-4 px-6 font-black text-slate-900 tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                    <td className="py-4 px-6 font-medium text-slate-600">
                      <p className="font-semibold text-slate-800">{p.paymentMethod || 'Bank Transfer'}</p>
                      {p.bankDetails?.accountNumber && (
                        <p className="text-[10.5px] text-slate-400 font-mono">
                          A/C •••• {String(p.bankDetails.accountNumber).slice(-4)} ({p.bankDetails.ifscCode || 'IFSC'})
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                          p.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {p.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                        {p.status === 'pending' && <Clock className="w-3 h-3" />}
                        {p.status === 'rejected' && <XCircle className="w-3 h-3" />}
                        {p.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-slate-600">
                      {p.transactionId && <span className="font-mono font-bold text-slate-900 block">{p.transactionId}</span>}
                      {p.note && <span className="text-[11px] text-slate-400">{p.note}</span>}
                      {!p.transactionId && !p.note && '—'}
                    </td>
                    <td className="py-4 px-6 text-slate-500 whitespace-nowrap">
                      {new Date(p.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Update Bank Account Modal */}
      {showBankModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-extrabold text-slate-900">Payout Bank Account (A/C)</h3>
              <button type="button" onClick={() => setShowBankModal(false)} className="p-1.5 text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBankDetails} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Account Holder Name</label>
                <input
                  type="text"
                  required
                  value={bankForm.accountHolder}
                  onChange={(e) => setBankForm({ ...bankForm, accountHolder: e.target.value })}
                  placeholder="Full name as per bank"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  required
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                  placeholder="e.g. HDFC Bank / SBI"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Account Number</label>
                <input
                  type="text"
                  required
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                  placeholder="Enter bank account number"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">IFSC Code</label>
                <input
                  type="text"
                  required
                  value={bankForm.ifscCode}
                  onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })}
                  placeholder="e.g. SBIN0001234"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 uppercase"
                />
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setShowBankModal(false)} className="py-2.5 px-4 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingBank} className="py-2.5 px-5 bg-slate-900 text-white font-bold rounded-xl cursor-pointer disabled:opacity-60">
                  {savingBank ? 'Saving...' : 'Save Bank A/C'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Request Payout Modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-extrabold text-slate-900">Request Bank Payout</h3>
              <button type="button" onClick={() => setShowPayoutModal(false)} className="p-1.5 text-slate-400 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRequestPayout} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">Payout Amount (₹)</label>
                  <div className="flex items-center gap-1 text-[10px] font-bold">
                    {[
                      { label: '25%', mult: 0.25 },
                      { label: '50%', mult: 0.5 },
                      { label: 'Max', mult: 1 },
                    ].map((pct) => (
                      <button
                        key={pct.label}
                        type="button"
                        disabled={summary.availableBalance <= 0}
                        onClick={() => setPayoutAmount(String(Math.floor(summary.availableBalance * pct.mult * 100) / 100))}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      >
                        {pct.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  max={summary.availableBalance}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder={`Max ${summary.availableBalance}`}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-black text-slate-900"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Available balance: <strong className="text-emerald-700">{formatINR(summary.availableBalance)}</strong>
                </span>
              </div>

              {hasBankAccount ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Transfer To Bank A/C</span>
                  <p className="font-bold text-slate-900">{bankDetails.accountHolder} • {bankDetails.bankName}</p>
                  <p className="font-mono text-slate-700">
                    •••• {String(bankDetails.accountNumber).slice(-4)} • IFSC: {bankDetails.ifscCode}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 text-xs">
                  <p className="font-bold text-amber-800">Enter your Bank A/C Details for this payout:</p>
                  <input
                    type="text"
                    required
                    value={bankForm.accountHolder}
                    onChange={(e) => setBankForm({ ...bankForm, accountHolder: e.target.value })}
                    placeholder="Account Holder Name"
                    className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg font-semibold"
                  />
                  <input
                    type="text"
                    required
                    value={bankForm.bankName}
                    onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                    placeholder="Bank Name"
                    className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg font-semibold"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={bankForm.accountNumber}
                      onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                      placeholder="Account Number"
                      className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg font-mono font-bold"
                    />
                    <input
                      type="text"
                      required
                      value={bankForm.ifscCode}
                      onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })}
                      placeholder="IFSC Code"
                      className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg font-mono font-bold uppercase"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPayoutModal(false)}
                  className="py-2.5 px-4 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || summary.availableBalance <= 0}
                  className="py-2.5 px-6 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Confirm Payout Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Earnings;
