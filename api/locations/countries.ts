import { getCountries } from "../../lib/weatherService.js";

interface VercelReq {
  query?: Record<string, unknown>;
}

interface VercelRes {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

export default function handler(_req: VercelReq, res: VercelRes) {
  res.setHeader?.("Content-Type", "application/json; charset=utf-8");
  res.status(200).json(getCountries());
}
