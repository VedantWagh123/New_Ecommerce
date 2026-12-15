import React, { useContext, useEffect, useState } from 'react'
import { ShopContext } from '../context/ShopContext'
import Title from './Title';
import ProductItem from './ProductItem';

const BestSeller = () => {

    const {products} = useContext(ShopContext);
    const [bestSeller,setBestSeller] = useState([]);

    useEffect(()=>{
        const bestProduct = products.filter((item)=>(item.bestseller));
        setBestSeller(bestProduct.slice(0,5))
    },[products])

  return (
    <div className='my-6 sm:my-8'>
      <div className='text-center text-xl sm:text-2xl py-4'>
        <Title text1={'BEST'} text2={'SELLERS'}/>
        <p className='w-11/12 sm:w-3/4 m-auto text-xs sm:text-sm text-[#686868] max-w-xl'>
          Our most-loved signatures, crafted in breathable fabrics and versatile palettes designed to wear everywhere.
        </p>
      </div>

      <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 gap-y-4 sm:gap-y-5'>
        {
            bestSeller.map((item,index)=>(
                <ProductItem key={index} id={item._id} name={item.name} image={item.image} price={item.price} description={item.description} />
            ))
        }
      </div>
    </div>
  )
}

export default BestSeller
