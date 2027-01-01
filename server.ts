import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import {
  asStringParam,
  getCities,
  getCountries,
  getStates,
  lookupForecast,
  lookupWeather,
  lookupWeatherBrief,
} from "./lib/weatherService.ts";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const app = express();
app.use(express.json());

// Cascading location endpoints backed by country-state-city
app.get("/api/locations/countries", (_req, res) => {
  res.json(getCountries());
});

app.get("/api/locations/states", (req, res) => {
  const result = getStates(asStringParam(req.query.country));
  res.status(result.status).json(result.body);
});

app.get("/api/locations/cities", (req, res) => {
  const result = getCities(
    asStringParam(req.query.country),
    asStringParam(req.query.state)
  );
  res.status(result.status).json(result.body);
});

// Weather endpoints powered by OpenWeatherMap Geocoding + Weather + Forecast + optional Gemini brief
app.get("/api/weather", async (req, res) => {
  const result = await lookupWeather(req.query as Record<string, unknown>);
  res.status(result.status).json(result.body);
});

app.get("/api/forecast", async (req, res) => {
  const result = await lookupForecast(req.query as Record<string, unknown>);
  res.status(result.status).json(result.body);
});

app.get("/api/weather-brief", async (req, res) => {
  const result = await lookupWeatherBrief(req.query as Record<string, unknown>);
  res.status(result.status).json(result.body);
});

// Ensure API routes always respond with JSON (never HTML fallback pages)
app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith("/api/")) {
    console.error("[API unhandled error]:", err);
    res.status(500).json({ error: "Internal server error." });
    return;
  }
  next(err);
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Skyline Weather server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
