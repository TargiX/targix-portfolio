export const MAX_SHEETS = 12;

/**
 * Light is a small softbox at uLight. Every surface traces one ray to it and
 * multiplies in the colour of each sheet the ray crosses, so shadows are tinted
 * by the acrylic, soften with distance, and slide as the light moves.
 * All sheets are parallel, which makes the crossing test a rounded-box lookup.
 */
export const LIGHT = /* glsl */ `
#define SHEETS ${MAX_SHEETS}
uniform vec3 uLight;
uniform vec4 uRect[SHEETS];   // centre xy, half size
uniform vec4 uGel[SHEETS];    // tint rgb, opacity
uniform vec2 uPlane[SHEETS];  // z, corner radius

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec3 lightThrough(vec3 p) {
  vec3 light = vec3(1.0);
  for (int i = 0; i < SHEETS; i++) {
    float gap = uPlane[i].x - p.z;
    if (uGel[i].a < 0.01 || gap < 0.07) continue;
    vec2 hit = mix(p.xy, uLight.xy, gap / (uLight.z - p.z));
    float soft = 0.03 + gap * 0.085;
    float d = sdBox(hit - uRect[i].xy, uRect[i].zw, uPlane[i].y);
    float cover = 1.0 - smoothstep(-soft, soft, d);
    light *= mix(vec3(1.0), uGel[i].rgb, cover * uGel[i].a);
    // light gathered by the polished edge lands as a thin bright line
    float rim = d / (soft * 0.55) + 0.8;
    light += uGel[i].rgb * exp(-rim * rim) * 0.16 * (1.0 - uGel[i].a * 0.55) / (1.0 + gap * 0.35);
  }
  return light;
}
`;

/** Colour carried to the wall by a sun so low that the sheets' casts come apart. */
export const FAN = /* glsl */ `
uniform float uFanMid; // the sheet this far off the wall throws its colour straight back
vec3 fan(vec3 p, out float covered) {
  vec3 through = vec3(1.0);
  covered = 0.0;
  vec2 slope = vec2(3.5 + uLight.x * 0.03, 1.0 + uLight.y * 0.03);
  for (int i = 0; i < SHEETS; i++) {
    float gap = uPlane[i].x - p.z;
    if (uGel[i].a < 0.01 || gap < 0.07) continue;
    vec2 q = p.xy + slope * (gap - uFanMid) - uRect[i].xy;
    q.y -= q.x * 0.22; // the sun stands to one side, so the panes lean
    q.x -= q.y * 0.3;
    q.y += 9.0; // and it is low, so they run far down the wall
    float soft = 0.05 + gap * 0.022;
    float d = sdBox(q, uRect[i].zw * vec2(1.15, 1.9) + vec2(0.0, 9.0), 0.9);
    float cover = (1.0 - smoothstep(-soft, soft, d)) * min(1.0, uGel[i].a * 1.6);
    vec3 gel = uGel[i].rgb / max(max(uGel[i].r, uGel[i].g), max(uGel[i].b, 0.05));
    through *= mix(vec3(1.0), mix(vec3(1.0), gel, 0.6), cover);
    covered = max(covered, cover);
  }
  return through;
}
`;

export const SHEET_VERT = /* glsl */ `
uniform vec3 uOffset;
uniform float uSize;
varying vec3 vRaw;
varying vec3 vP;
varying vec3 vN;
varying vec3 vViewN;
void main() {
  vRaw = position;
  vP = position * uSize + uOffset;
  vN = normal;
  vViewN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SHEET_FRAG = /* glsl */ `
precision highp float;
varying vec3 vRaw;
varying vec3 vP;
varying vec3 vN;
varying vec3 vViewN;
uniform sampler2D uBack;
uniform sampler2D uPrint;
uniform vec2 uRes;
uniform vec3 uCam;
uniform vec3 uTint;
uniform float uDensity;
uniform float uBody;
uniform float uFrost;
uniform float uAlpha;
uniform float uTime;
uniform float uFoil;
uniform float uLamp;
uniform float uInk; // how solid the print is
uniform float uEdge; // light carried out through the edges, for the evening
uniform vec4 uFoilRect;
uniform vec4 uPrintRect; // this piece on the card print, uv min + size
uniform vec2 uHalf;
${LIGHT}

