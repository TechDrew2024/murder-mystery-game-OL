// Vercel Serverless Function — Supabase proxy for the Harrow House demo.
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const ALLOWED_TABLES = new Set(["rooms", "players", "clues_found", "votes"]);

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, apikey, Authorization, Prefer"
  );
  if (req.method === "OPTIONS") return res.status(200).end();

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ error: "proxy not configured (missing env vars)" });
  }

  const table = req.query && req.query.t;
  if (!ALLOWED_TABLES.has(table)) {
    return res.status(400).json({ error: "bad table" });
  }
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query || {})) {
    if (k === "t") continue;
    if (Array.isArray(v)) v.forEach((x) => params.append(k, x));
    else params.append(k, v);
  }
  const qs = params.toString();
  const url =
    SUPABASE_URL.replace(/\/$/, "") +
    "/rest/v1/" +
    table +
    (qs ? "?" + qs : "");

  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + SUPABASE_KEY,
  };
  if (req.headers && req.headers["prefer"]) headers["Prefer"] = req.headers["prefer"];

  let body;
  if (req.body !== undefined && req.body !== null && req.body !== "") {
    body = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    headers["Content-Type"] = "application/json";
  }

  let upstream;
  try {
    upstream = await fetch(url, { method: req.method, headers, body });
  } catch (e) {
    return res.status(502).json({ error: "could not reach Supabase: " + e.message });
  }

  const text = await upstream.text();
  const ct = upstream.headers.get("content-type");
  if (ct) res.setHeader("Content-Type", ct);
  return res.status(upstream.status).send(text);
};
