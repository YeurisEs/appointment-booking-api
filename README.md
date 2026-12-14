# Appointment Booking API

An independent Node.js demonstration inspired by a real serverless booking integration for two home-service intake flows. It models global scheduling conflicts, round-robin allocation and idempotency without using proprietary production code.

## My role — Yeuris Espinosa
I coordinated requirements for shared scheduling, seller assignment, rescheduling continuity, controlled releases and rollback. I performed manual acceptance tests and investigated integration failures with AI-assisted tools. This portfolio sample was prepared with AI support; it is not a claim of unaided authorship.

## Run locally
Node.js 22.13 or later, with built-in SQLite. No dependencies or credentials.

```sh
npm test
npm start
```

The server listens on `http://127.0.0.1:3001` and stores fictional bookings in the ignored `data/bookings.sqlite` file.

## HTTP API

| Method and path | Response |
| --- | --- |
| `POST /bookings` | JSON booking with `201` on creation and `200` on replay |
| `GET /bookings` | `200` with bookings ordered by start time |

POST requires `Content-Type: application/json` and accepts `{"requestId":"demo-1","start":"2030-01-02T14:00:00Z"}`. Use a future UTC timestamp. The response contains `id`, `start`, `end`, and `host`. Reusing a key for a different time or requesting an overlapping slot returns `409`. Invalid input returns `400`, oversized bodies `413`, and unsupported media types `415`.

Run the [HTTP example script](examples/requests.sh) against a fresh local demo with `bash examples/requests.sh`. It exercises creation, replay, buffer conflict, rotation and listing.

## Architecture
```mermaid
flowchart LR
 A[HTTP request] --> B[Validation]
 B --> C[Idempotency lookup]
 C --> D[Global conflict check]
 D --> E[Round robin]
 E --> F[(SQLite)]
```

A repeated successful request returns its original booking; changed input under the same key conflicts. A global 20-minute meeting plus five-minute buffer prevents overlaps across hosts. A SQLite write transaction encloses replay detection, overlap detection and host allocation. The transaction coordinates writers using the same local database. Production use would require authentication, availability checks, monitoring and a deployment-specific storage design.

See [case study](docs/case-study.md) and the [frontend companion](https://github.com/YeurisEs/contractor-lead-generation-platform).

## Scope
The original system used Cloudflare Workers and external CRM/calendar integrations. This demo is a local HTTP server with simulated hosts; it does not implement live integrations, rescheduling or advertising tracking. No proprietary code, credentials or customer data are included.
