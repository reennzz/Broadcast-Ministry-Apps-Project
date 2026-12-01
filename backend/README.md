# Broadcast Team API

NestJS API for the local Broadcast Team app. Data lives in SQLite.

## Run

```bash
npm install
npx prisma migrate dev --name init
npm run seed
npm run start:dev
```

The API listens on port 3001. Admin login comes from `.env` (see `.env.example`). Default local login is `admin` / `broadcast`.

Photo uploads are stored in `uploads/gear`.
