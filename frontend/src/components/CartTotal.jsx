import React, { useContext } from 'react';
import { ShopContext } from '../context/ShopContext';
import Title from './Title';

const CartTotal = () => {
    const { currency, getCartTotals } = useContext(ShopContext);
    const { subtotal, totalMRP, totalDiscount, vipDiscount, couponDiscountAmount, couponCode, isVip, deliveryFee, isFreeDelivery, platformFee, tax, finalTotal, totalSavings } = getCartTotals();

    return (
        <div className='w-full bg-[#FFFDF9] rounded-2xl border border-[#EDE2D4] p-5 shadow-2xs space-y-3'>
            <div className='text-xl font-bold tracking-tight mb-2 border-b border-[#EDE2D4] pb-3 flex items-center justify-between'>
                <Title text1={'PRICE'} text2={'DETAILS'} />
                {isVip ? (
                    <span className='text-xs font-black uppercase tracking-wider bg-[#FFF7ED] text-[#064E45] border border-[#064E45]/30 px-2.5 py-1 rounded-full flex items-center gap-1'>
                        👑 VIP GOLD MEMBER
                    </span>
                ) : (
                    <span className='text-xs font-semibold uppercase tracking-wider bg-[#FFF7ED] text-[#686868] border border-[#EDE2D4] px-2.5 py-1 rounded-full'>
                        Summary
                    </span>
                )}
            </div>

            <div className='flex flex-col gap-3 text-sm text-[#171717]'>
                <div className='flex justify-between items-center'>
                    <p className='text-[#686868]'>Total MRP</p>
                    <p className='font-medium text-[#171717]'>{currency}{totalMRP.toFixed(2)}</p>
                </div>
                
                {totalDiscount > 0 && (
                    <div className='flex justify-between items-center text-[#064E45]'>
                        <p className='flex items-center gap-1.5'>
                            <span>Discount on MRP</span>
                        </p>
                        <p className='font-semibold'>- {currency}{totalDiscount.toFixed(2)}</p>
                    </div>
                )}

                {isVip && vipDiscount > 0 && (
                    <div className='flex justify-between items-center text-[#064E45] font-bold bg-[#064E45]/8 p-2.5 rounded-xl border border-[#064E45]/20'>
                        <p className='flex items-center gap-1.5 text-xs'>
                            <span>👑 Extra VIP 10% Member Discount</span>
                        </p>
                        <p className='font-black'>- {currency}{vipDiscount.toFixed(2)}</p>
                    </div>
                )}

                {couponDiscountAmount > 0 && (
                    <div className='flex justify-between items-center text-[#FF6845] font-bold bg-[#FF6845]/10 p-2.5 rounded-xl border border-[#FF6845]/25'>
                        <p className='flex items-center gap-1.5 text-xs'>
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
                            <span className="uppercase">Coupon ({couponCode})</span>
                        </p>
                        <p className='font-black'>- {currency}{couponDiscountAmount.toFixed(2)}</p>
                    </div>
                )}

                <div className='flex justify-between items-center'>
                    <p className='text-[#686868] flex items-center gap-1'>
                        Delivery Charges
                        {isVip && <span className='text-[10px] font-bold bg-[#FF6845]/15 text-[#FF6845] px-2 py-0.5 rounded-full'>VIP Free</span>}
                    </p>
                    {isFreeDelivery ? (
                        <span className='text-[#064E45] font-semibold flex items-center gap-1'>
                            <span className='line-through text-[#8C847A] text-xs mr-1'>{currency}10.00</span>
                            FREE
                        </span>
                    ) : (
                        <p className='font-medium text-[#064E45]'>
                            {subtotal === 0 ? `${currency}0.00` : `${currency}${deliveryFee.toFixed(2)}`}
                        </p>
                    )}
                </div>

                {subtotal > 0 && (
                    <div className='flex justify-between items-center'>
                        <p className='text-[#686868]'>Platform Fee</p>
                        <p className='font-medium text-[#171717]'>{currency}{platformFee.toFixed(2)}</p>
                    </div>
                )}

                {subtotal > 0 && (
                    <div className='flex justify-between items-center'>
                        <p className='text-[#686868]'>Estimated GST (3%)</p>
                        <p className='font-medium text-[#171717]'>{currency}{tax.toFixed(2)}</p>
                    </div>
                )}

                <div className='border-t border-dashed border-[#DFD1C0] my-1'></div>

                <div className='flex justify-between items-center text-base font-bold text-[#171717] pt-1'>
                    <p>Total Payable</p>
                    <p className='text-lg text-[#064E45]'>{currency}{finalTotal.toFixed(2)}</p>
                </div>

                {totalSavings > 0 && subtotal > 0 && (
                    <div className='mt-2 p-2.5 bg-[#064E45]/8 border border-[#064E45]/20 rounded-xl flex items-center gap-2 text-[#064E45] text-xs font-medium'>
                        <svg className="w-4 h-4 fill-current text-[#064E45] shrink-0" viewBox="0 0 20 20">
                            <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" />
                        </svg>
                        <span>You will save <strong>{currency}{totalSavings.toFixed(2)}</strong> on this order</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CartTotal;
