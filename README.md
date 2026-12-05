# 🛠️ Գործ կա

Ոչ մասնագիտական աշխատանքների և ծառայությունների հայտարարությունների տախտակ՝ բանվորական աշխատանք, կենդանիների խնամք, վարորդներ, բեռնափոխադրում և այլն։

- **«Պետք է»** — մարդը գրում է, թե ինչ օգնություն է իրեն պետք
- **«Առաջարկում եմ»** — կատարողը առաջարկում է իր ծառայությունը
- Կողմերը գտնում են իրար, զանգում և պայմանավորվում

## Հնարավորություններ

- Գրանցում և մուտք (JWT, գաղտնաբառերը hash-ված են bcrypt-ով)
- Հայտարարությունների ավելացում, խմբագրում, ջնջում (միայն տիրոջ կողմից)
- Որոնում, ֆիլտր ըստ տեսակի, կատեգորիայի և քաղաքի
- Մեկնաբանություններ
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
cp .env.example .env      # և լրացրեք MONGODB_URI-ն
npm run seed              # (ըստ ցանկության) demo տվյալներ
```

Երկու terminal-ում.

```bash
npm run dev               # backend → http://localhost:3000
npm run dev --prefix client   # frontend → http://localhost:5173
```

## Demo հաշիվ

`demo@gortska.am` / `demo123`

## API

| Մեթոդ | Ուղի | Նկարագրություն |
|---|---|---|
| POST | `/api/register` | Գրանցում |
| POST | `/api/login` | Մուտք |
| GET | `/api/listings?q=&type=&category=&city=` | Ցուցակ + որոնում |
| GET | `/api/listings/:id` | Հայտարարություն + մեկնաբանություններ |
| POST | `/api/listings` | Ստեղծել 🔒 |
| PUT | `/api/listings/:id` | Խմբագրել 🔒 (միայն տերը) |
| DELETE | `/api/listings/:id` | Ջնջել 🔒 (միայն տերը) |
| GET | `/api/my/listings` | Իմ հայտարարությունները 🔒 |
| POST | `/api/listings/:id/comments` | Մեկնաբանել 🔒 |
| DELETE | `/api/comments/:id` | Ջնջել մեկնաբանությունը 🔒 |
