/* ==================================================================
   V260 — TOTP (Google Authenticator, Microsoft Authenticator, ...)
   RFC 6238: HMAC-SHA1, 30 soniyalik qadam, 6 xonali kod.
   Tashqi kutubxona kerak emas — Node'ning o'z `crypto` si.
   ================================================================== */
const crypto = require('crypto');
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function b32kod(buf) {
  let bit = 0, qiymat = 0, out = '';
  for (const b of buf) {
    qiymat = (qiymat << 8) | b; bit += 8;
    while (bit >= 5) { out += B32[(qiymat >>> (bit - 5)) & 31]; bit -= 5; }
  }
  if (bit > 0) out += B32[(qiymat << (5 - bit)) & 31];
  return out;
}
function b32och(s) {
  s = String(s || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bit = 0, qiymat = 0; const out = [];
  for (const ch of s) {
    qiymat = (qiymat << 5) | B32.indexOf(ch); bit += 5;
    if (bit >= 8) { out.push((qiymat >>> (bit - 8)) & 255); bit -= 8; }
  }
  return Buffer.from(out);
}
function yangiSir() { return b32kod(crypto.randomBytes(20)); }

function kod(sir, qadam) {
  const b = Buffer.alloc(8);
  b.writeUInt32BE(Math.floor(qadam / 4294967296), 0);
  b.writeUInt32BE(qadam >>> 0, 4);
  const h = crypto.createHmac('sha1', b32och(sir)).update(b).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, '0');
}
const hozirgiQadam = (ms) => Math.floor((ms || Date.now()) / 30000);

/* Kod to'g'ri bo'lsa — qaysi QADAM ekanini qaytaradi (takroriy
   ishlatishni to'sish uchun), aks holda -1. ±1 qadam (soat farqi). */
function tekshir(sir, kiritilgan, ms) {
  const k = String(kiritilgan || '').replace(/\D/g, '');
  if (k.length !== 6 || !sir) return -1;
  const q = hozirgiQadam(ms);
  for (const d of [0, -1, 1]) {
    const t = kod(sir, q + d);
    if (crypto.timingSafeEqual(Buffer.from(t), Buffer.from(k))) return q + d;
  }
  return -1;
}
function otpauth(sir, hisob, nashr) {
  nashr = nashr || 'VIP Raqamlar';
  return 'otpauth://totp/' + encodeURIComponent(nashr + ':' + hisob) +
    '?secret=' + sir + '&issuer=' + encodeURIComponent(nashr) + '&algorithm=SHA1&digits=6&period=30';
}
module.exports = { yangiSir, kod, tekshir, otpauth, hozirgiQadam, b32kod, b32och };
