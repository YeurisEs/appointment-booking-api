# Appointment Booking API

An independent Node.js demonstration inspired by a real serverless booking integration for two home-service intake flows. It models global scheduling conflicts, round-robin allocation and idempotency without using proprietary production code.

## My role — Yeuris Espinosa
I coordinated requirements for shared scheduling, seller assignment, rescheduling continuity, controlled releases and rollback. I performed manual acceptance tests and investigated integration failures with AI-assisted tools. This portfolio sample was prepared with AI support; it is not a claim of unaided authorship.

## Run locally
Node.js 20+; no dependencies or credentials.

```sh
npm test
npm start
```

POST `/bookings` with JSON `{"requestId":"demo-1","start":"2030-01-02T14:00:00Z"}`. GET `/bookings` lists simulated bookings.

## Architecture
```mermaid
flowchart LR
 A[HTTP request] --> B[Validation]
 B --> C[Idempotency lookup]
 C --> D[Global conflict check]
 D --> E[Round robin]
 E --> F[In-memory store]
```

A repeated successful request returns its original booking; changed input under the same key conflicts. A global 20-minute meeting plus five-minute buffer prevents overlaps across hosts. State mutation is synchronous and only atomic within one Node process. Production requires transactional durable storage, authentication, availability checks and monitoring.

See [case study](docs/case-study.md) and the [frontend companion](https://github.com/YeurisEs/contractor-lead-generation-platform).

## Scope
The original system used Cloudflare Workers and external CRM/calendar integrations. This demo is a local HTTP server with simulated hosts; it does not implement live integrations, rescheduling or advertising tracking. No proprietary code, credentials or customer data are included.
