# 🗣️ ReadIt

An anonymous, Reddit-style posting board. Post into communities with an optional nickname, upvote or downvote, comment, and sort by Hot, New or Top.

Built during **The Founders' Web — Day 24 Full-Stack Masterclass**: a full **MERN** app.

## Features
- Anonymous posts with optional nicknames and colour avatars
- Communities: general, school, tech, memes, confessions, ideas
- Upvote / downvote: one vote per browser; voting again removes it, voting the other way switches it
- Comments on each post
- Hot (score + age), New and Top sorting

## Tech
**M**ongoDB · **E**xpress · **R**eact (Vite) · **N**ode.js · Mongoose · dotenv

## Project layout
```
backend/   Express API (index.js, db.js, postModel.js)
frontend/  React app (src/App.jsx, src/api.js)
```

## Run it
```bash
cd backend && npm install
cp .env.example .env    # set MONGO_URI (optional, see below)
npm start               # http://localhost:3003

cd ../frontend && npm install
npm run dev             # http://localhost:5174
```
Without a `MONGO_URI`, the backend starts a temporary in-memory MongoDB (data resets on restart).

## Deploy (Vercel)
1. MongoDB Atlas → Network Access → allow access from anywhere.
2. Backend: new Vercel project, root directory `backend`, env var `MONGO_URI`.
3. Frontend: new Vercel project, root directory `frontend`, env var `VITE_API_URL` = the backend URL.
