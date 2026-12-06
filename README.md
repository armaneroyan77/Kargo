# 🛠️ Kargo

Ոչ մասնագիտական աշխատանքների և ծառայությունների հայտարարությունների տախտակ՝ բանվորական աշխատանք, կենդանիների խնամք, վարորդներ, բեռնափոխադրում և այլն։

- **«Պետք է»** — մարդը գրում է, թե ինչ օգնություն է իրեն պետք
- **«Առաջարկում եմ»** — կատարողը առաջարկում է իր ծառայությունը
- Կողմերը գտնում են իրար, զանգում և պայմանավորվում

## Հնարավորություններ

- Գրանցում և մուտք (JWT, գաղտնաբառերը hash-ված են bcrypt-ով)
- Հայտարարությունների ավելացում, խմբագրում, ջնջում (միայն տիրոջ կողմից)
- Որոնում, ֆիլտր ըստ տեսակի, կատեգորիայի և մարզի
- Մեկնաբանություններ
- Օգտատիրոջ պրոֆիլ՝ նկար, նկարագրություն, հմտություններ, կապի եղանակներ (WhatsApp, Viber, Telegram)
- Հանրային պրոֆիլի էջ՝ օգտատիրոջ բոլոր հայտարարություններով
- Հեռախոսն ու քաղաքը ինքնաշխատ լրացվում են նոր հայտարարության մեջ
- Գաղտնաբառի վերականգնում email-ով
- 3 լեզու՝ հայերեն, English, Русский
- «Զանգել» կոճակ
- Responsive դիզայն (աշխատում է հեռախոսով)

## Տեխնոլոգիաներ

- **Frontend:** React 18, React Router, Vite
- **Backend:** Node.js, Express
- **Տվյալների բազա:** MongoDB Atlas (Mongoose)
- **Deploy:** Render

## Լոկալ գործարկում

```bash
npm install
npm install --prefix client
cp .env.example .env      # և լրացրեք MONGODB_URI-ն և JWT_SECRET-ը
npm run seed              # (ըստ ցանկության) demo տվյալներ
```

Երկու terminal-ում.

```bash
npm run dev               # backend → http://localhost:3000
npm run dev --prefix client   # frontend → http://localhost:5173
```

## Email (գաղտնաբառի վերականգնում)

Նամակներն ուղարկվում են SMTP-ով (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`)։ Production-ում պարտադիր նշեք նաև `APP_URL`-ը (օր.՝ `https://kargo.onrender.com`)՝ նամակի հղման համար։
Եթե `SMTP_HOST`-ը դատարկ է, նամակը չի ուղարկվում, այլ տպվում է սերվերի console-ում. հարմար է լոկալ աշխատելիս։

## Deploy (Render)

Ստեղծեք **Web Service** այս repo-ից.

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment variables:** `MONGODB_URI`, `JWT_SECRET`, `APP_URL` (օր.՝ `https://kargo.onrender.com`)

Նշումներ.

- MongoDB Atlas-ի **Network Access**-ում պետք է թույլատրել `0.0.0.0/0` (Render-ի IP-ները ֆիքսված չեն)։
- Render-ի free tier-ում SMTP port-երը փակ են, ուստի գաղտնաբառի վերականգնման նամակները չեն ուղարկվում, այլ միայն տպվում են սերվերի log-ում (`SMTP_HOST`-ը թողեք դատարկ)։
- Free instance-ը «քնում» է, երբ որոշ ժամանակ հարցումներ չկան. առաջին բացումը կարող է տևել մոտ մեկ րոպե։

## Demo հաշիվ

`demo@kargo.am` / `demo123`

## API

| Մեթոդ | Ուղի | Նկարագրություն |
|---|---|---|
| POST | `/api/register` | Գրանցում |
| POST | `/api/login` | Մուտք |
| GET | `/api/listings?q=&type=&category=&region=` | Ցուցակ + որոնում |
| GET | `/api/listings/:id` | Հայտարարություն + մեկնաբանություններ |
| POST | `/api/listings` | Ստեղծել 🔒 |
| PUT | `/api/listings/:id` | Խմբագրել 🔒 (միայն տերը) |
| DELETE | `/api/listings/:id` | Ջնջել 🔒 (միայն տերը) |
| GET | `/api/my/listings` | Իմ հայտարարությունները 🔒 |
| POST | `/api/listings/:id/comments` | Մեկնաբանել 🔒 |
| DELETE | `/api/comments/:id` | Ջնջել մեկնաբանությունը 🔒 |
