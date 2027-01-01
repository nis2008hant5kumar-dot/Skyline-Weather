import { lookupWeatherBrief } from "../lib/weatherService.js";

interface VercelReq {
  url?: string;
  query?: Record<string, unknown>;
}

interface VercelRes {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

function getQuery(req: VercelReq): Record<string, unknown> {
  if (req.query && Object.keys(req.query).length > 0) return req.query;
  if (!req.url) return {};
  const params = new URL(req.url, "http://localhost").searchParams;
  const out: Record<string, unknown> = {};
  params.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader?.("Content-Type", "application/json; charset=utf-8");
  const result = await lookupWeatherBrief(getQuery(req));
  res.status(result.status).json(result.body);
}
