import { useEffect, useRef, useState } from "react";
import {
  getGlassTokens,
  type AtmosphereScene,
} from "../utils/weatherAtmosphere";

interface WeatherBackgroundProps {
  scene: AtmosphereScene;
  isThunderstorm: boolean;
  windOverlayActive: boolean;
  windStrength: number;
  windDirX: number;
  animationsEnabled: boolean;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  opacity: number;
  thickness: number;
  layer: number;
}

interface SplashSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface SnowFlake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  driftSpeed: number;
  driftAmp: number;
  opacity: number;
  depth: number;
}

interface StarParticle {
  nx: number;
  ny: number;
  radius: number;
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  hue: string;
}

interface SunMote {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface CloudCluster {
  x: number;
  ny: number;
  scaleX: number;
  scaleY: number;
  speed: number;
  layer: number;
  seed: number;
}

interface BirdEntity {
  x: number;
  baseY: number;
  speed: number;
  dir: 1 | -1;
  wingPhase: number;
  wingFreq: number;
  bobPhase: number;
  bobAmp: number;
  scale: number;
  glideTimer: number;
  isGliding: boolean;
}

interface WindRibbon {
  x: number;
  ny: number;
  length: number;
  amp: number;
  freq: number;
  speed: number;
  phase: number;
  alpha: number;
  thickness: number;
}

interface AirStreak {
  x: number;
  ny: number;
  length: number;
  speed: number;
  alpha: number;
  thickness: number;
}

interface DriftingLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  size: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
  color: string;
}

function approach(current: number, target: number, rate: number, dt: number): number {
  const factor = 1 - Math.exp(-rate * dt);
  return current + (target - current) * factor;
}

