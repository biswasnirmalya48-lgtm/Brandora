import type { Story } from './types.js';
import { wiki, web } from './helpers.js';

export const STORIES: Story[] = [
  {
    slug: 'apple-near-death-and-second-life',
    title: 'Apple’s near-death experience and second life',
    kicker: 'Case study · Apple',
    brandSlug: 'apple',
    era: '1996–2007',
    image: 'imac-g3',
    standfirst:
      'In 1997 Apple was losing more than a billion dollars a year. Within a decade it had changed the music industry and reinvented the phone. The turnaround began with a smaller idea: focus.',
    readingMinutes: 6,
    body: [
      {
        type: 'p',
        text: 'By the end of 1996, Apple was in serious danger. Its Macintosh computers were respected but expensive, its operating system was ageing, and Microsoft’s Windows had taken most of the personal computer market. Apple had lost more than $1 billion in the previous year. Its leaders decided to buy a small computer company called NeXT, mainly to get its modern operating system. The purchase also brought back Steve Jobs.',
      },
      { type: 'h', text: 'A company with too many products' },
      {
        type: 'p',
        text: 'When Jobs returned, Apple was selling dozens of overlapping models with confusing names such as Performa, Quadra and Centris. Customers could not tell them apart. Jobs cut almost all of them and drew a simple grid: two kinds of computer, for home and for work, each in a desktop and a portable version. The company that had tried to make everything would now try to make a few things extremely well.',
      },
      {
        type: 'quote',
        text: 'Focusing is about saying no.',
        by: 'Steve Jobs, explaining his product strategy after returning to Apple',
      },
      { type: 'h', text: 'A bridge to the future' },
      {
        type: 'p',
        text: 'The first product of the new strategy was the iMac, launched in August 1998. It was an all-in-one computer in translucent Bondi Blue, with no floppy drive and a friendly face. It sold nearly 800,000 units in 139 days. The “Think Different” advertisement gave the company a new story about itself, and Microsoft’s $150 million investment in 1997 steadied the balance sheet.',
      },
      { type: 'h', text: 'From one hit to another' },
      {
        type: 'p',
        text: 'The iMac bought Apple time. The iPod, launched in 2001, gave it a new market; the iTunes Music Store, opened in 2003, gave that market a business model. The iPhone, announced in January 2007, combined the iPod with a phone and an internet device. Each step grew out of the last. None of it was planned in 1997, but all of it depended on the decision to simplify and survive.',
      },
      {
        type: 'note',
        title: 'The lesson',
        text: 'Turnarounds rarely begin with a grand new invention. They often begin with discipline: cutting what does not work, keeping what does, and giving the company enough time to make its next great thing.',
      },
    ],
    takeaways: [
      { title: 'Focus is a strategy', text: 'Cutting dozens of products to four did not shrink Apple’s ambition. It made the ambition achievable.' },
      { title: 'Buy time before you swing for the fences', text: 'The iMac was not Apple’s biggest idea. It was the product that kept the company alive long enough for the iPod and iPhone.' },
      { title: 'An outside shock can renew a company', text: 'Buying NeXT looked like a software purchase. It became the turning point of Apple’s history.' },
    ],
    sources: [
      wiki('Apple Inc.', 'Apple_Inc.'),
      wiki('NeXT', 'NeXT'),
      wiki('IMac G3', 'IMac_G3'),
      wiki('IPod', 'IPod'),
    ],
    related: ['sony', 'nokia', 'kodak'],
  },
  {
    slug: 'ford-five-dollar-day',
    title: 'The five-dollar day',
    kicker: 'Case study · Ford',
    brandSlug: 'ford',
    era: '1913–1914',
    image: 'ford-assembly-1913',
    standfirst:
      'The moving assembly line cut the time needed to build a car. Then Henry Ford did something that surprised his rivals: he more than doubled the basic wage.',
    readingMinutes: 5,
    body: [
      {
        type: 'p',
        text: 'By 1913, Ford’s new moving assembly line at Highland Park had made the Model T faster and cheaper to build. But there was a problem. The work was repetitive and exhausting, and workers left almost as fast as they could be hired. Training new staff cost money, and output suffered.',
      },
      { type: 'h', text: 'Five dollars a day' },
      {
        type: 'p',
        text: 'On 5 January 1914, Ford announced that its basic wage would rise to $5 a day for an eight-hour shift. The previous rate was about $2.34 for nine hours. Thousands of men rushed to the factory gates looking for work. The announcement made headlines around the world and turned Henry Ford into a celebrity.',
      },
      { type: 'h', text: 'Not simply generosity' },
      {
        type: 'p',
        text: 'The $5 day was a hard-headed business decision as well as a generous one. Higher pay reduced turnover and absenteeism and attracted better workers. Ford also argued that well-paid workers could afford to buy the cars they made. The profit-sharing part of the plan came with conditions, and the company kept a close watch on employees’ private lives. Ford remained fiercely opposed to trade unions.',
      },
      { type: 'h', text: 'A new idea of the worker' },
      {
        type: 'p',
        text: 'Other industrialists called the $5 day foolish. Yet Ford’s sales and profits grew, and rival companies were gradually forced to raise their own pay. The episode helped spread the idea that industrial workers were also consumers, and that higher wages could support a mass market.',
      },
      {
        type: 'note',
        title: 'The lesson',
        text: 'Productivity and pay are connected. A company that cuts wages too far may be cutting the very customers it needs. But the Ford case also warns against treating a famous pay deal as simple generosity: it was a deliberate strategy with strings attached.',
      },
    ],
    takeaways: [
      { title: 'Pay can be an investment', text: 'Higher wages reduced turnover and helped create a market for Ford’s own cars.' },
      { title: 'Process and pay go together', text: 'The assembly line only paid off when the company solved the human problem of keeping workers.' },
      { title: 'Look beyond the headline', text: 'The $5 day came with conditions and surveillance. A good story is rarely the whole story.' },
    ],
    sources: [wiki('Henry Ford', 'Henry_Ford'), wiki('Assembly line', 'Assembly_line'), wiki('Ford Model T', 'Ford_Model_T')],
    related: ['toyota', 'starbucks', 'apple'],
  },
  {
    slug: 'kodak-invented-the-future',
    title: 'Kodak invented the future — then protected the past',
    kicker: 'Case study · Kodak',
    brandSlug: 'kodak',
    era: '1975–2012',
    image: 'kodak-tower',
    standfirst:
      'In 1975 a Kodak engineer built a digital camera. The company that invented the technology spent the next three decades being disrupted by it.',
    readingMinutes: 6,
    body: [
      {
        type: 'p',
        text: 'The scene is almost too neat to believe. In December 1975, Steven Sasson, a young engineer at Kodak in Rochester, New York, assembled a device that captured a blurred image on an electronic sensor and stored it on a cassette. It weighed 3.6 kilograms and took 23 seconds to record a 100-by-100-pixel picture. Kodak had built one of the world’s first digital cameras.',
      },
      { type: 'h', text: 'A profitable trap' },
      {
        type: 'p',
        text: 'Kodak’s leaders were not blind to the invention. They invested in digital research for years and later sold professional and consumer digital cameras. The problem was that digital photography threatened the business that produced most of Kodak’s profit: film. Every roll of film sold by Kodak, every sheet of paper used to print a photograph, created far more money than a digital camera would.',
      },
      { type: 'h', text: 'The slow response' },
      {
        type: 'p',
        text: 'For a long time the threat seemed distant. Film sales stayed strong through the 1990s, while digital cameras were expensive and produced poor images. By the early 2000s, however, the technology had improved quickly. Kodak’s film sales collapsed, and its revenue fell from about $16 billion in 1996 to a fraction of that by 2011. The company cut tens of thousands of jobs and closed factories. In January 2012 it filed for bankruptcy.',
      },
      { type: 'h', text: 'Not a simple story' },
      {
        type: 'p',
        text: 'Kodak’s failure is often described as a failure of imagination. That is unfair to engineers such as Sasson. Kodak imagined the future early. The harder problem was organisational: managers measured success by film sales, factories were built for film, and the company’s identity was tied to a product that was about to disappear.',
      },
      {
        type: 'note',
        title: 'The lesson',
        text: 'Innovation is not only about inventing new things. It is about being willing to let the new thing compete with the old one — even when the old one pays the bills.',
      },
    ],
    takeaways: [
      { title: 'Inventing is not enough', text: 'Kodak saw digital photography first. It could not organise itself around it.' },
      { title: 'Ask what business you are really in', text: 'Kodak thought it was in film. Its customers wanted to keep memories and share photographs.' },
      { title: 'Cannibalise yourself before someone else does', text: 'A new product that hurts your profits is still better in your hands than in a rival’s.' },
    ],
    sources: [wiki('Kodak', 'Kodak'), wiki('Steven Sasson', 'Steven_Sasson'), wiki('Kodachrome', 'Kodachrome')],
    related: ['blockbuster', 'nokia', 'apple'],
  },
  {
    slug: 'blockbuster-said-no-to-netflix',
    title: 'The $50 million decision Blockbuster got wrong',
    kicker: 'Case study · Blockbuster',
    brandSlug: 'blockbuster',
    era: '2000–2010',
    image: 'blockbuster-store',
    standfirst:
      'In 2000 Netflix was losing money and offered itself to Blockbuster for $50 million. Blockbuster said no. Ten years later it was bankrupt.',
    readingMinutes: 5,
    body: [
      {
        type: 'p',
        text: 'Netflix began in 1997 as a DVD-by-mail service. Its co-founders, Reed Hastings and Marc Randolph, offered subscribers a monthly plan with no late fees. By 2000 the company had a few hundred thousand customers and was burning through money. Hastings and Randolph arranged a meeting with Blockbuster’s leaders and offered to sell Netflix for $50 million. Blockbuster declined.',
      },
      { type: 'h', text: 'The fee that paid the bills' },
      {
        type: 'p',
        text: 'Why would Blockbuster say no? The answer lay in its business model. Blockbuster made money not only from rentals but also from late fees. Customers hated them, but they were a large and profitable part of income. A subscription service without late fees would have stolen revenue from Blockbuster’s own stores and upset its franchisees.',
      },
      { type: 'h', text: 'Late, half-hearted answers' },
      {
        type: 'p',
        text: 'Blockbuster did respond, eventually. In 2004 it launched Blockbuster Online. It also introduced a “No Late Fees” promotion that confused customers, who did not realise that unreturned tapes would eventually be charged as sales. In 2006 it launched Total Access, which let subscribers return mail DVDs in stores. The service grew quickly, but it was costly, and Netflix sued over the in-store returns. By 2007 Blockbuster had cut the service back.',
      },
      { type: 'h', text: 'The ground shifts' },
      {
        type: 'p',
        text: 'Meanwhile, the way people watched films was changing again. Netflix launched streaming in 2007. Redbox put one-dollar DVD rental machines in supermarkets. Blockbuster, loaded with debt and thousands of expensive stores, could not keep up. It filed for bankruptcy in September 2010 and was bought by Dish Network the following year. Most stores closed by 2014.',
      },
      {
        type: 'note',
        title: 'The lesson',
        text: 'A threat that looks small and unprofitable can still be the future. Blockbuster protected its late fees and lost its customers. Netflix was willing to destroy its own DVD business to build streaming.',
      },
    ],
    takeaways: [
      { title: 'Small rivals can be early signs', text: 'Netflix was losing money in 2000. It was also building the model that would win.' },
      { title: 'Protect customers, not just fees', text: 'Late fees were profitable, but they made customers dislike the company and welcome alternatives.' },
      { title: 'Commit when you respond', text: 'Blockbuster’s online efforts were repeatedly launched, scaled back and relaunched. Half measures gave Netflix time to grow.' },
    ],
    sources: [wiki('Blockbuster (retailer)', 'Blockbuster_(retailer)'), wiki('Netflix', 'Netflix')],
    related: ['kodak', 'nokia', 'coca-cola'],
  },
  {
    slug: 'walkman-new-habit',
    title: 'How Sony sold a new habit',
    kicker: 'Case study · Sony',
    brandSlug: 'sony',
    era: '1979',
    image: 'walkman-tps-l2',
    standfirst:
      'Sony’s researchers said nobody would buy a tape player that could not record. The Walkman proved them wrong and created a new way of living in public.',
    readingMinutes: 4,
    body: [
      {
        type: 'p',
        text: 'The Walkman began with a personal wish. Akio Morita, Sony’s co-founder, wanted to listen to music while he travelled. He asked engineer Nobutoshi Kihara to make a small stereo cassette player that could be used with headphones. Kihara took a pressman’s recorder and removed the recording function and the speaker. The result was lighter, cheaper and simpler.',
      },
      { type: 'p', text: 'Sony’s market researchers were unimpressed. A tape player that could not record seemed pointless. In 1979, young people spent $150 on a device that played only tapes and needed special lightweight headphones. Inside Sony, some executives doubted they could sell 5,000 units a month. Two months after launch, 30,000 had been sold.' },
      { type: 'h', text: 'A product made by subtraction' },
      {
        type: 'p',
        text: 'The Walkman is a lesson in the power of removing things. Sony did not invent a new technology for it. The company took existing parts, removed what was not needed for the new use, and made the remaining whole smaller, lighter and more pleasant. The orange “hotline” button that let two people talk through a second headphone jack was a tiny detail that made the device feel designed for real life.',
      },
      { type: 'h', text: 'Selling a habit' },
      {
        type: 'p',
        text: 'The harder task was teaching people a new behaviour: listening to music alone in public. Sony advertised the Walkman as a way to bring music into everyday life. Sales staff demonstrated it in stores. Over time, the word “Walkman” became a generic name for personal music players, and Sony sold hundreds of millions of them. The device prepared the ground for the CD player, the MP3 player and, eventually, the smartphone.',
      },
      {
        type: 'note',
        title: 'The lesson',
        text: 'New products often fail when they ask customers to change their habits. Sony succeeded because it made the new habit simple, visible and enjoyable — and was willing to ignore its own market research.',
      },
    ],
    takeaways: [
      { title: 'Subtract to improve', text: 'Removing the recording function made the product better for its real purpose.' },
      { title: 'Create the habit, then the market', text: 'Sony had to show people how a personal music player fitted into their day.' },
      { title: 'Question the research', text: 'Customers could not ask for a Walkman because they had never seen one. Vision matters as well as data.' },
    ],
    sources: [wiki('Walkman', 'Walkman'), wiki('Akio Morita', 'Akio_Morita'), wiki('Sony', 'Sony')],
    related: ['apple', 'nokia', 'toyota'],
  },
  {
    slug: 'toyota-lean-machine',
    title: 'The machine that changed the world',
    kicker: 'Case study · Toyota',
    brandSlug: 'toyota',
    era: '1950–1980',
    image: 'toyota-corolla-1968',
    standfirst:
      'Toyota nearly went bankrupt in 1950. Its response was a production system that changed factories all over the world.',
    readingMinutes: 5,
    body: [
      {
        type: 'p',
        text: 'In 1950 Toyota was close to collapse. Japan’s post-war economy was weak, credit was scarce and the company was making losses. A rescue loan organised by the Bank of Japan saved it, but the price was painful: job cuts, a dispute with workers, and the resignation of founder Kiichiro Toyoda. Out of that crisis came a determination to compete with much larger American carmakers using less money, less space and fewer parts.',
      },
      { type: 'h', text: 'Small improvements, every day' },
      {
        type: 'p',
        text: 'Taiichi Ohno, a production engineer, studied American supermarkets, where shelves are restocked only as goods are taken. He applied the idea to car factories: each stage of production should make only what the next stage needs, just in time. Machines were arranged so that a problem could be spotted immediately, and any worker could stop the line by pulling a cord. Workers were encouraged to suggest improvements, and managers were expected to listen. Toyota called this kaizen: continuous improvement.',
      },
      { type: 'h', text: 'Teaching the world' },
      {
        type: 'p',
        text: 'Toyota’s methods were tested in the 1973 oil crisis, when buyers rushed to small, efficient Japanese cars. By the 1980s American manufacturers were visiting Toyota’s factories to learn how it achieved such high quality with so little waste. In 1984 the joint venture NUMMI with General Motors in California showed that the system worked with American workers. “Lean production” became a global standard, studied by hospitals, software firms and service companies as well as carmakers.',
      },
      {
        type: 'note',
        title: 'The lesson',
        text: 'Toyota’s advantage came from how it worked, not from a secret machine. The willingness to admit problems, stop the line and improve a little every day turned near-bankruptcy into a lasting lead.',
      },
    ],
    takeaways: [
      { title: 'Crises can build capability', text: 'Toyota’s 1950 rescue forced it to find a cheaper, smarter way to make cars.' },
      { title: 'Give workers the power to stop the line', text: 'Quality improved when the people closest to the work were allowed to act on problems.' },
      { title: 'A process can be a product', text: 'Toyota’s production system was copied around the world, just like a successful invention.' },
    ],
    sources: [
      wiki('Toyota Production System', 'Toyota_Production_System'),
      wiki('Toyota', 'Toyota'),
      web('Toyota — Company profile and history', 'https://global.toyota/en/company/profile/history/'),
    ],
    related: ['ford', 'sony', 'apple'],
  },
];

export function storyBySlug(slug: string): Story | undefined {
  return STORIES.find((s) => s.slug === slug);
}
