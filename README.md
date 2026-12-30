# Voices of Heritage

Digital oral history archive: contributors record or upload stories, admins approve them, everyone can listen.
Full requirements: [docs/PRD.md](docs/PRD.md).

## Run locally

Needs Node.js 22+, a PostgreSQL database (e.g. [Neon](https://neon.tech)) and a [Cloudinary](https://cloudinary.com) account for audio/video storage.

```bash
# Terminal 1 – backend (http://localhost:5000)
cd server
npm install
copy .env.example .env   # then edit .env (JWT_SECRET, admin password, DATABASE_URL, CLOUDINARY_URL)
npm run seed        # creates the admin user and default categories (first time only)
npm run dev

# Terminal 2 – frontend (http://localhost:5173)
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Accounts

- **Admin:** created by `npm run seed` from `server/.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). Admins cannot be created from the website.
- **Contributors and listeners:** register on the website (`/register`).

## Optional demo data (local testing only)

```bash
cd server
npm run seed:demo             # adds demo users, placeholder stories and ratings
npm run seed:demo -- --clear  # removes everything the demo script added
```

Demo stories are placeholder tones, not real oral histories. Do not use them in a live deployment.

## Structure

```
server/   Express API (PostgreSQL + Cloudinary)
client/   React (Vite) app
docs/     PRD
```

Media is stored in Cloudinary and accessed only through `server/src/storage.js`. Maximum upload size is 100 MB.
