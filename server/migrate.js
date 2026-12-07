const { User, Listing, Comment, Report, listingExpiry } = require('./models');
const { searchKeyFor, guessRegion } = require('./search');

// Հին տվյալների թարմացում. որոնման բանալի, մարզ, կարգավիճակ, ժամկետ
async function migrate() {
  const listings = await Listing.collection
    .find({
      $or: [
        { searchKey: { $exists: false } },
        { status: { $exists: false } },
        { expiresAt: { $exists: false } },
        { region: { $exists: false } },
      ],
    })
    .toArray();
  for (const l of listings) {
    const set = { searchKey: searchKeyFor(l) };
    if (!l.status) set.status = 'active';
    if (!l.expiresAt) set.expiresAt = listingExpiry(); // հիններին տալիս ենք նոր 30 օր
    const region = l.region || guessRegion(l.city);
    if (region) set.region = region;
    await Listing.collection.updateOne({ _id: l._id }, { $set: set });
  }
  const users = await User.collection.find({ region: { $exists: false }, city: { $exists: true } }).toArray();
  let usersUpdated = 0;
  for (const u of users) {
    const region = guessRegion(u.city);
    if (region) {
      await User.collection.updateOne({ _id: u._id }, { $set: { region } });
      usersUpdated++;
    }
  }
  if (listings.length || usersUpdated) console.log(`Migration: ${listings.length} listings, ${usersUpdated} users updated`);

  // Մոդերացիայի դաշտեր. եղած տվյալներին տալիս ենք լռելյայն արժեքներ (ոչինչ չի ջնջվում)
  const moderation = await Promise.all([
    Listing.collection.updateMany({ hidden: { $exists: false } }, { $set: { hidden: false } }),
    Listing.collection.updateMany({ ownerBanned: { $exists: false } }, { $set: { ownerBanned: false } }),
    User.collection.updateMany({ isBanned: { $exists: false } }, { $set: { isBanned: false } }),
    User.collection.updateMany({ isAdmin: { $exists: false } }, { $set: { isAdmin: false } }),
  ]);
  const changed = moderation.map((r) => r.modifiedCount);
  if (changed.some(Boolean))
    console.log(
      `Migration (moderation): listings hidden=${changed[0]}, ownerBanned=${changed[1]}; users isBanned=${changed[2]}, isAdmin=${changed[3]}`
    );

  // Գնի տեսակը (priceType). հին հայտարարություններում դատարկ գինը նշանակում էր «պայմանագրային»,
  // իսկ 0-ն ցույց էր տրվում որպես «0 ֏»։ Հերթականությունը կարևոր է՝ վերջինը բռնում է մնացածները
  const noType = { priceType: { $exists: false } };
  const fixed = await Listing.collection.updateMany(
    { ...noType, price: { $type: 'number', $gt: 0 } },
    { $set: { priceType: 'fixed', priceUnit: 'job' } }
  );
  const free = await Listing.collection.updateMany(
    { ...noType, price: 0 },
    { $set: { priceType: 'free' }, $unset: { price: '' } }
  );
  const negotiable = await Listing.collection.updateMany(noType, {
    $set: { priceType: 'negotiable' },
    $unset: { price: '', priceUnit: '' },
  });
  if (fixed.modifiedCount || free.modifiedCount || negotiable.modifiedCount)
    console.log(
      `Migration (priceType): fixed=${fixed.modifiedCount}, free=${free.modifiedCount}, negotiable=${negotiable.modifiedCount}`
    );
}

// Index-ները համապատասխանեցնում ենք սխեմաներին. ջնջվում են սխեմայում չեղածները
// (օր.՝ հին { status, expiresAt, createdAt }), ստեղծվում են նորերը
async function syncIndexes() {
  const started = Date.now();
  await Listing.syncIndexes();
  await Comment.syncIndexes();
  await User.syncIndexes();
  await Report.syncIndexes();
  console.log(`syncIndexes finished in ${Date.now() - started} ms`);
}

module.exports = { migrate, syncIndexes };
