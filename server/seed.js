// Ստեղծում է demo օգտատեր և մի քանի օրինակ հայտարարություն։ Միայն լոկալ մշակման համար։
// Գործարկել՝ npm run seed
// Production-ում (NODE_ENV=production) կամ ոչ լոկալ բազայի (օր.՝ Atlas) դեպքում
// հրաժարվում է աշխատել, եթե բացահայտ նշված չէ ALLOW_SEED=yes
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Listing } = require('./models');
const { guessRegion } = require('./search');

// լոկալ է միայն mongodb://localhost / 127.0.0.1 / ::1 / 0.0.0.0 (mongodb+srv՝ երբեք)
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0'];
function isLocalDb(uri = '') {
  const m = uri.match(/^mongodb:\/\/(?:[^@/]*@)?([^/?]+)/);
  if (!m) return false;
  return m[1].split(',').every((host) => LOCAL_HOSTS.includes(host.replace(/:\d+$/, '')));
}

function checkSeedAllowed() {
  const reasons = [];
  if (process.env.NODE_ENV === 'production') reasons.push('NODE_ENV=production');
  if (!isLocalDb(process.env.MONGODB_URI)) reasons.push('MONGODB_URI-ն լոկալ բազա չէ (օր.՝ MongoDB Atlas)');
  if (!reasons.length || process.env.ALLOW_SEED === 'yes') return;
  console.error('✗ Seed-ը չաշխատեց. այն ստեղծում է demo հաշիվ (հայտնի գաղտնաբառով) և վերագրում նրա հայտարարությունները։');
  console.error(`  Պատճառ՝ ${reasons.join('; ')}։`);
  console.error('  Եթե իսկապես ուզում եք այս բազայում աշխատեցնել՝ ALLOW_SEED=yes npm run seed');
  process.exit(1);
}

const DEMO = {
  name: 'Demo Օգտատեր',
  email: 'demo@kargo.am',
  password: 'demo123',
  phone: '+374 91 000000',
  region: 'yerevan',
  city: 'Արաբկիր',
  bio: 'Demo հաշիվ՝ Kargo-ն փորձարկելու համար։',
  skills: ['moving', 'driver'],
  contactMethods: ['whatsapp', 'viber'],
  isAdmin: false, // demo հաշիվը երբեք ադմին չէ
};

const listings = [
  {
    type: 'need',
    category: 'moving',
    title: 'Պետք է բեռնատար և 2 բեռնակիր տեղափոխության համար',
    description: 'Արաբկիրից Աջափնյակ, 2 սենյականոց բնակարանի իրեր։ Շաբաթ առավոտյան։',
    priceType: 'negotiable',
    city: 'Երևան',
    phone: '+374 91 000001',
  },
  {
    type: 'offer',
    category: 'driver',
    title: 'Սթափ վարորդ. ձեր մեքենայով տուն կհասցնեմ',
    description: '10 տարվա վարորդական փորձ։ Աշխատում եմ երեկոյան 20:00-ից մինչև առավոտ 04:00։',
    priceType: 'from',
    price: 5000,
    priceUnit: 'job',
    city: 'Երևան',
    phone: '+374 93 000002',
  },
  {
    type: 'need',
    category: 'pets',
    title: 'Պետք է մեկը, ով 5 օր կխնամի կատվիս',
    description: 'Գնում եմ արձակուրդ։ Օրը մեկ անգամ գալ, կերակրել, ավազը մաքրել։',
    priceType: 'fixed',
    price: 3000,
    priceUnit: 'job',
    city: 'Երևան, Կենտրոն',
    phone: '+374 77 000003',
  },
  {
    type: 'offer',
    category: 'labor',
    title: 'Բանվորական աշխատանքներ. քանդում, աղբահանություն, բեռնում',
    description: 'Ունենք 3 հոգանոց թիմ, աշխատում ենք արագ։ Վճարը՝ ժամավճար կամ պայմանավորվածությամբ։',
    priceType: 'fixed',
    price: 2500,
    priceUnit: 'hour',
    city: 'Երևան',
    phone: '+374 94 000004',
  },
  {
    type: 'offer',
    category: 'pets',
    title: 'Շների զբոսանք և խնամք',
    description: 'Սիրում եմ կենդանիներ, ունեմ փորձ։ Զբոսանք օրական 1 ժամ։',
    priceType: 'fixed',
    price: 2000,
    priceUnit: 'day',
    city: 'Երևան, Դավթաշեն',
    phone: '+374 98 000005',
  },
  {
    type: 'need',
    category: 'labor',
    title: 'Պետք է 2 հոգի այգու մաքրման համար',
    description: 'Աշնանային մաքրում, տերևների հավաքում, փոքր փորման աշխատանքներ։',
    priceType: 'fixed',
    price: 15000,
    priceUnit: 'job',
    city: 'Աբովյան',
    phone: '+374 55 000006',
  },
  {
    type: 'offer',
    category: 'moving',
    title: 'Gazelle բեռնատար՝ քաղաքում և մարզեր',
    description: 'Բնակարանային և գրասենյակային տեղափոխություններ։ Հնարավոր է բեռնակիրներով։',
    priceType: 'from',
    price: 8000,
    priceUnit: 'job',
    city: 'Երևան',
    phone: '+374 91 000007',
  },
  {
    type: 'need',
    category: 'other',
    title: 'Պետք է օգնություն կահույք հավաքելու համար',
    description: 'IKEA-ի պահարան և մահճակալ, գործիքներ կան։',
    priceType: 'fixed',
    price: 10000,
    priceUnit: 'job',
    city: 'Գյումրի',
    phone: '+374 99 000008',
  },
];

(async () => {
  checkSeedAllowed();
  await mongoose.connect(process.env.MONGODB_URI);
  // հին demo email-ը (մինչև Kargo անվանափոխումը) փոխում ենք նորով, որ կրկնօրինակ չստեղծվի
  let user = await User.findOne({ email: { $in: [DEMO.email, 'demo@gortska.am'] } });
  if (!user) {
    user = await User.create({ name: DEMO.name, email: DEMO.email, passwordHash: await bcrypt.hash(DEMO.password, 10) });
  }
  const { password, ...profile } = DEMO;
  Object.assign(user, profile);
  await user.save();
  await Listing.deleteMany({ owner: user._id });
  await Listing.insertMany(listings.map((l) => ({ ...l, region: guessRegion(l.city), owner: user._id, ownerName: user.name })));
  console.log(`Պատրաստ է։ Demo մուտք՝ ${DEMO.email} / ${DEMO.password}`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
