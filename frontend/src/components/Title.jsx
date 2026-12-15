/* eslint-disable react/prop-types */

const Title = ({ text1, text2, as: Tag = 'p' }) => {
  return (
    <div className='inline-flex gap-2.5 sm:gap-3 items-baseline mb-2'>
      <Tag className='font-editorial text-[#686868] text-[0.82em] tracking-[0.14em] uppercase font-medium'>
        {text1}{' '}
        <span className='font-stylish italic font-bold tracking-normal capitalize text-[#064E45] text-[1.42em] pl-0.5'>
          {text2}
        </span>
      </Tag>
      <span className='inline-flex items-center gap-1 self-center' aria-hidden='true'>
        <span className='w-1.5 h-1.5 rotate-45 bg-[#FF6845]' />
        <span className='w-8 sm:w-12 h-[1.5px] bg-gradient-to-r from-[#FF6845] to-[#064E45]/25 rounded-full' />
      </span>
    </div>
  );
};

export default Title;
