import { asStringParam, getStates } from "../../lib/weatherService.js";

interface VercelReq {
  url?: string;
  query?: Record<string, unknown>;
}

interface VercelRes {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

function getCountry(req: VercelReq): string {
  const fromQuery = asStringParam(req.query?.country);
  if (fromQuery) return fromQuery;
  if (!req.url) return "";
  return new URL(req.url, "http://localhost").searchParams.get("country") || "";
}

export default function handler(req: VercelReq, res: VercelRes) {
  res.setHeader?.("Content-Type", "application/json; charset=utf-8");
  const result = getStates(getCountry(req));
  res.status(result.status).json(result.body);
}
