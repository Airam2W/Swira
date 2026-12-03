# Swira Gmail service

Small Express service for sending Swira contact messages and health guides through the Gmail API. Gmail OAuth credentials and the authenticated sender address stay on the server; no recipient address is accepted from the browser for guide emails.

## Local setup

1. Use Node.js 20 or newer.
2. Copy `.env-example` to `.env` and fill the Gmail OAuth values.
3. Set `SWIRA_JWT_SECRET` to the exact same value as `JWT_SECRET` in `backend-swira/nestjs`. Keep both secrets private.
4. Add the frontend's exact local origin to `GMAIL_ALLOWED_ORIGINS` (normally `http://localhost:5173`).
5. Install and run:

   ```sh
   npm install
   npm run dev
   ```

The service listens on `http://localhost:4000` by default. `GET /health` is a public health check.

## Gmail OAuth setup

Enable the Gmail API for the Google Cloud project that owns the OAuth client, and generate an OAuth refresh token with the `https://www.googleapis.com/auth/gmail.send` scope. Set the OAuth client ID, client secret, redirect URI, access token, and refresh token in the service environment. Google API credentials can refresh an expired access token when the refresh token is available. The configured `GMAIL_USER_EMAIL` must be the Google account authorized by those credentials.

Google documents the Gmail send method and its `gmail.send` scope in the [Gmail API send reference](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send), and explains offline refresh tokens in the [OAuth web server guide](https://developers.google.com/identity/protocols/oauth2/web-server).

## Routes

- `POST /api/contact` accepts optional `name` and `email`, required `message`, and `language` (`es`, `en`, or `nah`). The receiver and actual Gmail sender are fixed to `GMAIL_USER_EMAIL`. If an email is supplied, it is set as `Reply-To` so the authorized Gmail account remains the sender and replies can reach the visitor. Without one, the message is anonymous. This route validates the browser origin and applies a rate limit.
- `POST /api/guides/email` accepts the guide's display content and language. It requires a short-lived `gmail:send-guide` token from the authenticated NestJS session; the recipient is taken from the signed token, never the request body. The guide is sent as a responsive HTML email with a plain-text alternative. The current email template omits charts.

NestJS exposes `GET /auth/gmail-token` for a logged-in user. It returns a Gmail-only token that expires after two minutes and is not cached. The Gmail service validates its signature, audience, scope, and expiry with `SWIRA_JWT_SECRET`.

## Render deployment

Create a separate Render Web Service with **Root Directory** `backend-swira/gmail`, **Build Command** `npm install`, and **Start Command** `npm start`. Configure all values from `.env-example`. Set `GMAIL_ALLOWED_ORIGINS` to the production frontend origin(s). Set `VITE_GMAIL_SERVICE_URL` in the frontend's build environment to this service's public URL, then redeploy the frontend because Vite embeds that value at build time.

The NestJS service and this Gmail service must use the same `JWT_SECRET` value (`JWT_SECRET` in NestJS, `SWIRA_JWT_SECRET` here). Do not put any Gmail OAuth secret or JWT secret in a `VITE_` variable or frontend file.
