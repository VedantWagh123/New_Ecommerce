import { useContext, useState } from 'react';
import { ShopContext } from '../context/ShopContext';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useParams, useNavigate } from 'react-router-dom';
import { Lock, LockKeyhole, ArrowRight } from 'lucide-react';
import Seo from '../components/Seo';

const ResetPassword = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const { backendUrl } = useContext(ShopContext);
    
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const onSubmitHandler = async (e) => {
        e.preventDefault();
        
        if (password !== confirmPassword) {
            toast.error("Passwords do not match");
            return;
        }

        if (password.length < 8) {
            toast.error("Password must be at least 8 characters long");
            return;
        }

        setLoading(true);
        try {
            const response = await axios.post(backendUrl + '/api/user/reset-password', { 
                token, 
                newPassword: password 
            });
            
            if (response.data.success) {
                toast.success(response.data.message);
                navigate('/login');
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
            <Seo title="Set New Password | Forever Fashion" description="Update your Forever Fashion password." noindex />
            {/* Background Decorations */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg h-full max-h-[500px] bg-gradient-to-tr from-[#FF6845]/15 via-[#FFF7ED] to-[#064E45]/15 blur-3xl -z-10 rounded-full opacity-80"></div>

            <div className='bg-[#FFFDF9]/95 backdrop-blur-xl p-8 sm:p-10 rounded-[2rem] shadow-[0_12px_40px_rgba(6,78,69,0.08)] border border-[#EDE2D4] max-w-[440px] w-full relative z-10'>
                
                {/* Header Icon */}
                <div className='w-14 h-14 bg-[#FFF7ED] rounded-2xl flex items-center justify-center mb-6 shadow-xs border border-[#EDE2D4]'>
                    <LockKeyhole className="w-7 h-7 text-[#064E45]" />
                </div>

                <h1 className='text-2xl font-editorial font-bold text-[#064E45] mb-2 tracking-tight'>Set new password</h1>
                <p className='text-sm text-[#686868] mb-8 leading-relaxed'>
                    Your new password must be different to previously used passwords.
                </p>
                
                <form onSubmit={onSubmitHandler} className='flex flex-col gap-5'>
                    <div className='flex flex-col gap-1'>
                        <label className='text-xs font-bold text-[#686868] uppercase tracking-wider pl-1'>New Password</label>
                        <div className='relative'>
                            <div className='absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none'>
                                <Lock className="h-5 w-5 text-[#8C847A]" />
                            </div>
                            <input 
                                onChange={(e) => setPassword(e.target.value)} 
                                value={password} 
                                type="password" 
                                className='w-full pl-11 pr-4 py-3.5 rounded-xl border border-[#DFD1C0] bg-white outline-none focus:border-[#064E45] focus:ring-4 focus:ring-[#064E45]/10 transition-all text-sm font-medium text-[#171717] placeholder:font-normal placeholder:text-[#8C847A]' 
                                placeholder='••••••••' 
                                required 
                            />
                        </div>
                    </div>

                    <div className='flex flex-col gap-1'>
                        <label className='text-xs font-bold text-[#686868] uppercase tracking-wider pl-1'>Confirm Password</label>
                        <div className='relative'>
                            <div className='absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none'>
                                <Lock className="h-5 w-5 text-[#8C847A]" />
                            </div>
                            <input 
                                onChange={(e) => setConfirmPassword(e.target.value)} 
                                value={confirmPassword} 
                                type="password" 
                                className='w-full pl-11 pr-4 py-3.5 rounded-xl border border-[#DFD1C0] bg-white outline-none focus:border-[#064E45] focus:ring-4 focus:ring-[#064E45]/10 transition-all text-sm font-medium text-[#171717] placeholder:font-normal placeholder:text-[#8C847A]' 
                                placeholder='••••••••' 
                                required 
                            />
                        </div>
                    </div>

                    <button 
                        type="submit" 
                        disabled={loading}
                        className='bg-[#064E45] text-white font-semibold py-3.5 rounded-full mt-4 hover:bg-[#043B34] transition-all flex justify-center items-center shadow-md hover:shadow-lg hover:-translate-y-0.5'
                    >
                        {loading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                            'Reset password'
                        )}
                    </button>
                </form>

                <div className='mt-8 text-center'>
                    <button onClick={() => navigate('/login')} className='text-sm font-medium text-[#686868] hover:text-[#064E45] transition-colors inline-flex items-center gap-1.5'>
                        <ArrowRight className="w-4 h-4 rotate-180" /> Back to log in
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ResetPassword;
