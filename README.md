# Inkwell: React, Node and MongoDB shop

Needs Node 20+ and MongoDB (local or Atlas).

    cd server
    cp .env.example .env     # set JWT_SECRET and the admin login
    npm install && npm run seed && npm run dev

    # second terminal
    cd client
    npm install && npm run dev    # open http://localhost:5173

## REST API
| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | public |
| GET | /api/products | public |
| POST, PUT, DELETE | /api/products[/:id] | admin |
| POST, GET | /api/orders | logged in |
| PATCH | /api/orders/:id | owner (cancel pending) or admin |

## Before production
Add HTTPS, login rate limiting, httpOnly cookie sessions (the token is in localStorage now),
MongoDB transactions for checkout, and a payment gateway.

## Deployment
Backend: Render Web Service, root `server`, build `npm install`, start `npm start`, env MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD.
Frontend: Render Static Site, root `client`, build `npm install && npm run build`, publish `dist`, env VITE_API_URL = backend URL.
