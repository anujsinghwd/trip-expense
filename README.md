# TripSplit — Simple Trip Expense Tracker

A lightweight group trip expense tracker built with **React**, **TypeScript**, **TanStack Query**, and **Supabase**.

## Features

- **Trip Groups & Invites**: Create a trip group and share an invite link or code so friends can join.
- **Add Expenses**: Record who paid, how much, when, and split equally among all or selected members (exact cent division).
- **Balances & Settlements**: View every member's total paid vs. share, plus the minimal list of who needs to pay whom — with one-click **Settle** support.

## Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the database schema**: Open the Supabase **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it.
3. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's **Settings → API** page.
4. *(Optional for local testing)* In Supabase **Authentication → Providers → Email**, disable **Confirm email** if you want instant sign-up without email verification.
5. **Run the app**:
   ```bash
   npm install
   npm run dev
   ```

## Scripts

- `npm run dev` — start Vite dev server
- `npm run build` — TypeScript check + production build
- `npm test` — run unit tests for expense splitting and settlement math
