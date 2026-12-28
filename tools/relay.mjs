// A small mailbox where the browsers of a tournament find each other (MQTT 3.1.1 over WebSocket, only what link.html needs).
// The game uses public ones by itself. This one is for the automatic checks, and for whoever wants their own.
// usage: node tools/relay.mjs [port]       then open the game with  #regia=CODE@address:port  and  #gara=CODE@address:port
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const frame = (kind, body) => { const n = body.length, head = n < 126 ? [n] : n < 65536 ? [126, n >> 8, n & 255] : [127, 0, 0, 0, 0, n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255]; return Buffer.concat([Buffer.from([0x80 | kind, ...head]), body]); };
export function relay(port = 0, host = '0.0.0.0') { // gives the port it is listening on
  const boxes = new Map(), server = createServer((q, r) => { r.writeHead(426); r.end(); }); // name of the box -> who is listening to it
  server.on('upgrade', (q, socket) => {
    socket.on('error', () => socket.destroy()); if (!q.headers['sec-websocket-key']) return socket.destroy();
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: mqtt\r\nSec-WebSocket-Accept: ${createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    let wire = Buffer.alloc(0), mail = Buffer.alloc(0); const say = b => socket.writable && socket.write(frame(2, Buffer.from(b)));
    socket.on('close', () => { for (const [name, who] of boxes) { who.delete(socket); if (!who.size) boxes.delete(name); } });
    socket.on('data', d => { wire = Buffer.concat([wire, d]);
      for (;;) { // one WebSocket frame at a time
        if (wire.length < 6) break; let n = wire[1] & 127, at = 2; if (n === 126) { if (wire.length < 8) break; n = wire.readUInt16BE(2); at = 4; } else if (n === 127) return socket.destroy(); if (wire.length < at + 4 + n) break;
        const mask = wire.subarray(at, at + 4), body = Buffer.from(wire.subarray(at + 4, at + 4 + n)), kind = wire[0] & 15; for (let k = 0; k < n; k++) body[k] ^= mask[k & 3]; wire = wire.subarray(at + 4 + n);
        if (kind === 8) return socket.end(); if (kind === 9) socket.write(frame(10, body)); if (kind <= 2) mail = Buffer.concat([mail, body]);
      }
      for (;;) { // one MQTT packet at a time
        let n = 0, k = 1, by = 1, b = 128; while (b & 128 && k < mail.length && k < 5) { b = mail[k++]; n += (b & 127) * by; by *= 128; } if (b & 128 || mail.length < k + n) break; const whole = mail.subarray(0, k + n), body = mail.subarray(k, k + n), kind = mail[0] >> 4; mail = mail.subarray(k + n);
        if (kind === 1) say([0x20, 2, 0, 0]); if (kind === 12) say([0xD0, 0]); if (kind === 14) return socket.end();
        if (kind === 8) { const name = body.subarray(4, 4 + body.readUInt16BE(2)).toString(); if (!boxes.has(name)) boxes.set(name, new Set()); boxes.get(name).add(socket); socket.say = say; say([0x90, 3, body[0], body[1], 0]); }
        if (kind === 3) for (const s of boxes.get(body.subarray(2, 2 + body.readUInt16BE(0)).toString()) || []) s.say(whole);
      } if (mail.length > 2e5) socket.destroy(); });
  });
  return new Promise(r => server.listen(port, host, () => r({ port: server.address().port, close: () => server.close() })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('In ascolto sulla porta', (await relay(+process.argv[2] || 9001)).port);
