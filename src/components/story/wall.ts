import { FAN, LIGHT } from "@/components/lab/exploded/shaders";

/** The painted wall of a room, with the name of what stands in it as raised letters. */
export const STORY_WALL_FRAG = /* glsl */ `
precision highp float;
varying vec3 vP;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uGlow;
uniform float uFan;
uniform float uNight;
uniform float uClear;
uniform float uStars;
uniform sampler2D uNameA;
uniform sampler2D uNameB;
uniform vec4 uBoxA; // left, bottom, width, height in pixels
uniform vec4 uBoxB;
uniform vec4 uPaintA; // colour, opacity
uniform vec4 uPaintB;
${LIGHT}
${FAN}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

float letter(sampler2D name, vec4 box, vec2 px, float lod) {
  vec2 uv = (px - box.xy) / box.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return textureLod(name, uv, lod).a;
}

vec3 paint(vec3 col, sampler2D name, vec4 box, vec4 paintColor) {
  if (paintColor.a < 0.004) return col;
  vec2 px = gl_FragCoord.xy;
  vec2 uv = (px - box.xy) / box.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return col;
  // texels per pixel: keeps the edge one pixel wide at any size
  float texels = float(textureSize(name, 0).x) / box.z;
  float a = textureLod(name, uv, max(0.0, log2(texels))).a;
  float w = clamp(texels * 0.5, 0.16, 0.5);
  a = smoothstep(0.5 - w, 0.5 + w, a);
  // the letters stand a little off the wall, so the light moves their shadow
  vec2 throwBy = vec2(-uLight.x * 0.5 - 1.0, -uLight.y * 0.5 - 4.0) * box.z * 0.0011;
  float shade = letter(name, box, px - throwBy, 3.0) * 0.55 + letter(name, box, px - throwBy * 2.2, 4.6) * 0.45;
  col *= 1.0 - shade * (1.0 - a) * 0.36 * paintColor.a;
  float lip = letter(name, box, px - vec2(1.6, -1.6) * uRes.y / 900.0, 0.0) - letter(name, box, px + vec2(1.6, -1.6) * uRes.y / 900.0, 0.0);
  vec3 face = paintColor.rgb * (0.965 + 0.07 * uv.y) - lip * 0.1;
  return mix(col, face, a * paintColor.a);
}

float stars(vec2 px) {
  float s = uRes.y / 900.0;
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    float cell = (i == 0 ? 64.0 : 113.0) * s;
    vec2 id = floor(px / cell);
    vec2 at = fract(px / cell) - 0.5;
    float r = hash(id + float(i) * 17.0);
    vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
    vec2 d = abs(at - off * 0.7) * cell / s;
    float size = i == 0 ? 1.1 : 2.0;
    // little pixel crosses, as in the app's icon
    float cross = max(step(d.x, size) * step(d.y, size * 3.0), step(d.y, size) * step(d.x, size * 3.0));
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + r) + r * 40.0);
    sum += cross * step(0.62, r) * twinkle * (i == 0 ? 0.35 : 0.8);
  }
  vec2 at = px / uRes;
  // none behind the words
  return sum * (1.0 - smoothstep(0.42, 0.34, at.x) * smoothstep(0.36, 0.28, at.y));
}

void main() {
  vec2 suv = gl_FragCoord.xy / uRes;
  vec3 col = mix(uLow, uHigh, smoothstep(-0.1, 1.05, suv.y));
  vec2 away = vP.xy - uLight.xy * 1.15;
  float glow = exp(-dot(away, away) / 90.0);
  col = mix(col, uGlow, glow * 0.5);
  if (uStars > 0.01) col += vec3(0.85, 0.8, 1.0) * stars(gl_FragCoord.xy) * uStars;
  col = paint(col, uNameA, uBoxA, uPaintA);
  col = paint(col, uNameB, uBoxB, uPaintB);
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
