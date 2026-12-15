import React, { useContext, useEffect, useState } from 'react'
import { ShopContext } from '../context/ShopContext'
import Title from './Title';
import ProductItem from './ProductItem';

const LatestCollection = () => {

    const { products } = useContext(ShopContext);
    const [latestProducts,setLatestProducts] = useState([]);

    useEffect(()=>{
        setLatestProducts(products.slice(0,10));
    },[products])

  return (
    <div className='my-6 sm:my-8'>
      <div className='text-center py-4 text-xl sm:text-2xl'>
          <div className='inline-flex items-center gap-1.5 mb-1.5 px-3 py-0.5 rounded-full bg-[#FFFDF9] border border-[#EDE2D4] text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF6845]'>
            <span className='w-1.5 h-1.5 rounded-full bg-[#FF6845]' />
            New Season Edit
          </div>
          <div>
            <Title text1={'LATEST'} text2={'Collections'} />
          </div>
          <p className='w-11/12 sm:w-3/4 m-auto text-xs sm:text-sm text-[#686868] max-w-xl'>
          Discover our newest warm-season staples curated for comfort, refined tailoring, and effortless daily style.
          </p>
      </div>

      {/* Rendering Products */}
      <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 gap-y-4 sm:gap-y-5'>
        {
          latestProducts.map((item,index)=>(
            <ProductItem key={index} id={item._id} image={item.image} name={item.name} price={item.price} description={item.description} />
          ))
        }
      </div>
    </div>
  )
}

export default LatestCollection
