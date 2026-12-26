module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({error:"POST required"});
  // Only a keyless Vercel preview may use this project's public production
  // function. Never forward cookies, request headers, extra fields or keys.
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const useProduction = !process.env.OCM_API_KEY && process.env.VERCEL_ENV === "preview" &&
    production && /^[a-z0-9.-]+$/i.test(production) && !req.headers?.["x-voltmap-preview"];
  if (!process.env.OCM_API_KEY && !useProduction) {
    return res.status(503).json({error:"OCM_API_KEY is not configured"});
  }
  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body; } catch { return res.status(400).json({error:"Invalid JSON"}); }
  const {lat, lon, radius, bounds} = body || {};
  const valid = (v, limit) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= limit;
  let search;
  const params = new URLSearchParams({output:"json",compact:"true",verbose:"false",maxresults:"1000"});
  if (Array.isArray(bounds) && bounds.length === 4 && valid(bounds[0],90) && valid(bounds[2],90) && valid(bounds[1],180) && valid(bounds[3],180) && bounds[0]<bounds[2] && bounds[1]<bounds[3] && bounds[2]-bounds[0]<=3 && bounds[3]-bounds[1]<=3) {
    search = { bounds };
    params.set("boundingbox", JSON.stringify([[bounds[0],bounds[1]],[bounds[2],bounds[3]]]));
  } else if (valid(lat,90) && valid(lon,180) && typeof radius==="number" && radius>0 && radius<=100) {
    search = { lat, lon, radius };
    params.set("latitude",String(lat)); params.set("longitude",String(lon));
    params.set("distance",String(radius)); params.set("distanceunit","KM");
  } else return res.status(400).json({error:"Invalid search area"});
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), useProduction ? 10000 : 8000);
  try {
    if (useProduction) {
      const response = await fetch(`https://${production}/api/chargers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-VoltMap-Preview": "1" },
        body: JSON.stringify(search),
        redirect: "error",
        signal: controller.signal
      });
      if (!response.ok) return res.status(503).json({error:"Station service unavailable"});
      const result = await response.json();
      if (!Array.isArray(result?.stations)) throw Error("Invalid station response");
      return res.status(200).json({stations:result.stations, limited:!!result.limited});
    }
    const response = await fetch("https://api.openchargemap.io/v3/poi/?"+params, {headers:{"X-API-Key":process.env.OCM_API_KEY,"Accept":"application/json"},signal:controller.signal});
    if (!response.ok) return res.status(502).json({error:"Charging provider HTTP "+response.status});
    const data = await response.json();
    if (!Array.isArray(data)) throw Error("Invalid provider response");
    return res.status(200).json({stations:data,limited:data.length>=1000});
  } catch { return res.status(502).json({error:"Charging provider unavailable"}); }
  finally { clearTimeout(timer); }
};
