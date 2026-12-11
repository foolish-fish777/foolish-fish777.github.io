const ALLOWED_ORIGINS = new Set([
  "https://sumiger.me",
  "https://www.sumiger.me",
  "https://foolish-fish777.github.io",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);

function corsHeaders(request) {
  const origin = (request.headers.get("origin") || "").trim();
  const headers = { Vary: "Origin" };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

function originAllowed(request) {
  const origin = (request.headers.get("origin") || "").trim();
  return !origin || ALLOWED_ORIGINS.has(origin);
}

function preflight(request) {
  if (!originAllowed(request)) {
    return { status: 403, jsonBody: { ok: false, error: "origin not allowed" } };
  }
  return { status: 204, headers: corsHeaders(request) };
}

function json(request, status, payload) {
  return {
    status,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(payload),
  };
}

async function readJson(request, maxBytes = 65536) {
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw Object.assign(new Error("payload too large"), { status: 413 });
  }
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("bad json");
    return parsed;
  } catch {
    throw Object.assign(new Error("invalid json"), { status: 400 });
  }
}

function clientIp(request) {
  const xff = request.headers.get("x-forwarded-for") || "";
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-client-ip") || "unknown";
}

module.exports = {
  corsHeaders,
  originAllowed,
  preflight,
  json,
  readJson,
  clientIp,
};
