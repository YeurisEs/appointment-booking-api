import { DatabaseSync } from 'node:sqlite';

const minutes = 60_000;
const duration = 20 * minutes;
const buffer = 5 * minutes;
const hosts = ['host-a', 'host-b'];

export class BookingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function openBookings(path, clock = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS bookings (
      sequence INTEGER PRIMARY KEY, request_id TEXT UNIQUE NOT NULL,
      start_ms INTEGER NOT NULL, host TEXT NOT NULL
    );
  `);
  const find = db.prepare('SELECT * FROM bookings WHERE request_id = ?');
  const conflict = db.prepare('SELECT 1 FROM bookings WHERE start_ms > ? AND start_ms < ?');
  const insert = db.prepare('INSERT INTO bookings (request_id, start_ms, host) VALUES (?, ?, ?)');
  const latest = db.prepare('SELECT host FROM bookings ORDER BY sequence DESC LIMIT 1');
  const list = db.prepare('SELECT * FROM bookings ORDER BY start_ms');
  function serialize(row) {
    return {
      id: row.sequence, start: new Date(row.start_ms).toISOString(),
      end: new Date(row.start_ms + duration).toISOString(), host: row.host,
    };
  }
  return {
    list: () => list.all().map(serialize),
    close: () => db.close(),
    book(input) {
      const { requestId, start } = input ?? {};
      if (typeof requestId !== 'string' || !/^[\w-]{1,80}$/.test(requestId) ||
          typeof start !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(start)) {
        throw new BookingError(400, 'Provide a requestId and a UTC timestamp (YYYY-MM-DDTHH:mm:ssZ).');
      }
      const time = Date.parse(start);
      if (!Number.isFinite(time) || new Date(time).toISOString() !== start.replace('Z', '.000Z')) {
        throw new BookingError(400, 'Invalid calendar date.');
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = find.get(requestId);
        if (existing && existing.start_ms !== time) throw new BookingError(409, 'Request ID already used.');
        if (!existing) {
          if (time <= clock()) throw new BookingError(400, 'Choose a future time.');
          const spacing = duration + buffer;
          if (conflict.get(time - spacing, time + spacing)) {
            throw new BookingError(409, 'Time conflicts with an existing booking.');
          }
          const previous = latest.get();
          const host = hosts[previous?.host === hosts[0] ? 1 : 0];
          insert.run(requestId, time, host);
        }
        const booking = serialize(find.get(requestId));
        db.exec('COMMIT');
        return { booking, replayed: Boolean(existing) };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
