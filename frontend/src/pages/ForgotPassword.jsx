import { useContext, useState } from 'react';
import { ShopContext } from '../context/ShopContext';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Mail, ArrowRight, KeyRound, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';

const ForgotPassword = () => {
    const { backendUrl } = useContext(ShopContext);
    const [step, setStep] = useState(1);
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const onSendOtp = async (e) => {
        if (e) e.preventDefault();
        if (!email) return toast.error("Please enter your email");
        
        setLoading(true);
        try {
            const response = await axios.post(backendUrl + '/api/user/forgot-password', { email });
            if (response.data.success) {
                toast.success(response.data.message);
                setStep(2);
            } else {
                toast.error(response.data.message);
            }
        } catch (error) {
            console.error(error);
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    const onVerifyOtp = async (e) => {
        if (e) e.preventDefault();
        if (!otp) return toast.error("Please enter the OTP");
        if (otp.length !== 6) return toast.error("OTP must be 6 digits");

        setLoading(true);
        try {
            const response = await axios.post(backendUrl + '/api/user/verify-reset-otp', { email, otp });
            if (response.data.success) {
                toast.success(response.data.message);
                setStep(3);
            } else {
                toast.error(response.data.message);
            }
        } catch (error) {
            console.error(error);
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    const onResetPassword = async (e) => {
        if (e) e.preventDefault();
        if (!newPassword || !confirmPassword) return toast.error("Please fill all fields");
        if (newPassword !== confirmPassword) return toast.error("Passwords do not match");
        if (newPassword.length < 8) return toast.error("Password must be at least 8 characters");

        setLoading(true);
        try {
            const response = await axios.post(backendUrl + '/api/user/reset-password', { email, otp, newPassword });
            if (response.data.success) {
                toast.success(response.data.message);
                setStep(4);
            } else {
                toast.error(response.data.message);
            }
        } catch (error) {
            console.error(error);
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className='min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden'>
            <Seo title="Reset Password | Forever Fashion" description="Recover access to your account." noindex />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg h-full max-h-[500px] bg-gradient-to-tr from-[#FF6845]/15 via-[#FFF7ED] to-[#064E45]/15 blur-3xl -z-10 rounded-full opacity-80"></div>

            <div className='bg-[#FFFDF9]/95 backdrop-blur-xl p-8 sm:p-10 rounded-[2rem] shadow-[0_12px_40px_rgba(6,78,69,0.08)] border border-[#EDE2D4] max-w-[440px] w-full relative z-10'>
                
                <div className='w-14 h-14 bg-[#FFF7ED] rounded-2xl flex items-center justify-center mb-6 shadow-xs border border-[#EDE2D4]'>
                    {step === 4 ? (
                        <CheckCircle2 className="w-7 h-7 text-[#064E45]" />
                    ) : (
                        <KeyRound className="w-7 h-7 text-[#064E45]" />
                    )}
                </div>

                <h1 className='text-2xl font-editorial font-bold text-[#064E45] mb-2 tracking-tight'>
                    {step === 4 ? 'Password Reset Successful' : step === 3 ? 'Set New Password' : step === 2 ? 'Verify OTP' : 'Forgot Password?'}
                </h1>
                
                {step === 4 && (
                    <div className='animate-fade-in text-center'>
                        <p className='text-sm text-[#686868] mb-8 leading-relaxed'>
                            Your password has been updated successfully. You can now log in with your new password.
                        </p>
                        <Link to="/login" className='w-full bg-[#064E45] text-white font-semibold py-3.5 rounded-full hover:bg-[#043B34] transition-all shadow-md inline-block'>
                            Go to Log in
                        </Link>
                    </div>
                )}

                {step === 3 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-[#686868] mb-8 leading-relaxed'>
                            Please enter your new password below. Make sure it's at least 8 characters long.
                        </p>
                        <form onSubmit={onResetPassword} className='flex flex-col gap-4'>
                            <div className="relative">
                                <input 
                                    onChange={(e) => setNewPassword(e.target.value)} 
                                    value={newPassword} 
                                    type={showNewPassword ? "text" : "password"} 
                                    className='w-full px-4 py-3.5 rounded-xl border border-[#DFD1C0] bg-white outline-none focus:border-[#064E45] focus:ring-4 focus:ring-[#064E45]/10 transition-all text-sm font-medium text-[#171717] placeholder:font-normal placeholder:text-[#8C847A] pr-12' 
                                    placeholder='Enter new password' 
                                    required 
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#686868] hover:text-[#064E45] transition-colors"
                                >
                                    {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                </button>
                            </div>
                            <div className="relative">
                                <input 
                                    onChange={(e) => setConfirmPassword(e.target.value)} 
                                    value={confirmPassword} 
                                    type={showConfirmPassword ? "text" : "password"} 
                                    className='w-full px-4 py-3.5 rounded-xl border border-[#DFD1C0] bg-white outline-none focus:border-[#064E45] focus:ring-4 focus:ring-[#064E45]/10 transition-all text-sm font-medium text-[#171717] placeholder:font-normal placeholder:text-[#8C847A] pr-12' 
                                    placeholder='Confirm new password' 
                                    required 
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#686868] hover:text-[#064E45] transition-colors"
                                >
                                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                </button>
                            </div>
                            <button 
                                type="submit" 
                                disabled={loading}
                                className='w-full bg-[#064E45] text-white font-semibold py-3.5 rounded-full mt-2 hover:bg-[#043B34] transition-all shadow-md flex justify-center items-center'
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                ) : (
                                    'Reset Password'
                                )}
                            </button>
                        </form>
                    </div>
                )}

                {step === 2 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-[#686868] mb-8 leading-relaxed'>
                            We've sent a 6-digit OTP to <span className="font-semibold text-[#171717]">{email}</span>.
                        </p>
                        
                        <form onSubmit={onVerifyOtp} className='flex flex-col gap-4'>
                            <div>
                                <input 
                                    onChange={(e) => setOtp(e.target.value)} 
                                    value={otp} 
                                    type="text" 
                                    maxLength="6"
                                    className='w-full px-4 py-3.5 rounded-xl border border-[#DFD1C0] bg-white outline-none focus:border-[#064E45] focus:ring-4 focus:ring-[#064E45]/10 transition-all text-sm font-medium text-[#171717] placeholder:font-normal placeholder:text-[#8C847A] tracking-widest text-center text-lg' 
                                    placeholder='Enter 6-digit OTP' 
                                    required 
                                />
                            </div>
                            
                            <button 
                                type="submit" 
                                disabled={loading}
                                className='w-full bg-[#064E45] text-white font-semibold py-3.5 rounded-full mt-2 hover:bg-[#043B34] transition-all shadow-md flex justify-center items-center'
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                ) : (
                                    'Verify OTP'
                                )}
                            </button>
                        </form>
                        <div className="mt-6 text-center">
                            <button 
                                onClick={onSendOtp}
                                disabled={loading}
                                className='text-sm text-[#FF6845] font-medium hover:text-[#E85432] transition-colors'
                            >
                                Resend OTP
                            </button>
                        </div>
                    </div>
                )}
                
                {step === 1 && (
                    <div className='animate-fade-in'>
                        <p className='text-sm text-[#686868] mb-8 leading-relaxed'>
                            No worries, we'll send you reset instructions. Please enter the email associated with your account.
                        </p>
                        <form onSubmit={onSendOtp} className='flex flex-col gap-5'>
                            <div className='relative'>
                                <div className='absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none'>
                                    <Mail className="h-5 w-5 text-[#8C847A]" />
                                </div>
                                <input 
                                    onChange={(e) => setEmail(e.target.value)} 
                                    value={email} 
                                    type="email" 
                                    className='w-full pl-11 pr-4 py-3.5 rounded-xl border border-[#DFD1C0] bg-white outline-none focus:border-[#064E45] focus:ring-4 focus:ring-[#064E45]/10 transition-all text-sm font-medium text-[#171717] placeholder:font-normal placeholder:text-[#8C847A]' 
                                    placeholder='Enter your email' 
                                    required 
                                />
                            </div>
                            <button 
                                type="submit" 
                                disabled={loading}
                                className='bg-[#064E45] text-white font-semibold py-3.5 rounded-full mt-2 hover:bg-[#043B34] transition-all flex justify-center items-center shadow-md hover:shadow-lg hover:-translate-y-0.5'
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                ) : (
                                    'Send reset instructions'
                                )}
                            </button>
                        </form>
                    </div>
                )}

                <div className='mt-8 text-center'>
                    <Link to="/login" className='text-sm font-medium text-[#686868] hover:text-[#064E45] transition-colors inline-flex items-center gap-1.5'>
                        <ArrowRight className="w-4 h-4 rotate-180" /> Back to log in
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
