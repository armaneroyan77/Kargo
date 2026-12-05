// Ստեղծում է demo օգտատեր և մի քանի օրինակ հայտարարություն։
// Գործարկել՝ npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Listing } = require('./models');
const { guessRegion } = require('./search');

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
};

const listings = [
  { type: 'need', category: 'moving', title: 'Պետք է բեռնատար և 2 բեռնակիր տեղափոխության համար', description: 'Արաբկիրից Աջափնյակ, 2 սենյականոց բնակարանի իրեր։ Շաբաթ առավոտյան։', price: 25000, city: 'Երևան', phone: '+374 91 000001' },
  { type: 'offer', category: 'driver', title: 'Սթափ վարորդ. ձեր մեքենայով տուն կհասցնեմ', description: '10 տարվա վարորդական փորձ։ Աշխատում եմ երեկոյան 20:00-ից մինչև առավոտ 04:00։', price: 5000, city: 'Երևան', phone: '+374 93 000002' },
  { type: 'need', category: 'pets', title: 'Պետք է մեկը, ով 5 օր կխնամի կատվիս', description: 'Գնում եմ արձակուրդ։ Օրը մեկ անգամ գալ, կերակրել, ավազը մաքրել։', price: 3000, city: 'Երևան, Կենտրոն', phone: '+374 77 000003' },
  { type: 'offer', category: 'labor', title: 'Բանվորական աշխատանքներ. քանդում, աղբահանություն, բեռնում', description: 'Ունենք 3 հոգանոց թիմ, աշխատում ենք արագ։ Վճարը՝ ժամավճար կամ պայմանավորվածությամբ։', price: 2500, city: 'Երևան', phone: '+374 94 000004' },
  { type: 'offer', category: 'pets', title: 'Շների զբոսանք և խնամք', description: 'Սիրում եմ կենդանիներ, ունեմ փորձ։ Զբոսանք օրական 1 ժամ։', price: 2000, city: 'Երևան, Դավթաշեն', phone: '+374 98 000005' },
  { type: 'need', category: 'labor', title: 'Պետք է 2 հոգի այգու մաքրման համար', description: 'Աշնանային մաքրում, տերևների հավաքում, փոքր փորման աշխատանքներ։', price: 15000, city: 'Աբովյան', phone: '+374 55 000006' },
  { type: 'offer', category: 'moving', title: 'Gazelle բեռնատար՝ քաղաքում և մարզեր', description: 'Բնակարանային և գրասենյակային տեղափոխություններ։ Հնարավոր է բեռնակիրներով։', price: 8000, city: 'Երևան', phone: '+374 91 000007' },
  { type: 'need', category: 'other', title: 'Պետք է օգնություն կահույք հավաքելու համար', description: 'IKEA-ի պահարան և մահճակալ, գործիքներ կան։', price: 10000, city: 'Գյումրի', phone: '+374 99 000008' },
];

(async () => {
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
