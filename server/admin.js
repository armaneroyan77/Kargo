// Ադմինիստրատորների կառավարում հրամանային տողից.
//   npm run admin -- grant  <email>   ադմինի իրավունք տալ (օգտատերը պետք է արդեն գրանցված լինի)
//   npm run admin -- revoke <email>   ադմինի իրավունքը հանել
//   npm run admin -- list             ցույց տալ բոլոր ադմիններին
// Միանում է .env-ի MONGODB_URI-ով (ինչպես seed.js-ը)։ Երբեք օգտատեր չի ստեղծում։
require('dotenv').config();
const mongoose = require('mongoose');
const { User } = require('./models');

const USAGE = `Օգտագործում.
  npm run admin -- grant  <email>   ադմինի իրավունք տալ
  npm run admin -- revoke <email>   ադմինի իրավունքը հանել
  npm run admin -- list             ցույց տալ բոլոր ադմիններին`;

// սպասված սխալ (սխալ email, արգելափակված և այլն)՝ առանց stack trace-ի
class CliError extends Error {}
const fail = (message) => {
  throw new CliError(message);
};

const formatDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '—');
// միայն անհրաժեշտ դաշտերը. passwordHash-ը և token-ները երբեք չենք կարդում
const SAFE_FIELDS = 'name email isAdmin isBanned createdAt';

async function findByEmail(raw) {
  const email = String(raw || '')
    .trim()
    .toLowerCase();
  if (!email) fail(`Նշեք email-ը։\n\n${USAGE}`);
  const user = await User.findOne({ email }).select(SAFE_FIELDS).lean();
  if (!user) fail(`«${email}» email-ով օգտատեր չկա։ Նախ գրանցեք հաշիվը կայքում, հետո կրկնեք հրամանը։`);
  return user;
}

async function grant(email) {
  const user = await findByEmail(email);
  if (user.isBanned) fail(`${user.name} (${user.email}) արգելափակված է։ Արգելափակված օգտատիրոջը ադմին դարձնել չի կարելի։`);
  if (user.isAdmin) {
    console.log(`ℹ ${user.name} (${user.email}) արդեն ադմին է։ Ոչինչ չփոխվեց։`);
    return;
  }
  await User.updateOne({ _id: user._id }, { $set: { isAdmin: true } });
  console.log(`✓ ${user.name} (${user.email}) այժմ ադմին է։`);
  console.log('  Թարմացրեք կայքը. menu-ում կհայտնվի «Բողոքներ (admin)» կետը։');
}

async function revoke(email) {
  const user = await findByEmail(email);
  if (!user.isAdmin) {
    console.log(`ℹ ${user.name} (${user.email}) ադմին չէ։ Ոչինչ չփոխվեց։`);
    return;
  }
  // չթողնել կայքը առանց ադմինի
  const admins = await User.countDocuments({ isAdmin: true });
  if (admins <= 1)
    fail(`${user.email}-ը միակ ադմինն է։ Նախ ադմին դարձրեք մեկ ուրիշին (grant), հետո նոր հանեք այս մեկի իրավունքը։`);
  await User.updateOne({ _id: user._id }, { $set: { isAdmin: false } });
  console.log(`✓ ${user.name} (${user.email}) այլևս ադմին չէ։ Ադմիններ մնացին՝ ${admins - 1}։`);
}

async function list() {
  const admins = await User.find({ isAdmin: true }).select(SAFE_FIELDS).sort({ createdAt: 1 }).lean();
  if (!admins.length) {
    console.log('⚠ Ադմիններ չկան։ Ավելացնելու համար՝ npm run admin -- grant <email>');
    return;
  }
  console.log(`Ադմիններ (${admins.length}).`);
  for (const a of admins) {
    const banned = a.isBanned ? '  [արգելափակված]' : '';
    console.log(`  • ${a.name}  <${a.email}>  գրանցվել է՝ ${formatDate(a.createdAt)}${banned}`);
  }
}

const COMMANDS = { grant, revoke, list };

async function main() {
  const [command, arg] = process.argv.slice(2);
  const run = COMMANDS[command];
  if (!run) fail(command ? `Անհայտ հրաման՝ «${command}»։\n\n${USAGE}` : USAGE);
  if (!process.env.MONGODB_URI) fail('MONGODB_URI-ն նշված չէ։ Ստեղծեք .env ֆայլ (տես .env.example)։');

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  // որ պարզ լինի, թե որ բազայում է փոփոխությունը (առանց գաղտնաբառի)
  console.log(`Բազա՝ ${mongoose.connection.host} / ${mongoose.connection.name}\n`);
  try {
    await run(arg);
  } finally {
    await mongoose.disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof CliError ? `✗ ${err.message}` : `✗ Սխալ՝ ${err.message}`);
    process.exit(1);
  });
