// Ընդհանուր օգնականներ, որոնք օգտագործվում են մի քանի մոդուլում
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// սպամի դեմ սահմանաչափեր (24 ժամում մեկ օգտատիրոջ համար)
const envInt = (name, fallback) => {
  const n = parseInt(process.env[name], 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};
const DAY_MS = 24 * 60 * 60 * 1000;

// հանրային ցուցակներում երևում են միայն ակտիվ և չժամկետանցված հայտարարությունները
// + մոդերատորի թաքցրածները և արգելափակված օգտատերերի հայտարարությունները չեն երևում
const visibleFilter = () => ({ status: 'active', hidden: false, ownerBanned: false, expiresAt: { $gt: new Date() } });
// մոդերացիայի պատճառով թաքցված է (տեսնում են միայն տերը և admin-ը)
const isModerated = (listing) => !!(listing.hidden || listing.ownerBanned);

module.exports = { wrap, envInt, DAY_MS, visibleFilter, isModerated };
