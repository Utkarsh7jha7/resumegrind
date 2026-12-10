# Strand Studio

One Node file, no npm packages.

```
strand-studio/
  server.js          animations (served as /app.js), contact API, static file server
  public/index.html  markup only, loads style.css, the GSAP CDN and /app.js
  public/style.css   all the styles
  .env.example       copy to .env
```

## Run
```
cp .env.example .env     # set ADMIN_TOKEN
node server.js           # http://localhost:3000   (or: npm run dev to auto-restart)
```
Needs Node 20.12 or newer. No `npm install` step.

## Where things are
- Edit animations: the `clientAnimations()` function at the top of `server.js`.
- Edit layout: `public/index.html`. Edit styles: `public/style.css`.
- `POST /api/contact` saves `{ name, email, message }` to `data/messages.json` (5 per IP per 15 minutes).
- `GET /api/contact` with `Authorization: Bearer <ADMIN_TOKEN>` lists saved messages.