vec3 film(float t) {
  return 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 1.0, 1.0) * t + vec3(0.02, 0.36, 0.62)));
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vP);
  float front = smoothstep(0.9, 0.99, N.z);
  float side = 1.0 - front;
  float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);

  // what is behind, bent by the sheet
  vec2 suv = gl_FragCoord.xy / uRes;
  vec2 bend = vViewN.xy * mix(0.018, 0.11, side);
  float lod = uFrost + side * 1.5;
  vec3 back;
  back.r = textureLod(uBack, clamp(suv - bend * 0.92, 0.002, 0.998), lod).r;
  back.g = textureLod(uBack, clamp(suv - bend, 0.002, 0.998), lod).g;
  back.b = textureLod(uBack, clamp(suv - bend * 1.08, 0.002, 0.998), lod).b;

  vec3 lit = lightThrough(vP);
  float pool = 0.72 + 0.4 * exp(-dot(vP.xy - uLight.xy, vP.xy - uLight.xy) / 70.0);

  vec3 col = back * mix(vec3(1.0), uTint, uDensity * (1.0 + side * 0.9));
  col = mix(col, uTint * (0.4 + 0.62 * lit) * pool, uBody);
  // acrylic carries light to its edges
  col += uTint * uTint * side * 0.42 * (0.35 + 0.65 * lit) * (1.0 - uBody * 0.75);

  col += (uTint * 0.85 + 0.15) * side * uEdge;

  // the sheet being read is lit from behind, like film on a light table
  float lampFall = 1.0 - 0.22 * length((vRaw.xy + vec2(0.6, -0.4)) / (uHalf * 1.5));
  col = mix(col, mix(uTint, vec3(1.0), 0.3) * lampFall * 1.06, uLamp * front * 0.8);

  if (uFoil > 0.001) {
    vec2 q = vP.xy - uOffsetXY();
    float d = sdBox(q - uFoilRect.xy, uFoilRect.zw, 0.12);
    float in01 = 1.0 - smoothstep(-0.01, 0.01, d);
    vec2 g = q * vec2(0.16, 0.11);
    float flow = g.x + g.y + 0.24 * sin(q.y * 0.9 + uTime * 0.7) + 0.16 * sin(q.x * 1.3 - uTime * 0.5)
      + V.x * 0.9 + V.y * 0.6 + uTime * 0.05;
    vec3 foil = mix(vec3(0.93, 0.97, 0.98), film(flow), 0.42);
    foil = mix(foil, vec3(1.0), 0.45 * pow(0.5 + 0.5 * sin(flow * 9.0 + q.y), 6.0));
    col = mix(col, foil * mix((0.55 + 0.45 * lit) * pool, vec3(1.0), uLamp * 0.7), uFoil * in01 * front * 0.78);
  }

  vec2 uv = uPrintRect.xy + ((vRaw.xy + uHalf) / (2.0 * uHalf)) * uPrintRect.zw;
  vec4 ink = texture2D(uPrint, uv) * front * uInk;
  col = col * (1.0 - ink.a) + ink.rgb * mix(vec3(0.5) + 0.5 * lit, vec3(1.0), 0.15) * (0.9 + 0.1 * pool);

  // the softbox mirrored in the polished face
  vec3 R = reflect(-V, N);
  if (R.z > 0.02) {
    vec2 at = vP.xy + R.xy / R.z * (uLight.z + 5.0 - vP.z);
    float window = 1.0 - smoothstep(-0.5, 0.9, sdBox(at - uLight.xy - vec2(0.0, 7.0), vec2(3.4, 5.2), 0.5));
    float bars = smoothstep(0.02, 0.09, abs(at.x - uLight.x));
    col += vec3(1.0, 0.97, 0.92) * window * mix(0.35, 1.0, bars) * (0.075 + fres * 1.2);
  }
  col += vec3(0.86, 0.94, 1.0) * fres * 0.35;
  col += side * smoothstep(0.35, 0.8, N.y + N.x * 0.3) * 0.32 * lit;

  gl_FragColor = vec4(col, uAlpha);
}
`.replace("uOffsetXY()", "uOffset.xy").replace("uniform vec2 uHalf;", "uniform vec2 uHalf;\nuniform vec3 uOffset;");

export const DAYLIGHT = {
  low: [0.859, 0.898, 0.965],
  high: [0.969, 0.965, 0.98],
  glow: [1, 0.957, 0.886],
} as const;

export const WALL_VERT = /* glsl */ `
uniform float uWallZ;
varying vec3 vP;
void main() {
  vP = position + vec3(0.0, 0.0, uWallZ);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const WALL_FRAG = /* glsl */ `
precision highp float;
varying vec3 vP;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uGlow;
uniform float uFan;   // low sun through the stack: every sheet throws its own colour
uniform float uNight; // the same colours as lamplight on a dark wall
uniform float uClear; // share of the screen, from the bottom, kept plain for words
${LIGHT}
${FAN}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 suv = gl_FragCoord.xy / uRes;
  vec3 col = mix(uLow, uHigh, smoothstep(-0.1, 1.05, suv.y));
  vec2 away = vP.xy - uLight.xy * 1.15;
  float glow = exp(-dot(away, away) / 90.0);
  col = mix(col, uGlow, glow * 0.5);
  vec3 lit = lightThrough(vP);
  // a closed stack would multiply down to black; daylight fills the room
  col *= mix(vec3(1.0), max(lit, vec3(0.2, 0.25, 0.3)), mix(0.52, 0.1, uFan));
  if (uFan > 0.001) {
    float covered;
    vec3 through = fan(vP, covered);
    float top = max(through.r, max(through.g, through.b));
    vec3 day = col * through / mix(1.0, max(top, 0.4), 0.85);
    vec3 night = col + (through / max(top, 0.4)) * (through / max(top, 0.4)) * covered * 0.3;
    float shown = uFan * smoothstep(uClear - 0.12, uClear + 0.14, suv.y + step(uClear, 0.0));
    col = mix(col, mix(day, night, uNight), shown);
  }
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}
`;
