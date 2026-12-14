# Engineering case study

## Engineering Decisions

The service uses UTC instants and SQLite. A single write transaction serializes replay detection, global overlap checks, host assignment, and insertion. The unique request key adds a database invariant. The rotation is deterministic across committed inserts, using two fictional hosts.

## Challenges and Solutions

A retry after a lost response must retrieve the same booking, even when the original start time has since passed. The replay lookup therefore precedes the future-time check. A cross-host conflict still blocks booking because the constraint is company-wide. An exact 25-minute gap is accepted, while intervals closer than 25 minutes conflict in either direction.

## Development Journal

1. Reviewed and retained the existing project scope and contribution statement.
2. Implemented and separated the HTTP boundary, booking rules, and database queries.
3. Exercised contention, buffer boundaries, replay and reopen behavior using synthetic data.

## My Contributions

Yeuris coordinated shared scheduling requirements and assignment rules, reviewed rescheduling continuity, performed manual acceptance testing, and helped diagnose integration failures and validate controlled releases for the original projects.

## AI-Assisted Development

AI assisted in writing the demo, tests, and case study. The sample is a clean implementation for the portfolio.

## Testing and Validation

Run `npm test` to exercise simultaneous HTTP submissions, conflict rejection, stable retry behavior, host rotation, and persistence after closing and reopening SQLite. The test uses an isolated temporary database.

## Known Limitations

The server binds to localhost and assumes trusted demo users. It has no authentication, calendars, cancellation, reminders, CRM, or provider-specific scheduling. SQLite coordinates writers sharing one database file. The sample does not establish correctness across independently deployed replicas.

## Decision alternatives

- [SQLite transaction](../booking.mjs) vs. an in-memory lock. A transaction keeps the overlap check and insertion in the same write boundary and survives process restart. This serializes all writers and assumes a shared database file.
- [Request key](../booking.mjs) vs. using the time as an identifier. A request key distinguishes a retry from a distinct booking attempt for the same time. The demo treats the key as local input and does not expose anonymous booking access outside localhost.
- Fixed buffer vs. provider availability. Fixed durations keep the overlap rules testable. The production reference coordinated provider availability and a shared booking lock; this demo models only the timing rule and local host rotation.

## Practice tasks for Yeuris

1. Explain why checking for overlaps before opening the write transaction creates a race. Add a test for two sessions sharing one SQLite file.
2. Add a structured error code for an occupied time and verify that replay of an existing booking retains the same response.
