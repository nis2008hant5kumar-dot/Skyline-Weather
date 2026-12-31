import type { WeatherTier } from "../types/weather";

function toDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function getWeatherBannerUri(tier: WeatherTier, tempC: number): string {
  if (tier === "freezing") {
    return toDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 360" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="skyIce" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0F2544"/>
      <stop offset="48%" stop-color="#27507E"/>
      <stop offset="100%" stop-color="#C9E3F5"/>
    </linearGradient>
    <radialGradient id="frostGlow" cx="72%" cy="28%" r="42%">
      <stop offset="0%" stop-color="#E6F4FF" stop-opacity="0.85"/>
      <stop offset="55%" stop-color="#8EC5EC" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#8EC5EC" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="snowRidge1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F0F8FF"/>
      <stop offset="100%" stop-color="#B9D7EE"/>
    </linearGradient>
    <linearGradient id="snowRidge2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#DCECF9"/>
      <stop offset="100%" stop-color="#8CB5D6"/>
    </linearGradient>
  </defs>
  <rect width="960" height="360" fill="url(#skyIce)"/>
  <rect width="960" height="360" fill="url(#frostGlow)"/>
  <circle cx="690" cy="100" r="34" fill="#F4FAFF" opacity="0.92"/>
  <circle cx="690" cy="100" r="56" fill="none" stroke="#DCEEFF" stroke-opacity="0.35" stroke-width="1.5"/>
  <circle cx="690" cy="100" r="82" fill="none" stroke="#DCEEFF" stroke-opacity="0.18" stroke-width="1"/>
  <!-- Far alpine peaks -->
  <path d="M0 245 L130 165 L245 215 L370 130 L505 208 L630 148 L770 218 L960 155 L960 360 L0 360 Z" fill="url(#snowRidge2)" opacity="0.72"/>
  <!-- Near sunlit snow ridges -->
  <path d="M0 280 L175 198 L330 262 L495 190 L660 258 L835 202 L960 248 L960 360 L0 360 Z" fill="url(#snowRidge1)"/>
  <!-- Shadow facets -->
  <path d="M175 198 L215 270 L330 262 L245 235 Z" fill="#9BC0DC" opacity="0.5"/>
  <path d="M495 190 L555 275 L660 258 L575 228 Z" fill="#9BC0DC" opacity="0.45"/>
  <path d="M835 202 L890 278 L960 248 L900 228 Z" fill="#9BC0DC" opacity="0.4"/>
  <!-- Foreground frost drift -->
  <path d="M0 302 Q240 274 490 306 T960 296 L960 360 L0 360 Z" fill="#EAF4FC"/>
  <!-- Subtle frost stars and snow drift -->
  <g fill="#FFFFFF" opacity="0.8">
    <circle cx="96" cy="68" r="2.2"/><circle cx="164" cy="112" r="1.5"/><circle cx="248" cy="54" r="2"/>
    <circle cx="312" cy="94" r="1.4"/><circle cx="408" cy="48" r="1.8"/><circle cx="468" cy="108" r="2.4"/>
    <circle cx="562" cy="66" r="1.6"/><circle cx="614" cy="136" r="1.4"/><circle cx="776" cy="64" r="2.2"/>
    <circle cx="852" cy="118" r="1.8"/><circle cx="904" cy="52" r="1.5"/><circle cx="122" cy="156" r="1.7"/>
    <circle cx="364" cy="176" r="1.8"/><circle cx="536" cy="164" r="2"/><circle cx="722" cy="178" r="1.6"/>
  </g>
  <!-- Bottom scrim for legible overlay text -->
  <linearGradient id="scrimIce" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#0B1B33" stop-opacity="0"/>
    <stop offset="100%" stop-color="#0B1B33" stop-opacity="0.58"/>
  </linearGradient>
  <rect x="0" y="180" width="960" height="180" fill="url(#scrimIce)"/>
</svg>`);
  }

  if (tier === "rainy") {
    return toDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 360" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="skyStorm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#132033"/>
      <stop offset="52%" stop-color="#293E58"/>
      <stop offset="100%" stop-color="#4A647F"/>
    </linearGradient>
    <radialGradient id="stormGlow" cx="68%" cy="35%" r="45%">
      <stop offset="0%" stop-color="#A5C4E0" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#293E58" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="boltGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.2"/>
    </linearGradient>
  </defs>
  <rect width="960" height="360" fill="url(#skyStorm)"/>
  <rect width="960" height="360" fill="url(#stormGlow)"/>
  <!-- Distant lightning fork -->
  <path d="M675 94 L652 156 L678 156 L644 238" fill="none" stroke="url(#boltGrad)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/>
  <!-- Upper layered storm clouds -->
  <g fill="#1D2F45" opacity="0.88">
    <ellipse cx="180" cy="84" rx="165" ry="52"/>
    <ellipse cx="380" cy="70" rx="190" ry="60"/>
    <ellipse cx="640" cy="80" rx="185" ry="56"/>
    <ellipse cx="850" cy="92" rx="160" ry="48"/>
  </g>
  <g fill="#304864" opacity="0.65">
    <ellipse cx="260" cy="112" rx="170" ry="46"/>
    <ellipse cx="560" cy="108" rx="195" ry="50"/>
    <ellipse cx="810" cy="122" rx="145" ry="38"/>
  </g>
  <!-- Diagonal rainfall streaks -->
  <g stroke="#C6DDF2" stroke-linecap="round" opacity="0.34" stroke-width="1.4">
    <line x1="88" y1="138" x2="62" y2="210"/>
    <line x1="154" y1="168" x2="128" y2="244"/>
    <line x1="226" y1="126" x2="196" y2="208"/>
    <line x1="302" y1="162" x2="274" y2="242"/>
    <line x1="378" y1="142" x2="348" y2="226"/>
    <line x1="452" y1="176" x2="424" y2="256"/>
    <line x1="534" y1="132" x2="504" y2="214"/>
    <line x1="606" y1="170" x2="578" y2="248"/>
    <line x1="712" y1="144" x2="684" y2="224"/>
    <line x1="792" y1="164" x2="764" y2="246"/>
    <line x1="868" y1="134" x2="840" y2="214"/>
    <line x1="120" y1="224" x2="94" y2="300"/>
    <line x1="264" y1="230" x2="236" y2="310"/>
    <line x1="418" y1="216" x2="390" y2="296"/>
    <line x1="566" y1="232" x2="538" y2="312"/>
    <line x1="744" y1="222" x2="716" y2="302"/>
    <line x1="896" y1="236" x2="868" y2="312"/>
  </g>
  <!-- Horizon terrain -->
  <path d="M0 282 Q180 250 380 278 T760 270 T960 282 L960 360 L0 360 Z" fill="#18273A"/>
  <path d="M0 304 Q280 280 560 308 T960 294 L960 360 L0 360 Z" fill="#101B29"/>
  <linearGradient id="scrimRain" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#0B1220" stop-opacity="0"/>
    <stop offset="100%" stop-color="#0B1220" stop-opacity="0.65"/>
  </linearGradient>
  <rect x="0" y="180" width="960" height="180" fill="url(#scrimRain)"/>
</svg>`);
  }

  if (tier === "hot") {
    const veryHot = tempC > 30;
    const topColor = veryHot ? "#C2410C" : "#0369A1";
    const midColor = veryHot ? "#EA580C" : "#38BDF8";
    const botColor = veryHot ? "#FDE68A" : "#FEF3C7";
    const ridge1 = veryHot ? "#7C2D12" : "#0F4C75";
    const ridge2 = veryHot ? "#9A3412" : "#1D6F9A";
    const sunColor = veryHot ? "#FFF7ED" : "#FFFBEB";

    return toDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 360" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="skySun" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${topColor}"/>
      <stop offset="56%" stop-color="${midColor}"/>
      <stop offset="100%" stop-color="${botColor}"/>
    </linearGradient>
    <radialGradient id="sunHalo" cx="76%" cy="32%" r="48%">
      <stop offset="0%" stop-color="${sunColor}" stop-opacity="0.95"/>
      <stop offset="30%" stop-color="#FDE047" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#FDE047" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="scrimSun" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1E1B18" stop-opacity="0"/>
      <stop offset="100%" stop-color="#1E1B18" stop-opacity="0.52"/>
    </linearGradient>
  </defs>
  <rect width="960" height="360" fill="url(#skySun)"/>
  <rect width="960" height="360" fill="url(#sunHalo)"/>
  <!-- Sun disc & corona -->
  <circle cx="728" cy="116" r="42" fill="${sunColor}"/>
  <circle cx="728" cy="116" r="68" fill="none" stroke="${sunColor}" stroke-opacity="0.34" stroke-width="1.5"/>
  <circle cx="728" cy="116" r="102" fill="none" stroke="${sunColor}" stroke-opacity="0.18" stroke-width="1"/>
  <!-- High wispy cirrus -->
  <path d="M90 108 Q190 92 290 106 Q210 116 120 116 Z" fill="#FFFFFF" opacity="0.28"/>
  <path d="M260 156 Q370 142 470 154 Q390 164 290 162 Z" fill="#FFFFFF" opacity="0.22"/>
  <!-- Sunlit layered horizon dunes / ridges -->
  <path d="M0 264 Q190 220 420 258 T810 232 L960 254 L960 360 L0 360 Z" fill="${ridge2}" opacity="0.72"/>
  <path d="M0 294 Q260 248 520 286 T960 268 L960 360 L0 360 Z" fill="${ridge1}"/>
  <rect x="0" y="180" width="960" height="180" fill="url(#scrimSun)"/>
</svg>`);
  }

  // Cool / mild / cloudy tier (0 < temp <= 15)
  return toDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 360" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="skyCool" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#254E70"/>
      <stop offset="52%" stop-color="#648EAE"/>
      <stop offset="100%" stop-color="#DCE8F2"/>
    </linearGradient>
    <linearGradient id="scrimCool" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#102133" stop-opacity="0"/>
      <stop offset="100%" stop-color="#102133" stop-opacity="0.54"/>
    </linearGradient>
  </defs>
  <rect width="960" height="360" fill="url(#skyCool)"/>
  <!-- Soft morning cloud banks -->
  <g fill="#F0F6FB" opacity="0.52">
    <ellipse cx="210" cy="116" rx="130" ry="34"/>
    <ellipse cx="290" cy="106" rx="95" ry="32"/>
    <ellipse cx="670" cy="134" rx="145" ry="36"/>
    <ellipse cx="755" cy="122" rx="92" ry="28"/>
  </g>
  <!-- Breeze streamlines -->
  <g fill="none" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="1.5" stroke-linecap="round">
    <path d="M120 184 Q230 172 340 184"/>
    <path d="M460 202 Q580 190 710 204"/>
  </g>
  <!-- Rolling cool valleys -->
  <path d="M0 258 Q220 206 460 248 T960 218 L960 360 L0 360 Z" fill="#466D8C" opacity="0.65"/>
  <path d="M0 288 Q270 240 540 278 T960 258 L960 360 L0 360 Z" fill="#2A4C69"/>
  <rect x="0" y="180" width="960" height="180" fill="url(#scrimCool)"/>
</svg>`);
}