export default function WeatherBackground({
  scene,
  isThunderstorm,
  windOverlayActive,
  windStrength,
  windDirX,
  animationsEnabled,
}: WeatherBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const kickRenderRef = useRef<(() => void) | null>(null);
  const stateRef = useRef({
    scene,
    isThunderstorm,
    windOverlayActive,
    windStrength,
    windDirX,
    animationsEnabled,
  });

  // Always keep latest props accessible inside the single persistent rAF loop
  stateRef.current = {
    scene,
    isThunderstorm,
    windOverlayActive,
    windStrength,
    windDirX,
    animationsEnabled,
  };

  // Trigger an immediate frame update when animations are toggled or paused
  useEffect(() => {
    kickRenderRef.current?.();
  }, [
    scene,
    isThunderstorm,
    windOverlayActive,
    windStrength,
    windDirX,
    animationsEnabled,
  ]);

  // Smooth CSS sky gradient cross-fade
  const [displayedScene, setDisplayedScene] = useState<AtmosphereScene>(scene);
  const [prevScene, setPrevScene] = useState<AtmosphereScene | null>(null);
  const [activeOpacity, setActiveOpacity] = useState(1);

  useEffect(() => {
    if (scene === displayedScene) return;
    setPrevScene(displayedScene);
    setDisplayedScene(scene);
    setActiveOpacity(0);
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setActiveOpacity(1);
      });
    });
    const timer = window.setTimeout(() => {
      setPrevScene(null);
    }, 950);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [scene, displayedScene]);

  // Single persistent delta-time Canvas 2D engine (never recreated on weather change)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let prefersReduced = motionQuery?.matches ?? false;

    let width = Math.max(320, window.innerWidth);
    let height = Math.max(320, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const nextW = Math.max(320, window.innerWidth);
      const nextH = Math.max(320, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(document.documentElement);
    }
    window.addEventListener("resize", resize);

    // ---- Pre-allocated particle pools (zero per-frame allocations) ----
    const RAIN_COUNT = 220;
    const rainDrops: RainDrop[] = Array.from({ length: RAIN_COUNT }, () => {
      const layer = Math.random();
      return {
        x: Math.random() * (width + 320) - 160,
        y: Math.random() * height,
        len: 16 + layer * 28,
        speed: 480 + layer * 620,
        opacity: 0.14 + layer * 0.42,
        thickness: 0.65 + layer * 1.35,
        layer,
      };
    });

    const SPLASH_COUNT = 48;
    const splashes: SplashSlot[] = Array.from({ length: SPLASH_COUNT }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.35,
    }));
    let splashCursor = 0;

    const SNOW_COUNT = 120;
    const snowflakes: SnowFlake[] = Array.from({ length: SNOW_COUNT }, () => {
      const depth = Math.random();
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 1.4 + depth * 4.2,
        speedY: 32 + depth * 72,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.7 + Math.random() * 1.3,
        driftAmp: 14 + depth * 28,
        opacity: 0.32 + depth * 0.64,
        depth,
      };
    });

    const STAR_COUNT = 130;
    const starHues = ["#ffffff", "#dbeafe", "#fef3c7"];
    const stars: StarParticle[] = Array.from({ length: STAR_COUNT }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.76,
      radius: 0.65 + Math.random() * 1.7,
      baseAlpha: 0.25 + Math.random() * 0.72,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.8 + Math.random() * 1.8,
      hue: starHues[Math.floor(Math.random() * starHues.length)],
    }));

    const MOTE_COUNT = 38;
    const sunMotes: SunMote[] = Array.from({ length: MOTE_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.4 + Math.random() * 3.8,
      vx: 8 + Math.random() * 16,
      vy: -4 + Math.random() * 8,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.08 + Math.random() * 0.2,
    }));

    const CLOUD_COUNT = 16;
    const clouds: CloudCluster[] = Array.from({ length: CLOUD_COUNT }, (_, idx) => {
      const layer = idx % 3;
      return {
        x: Math.random() * (width + 640) - 320,
        ny: 0.07 + (layer * 0.14) + Math.random() * 0.34,
        scaleX: (150 + layer * 75) + Math.random() * 130,
        scaleY: (42 + layer * 20) + Math.random() * 30,
        speed: 9 + layer * 10 + Math.random() * 6,
        layer,
        seed: idx * 1.73,
      };
    });

    // Gliding silhouetted birds for Clear Day
    const BIRD_COUNT = 9;
    const birds: BirdEntity[] = Array.from({ length: BIRD_COUNT }, (_, idx) => {
      const dir: 1 | -1 = idx % 4 === 3 ? -1 : 1;
      const scale = 0.55 + Math.random() * 0.7;
      return {
        x: Math.random() * (width + 260) - 130,
        baseY: height * (0.1 + Math.random() * 0.42),
        speed: (38 + Math.random() * 44) * scale,
        dir,
        wingPhase: Math.random() * Math.PI * 2,
        wingFreq: 4.4 + Math.random() * 2.2,
        bobPhase: Math.random() * Math.PI * 2,
        bobAmp: 12 + Math.random() * 20,
        scale,
        glideTimer: 1.5 + Math.random() * 4,
        isGliding: Math.random() > 0.65,
      };
    });

    // Wind ribbons & streaks (independent overlay)
    const RIBBON_COUNT = 13;
    const windRibbons: WindRibbon[] = Array.from({ length: RIBBON_COUNT }, (_, idx) => ({
      x: Math.random() * (width + 600) - 300,
      ny: 0.08 + ((idx + 0.5) / RIBBON_COUNT) * 0.84 + (Math.random() - 0.5) * 0.04,
      length: 190 + Math.random() * 240,
      amp: 12 + Math.random() * 18,
      freq: 0.011 + Math.random() * 0.008,
      speed: 260 + Math.random() * 240,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.2,
      thickness: 1.1 + Math.random() * 1.4,
    }));

    const STREAK_COUNT = 30;
    const airStreaks: AirStreak[] = Array.from({ length: STREAK_COUNT }, () => ({
      x: Math.random() * (width + 300) - 150,
      ny: Math.random(),
      length: 45 + Math.random() * 110,
      speed: 480 + Math.random() * 480,
      alpha: 0.12 + Math.random() * 0.22,
      thickness: 0.7 + Math.random() * 0.9,
    }));

    const LEAF_COUNT = 12;
    const leafColors = [
      "rgba(74, 124, 89, 0.78)",
      "rgba(180, 120, 60, 0.75)",
      "rgba(132, 169, 140, 0.72)",
      "rgba(217, 179, 124, 0.72)",
    ];
    const leaves: DriftingLeaf[] = Array.from({ length: LEAF_COUNT }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 140 + Math.random() * 140,
      vy: 12 + Math.random() * 26,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 4.5,
      size: 4.5 + Math.random() * 4.5,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 1.8 + Math.random() * 2.2,
      alpha: 0.55 + Math.random() * 0.35,
      color: leafColors[idx % leafColors.length],
    }));

    // Pre-allocated lightning bolt points buffer
    const MAX_BOLT_PTS = 14;
    const boltPts: Array<{ x: number; y: number }> = Array.from(
      { length: MAX_BOLT_PTS },
      () => ({ x: 0, y: 0 })
    );
    let boltLen = 0;
    let lightningFlash = 0;
    let nextLightningIn = 3.2 + Math.random() * 5.2;
    let lightningCloudX = width * 0.5;

    const triggerLightning = () => {
      const startX = width * (0.16 + Math.random() * 0.68);
      lightningCloudX = startX;
      lightningFlash = 0.34 + Math.random() * 0.22;
      nextLightningIn = 4.6 + Math.random() * 7.8;

      if (Math.random() > 0.38) {
        const steps = 8 + Math.floor(Math.random() * (MAX_BOLT_PTS - 8));
        boltLen = steps + 1;
        boltPts[0].x = startX;
        boltPts[0].y = 0;
        let cx = startX;
        let cy = 0;
        for (let i = 1; i <= steps; i++) {
          cx += (Math.random() - 0.5) * 68;
          cy += (height * 0.52) / steps;
          boltPts[i].x = cx;
          boltPts[i].y = cy;
        }
      } else {
        boltLen = 0;
      }
    };

    // Smooth interpolated blend weights initialized to current props
    const initS = stateRef.current;
    let dayAlpha = initS.scene === "clear-day" ? 1 : 0;
    let nightAlpha =
      initS.scene === "clear-night" || initS.scene === "clouds-night" ? 1 : 0;
    let moonAlpha = initS.scene === "clear-night" ? 1 : 0;
    let rainAlpha =
      initS.scene === "rain" || initS.scene === "thunderstorm" ? 1 : 0;
    let stormAlpha = initS.isThunderstorm ? 1 : 0;
    let snowAlpha = initS.scene === "snow" ? 1 : 0;
    let cloudAlpha =
      initS.scene === "clouds"
        ? 0.9
        : initS.scene === "clouds-night"
        ? 0.62
        : initS.scene === "fog"
        ? 0.72
        : initS.scene === "rain" || initS.scene === "thunderstorm"
        ? 0.88
        : initS.scene === "clear-day"
        ? 0.36
        : 0;
    let windAlpha = initS.windOverlayActive ? 1 : 0;
    let smoothWindStrength = initS.windStrength;
    let smoothWindDirX = initS.windDirX || 1;

    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let isRunning = false;

    const drawCloudCluster = (
      cx: number,
      cy: number,
      sx: number,
      sy: number,
      alpha: number,
      tint: string,
      edgeTint: string
    ) => {
      if (alpha <= 0.005) return;
      // Soft overlapping puffs for organic cloud shape
      const grad = ctx!.createRadialGradient(cx, cy, sy * 0.12, cx, cy, sx);
      grad.addColorStop(0, `rgba(${tint}, ${alpha})`);
      grad.addColorStop(0.55, `rgba(${edgeTint}, ${alpha * 0.56})`);
      grad.addColorStop(1, `rgba(${edgeTint}, 0)`);
      ctx!.fillStyle = grad;
      ctx!.beginPath();
      ctx!.ellipse(cx, cy, sx, sy, 0, 0, Math.PI * 2);
      ctx!.fill();

      // Secondary upper lobe
      const lx = cx - sx * 0.28;
      const ly = cy - sy * 0.26;
      const grad2 = ctx!.createRadialGradient(lx, ly, sy * 0.08, lx, ly, sx * 0.58);
      grad2.addColorStop(0, `rgba(${tint}, ${alpha * 0.78})`);
      grad2.addColorStop(1, `rgba(${edgeTint}, 0)`);
      ctx!.fillStyle = grad2;
      ctx!.beginPath();
      ctx!.ellipse(lx, ly, sx * 0.58, sy * 0.72, 0, 0, Math.PI * 2);
      ctx!.fill();
    };

    const drawBird = (b: BirdEntity, alpha: number) => {
      const y = b.baseY + Math.sin(b.bobPhase) * b.bobAmp;
      const wingSpan = 13 * b.scale;
      const flap = b.isGliding
        ? Math.sin(b.bobPhase * 0.8) * 1.4
        : Math.sin(b.wingPhase) * 7.2 * b.scale;
      const bodyLen = 3.2 * b.scale;

      ctx!.save();
      ctx!.translate(b.x, y);
      ctx!.scale(b.dir, 1);
      ctx!.strokeStyle = `rgba(15, 32, 56, ${0.52 * alpha})`;
      ctx!.lineWidth = Math.max(1.2, 1.9 * b.scale);
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";

      // Curved dual-segment gull silhouette
      ctx!.beginPath();
      ctx!.moveTo(-wingSpan, -flap * 0.65);
      ctx!.quadraticCurveTo(-wingSpan * 0.48, -flap * 1.15 - 1.5, 0, 0);
      ctx!.quadraticCurveTo(wingSpan * 0.48, -flap * 1.15 - 1.5, wingSpan, -flap * 0.65);
      ctx!.stroke();

      // Tiny soft torso silhouette
      ctx!.fillStyle = `rgba(15, 32, 56, ${0.42 * alpha})`;
      ctx!.beginPath();
      ctx!.ellipse(0, 0.5, bodyLen, 1.3 * b.scale, 0, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();
    };

    const drawLeaf = (leaf: DriftingLeaf, alpha: number, isDark: boolean) => {
      ctx!.save();
      ctx!.translate(leaf.x, leaf.y);
      ctx!.rotate(leaf.rot);
      ctx!.globalAlpha = leaf.alpha * alpha * (isDark ? 0.68 : 0.92);
      ctx!.fillStyle = leaf.color;
      ctx!.beginPath();
      ctx!.moveTo(-leaf.size, 0);
      ctx!.quadraticCurveTo(0, -leaf.size * 0.68, leaf.size, 0);
      ctx!.quadraticCurveTo(0, leaf.size * 0.68, -leaf.size, 0);
      ctx!.fill();
      ctx!.restore();
    };

    const stepAndRender = (dt: number, animate: boolean) => {
      const s = stateRef.current;
      if (animate) {
        elapsed += dt;
      }

      // Smooth cross-fade target weights
      const targetDay = s.scene === "clear-day" ? 1 : 0;
      const targetNight =
        s.scene === "clear-night" || s.scene === "clouds-night" ? 1 : 0;
      const targetMoon = s.scene === "clear-night" ? 1 : 0;
      const targetRain =
        s.scene === "rain" || s.scene === "thunderstorm" ? 1 : 0;
      const targetStorm = s.isThunderstorm ? 1 : 0;
      const targetSnow = s.scene === "snow" ? 1 : 0;
      const targetCloud =
        s.scene === "clouds"
          ? 0.92
          : s.scene === "clouds-night"
          ? 0.62
          : s.scene === "fog"
          ? 0.72
          : s.scene === "rain" || s.scene === "thunderstorm"
          ? 0.9
          : s.scene === "clear-day"
          ? 0.36
          : 0;
      const targetWind = s.windOverlayActive ? 1 : 0;

      const fadeRate = animate ? 2.6 : 1000;
      dayAlpha = approach(dayAlpha, targetDay, fadeRate, dt);
      nightAlpha = approach(nightAlpha, targetNight, fadeRate, dt);
      moonAlpha = approach(moonAlpha, targetMoon, fadeRate, dt);
      rainAlpha = approach(rainAlpha, targetRain, fadeRate, dt);
      stormAlpha = approach(stormAlpha, targetStorm, fadeRate, dt);
      snowAlpha = approach(snowAlpha, targetSnow, fadeRate, dt);
      cloudAlpha = approach(cloudAlpha, targetCloud, fadeRate, dt);
      windAlpha = approach(windAlpha, targetWind, fadeRate, dt);
      smoothWindStrength = approach(smoothWindStrength, s.windStrength, fadeRate, dt);
      smoothWindDirX = approach(smoothWindDirX, s.windDirX || 1, 2.0, dt);

      const dirSign = smoothWindDirX >= 0 ? 1 : -1;
      const isDarkScene =
        s.scene === "rain" ||
        s.scene === "thunderstorm" ||
        s.scene === "clear-night" ||
        s.scene === "clouds-night";

      ctx!.clearRect(0, 0, width, height);

      // ---- 1. Night Stars & Crescent Moon ----
      if (nightAlpha > 0.01) {
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          if (animate) st.twinklePhase += st.twinkleSpeed * dt;
          const a =
            st.baseAlpha * (0.55 + 0.45 * Math.sin(st.twinklePhase)) * nightAlpha;
          ctx!.globalAlpha = Math.max(0, a);
          ctx!.fillStyle = st.hue;
          ctx!.beginPath();
          ctx!.arc(st.nx * width, st.ny * height, st.radius, 0, Math.PI * 2);
          ctx!.fill();
        }
        ctx!.globalAlpha = 1;

        if (moonAlpha > 0.01) {
          const mx = width * 0.82;
          const my = Math.min(176, height * 0.21);
          const moonGlow = ctx!.createRadialGradient(mx, my, 12, mx, my, 185);
          moonGlow.addColorStop(0, `rgba(226, 238, 255, ${0.38 * moonAlpha})`);
          moonGlow.addColorStop(0.32, `rgba(180, 210, 255, ${0.15 * moonAlpha})`);
          moonGlow.addColorStop(1, "rgba(180, 210, 255, 0)");
          ctx!.fillStyle = moonGlow;
          ctx!.beginPath();
          ctx!.arc(mx, my, 185, 0, Math.PI * 2);
          ctx!.fill();

          ctx!.save();
          ctx!.globalAlpha = moonAlpha;
          ctx!.fillStyle = "rgba(241, 245, 255, 0.94)";
          ctx!.beginPath();
          ctx!.arc(mx, my, 27, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.fillStyle = "#0a1430";
          ctx!.beginPath();
          ctx!.arc(mx - 10, my - 5, 23, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.restore();
        }
      }

      // ---- 2. Multi-Layer Parallax Clouds (Shared across Day, Cloudy, Fog, Storm) ----
      if (cloudAlpha > 0.01) {
        const isStormyCloud = rainAlpha > 0.35;
        const isNightCloud = s.scene === "clouds-night";
        const windSpeedBoost = 1 + windAlpha * smoothWindStrength * 3.2;

        const tint = isStormyCloud
          ? "30, 44, 66"
          : isNightCloud
          ? "100, 116, 139"
          : "255, 255, 255";
        const edgeTint = isStormyCloud
          ? "15, 25, 42"
          : isNightCloud
          ? "51, 65, 85"
          : "226, 236, 245";

        for (let i = 0; i < clouds.length; i++) {
          const c = clouds[i];
          if (animate) {
            c.x += c.speed * windSpeedBoost * dirSign * dt;
            if (dirSign > 0 && c.x - c.scaleX > width + 80) {
              c.x = -c.scaleX - 60;
            } else if (dirSign < 0 && c.x + c.scaleX < -80) {
              c.x = width + c.scaleX + 60;
            }
          }
          const layerAlpha =
            (isStormyCloud
              ? 0.24 + c.layer * 0.1
              : s.scene === "clear-day"
              ? 0.14 + c.layer * 0.06
              : 0.2 + c.layer * 0.085) * cloudAlpha;
          const cy = isStormyCloud
            ? height * (0.04 + c.ny * 0.56)
            : s.scene === "clear-day"
            ? height * (0.08 + c.ny * 0.45)
            : height * c.ny;
          drawCloudCluster(c.x, cy, c.scaleX, c.scaleY, layerAlpha, tint, edgeTint);
        }
      }

      // ---- 3. Clear Day: Sunlit Motes & Gliding Flapping Birds ----
      if (dayAlpha > 0.01) {
        for (let i = 0; i < sunMotes.length; i++) {
          const m = sunMotes[i];
          if (animate) {
            m.x += (m.vx + smoothWindDirX * windAlpha * smoothWindStrength * 60) * dt;
            m.y += (m.vy + Math.sin(elapsed * 0.7 + m.phase) * 6) * dt;
            if (m.x > width + 12) m.x = -12;
            if (m.x < -12) m.x = width + 12;
            if (m.y > height + 12) m.y = -12;
            if (m.y < -12) m.y = height + 12;
          }
          const pulse = 0.65 + 0.35 * Math.sin(elapsed * 1.15 + m.phase);
          ctx!.fillStyle = `rgba(255, 251, 235, ${m.alpha * pulse * dayAlpha})`;
          ctx!.beginPath();
          ctx!.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          ctx!.fill();
        }

        // Gliding birds with smooth curved flight & wing beats
        for (let i = 0; i < birds.length; i++) {
          const b = birds[i];
          if (animate) {
            const windBoost =
              1 + (b.dir === dirSign ? 0.5 : -0.2) * windAlpha * smoothWindStrength;
            b.x += b.dir * b.speed * windBoost * dt;
            b.bobPhase += (0.85 + b.scale * 0.35) * dt;

            b.glideTimer -= dt;
            if (b.glideTimer <= 0) {
              b.isGliding = !b.isGliding;
              b.glideTimer = b.isGliding
                ? 1.4 + Math.random() * 2.2
                : 2.2 + Math.random() * 3.8;
            }
            if (!b.isGliding) {
              b.wingPhase += b.wingFreq * dt;
            }

            if (b.dir === 1 && b.x > width + 70) {
              b.x = -70;
              b.baseY = height * (0.09 + Math.random() * 0.42);
            } else if (b.dir === -1 && b.x < -70) {
              b.x = width + 70;
              b.baseY = height * (0.09 + Math.random() * 0.42);
            }
          }
          drawBird(b, dayAlpha);
        }
      }

      // ---- 4. Rain & Thunderstorm (Lightning + Cloud Illumination + Slanted Rain + Splashes) ----
      if (rainAlpha > 0.01) {
        // Infrequent restrained lightning flashes only on actual Thunderstorm / Storm preview
        if (stormAlpha > 0.25 && animate) {
          nextLightningIn -= dt;
          if (nextLightningIn <= 0) {
            triggerLightning();
          }
        }

        if (lightningFlash > 0.008) {
          // Soft internal storm cloud illumination around bolt origin
          const cloudGlow = ctx!.createRadialGradient(
            lightningCloudX,
            height * 0.08,
            20,
            lightningCloudX,
            height * 0.14,
            Math.max(width, height) * 0.55
          );
          cloudGlow.addColorStop(0, `rgba(219, 234, 254, ${lightningFlash * 1.15})`);
          cloudGlow.addColorStop(0.45, `rgba(147, 197, 253, ${lightningFlash * 0.45})`);
          cloudGlow.addColorStop(1, "rgba(147, 197, 253, 0)");
          ctx!.fillStyle = cloudGlow;
          ctx!.fillRect(0, 0, width, height);

          // Restrained global ambient flash
          ctx!.fillStyle = `rgba(219, 234, 254, ${lightningFlash * 0.38})`;
          ctx!.fillRect(0, 0, width, height);

          if (boltLen > 1 && lightningFlash > 0.14) {
            ctx!.save();
            ctx!.strokeStyle = `rgba(248, 250, 252, ${Math.min(
              0.82,
              lightningFlash * 1.9
            )})`;
            ctx!.lineWidth = 2.0;
            ctx!.shadowColor = "rgba(186, 230, 253, 0.85)";
            ctx!.shadowBlur = 14;
            ctx!.beginPath();
            ctx!.moveTo(boltPts[0].x, boltPts[0].y);
            for (let i = 1; i < boltLen; i++) {
              ctx!.lineTo(boltPts[i].x, boltPts[i].y);
            }
            ctx!.stroke();
            ctx!.restore();
          }

          if (animate) {
            lightningFlash *= Math.exp(-5.8 * dt);
            if (lightningFlash <= 0.008) {
              lightningFlash = 0;
              boltLen = 0;
            }
          }
        }

        // Real wind-driven slant angle
        const slant = smoothWindDirX * (0.14 + smoothWindStrength * 0.36 + stormAlpha * 0.08);
        const activeDropCount = Math.floor(
          (145 + stormAlpha * (RAIN_COUNT - 145)) * Math.min(1, rainAlpha * 1.2)
        );
        const speedMult = 0.92 + stormAlpha * 0.34 + smoothWindStrength * 0.28;

        ctx!.lineCap = "round";
        for (let i = 0; i < activeDropCount; i++) {
          const d = rainDrops[i];
          if (animate) {
            const dy = d.speed * speedMult * dt;
            d.x += dy * slant;
            d.y += dy;
            if (d.y > height + 12) {
              if (d.layer > 0.72) {
                const sp = splashes[splashCursor];
                splashCursor = (splashCursor + 1) % SPLASH_COUNT;
                sp.active = true;
                sp.x = d.x;
                sp.y = height - 2 - Math.random() * 6;
                sp.vx = (Math.random() - 0.5) * 95 + slant * 65;
                sp.vy = -(55 + Math.random() * 85);
                sp.life = 0;
                sp.maxLife = 0.24 + Math.random() * 0.16;
              }
              d.y = -d.len - Math.random() * 140;
              d.x = Math.random() * (width + 360) - 180;
            }
            if (d.x < -200) d.x = width + 160;
            if (d.x > width + 200) d.x = -160;
          }

          ctx!.strokeStyle = `rgba(219, 234, 250, ${d.opacity * rainAlpha})`;
          ctx!.lineWidth = d.thickness;
          ctx!.beginPath();
          ctx!.moveTo(d.x, d.y);
          ctx!.lineTo(d.x + d.len * slant, d.y + d.len);
          ctx!.stroke();
        }

        // Pre-allocated splash droplets at bottom edge
        for (let i = 0; i < SPLASH_COUNT; i++) {
          const sp = splashes[i];
          if (!sp.active) continue;
          if (animate) {
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 320 * dt;
            sp.life += dt;
            if (sp.life >= sp.maxLife) {
              sp.active = false;
              continue;
            }
          }
          const alpha = (1 - sp.life / sp.maxLife) * 0.44 * rainAlpha;
          ctx!.fillStyle = `rgba(226, 238, 250, ${alpha})`;
          ctx!.beginPath();
          ctx!.arc(sp.x, sp.y, 1.35, 0, Math.PI * 2);
          ctx!.fill();
        }
      }

      // ---- 5. Snow (Multi-Depth Flakes + Foreground Glow + Wind Drift) ----
      if (snowAlpha > 0.01) {
        const windPushX = smoothWindDirX * (16 + smoothWindStrength * 140);
        for (let i = 0; i < snowflakes.length; i++) {
          const f = snowflakes[i];
          if (animate) {
            f.driftPhase += f.driftSpeed * dt;
            f.x += (Math.sin(f.driftPhase) * f.driftAmp + windPushX * (0.5 + f.depth * 0.5)) * dt;
            f.y += f.speedY * dt;
            if (f.y > height + 14) {
              f.y = -14;
              f.x = Math.random() * width;
            }
            if (f.x > width + 18) f.x = -18;
            if (f.x < -18) f.x = width + 18;
          }

          const haloRadius = f.depth > 0.72 ? f.radius * 2.1 : f.radius;
          const grad = ctx!.createRadialGradient(f.x, f.y, 0, f.x, f.y, haloRadius);
          grad.addColorStop(0, `rgba(255, 255, 255, ${f.opacity * snowAlpha})`);
          if (f.depth > 0.72) {
            grad.addColorStop(0.42, `rgba(224, 242, 254, ${f.opacity * 0.48 * snowAlpha})`);
          }
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx!.fillStyle = grad;
          ctx!.beginPath();
          ctx!.arc(f.x, f.y, haloRadius, 0, Math.PI * 2);
          ctx!.fill();
        }
      }

      // ---- 6. Independent Wind / Fast Air Flow Overlay ----
      if (windAlpha > 0.01) {
        const power = 0.55 + smoothWindStrength * 1.15;
        const ribbonColor = isDarkScene ? "226, 240, 255" : "255, 255, 255";
        const ribbonAlphaScale = isDarkScene ? 0.85 : 1.0;

        // Curved translucent aerodynamic wind ribbons
        ctx!.lineCap = "round";
        for (let i = 0; i < windRibbons.length; i++) {
          const r = windRibbons[i];
          if (animate) {
            r.x += r.speed * power * dirSign * dt;
            r.phase += 2.2 * dt;
            if (dirSign > 0 && r.x - r.length > width + 120) {
              r.x = -r.length - Math.random() * 140;
              r.ny = 0.08 + Math.random() * 0.84;
            } else if (dirSign < 0 && r.x + r.length < -120) {
              r.x = width + r.length + Math.random() * 140;
              r.ny = 0.08 + Math.random() * 0.84;
            }
          }

          const baseY = r.ny * height;
          const tailX = r.x - r.length * dirSign;
          const grad = ctx!.createLinearGradient(tailX, baseY, r.x, baseY);
          const peakA = r.alpha * windAlpha * ribbonAlphaScale * (0.65 + smoothWindStrength * 0.45);
          grad.addColorStop(0, `rgba(${ribbonColor}, 0)`);
          grad.addColorStop(0.35, `rgba(${ribbonColor}, ${peakA * 0.65})`);
          grad.addColorStop(0.72, `rgba(${ribbonColor}, ${peakA})`);
          grad.addColorStop(1, `rgba(${ribbonColor}, 0)`);

          ctx!.strokeStyle = grad;
          ctx!.lineWidth = r.thickness;
          ctx!.beginPath();
          const segments = 10;
          for (let j = 0; j <= segments; j++) {
            const t = j / segments;
            const px = tailX + (r.x - tailX) * t;
            const py = baseY + Math.sin(t * Math.PI * 2 + r.phase) * r.amp * Math.sin(t * Math.PI);
            if (j === 0) ctx!.moveTo(px, py);
            else ctx!.lineTo(px, py);
          }
          ctx!.stroke();
        }

        // Fast crisp air streaks
        const streakCount = Math.max(8, Math.floor(STREAK_COUNT * (0.4 + smoothWindStrength * 0.6)));
        for (let i = 0; i < streakCount; i++) {
          const st = airStreaks[i];
          if (animate) {
            st.x += st.speed * power * dirSign * dt;
            if (dirSign > 0 && st.x - st.length > width + 80) {
              st.x = -st.length - Math.random() * 80;
              st.ny = Math.random();
            } else if (dirSign < 0 && st.x + st.length < -80) {
              st.x = width + st.length + Math.random() * 80;
              st.ny = Math.random();
            }
          }
          const y = st.ny * height;
          ctx!.strokeStyle = `rgba(${ribbonColor}, ${st.alpha * windAlpha * ribbonAlphaScale})`;
          ctx!.lineWidth = st.thickness;
          ctx!.beginPath();
          ctx!.moveTo(st.x - st.length * dirSign, y + 3);
          ctx!.lineTo(st.x, y - 3);
          ctx!.stroke();
        }

        // Occasional tumbling leaves / airborne particles
        const leafCount = Math.max(4, Math.floor(LEAF_COUNT * (0.35 + smoothWindStrength * 0.65)));
        for (let i = 0; i < leafCount; i++) {
          const leaf = leaves[i];
          if (animate) {
            leaf.swayPhase += leaf.swaySpeed * dt;
            leaf.x += leaf.vx * power * dirSign * dt;
            leaf.y += (leaf.vy + Math.sin(leaf.swayPhase) * 42) * dt;
            leaf.rot += leaf.rotSpeed * dt;
            if (dirSign > 0 && leaf.x > width + 30) {
              leaf.x = -30;
              leaf.y = Math.random() * height;
            } else if (dirSign < 0 && leaf.x < -30) {
              leaf.x = width + 30;
              leaf.y = Math.random() * height;
            }
            if (leaf.y > height + 30) leaf.y = -20;
            if (leaf.y < -30) leaf.y = height + 20;
          }
          drawLeaf(leaf, windAlpha, isDarkScene);
        }
      }
    };

    const loop = (now: number) => {
      if (!isRunning) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const animate = stateRef.current.animationsEnabled && !prefersReduced;
      stepAndRender(dt, animate);

      if (animate) {
        rafId = window.requestAnimationFrame(loop);
      } else {
        isRunning = false;
      }
    };

    const startLoop = () => {
      if (document.hidden) return;
      if (rafId) window.cancelAnimationFrame(rafId);
      lastTime = performance.now();
      const animate = stateRef.current.animationsEnabled && !prefersReduced;
      if (animate) {
        isRunning = true;
        rafId = window.requestAnimationFrame(loop);
      } else {
        isRunning = false;
        stepAndRender(0.016, false);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        isRunning = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      startLoop();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery?.addEventListener?.("change", handleMotionChange);

    // Expose a lightweight kick so prop changes when paused still repaint immediately
    kickRenderRef.current = startLoop;
    startLoop();

    return () => {
      kickRenderRef.current = null;
      isRunning = false;
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
      motionQuery?.removeEventListener?.("change", handleMotionChange);
      resizeObserver?.disconnect();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []); // Single persistent engine — never destroyed on weather/preview changes

  const activeGradient = getGlassTokens(displayedScene).gradient;
  const prevGradient = prevScene ? getGlassTokens(prevScene).gradient : null;
  const showCssAnim = animationsEnabled;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {/* Previous sky gradient underneath for smooth cross-fade */}
      {prevGradient && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: prevGradient,
          }}
        />
      )}

      {/* Active sky gradient */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: activeGradient,
          opacity: activeOpacity,
          transition: "opacity 900ms ease",
        }}
      />

      {/* Scene A: Sunny / Clear Sky — Glowing Sun, Dual Rotating Rays, Bloom & Lens Flare */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: displayedScene === "clear-day" ? activeOpacity : 0,
          transition: "opacity 900ms ease",
        }}
      >
        {/* Shared anchor centered directly on the sun disc */}
        <div
          style={{
            position: "absolute",
            top: "11%",
            right: "12%",
            width: 0,
            height: 0,
          }}
        >
          {/* Warm broad atmospheric bloom */}
          <div
            style={{
              position: "absolute",
              left: "-36vmax",
              top: "-36vmax",
              width: "72vmax",
              height: "72vmax",
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(255,252,228,0.82) 0%, rgba(255,238,168,0.34) 22%, rgba(255,230,145,0.10) 46%, rgba(255,230,145,0) 70%)",
            }}
          />
          {/* Rotating ray layer 1 (clockwise) */}
          <div
            className={showCssAnim ? "sun-rays-cw" : undefined}
            style={{
              position: "absolute",
              left: "-52vmax",
              top: "-52vmax",
              width: "104vmax",
              height: "104vmax",
              borderRadius: "50%",
              transformOrigin: "center center",
              background:
                "repeating-conic-gradient(from 0deg, rgba(255,250,220,0.16) 0deg 8deg, rgba(255,250,220,0) 8deg 26deg)",
              maskImage:
                "radial-gradient(circle, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.42) 38%, rgba(0,0,0,0) 68%)",
              WebkitMaskImage:
                "radial-gradient(circle, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.42) 38%, rgba(0,0,0,0) 68%)",
            }}
          />
          {/* Rotating ray layer 2 (counter-clockwise) */}
          <div
            className={showCssAnim ? "sun-rays-ccw" : undefined}
            style={{
              position: "absolute",
              left: "-46vmax",
              top: "-46vmax",
              width: "92vmax",
              height: "92vmax",
              borderRadius: "50%",
              transformOrigin: "center center",
              background:
                "repeating-conic-gradient(from 15deg, rgba(255,244,196,0.12) 0deg 5deg, rgba(255,244,196,0) 5deg 22deg)",
              maskImage:
                "radial-gradient(circle, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.34) 36%, rgba(0,0,0,0) 64%)",
              WebkitMaskImage:
                "radial-gradient(circle, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.34) 36%, rgba(0,0,0,0) 64%)",
            }}
          />
          {/* Bright sun disc */}
          <div
            style={{
              position: "absolute",
              left: "-38px",
              top: "-38px",
              width: "76px",
              height: "76px",
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(255,255,246,0.98) 0%, rgba(255,243,186,0.84) 55%, rgba(255,226,130,0) 100%)",
              boxShadow: "0 0 65px 22px rgba(255, 240, 178, 0.45)",
            }}
          />
        </div>
        {/* Subtle animated diagonal lens flare orbs */}
        <div
          className={showCssAnim ? "lens-flare-pulse" : undefined}
          style={{
            position: "absolute",
            top: "26%",
            right: "29%",
            width: "54px",
            height: "54px",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(255,255,255,0.45) 0%, rgba(254,243,199,0.12) 60%, rgba(255,255,255,0) 100%)",
          }}
        />
        <div
          className={showCssAnim ? "lens-flare-pulse" : undefined}
          style={{
            position: "absolute",
            top: "40%",
            right: "44%",
            width: "26px",
            height: "26px",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(186,230,253,0.38) 0%, rgba(255,255,255,0) 100%)",
            animationDelay: "2.4s",
          }}
        />
      </div>

      {/* Scene B: Rain / Thunderstorm — Bottom Mist & Upper Storm Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity:
            displayedScene === "rain" || displayedScene === "thunderstorm"
              ? activeOpacity
              : 0,
          transition: "opacity 900ms ease",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: "0 0 auto 0",
            height: "36vh",
            background:
              "linear-gradient(to bottom, rgba(4, 9, 20, 0.56) 0%, rgba(15, 23, 42, 0.16) 60%, rgba(15, 23, 42, 0) 100%)",
          }}
        />
        <div
          className={showCssAnim ? "weather-mist-pulse" : undefined}
          style={{
            position: "absolute",
            left: "-10%",
            right: "-10%",
            bottom: 0,
            height: "34vh",
            background:
              "linear-gradient(to top, rgba(203, 213, 225, 0.24) 0%, rgba(148, 163, 184, 0.08) 45%, rgba(148, 163, 184, 0) 100%)",
          }}
        />
      </div>

      {/* Scene C: Cloudy / Mist & Fog — Seamless Opposing Horizontal Mist Ribbons */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity:
            displayedScene === "clouds" || displayedScene === "fog"
              ? activeOpacity
              : 0,
          transition: "opacity 900ms ease",
        }}
      >
        <div
          className={showCssAnim ? "weather-fog-1" : undefined}
          style={{
            position: "absolute",
            top: "12%",
            left: "-20%",
            width: "140%",
            height: "34vh",
            borderRadius: "50%",
            background:
              "radial-gradient(ellipse at center, rgba(255,255,255,0.42) 0%, rgba(241,245,249,0.16) 52%, rgba(255,255,255,0) 76%)",
          }}
        />
        <div
          className={showCssAnim ? "weather-fog-2" : undefined}
          style={{
            position: "absolute",
            top: "42%",
            left: "-25%",
            width: "150%",
            height: "40vh",
            borderRadius: "50%",
            background:
              "radial-gradient(ellipse at center, rgba(255,255,255,0.44) 0%, rgba(226,232,240,0.18) 54%, rgba(255,255,255,0) 78%)",
          }}
        />
        {/* Cool horizon glow */}
        <div
          style={{
            position: "absolute",
            left: "-12%",
            right: "-12%",
            bottom: "-4%",
            height: "36vh",
            background:
              "linear-gradient(to top, rgba(241, 247, 252, 0.46) 0%, rgba(219, 234, 248, 0.14) 48%, rgba(255, 255, 255, 0) 100%)",
          }}
        />
      </div>

      {/* Scene D: Snow / Freezing — Subtle Icy Horizon Haze */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: displayedScene === "snow" ? activeOpacity : 0,
          transition: "opacity 900ms ease",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "-8%",
            right: "-8%",
            bottom: 0,
            height: "34vh",
            background:
              "linear-gradient(to top, rgba(236, 246, 255, 0.52) 0%, rgba(196, 224, 245, 0.18) 46%, rgba(255, 255, 255, 0) 100%)",
          }}
        />
      </div>

      {/* Single Persistent HTML5 Canvas Layer */}
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
        }}
      />
    </div>
  );
}
