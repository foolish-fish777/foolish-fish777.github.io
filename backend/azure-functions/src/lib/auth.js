const crypto = require("crypto");

function getSecret() {
  const secret = process.env.TOKEN_SECRET || "";
  if (!secret) throw new Error("TOKEN_SECRET is not configured");
  return secret;
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function signToken(payload, ttlSeconds) {
  const body = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token, expectedScope) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  let expectedSig;
  try {
    expectedSig = crypto
      .createHmac("sha256", getSecret())
      .update(encoded)
      .digest("base64url");
  } catch {
    return null;
  }
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (expectedScope && parsed.scope !== expectedScope) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(request) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return "";
  return auth.slice(7).trim();
}

function isAdmin(request) {
  const expected = process.env.ADMIN_TOKEN || "";
  if (!expected) return false;
  const provided = extractBearer(request);
  if (!provided) return false;
  return timingSafeEqualStr(provided, expected);
}

/* Lightweight in-memory rate limiter (per Function instance) */
const buckets = new Map();
function checkRateLimit(key, maxCount, windowMs) {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxCount) {
    buckets.set(key, list);
    return false;
  }
  list.push(now);
  buckets.set(key, list);
  return true;
}

module.exports = {
  timingSafeEqualStr,
  sha256Hex,
  signToken,
  verifyToken,
  extractBearer,
  isAdmin,
  checkRateLimit,
};
