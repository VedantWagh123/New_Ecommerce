import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Mail, ArrowRight, KeyRound, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const ForgotPassword = () => {
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

    const [step, setStep] = useState(1); // 1: Email, 2: Enter OTP, 3: New Password, 4: Done
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const onSendOtp = async (e) => {
        if (e) e.preventDefault();
        if (!email.trim()) return toast.error('Please enter your seller email');

        setLoading(true);
        try {
            const response = await axios.post(`${backendUrl}/api/user/forgot-password`, {
                email: email.trim(),
            });

            if (response.data.success) {
                toast.success('6-digit OTP generated! Check backend terminal.');
                setStep(2);
            } else {
                toast.error(response.data.message || 'Could not generate OTP');
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        } finally {
            setLoading(false);
        }
    };

    const onVerifyOtp = async (e) => {
        e.preventDefault();
        const cleanedOtp = otp.trim();
        if (!cleanedOtp) return toast.error('Please enter the OTP');
        if (cleanedOtp.length !== 6) return toast.error('OTP must be 6 digits');

        setLoading(true);
        try {
            const response = await axios.post(`${backendUrl}/api/user/verify-reset-otp`, {
                email: email.trim(),
                otp: cleanedOtp,
            });

            if (response.data.success) {
                toast.success(response.data.message || 'OTP verified!');
                setStep(3);
            } else {
                toast.error(response.data.message || 'Invalid or expired OTP');
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        } finally {
            setLoading(false);
        }
    };

    const onResetPassword = async (e) => {
        e.preventDefault();
        if (!newPassword || !confirmPassword) return toast.error('Please fill all password fields');
        if (newPassword !== confirmPassword) return toast.error('Passwords do not match');
        if (newPassword.length < 8) return toast.error('Password must be at least 8 characters');

        setLoading(true);
        try {
            const response = await axios.post(`${backendUrl}/api/user/reset-password`, {
                email: email.trim(),
                otp: otp.trim(),
                newPassword,
            });

            if (response.data.success) {
                toast.success(response.data.message || 'Password reset successfully!');
                setStep(4);
            } else {
                toast.error(response.data.message || 'Failed to reset password');
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className='min-h-screen flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8 bg-slate-50'>
            <div className='bg-white p-7 sm:p-10 rounded-3xl shadow-xl border border-slate-200 max-w-[440px] w-full'>
                {/* Header Icon */}
                <div className='w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mb-5 shadow-xs'>
                    {step === 4 ? (
                        <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                    ) : step === 2 ? (
                        <ShieldCheck className="w-7 h-7 text-slate-800" />
                    ) : (
                        <KeyRound className="w-7 h-7 text-slate-800" />
                    )}
                </div>

                {/* Step Progress Pills */}
                <div className='flex items-center gap-1.5 mb-5'>
                    {[1, 2, 3].map((s) => (
                        <div
                            key={s}
                            className={`h-1.5 rounded-full flex-1 transition-all duration-300 ${
                                step >= s ? 'bg-slate-900' : 'bg-slate-200'
                            }`}
                        />
                    ))}
                </div>

                <h2 className='text-2xl font-extrabold text-slate-900 mb-2 tracking-tight'>
                    {step === 4
                        ? 'Password Updated'
                        : step === 3
                        ? 'Set New Password'
                        : step === 2
                        ? 'Enter Verification OTP'
                        : 'Forgot Password?'}
                </h2>

                {step === 4 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-slate-500 mb-7 leading-relaxed'>
                            Your seller account password has been updated successfully. You can now sign in with your new password.
                        </p>
                        <Link
                            to="/login"
                            className='w-full bg-slate-900 text-white font-semibold py-3.5 rounded-xl hover:bg-slate-800 transition-all flex justify-center items-center gap-2 shadow-md'
                        >
                            <span>Go to Seller Login</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                )}

                {step === 3 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-slate-500 mb-6 leading-relaxed'>
                            OTP verified for <span className='font-semibold text-slate-800'>{email}</span>. Enter a strong new password (min 8 characters).
                        </p>
                        <form onSubmit={onResetPassword} className='flex flex-col gap-4'>
                            <div className='relative'>
                                <input
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    value={newPassword}
                                    type={showNewPassword ? 'text' : 'password'}
                                    className='w-full px-4 py-3.5 pr-12 rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-slate-500 focus:ring-4 focus:ring-slate-100 transition-all text-sm font-medium text-slate-900'
                                    placeholder='New password'
                                    required
                                />
                                <button
                                    type='button'
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    aria-label='Toggle new password visibility'
                                    className='absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-700'
                                >
                                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>

                            <div className='relative'>
                                <input
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    value={confirmPassword}
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    className='w-full px-4 py-3.5 pr-12 rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-slate-500 focus:ring-4 focus:ring-slate-100 transition-all text-sm font-medium text-slate-900'
                                    placeholder='Confirm new password'
                                    required
                                />
                                <button
                                    type='button'
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    aria-label='Toggle confirm password visibility'
                                    className='absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-700'
                                >
                                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>

                            <button
                                type='submit'
                                disabled={loading}
                                className='bg-slate-900 text-white font-semibold py-3.5 rounded-xl mt-1 hover:bg-slate-800 transition-all flex justify-center items-center shadow-lg cursor-pointer disabled:opacity-60'
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    'Reset Password'
                                )}
                            </button>
                        </form>
                    </div>
                )}

                {step === 2 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-slate-500 mb-6 leading-relaxed'>
                            We generated a 6-digit OTP for <span className="font-semibold text-slate-900">{email}</span>. Enter the OTP shown in the backend terminal below.
                        </p>

                        <form onSubmit={onVerifyOtp} className='flex flex-col gap-4'>
                            <div>
                                <label className='block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5'>
                                    6-Digit OTP
                                </label>
                                <input
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    value={otp}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    autoFocus
                                    className='w-full px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-slate-700 focus:ring-4 focus:ring-slate-100 transition-all font-mono font-bold text-slate-900 tracking-[0.45em] text-center text-xl placeholder:text-sm placeholder:tracking-normal placeholder:font-sans placeholder:font-normal'
                                    placeholder='Enter 6-digit OTP'
                                    required
                                />
                            </div>

                            <button
                                type='submit'
                                disabled={loading || otp.length !== 6}
                                className='bg-slate-900 text-white font-semibold py-3.5 rounded-xl mt-1 hover:bg-slate-800 transition-all flex justify-center items-center gap-2 shadow-lg cursor-pointer disabled:opacity-60'
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <span>Verify OTP</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>
                        </form>

                        <div className='mt-5 flex items-center justify-between text-xs font-semibold'>
                            <button
                                type='button'
                                onClick={() => {
                                    setOtp('');
                                    setStep(1);
                                }}
                                className='text-slate-500 hover:text-slate-900 transition-colors cursor-pointer'
                            >
                                Change email
                            </button>
                            <button
                                type='button'
                                onClick={onSendOtp}
                                disabled={loading}
                                className='text-slate-900 hover:underline cursor-pointer disabled:opacity-50'
                            >
                                Resend OTP
                            </button>
                        </div>
                    </div>
                )}

                {step === 1 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-slate-500 mb-6 leading-relaxed'>
                            Enter the email associated with your seller account. A 6-digit OTP will be generated in the backend terminal.
                        </p>
                        <form onSubmit={onSendOtp} className='flex flex-col gap-5'>
                            <div className='relative'>
                                <div className='absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none'>
                                    <Mail className="h-5 w-5 text-slate-400" />
                                </div>
                                <input
                                    onChange={(e) => setEmail(e.target.value)}
                                    value={email}
                                    type="email"
                                    className='w-full pl-11 pr-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-slate-500 focus:ring-4 focus:ring-slate-100 transition-all text-sm font-medium text-slate-900'
                                    placeholder='Enter your seller email'
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={loading}
                                className='bg-slate-900 text-white font-semibold py-3.5 rounded-xl hover:bg-slate-800 transition-all flex justify-center items-center shadow-lg cursor-pointer disabled:opacity-60'
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    'Send OTP'
                                )}
                            </button>
                        </form>
                    </div>
                )}

                <div className='mt-7 pt-5 border-t border-slate-100 text-center'>
                    <Link to="/login" className='text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors inline-flex items-center gap-1.5'>
                        <ArrowRight className="w-4 h-4 rotate-180" /> Back to log in
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;