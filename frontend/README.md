# Repair Shop — Frontend

React 18 + Vite + Tailwind + Framer Motion + React Three Fiber.

Full setup, environment variables and **Vercel deployment steps are in the project root `README.md`**.

Quick local run (backend must already be running on port 5000):

```bash
cp .env.example .env
npm install
npm run dev        # http://localhost:5173  (proxies /api -> http://localhost:5000)
npm run build      # production build into dist/
```
