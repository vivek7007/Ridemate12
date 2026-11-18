# 🚗 RideMate – Carpooling Website

RideMate connects drivers and passengers so they can share rides and split costs.

## Features
- Sign up / log in as **Customer** or **Driver** (JWT auth, hashed passwords)
- Drivers publish rides; passengers search, request to book, and track trips
- Driver dashboard: accept / decline requests, cancel or complete a ride
- Live seat tracking (seats are reserved on request and released on decline/cancel)
- Search filters: date, max price, AC / non‑AC, sort by earliest / price / duration
- Trip history, ratings and feedback (after the ride is completed)
- **Maps:** place search with suggestions, route drawn on a map, distance and driving time (OpenStreetMap + Leaflet + OSRM, no API keys)
- **Smart offer form:** arrival time is filled from the driving time and a per-seat fare is suggested from the distance
- **Online payments:** pay once the driver confirms (Razorpay Checkout; built-in demo checkout when no keys are set), automatic refund if the booking or ride is cancelled
- **Driver earnings:** total and this-month earnings from online payments, with a Paid badge on each passenger

## Tech stack
React · TailwindCSS · Leaflet · Node.js · Express 5 · MongoDB (Mongoose) · Razorpay

## Quick start (3 commands)
Requirements: **Node 18+** and **MongoDB** (local install, Docker, or a free Atlas URI).
`backend/.env` and `frontend/.env` are already included with working local defaults.

```bash
# 1. MongoDB (skip if you already run one on port 27017)
docker compose up -d

# 2. Install everything once
npm run setup

# 3. Start API (http://localhost:5000) + website (http://localhost:5173) together
npm run dev
```

Optional demo data (1 driver, 1 customer, 4 upcoming rides; password `password123`):
```bash
npm run seed      # logins: driver@ridemate.test / customer@ridemate.test
```
Tests (no database needed): `npm test`

Using MongoDB Atlas instead of Docker? Put your connection string in `backend/.env` as `MONGO_URI`.
Before deploying, change `JWT_SECRET`; run `npm run build` and set `VITE_API_URL` (e.g.
`https://api.example.com/api`) plus `CLIENT_ORIGIN` in the backend `.env`.

## Payments
The app runs in **demo mode** by default: a simulated checkout, no money moves.
For real test payments, create free keys in the Razorpay dashboard (Test Mode) and set them in `backend/.env`:
```
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxx
```
Restart the API and the same Pay button opens Razorpay Checkout. The amount always comes from the booking in the
database and every payment is verified on the server with an HMAC signature. Cancelled bookings are refunded automatically.

## Maps
No setup needed. The map search uses OpenStreetMap Nominatim, routes use the public OSRM server and tiles come from OpenStreetMap.
These are free community services meant for light use; for production use a hosted provider.

## Project structure
```
backend/   Express API (routes, models, middleware, tests)
frontend/  React + Vite + Tailwind app
  src/pages/       Home, Search, RideDetails, OfferRide, MyRides, Profile, Login, Signup, About, Contact
  src/components/  Navbar, Footer, ProtectedRoute, shared UI
  src/api.js       fetch wrapper that attaches the JWT
  src/auth.jsx     login state (persisted in localStorage)
```

## API (all JSON)
Authenticated routes need the header `Authorization: Bearer <token>`; the token is returned by
login and signup.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | – | `{email,password,userType}` → `{token,user}` |
| POST | `/api/profile/customer` · `/driver` | – | Sign up → user + `token` |
| GET | `/api/profile/{customer,driver}/email/:email` | own | Own profile |
| PUT | `/api/profile/{customer,driver}/:id` | own | Edit own profile |
| GET | `/api/profile/driver/:id/rating` | – | `{average,count}` |
| GET | `/api/rides/search` | – | `departure,destination[,date,maxPrice,ac,sort]` |
| GET | `/api/rides/:id` | – | Ride details (public driver info only) |
| POST | `/api/rides/publish` | driver | Publish a ride |
| GET | `/api/rides/mine` | driver | My published rides |
| PATCH | `/api/rides/:id/cancel` · `/complete` | driver | Cancel / complete a ride |
| POST | `/api/bookings` | user | `{rideId,passengersCount}` |
| GET | `/api/bookings/passenger/:email?status=upcoming\|completed` | own | My bookings |
| GET | `/api/bookings/driver/:email?status=…` | driver | Requests on my rides, grouped by ride |
| PATCH | `/api/bookings/:id/accept` · `/decline` | driver | Answer a request |
| PATCH | `/api/bookings/:id/cancel` | passenger | Cancel my booking |
| PATCH | `/api/bookings/:id/rate` | passenger | `{overallRating,drivingSkillRating?,feedback?}` |
| GET | `/api/bookings/driver-earnings` | driver | `{totalEarned,thisMonth,paidBookings,refunded}` |
| GET | `/api/payments/config` | user | `{mode: "razorpay"\|"demo", keyId?}` |
| POST | `/api/payments/order` | passenger | `{bookingId}` → checkout details (confirmed bookings only) |
| POST | `/api/payments/verify` | passenger | `{bookingId, razorpay_*}` → marks the booking paid |

## Author
**Rohan Deshmukh**
