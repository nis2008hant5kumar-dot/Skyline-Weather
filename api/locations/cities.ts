import { asStringParam, getCities } from "../../lib/weatherService.js";

interface VercelReq {
  url?: string;
  query?: Record<string, unknown>;
}

interface VercelRes {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

function getParams(req: VercelReq): { country: string; state: string } {
  const country = asStringParam(req.query?.country);
  const state = asStringParam(req.query?.state);
  if (country) return { country, state };
  if (!req.url) return { country: "", state: "" };
  const sp = new URL(req.url, "http://localhost").searchParams;
  return {
    country: sp.get("country") || "",
    state: sp.get("state") || "",
  };
}

export default function handler(req: VercelReq, res: VercelRes) {
  res.setHeader?.("Content-Type", "application/json; charset=utf-8");
  const { country, state } = getParams(req);
  const result = getCities(country, state);
  res.status(result.status).json(result.body);
}
