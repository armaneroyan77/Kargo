// Սերվերի սխալների թարգմանություններ։ Լեզուն գալիս է Accept-Language header-ից։
const MESSAGES = {
  hy: {
    loginRequired: 'Խնդրում ենք մուտք գործել',
    sessionExpired: 'Սեսիան ավարտվել է, մուտք գործեք նորից',
    chooseType: 'Ընտրեք հայտարարության տեսակը',
    chooseCategory: 'Ընտրեք կատեգորիան',
    titleTooShort: 'Վերնագիրը պետք է լինի առնվազն 3 նիշ',
    phoneRequired: 'Նշեք հեռախոսահամարը',
    invalidPrice: 'Գինը սխալ է',
    priceTooHigh: 'Գինը չի կարող գերազանցել 10 000 000 ֏',
    titleTooLong: 'Վերնագիրը չափազանց երկար է (առավելագույնը 120 նիշ)',
    descriptionTooLong: 'Նկարագրությունը չափազանց երկար է (առավելագույնը 2000 նիշ)',
    commentTooLong: 'Մեկնաբանությունը չափազանց երկար է (առավելագույնը 1000 նիշ)',
    invalidData: 'Տվյալները սխալ են',
    fillAllFields: 'Լրացրեք բոլոր դաշտերը (գաղտնաբառը՝ առնվազն 6 նիշ)',
    emailTaken: 'Այս email-ով օգտատեր արդեն կա',
    wrongCredentials: 'Սխալ email կամ գաղտնաբառ',
    listingNotFound: 'Հայտարարությունը չի գտնվել',
    notYourListing: 'Դուք կարող եք փոփոխել միայն ձեր հայտարարությունները',
    emptyComment: 'Մեկնաբանությունը դատարկ է',
    notFound: 'Չի գտնվել',
    notYourComment: 'Կարող եք ջնջել միայն ձեր մեկնաբանությունները',
    listingInactive: 'Հայտարարությունը փակված է կամ ժամկետանց, մեկնաբանել հնարավոր չէ',
    serverError: 'Սերվերի սխալ',
    invalidPhone: 'Հեռախոսահամարը սխալ է։ Նշեք հայկական համար՝ +374 և 8 թիվ (օր.՝ +374 91 123456)',
    regionRequired: 'Ընտրեք մարզը',
    badAction: 'Սխալ գործողություն',
    nameRequired: 'Նշեք անունը',
    invalidAvatar: 'Նկարը սխալ է կամ չափազանց մեծ',
    userNotFound: 'Օգտատերը չի գտնվել',
    resetInvalid: 'Հղումը սխալ է կամ ժամկետանց։ Փորձեք նորից',
    passwordTooShort: 'Գաղտնաբառը պետք է լինի առնվազն 6 նիշ',
    passwordTooLong: 'Գաղտնաբառը չափազանց երկար է (առավելագույնը 72 բայթ)',
    invalidEmail: 'Email-ը սխալ է',
    nameTooLong: 'Անունը չափազանց երկար է (առավելագույնը 60 նիշ)',
    resetEmailSubject: 'Kargo — գաղտնաբառի վերականգնում',
    resetEmailText: 'Բարև, {name}։\n\nԳաղտնաբառը փոխելու համար բացեք այս հղումը (գործում է 1 ժամ).\n{link}\n\nԵթե դուք չեք խնդրել, պարզապես անտեսեք այս նամակը։',
  },
  en: {
    loginRequired: 'Please log in',
    sessionExpired: 'Your session has expired, please log in again',
    chooseType: 'Choose the listing type',
    chooseCategory: 'Choose a category',
    titleTooShort: 'The title must be at least 3 characters',
    phoneRequired: 'Enter a phone number',
    invalidPrice: 'Invalid price',
    priceTooHigh: 'The price cannot exceed 10,000,000 ֏',
    titleTooLong: 'The title is too long (maximum 120 characters)',
    descriptionTooLong: 'The description is too long (maximum 2000 characters)',
    commentTooLong: 'The comment is too long (maximum 1000 characters)',
    invalidData: 'Invalid data',
    fillAllFields: 'Fill in all fields (password at least 6 characters)',
    emailTaken: 'A user with this email already exists',
    wrongCredentials: 'Wrong email or password',
    listingNotFound: 'Listing not found',
    notYourListing: 'You can only change your own listings',
    emptyComment: 'The comment is empty',
    notFound: 'Not found',
    notYourComment: 'You can only delete your own comments',
    listingInactive: 'This listing is closed or expired, comments are disabled',
    serverError: 'Server error',
    invalidPhone: 'Invalid phone number. Enter an Armenian number: +374 and 8 digits (e.g. +374 91 123456)',
    regionRequired: 'Choose a region',
    badAction: 'Invalid action',
    nameRequired: 'Enter your name',
    invalidAvatar: 'The photo is invalid or too large',
    userNotFound: 'User not found',
    resetInvalid: 'The link is invalid or has expired. Please try again',
    passwordTooShort: 'The password must be at least 6 characters',
    passwordTooLong: 'The password is too long (maximum 72 bytes)',
    invalidEmail: 'Invalid email address',
    nameTooLong: 'The name is too long (maximum 60 characters)',
    resetEmailSubject: 'Kargo — password reset',
    resetEmailText: 'Hi {name},\n\nOpen this link to set a new password (valid for 1 hour):\n{link}\n\nIf you did not request this, just ignore this email.',
  },
  ru: {
    loginRequired: 'Пожалуйста, войдите',
    sessionExpired: 'Сессия истекла, войдите снова',
    chooseType: 'Выберите тип объявления',
    chooseCategory: 'Выберите категорию',
    titleTooShort: 'Заголовок должен быть не короче 3 символов',
    phoneRequired: 'Укажите номер телефона',
    invalidPrice: 'Неверная цена',
    priceTooHigh: 'Цена не может превышать 10 000 000 ֏',
    titleTooLong: 'Заголовок слишком длинный (максимум 120 символов)',
    descriptionTooLong: 'Описание слишком длинное (максимум 2000 символов)',
    commentTooLong: 'Комментарий слишком длинный (максимум 1000 символов)',
    invalidData: 'Неверные данные',
    fillAllFields: 'Заполните все поля (пароль не менее 6 символов)',
    emailTaken: 'Пользователь с таким email уже существует',
    wrongCredentials: 'Неверный email или пароль',
    listingNotFound: 'Объявление не найдено',
    notYourListing: 'Вы можете изменять только свои объявления',
    emptyComment: 'Комментарий пустой',
    notFound: 'Не найдено',
    notYourComment: 'Вы можете удалять только свои комментарии',
    listingInactive: 'Объявление закрыто или истекло, комментировать нельзя',
    serverError: 'Ошибка сервера',
    invalidPhone: 'Неверный номер телефона. Укажите армянский номер: +374 и 8 цифр (напр. +374 91 123456)',
    regionRequired: 'Выберите регион',
    badAction: 'Неверное действие',
    nameRequired: 'Укажите имя',
    invalidAvatar: 'Фото неверное или слишком большое',
    userNotFound: 'Пользователь не найден',
    resetInvalid: 'Ссылка неверная или устарела. Попробуйте снова',
    passwordTooShort: 'Пароль должен быть не менее 6 символов',
    passwordTooLong: 'Пароль слишком длинный (максимум 72 байта)',
    invalidEmail: 'Неверный email',
    nameTooLong: 'Имя слишком длинное (максимум 60 символов)',
    resetEmailSubject: 'Kargo — восстановление пароля',
    resetEmailText: 'Здравствуйте, {name}!\n\nЧтобы задать новый пароль, откройте ссылку (действует 1 час):\n{link}\n\nЕсли вы этого не запрашивали, просто проигнорируйте письмо.',
  },
};

const DEFAULT_LANG = 'hy';

function pickLang(header = '') {
  for (const part of header.split(',')) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (MESSAGES[code]) return code;
  }
  return DEFAULT_LANG;
}

// Express middleware՝ req.t('key')
function i18n(req, res, next) {
  const lang = pickLang(req.headers['accept-language']);
  req.lang = lang;
  req.t = (key, vars = {}) =>
    (MESSAGES[lang][key] || MESSAGES[DEFAULT_LANG][key] || key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  next();
}

module.exports = { i18n };
