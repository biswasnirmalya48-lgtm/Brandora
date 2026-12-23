import type { ArchiveObject, LessonCard } from './types.js';

export const OBJECTS: ArchiveObject[] = [
  {
    id: 'obj-model-t',
    name: 'Ford Model T',
    year: '1908',
    brandSlug: 'ford',
    image: 'ford-model-t-1908',
    label: 'The car that made motoring ordinary',
    text: 'The Model T was simple, tough and cheap. About 15 million were built, and it turned the car from a luxury into a family tool.',
  },
  {
    id: 'obj-brownie',
    name: 'Kodak Brownie',
    year: '1900',
    brandSlug: 'kodak',
    image: 'brownie-camera',
    label: 'Photography for one dollar',
    text: 'A simple box camera sold to children and beginners. More than 100,000 Brownies were sold in the first year.',
  },
  {
    id: 'obj-contour-bottle',
    name: 'Coca-Cola contour bottle',
    year: '1915',
    brandSlug: 'coca-cola',
    image: 'coca-cola-contour',
    label: 'A bottle you could recognise in the dark',
    text: 'Designed so that Coca-Cola could be identified by shape alone. It is still one of the most recognised packages in the world.',
  },
  {
    id: 'obj-coupon',
    name: 'Coca-Cola coupon',
    year: 'About 1888',
    brandSlug: 'coca-cola',
    image: 'coca-cola-coupon',
    label: 'The free glass that sold a brand',
    text: 'Asa Candler sent out coupons for free glasses of Coca-Cola to persuade people to try the new drink. It was an early form of mass sampling.',
  },
  {
    id: 'obj-apple-ii',
    name: 'Apple II',
    year: '1977',
    brandSlug: 'apple',
    image: 'apple-ii',
    label: 'The computer that came home',
    text: 'Apple’s first complete computer for a mass market, with colour graphics and expansion slots. It made Apple a serious company.',
  },
  {
    id: 'obj-corolla',
    name: 'Toyota Corolla',
    year: '1966',
    brandSlug: 'toyota',
    image: 'toyota-corolla-1968',
    label: 'The car that sold everywhere',
    text: 'A small, economical car designed for a motorising Japan. The Corolla became the world’s best-selling car nameplate.',
  },
  {
    id: 'obj-trinitron',
    name: 'Sony Trinitron',
    year: '1968',
    brandSlug: 'sony',
    image: 'trinitron',
    label: 'A brighter picture',
    text: 'Sony’s Trinitron tube gave colour televisions a sharper, brighter image and helped make Japanese electronics a mark of quality.',
  },
  {
    id: 'obj-walkman',
    name: 'Sony Walkman TPS-L2',
    year: '1979',
    brandSlug: 'sony',
    image: 'walkman-tps-l2',
    label: 'Music that goes with you',
    text: 'The first portable cassette player of its kind. It let people carry their own music into the street, the train and the park.',
  },
  {
    id: 'obj-membership-card',
    name: 'Blockbuster membership card',
    year: '1980s–1990s',
    brandSlug: 'blockbuster',
    image: 'blockbuster-card',
    label: 'Friday night, rented by card',
    text: 'A membership card let customers rent tapes from any Blockbuster store. It made video rental feel like a club — and late fees feel personal.',
  },
  {
    id: 'obj-playstation',
    name: 'Sony PlayStation',
    year: '1994',
    brandSlug: 'sony',
    image: 'playstation',
    label: 'The console that grew up',
    text: 'Sony’s first games console used CDs and welcomed outside developers. It became the first console to ship 100 million units.',
  },
  {
    id: 'obj-prius',
    name: 'Toyota Prius',
    year: '1997',
    brandSlug: 'toyota',
    image: 'toyota-prius-1998',
    label: 'The hybrid goes mainstream',
    text: 'The first mass-produced hybrid car combined a petrol engine with an electric motor. It showed that green cars could sell in millions.',
  },
  {
    id: 'obj-imac',
    name: 'Apple iMac G3',
    year: '1998',
    brandSlug: 'apple',
    image: 'imac-g3',
    label: 'The computer as a design object',
    text: 'A translucent blue all-in-one computer with no floppy drive. It sold nearly 800,000 units in 139 days and helped save Apple.',
  },
  {
    id: 'obj-nokia-3310',
    name: 'Nokia 3310',
    year: '2000',
    brandSlug: 'nokia',
    image: 'nokia-3310',
    label: 'The phone that would not break',
    text: 'A sturdy, affordable phone with a famous battery life and the game Snake. About 126 million were sold.',
  },
  {
    id: 'obj-iphone',
    name: 'Apple iPhone',
    year: '2007',
    brandSlug: 'apple',
    image: 'iphone-2007',
    label: 'The computer in your pocket',
    text: 'A touchscreen phone that combined a music player, a phone and an internet device. It reset the mobile industry.',
  },
];

