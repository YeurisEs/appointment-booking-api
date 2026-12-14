import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openBookings, BookingError } from './booking.mjs';

export function bookingServer(store) {
  return createServer(async (req, res) => {
    const send = (status, data) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
    try {
      if (req.url !== '/bookings') return send(404, { error: 'Not found.' });
      if (req.method === 'GET') return send(200, store.list());
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return send(405, { error: 'Method not allowed.' });
      }
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        req.resume();
        return send(415, { error: 'Expected application/json.' });
      }
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > 4096) {
          req.resume();
          return send(413, { error: 'Request is too large.' });
        }
        chunks.push(chunk);
      }
      let input;
      try { input = JSON.parse(Buffer.concat(chunks)); }
      catch { return send(400, { error: 'Invalid JSON.' }); }
      const { booking, replayed } = store.book(input);
      return send(replayed ? 200 : 201, booking);
    } catch (error) {
      if (error instanceof BookingError) return send(error.status, { error: error.message });
      return send(500, { error: 'Could not process the booking.' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync('data', { recursive: true });
  bookingServer(openBookings('data/bookings.sqlite')).listen(3001, '127.0.0.1', () => {
    console.log('Booking demo: http://127.0.0.1:3001');
  });
}
