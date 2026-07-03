export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const type = (req.query.type || "").toLowerCase();
  const filmName = req.query.film_name || "";
  const lang = req.query.languages || "";
  const season = req.query.season_number || "";
  const episode = req.query.episode_number || "";
  const subType = req.query.sub_type || "";
  const sdId = req.query.sd_id || "";
  const fileId = req.query.file_id || "";

  if (type === "download" && sdId && fileId) {
    const params = new URLSearchParams();
    params.set("api_key", process.env.SUBDL_API_KEY);
    if (fileId) params.set("file_id", fileId);
    const target = `https://dl.subdl.com/subtitle/${sdId}-${fileId}.zip?${params.toString()}`;

    try {
      const upstream = await fetch(target, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          Accept: "*/*",
          Referer: "https://subdl.com/",
        },
      });
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader(
        "Content-Type",
        upstream.headers.get("content-type") || "application/zip"
      );
      res.setHeader("Cache-Control", "public, max-age=86400");
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.status(upstream.status).send(buf);
    } catch (e) {
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.status(502).json({ error: "upstream error" });
    }
  }

  if (!filmName) {
    return res.status(400).json({ error: "film_name is required" });
  }

  const params = new URLSearchParams();
  params.set("api_key", process.env.SUBDL_API_KEY);
  params.set("film_name", filmName);
  params.set("subs_per_page", "30");
  if (lang) params.set("languages", lang);
  if (season) params.set("season_number", season);
  if (episode) params.set("episode_number", episode);
  if (subType) params.set("type", subType);

  const target = `https://api.subdl.com/api/v1/subtitles?${params.toString()}`;

  try {
    const upstream = await fetch(target, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://subdl.com/",
        Origin: "https://subdl.com",
      },
    });

    const body = await upstream.text();
    const sanitized = body.replace(
      /api_key=[a-zA-Z0-9_]+/g,
      "api_key=REDACTED"
    );

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.status(upstream.status).send(sanitized);
  } catch (e) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/json");
    return res.status(502).json({ error: "upstream error" });
  }
}