export const LESSONS: LessonCard[] = [
  {
    id: 'lesson-innovation',
    number: '01',
    title: 'Innovation is not enough',
    text: 'Kodak’s engineers built a digital camera in 1975. The company still lost the market, because it could not let the new product compete with film.',
    brandSlug: 'kodak',
    brandName: 'Kodak',
  },
  {
    id: 'lesson-strength',
    number: '02',
    title: 'Your greatest strength can become a cage',
    text: 'Late fees and thousands of stores made Blockbuster dominant. The same assets made it slow to answer Netflix.',
    brandSlug: 'blockbuster',
    brandName: 'Blockbuster',
  },
  {
    id: 'lesson-pay',
    number: '03',
    title: 'Pay people enough to buy what they make',
    text: 'Ford’s $5 day reduced staff turnover and helped create a market of workers who could afford to buy cars.',
    brandSlug: 'ford',
    brandName: 'Ford',
  },
  {
    id: 'lesson-focus',
    number: '04',
    title: 'Focus beats variety',
    text: 'When Steve Jobs returned to Apple in 1997, the company sold dozens of confusing products. He cut the range to four and made each one excellent.',
    brandSlug: 'apple',
    brandName: 'Apple',
  },
  {
    id: 'lesson-process',
    number: '05',
    title: 'How you make things is a form of invention',
    text: 'Toyota’s production system was copied around the world. Its advantage came from habits and discipline, not from a secret machine.',
    brandSlug: 'toyota',
    brandName: 'Toyota',
  },
  {
    id: 'lesson-market',
    number: '06',
    title: 'Create the market; do not just follow it',
    text: 'Research said nobody wanted a tape player that could not record. The Walkman sold 30,000 units in two months and created a new habit.',
    brandSlug: 'sony',
    brandName: 'Sony',
  },
];

export const INDUSTRY_ORDER = [
  'Technology',
  'Automotive',
  'Food & Drink',
  'Retail',
  'Entertainment',
  'Electronics',
  'Photography',
  'Telecommunications',
];

export const INDUSTRY_INFO: Record<string, { blurb: string; icon: string }> = {
  Technology: {
    icon: 'chip',
    blurb: 'Companies that turned computing and electronics into everyday tools — and sometimes missed the next shift.',
  },
  Automotive: {
    icon: 'wheel',
    blurb: 'Makers that put the world on wheels and reinvented how factories work.',
  },
  'Food & Drink': {
    icon: 'cup',
    blurb: 'Brands built on taste, ritual and the daily habits of millions of people.',
  },
  Retail: {
    icon: 'bag',
    blurb: 'Businesses that changed where and how people shop, for better and for worse.',
  },
  Entertainment: {
    icon: 'ticket',
    blurb: 'Games, films and Friday nights — the business of leisure and play.',
  },
  Electronics: {
    icon: 'tv',
    blurb: 'Radios, televisions and devices that filled the modern home.',
  },
  Photography: {
    icon: 'camera',
    blurb: 'The business of keeping memories — and losing a market to digital.',
  },
  Telecommunications: {
    icon: 'signal',
    blurb: 'Networks and phones that connected the world, then were reinvented.',
  },
};

export const COUNTRY_ORDER = ['United States', 'Japan', 'Finland'];

export const COUNTRY_INFO: Record<string, { blurb: string }> = {
  'United States': {
    blurb: 'Six journeys from the garage, the factory and the storefront: Ford, Coca-Cola, Kodak, Apple, Blockbuster and Starbucks.',
  },
  Japan: {
    blurb: 'Two companies that helped make “Made in Japan” a mark of quality: Toyota and Sony.',
  },
  Finland: {
    blurb: 'One company that began as a paper mill and became the world’s largest phone maker: Nokia.',
  },
};
