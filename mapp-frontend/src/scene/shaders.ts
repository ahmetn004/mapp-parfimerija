// GLSL for the 3D perfume scene. Written for WebGL 1 (GLSL ES 1.00), which every phone supports.
// The glass is not transparent geometry: each pixel follows its own light ray through the bottle
// (refraction in, the liquid's absorption, refraction out), so nothing has to be sorted or blended.

/** Shared by every object: placement, a camera without tilt, and the mirrored copy in the floor. */
const place = `
precision highp float;
uniform vec4 uProj;   // x scale, y scale, y shift, camera distance
uniform vec2 uCam;    // camera x and height
uniform vec3 uPos;    // position of the object
uniform vec2 uYaw;    // cos and sin of its turn
uniform float uMirror; // 1, or -1 for the reflection
vec3 turn(vec3 v) { return vec3(uYaw.x*v.x + uYaw.y*v.z, v.y, uYaw.x*v.z - uYaw.y*v.x); }
vec4 project(vec3 w) {
  w.y *= uMirror;
  float d = uProj.w - w.z;
  return vec4(uProj.x*(w.x - uCam.x), uProj.y*(w.y - uCam.y) + uProj.z*d, 1.352941*d - 14.117647, d);
}
`;

/** Studio lighting seen in a direction: two softboxes, two rim lights and a warm wall behind. */
const studio = `
precision highp float;
uniform float uLight;
uniform vec2 uYaw;
vec3 turn(vec3 v) { return vec3(uYaw.x*v.x + uYaw.y*v.z, v.y, uYaw.x*v.z - uYaw.y*v.x); }
float box(vec2 h, vec2 dir, float w, float soft) { return smoothstep(w - soft, w + soft, dot(h, dir)); }
vec3 studio(vec3 d) {
  vec2 h = normalize(d.xz + vec2(1e-4));
  float mid = smoothstep(-0.42, -0.1, d.y) * (1.0 - smoothstep(0.6, 0.95, d.y));
  vec3 col = vec3(0.012, 0.010, 0.009) + vec3(0.05, 0.036, 0.026)*smoothstep(-0.3, 0.7, d.y);
  col += vec3(1.0, 0.95, 0.88)*2.3*box(h, vec2(-0.92, 0.39), 0.950, 0.022)*mid;
  col += vec3(1.0, 0.86, 0.68)*1.5*box(h, vec2(0.96, 0.28), 0.972, 0.014)*mid;
  col += vec3(1.0, 0.90, 0.78)*2.4*box(h, vec2(-0.78, -0.62), 0.982, 0.010)*mid;
  col += vec3(1.0, 0.82, 0.60)*2.6*box(h, vec2(0.82, -0.57), 0.978, 0.012)*mid;
  col += vec3(0.40, 0.27, 0.18)*0.24*smoothstep(0.55, 1.0, -d.z)*smoothstep(-0.5, 0.25, d.y);
  col += vec3(1.0, 0.93, 0.84)*0.9*smoothstep(0.72, 0.96, d.y);
  return col*uLight;
}
vec3 show(vec3 x) {
  x = (x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14);
  return pow(clamp(x, 0.0, 1.0), vec3(0.4545));
}
`;

export const objectVertex = `
attribute vec3 aPos;
attribute vec3 aNormal;
varying vec3 vPos;
varying vec3 vNormal;
${place}
void main() {
  vPos = aPos;
  vNormal = aNormal;
  gl_Position = project(turn(aPos) + uPos);
}`;

export const glassFragment = `
${studio}
varying vec3 vPos;
varying vec3 vNormal;
uniform vec3 uEye;    // the camera in the object's own space
uniform vec4 uShape;  // outer radius, inner radius, bottom of the cavity, liquid level
uniform vec2 uBody;   // height, tint of the liquid
uniform vec4 uLabel;  // angle of the middle, half angle, bottom, top (half angle 0: no label)
uniform float uSmall; // 1: the 5 ml label
uniform sampler2D uText;

const vec3 AMBER = vec3(0.34, 1.25, 4.4);

// Where a ray crosses an upright cylinder; x > y when it misses.
vec2 cylinder(vec3 o, vec3 d, float r) {
  float a = max(dot(d.xz, d.xz), 1e-5);
  float b = dot(o.xz, d.xz);
  float k = b*b - a*(dot(o.xz, o.xz) - r*r);
  if (k < 0.0) return vec2(1.0, -1.0);
  k = sqrt(k);
  return vec2(-b - k, -b + k)/a;
}
// The printed label: rgb and coverage at a point of the outer surface.
vec4 label(vec3 p) {
  if (uLabel.y < 0.01) return vec4(0.0);
  float a = atan(p.x, p.z) - uLabel.x;
  a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
  float u = (p.y - uLabel.z)/(uLabel.w - uLabel.z);
  float v = a/uLabel.y*0.5 + 0.5;
  if (u < 0.0 || u > 1.0 || v < 0.0 || v > 1.0) return vec4(0.0);
  vec2 uv = uSmall > 0.5 ? vec2(0.505 + u*0.49, 0.003 + v*0.336) : vec2(0.004 + u*0.992, 0.505 + v*0.49);
  // The bias keeps the small print sharp.
  float ink = texture2D(uText, uv, -0.9).r;
  return vec4(mix(vec3(0.008), vec3(0.98, 0.96, 0.92), ink*ink), 1.0);
}

void main() {
  vec3 view = normalize(vPos - uEye);
  vec3 flat_ = normalize(vNormal);
  float wall = 1.0 - smoothstep(0.25, 0.6, abs(flat_.y));
  vec3 n = flat_;
  if (dot(n, view) > -0.02) n = normalize(n - view*(dot(n, view) + 0.02));
  float facing = clamp(-dot(n, view), 0.0, 1.0);
  float fresnel = 0.04 + 0.96*pow(1.0 - facing, 5.0);
  vec3 mirrored = studio(turn(reflect(view, n)));

  vec4 paper = label(vPos);
  if (paper.a > 0.5 && wall > 0.5) {
    vec3 w = turn(flat_);
    float lit = 0.16 + 0.95*max(dot(w, normalize(vec3(-0.62, 0.35, 0.70))), 0.0) + 0.30*max(dot(w, normalize(vec3(0.9, 0.2, 0.35))), 0.0);
    gl_FragColor = vec4(show(paper.rgb*lit*uLight*0.9 + mirrored*fresnel*0.35), 1.0);
    return;
  }

  vec3 ray = refract(view, n, 0.667);
  vec2 outer = cylinder(vPos, ray, uShape.x);
  float far = max(outer.y, 0.001);
  // Leaving through the base or the top instead of the wall.
  float cap = ray.y < 0.0 ? -vPos.y/min(ray.y, -1e-4) : (uBody.x - vPos.y)/max(ray.y, 1e-4);
  bool side = far < cap;
  far = min(far, max(cap, 0.001));
  vec3 leave = vPos + ray*far;

  // The way through the liquid.
  vec2 inner = cylinder(vPos, ray, uShape.y);
  float wet = 0.0;
  float rim = 0.0;
  float bright = 0.0;
  if (inner.y > inner.x && uShape.w > uShape.z) {
    float near = max(inner.x, 0.0);
    float a = near, b = min(inner.y, far);
    float round_ = uShape.z;
    float ya = (round_ - vPos.y)/(abs(ray.y) < 1e-4 ? 1e-4 : ray.y);
    float yb = (uShape.w - vPos.y)/(abs(ray.y) < 1e-4 ? 1e-4 : ray.y);
    a = max(a, min(ya, yb));
    b = min(b, max(ya, yb));
    wet = max(b - a, 0.0);
    float y0 = vPos.y + ray.y*near;
    float y1 = vPos.y + ray.y*inner.y;
    float size = uShape.x*0.022;
    rim = exp(-pow((y0 - uShape.w)/size, 2.0)) + 0.6*exp(-pow((y1 - uShape.w)/size, 2.0));
    bright = exp(-pow((y0 - uShape.z)/(size*1.6), 2.0));
  }

  vec3 out_ = side ? vec3(normalize(leave.xz), 0.0).xzy : vec3(0.0, sign(ray.y), 0.0);
  vec3 exit = refract(ray, -out_, 1.5);
  if (dot(exit, exit) < 0.01) exit = reflect(ray, -out_);
  vec3 back = studio(turn(exit));
  if (side && label(leave).a > 0.5) back = vec3(0.30, 0.27, 0.23)*uLight;

  float depth = wet/uShape.x;
  vec3 through = exp(-AMBER*depth*uBody.y);
  // Light scattered inside the liquid keeps it glowing where the ray leaves into the dark.
  float height = clamp((vPos.y - uShape.z)/max(uShape.w - uShape.z, 0.05), 0.0, 1.0);
  vec3 glow = vec3(0.95, 0.30, 0.035)*(1.0 - exp(-depth*1.5))*(0.05 + 0.20*height)*uLight;
  vec3 col = back*through + glow;
  col += (vec3(1.0, 0.72, 0.38)*rim*0.35 + vec3(1.0, 0.80, 0.55)*bright*0.22)*uLight*smoothstep(0.0, 0.3, facing);
  col = mix(col, mirrored, fresnel);
  gl_FragColor = vec4(show(col), 1.0);
}`;

/**
 * The perfume bottle is the product photo itself, projected onto the 3D shape by the camera that
 * took it. A turn moves the middle of the picture around the glass while the outline stays, the
 * way the bright edges of thick crystal stay in place when a real bottle is turned.
 */
export const photoFragment = `
precision highp float;
varying vec3 vPos;
varying vec3 vNormal;
uniform sampler2D uPhoto; // left half: the photo; right half: the cap without the pump inside
uniform float uLight;
uniform float uTwist;     // turn of the bottle, up to about 0.8 radians
uniform float uPart;      // 0 body, 1 cap, 2 pump
uniform vec2 uRise;       // height of the part's origin when closed, and how far it is lifted
uniform float uGlint;     // where the moving light is, as an angle
// Pixel of the photo (864 x 1152) that shows a point of the closed bottle.
vec2 pixel(vec3 p) {
  float d = 14.0 - p.z;
  return vec2(432.0 + 3400.0*p.x/d, 535.0 - 3400.0*(p.y - 1.5)/d);
}
vec3 photo(vec2 px, float half_) {
  vec2 uv = vec2((px.x - 176.0)/1024.0, (px.y - 286.0)/656.0);
  return texture2D(uPhoto, vec2(clamp(uv.x, 0.003, 0.497) + half_, clamp(uv.y, 0.003, 0.997))).rgb;
}
void main() {
  vec3 p = vec3(vPos.x, vPos.y + uRise.x, vPos.z);
  float angle = atan(p.x, max(p.z, 0.0));
  float middle = cos(angle);
  float a = angle - uTwist*middle*middle;
  vec2 px = pixel(vec3(length(p.xz)*sin(a), p.y, length(p.xz)*cos(a)));
  vec3 col;
  if (uPart < 0.5) {
    col = photo(px, 0.0);
  } else if (uPart < 1.5) {
    // The pump stands in the axis: it neither turns nor rises with the cap around it.
    vec2 still = pixel(vec3(p.x, p.y + uRise.y, p.z));
    float pump = smoothstep(370.0, 384.0, still.x)*(1.0 - smoothstep(480.0, 494.0, still.x));
    pump *= smoothstep(318.0, 336.0, still.y)*(1.0 - smoothstep(528.0, 532.0, still.y));
    col = mix(photo(px, 0.5), photo(still, 0.0), pump);
  } else {
    col = photo(pixel(p), 0.0);
  }
  float glint = (angle - uGlint)/0.20;
  col *= 1.0 + 0.38*exp(-glint*glint);
  gl_FragColor = vec4(col*(0.07 + 0.93*uLight), 1.0);
}`;

export const solidFragment = `
${studio}
varying vec3 vPos;
varying vec3 vNormal;
uniform vec3 uEye;
uniform float uKind;  // 0 black lacquer, 1 steel, 2 poured perfume
void main() {
  vec3 view = normalize(vPos - uEye);
  vec3 n = normalize(vNormal);
  vec3 base = vec3(0.004);
  float shine = 0.05;
  if (uKind > 0.5 && uKind < 1.5) { base = vec3(0.03); shine = 0.7; }
  float facing = clamp(-dot(n, view), 0.0, 1.0);
  // Thin perfume: light gathers in the middle and the edges stay deep amber.
  if (uKind > 1.5) { base = mix(vec3(0.30, 0.07, 0.006), vec3(1.25, 0.56, 0.12), facing*facing); shine = 0.10; }
  vec3 col = base*uLight*(0.35 + 0.65*max(dot(turn(n), normalize(vec3(-0.45, 0.40, 0.80))), 0.0));
  float f = shine + (1.0 - shine)*pow(1.0 - facing, 5.0);
  col += studio(turn(reflect(view, n)))*f;
  gl_FragColor = vec4(show(col), 1.0);
}`;

/** The perfume flowing from the bottle into a vial: a tube bent along a Bezier curve. */
export const streamVertex = `
attribute vec3 aPos;    // position along the curve 0-1, angle around it
attribute vec3 aNormal;
varying vec3 vPos;
varying vec3 vNormal;
uniform vec3 uCurve[4];
uniform vec3 uFlow;     // tail, head, time
${place}
vec3 bend(float t) {
  float s = 1.0 - t;
  return uCurve[0]*s*s*s + uCurve[1]*3.0*s*s*t + uCurve[2]*3.0*s*t*t + uCurve[3]*t*t*t;
}
void main() {
  float t = mix(uFlow.x, uFlow.y, aPos.x);
  vec3 c = bend(t);
  vec3 dir = normalize(bend(t + 0.01) - bend(t - 0.01));
  vec3 a = normalize(cross(dir, vec3(0.0, 0.0, 1.0)));
  vec3 b = cross(dir, a);
  vec3 n = a*cos(aPos.y) + b*sin(aPos.y);
  float ends = sqrt(max(1.0 - pow(abs(aPos.x*2.0 - 1.0), 8.0), 0.0));
  float r = 0.028*ends*(1.0 + 0.22*sin(t*26.0 - uFlow.z*11.0));
  vPos = c + n*r;
  vNormal = n;
  gl_Position = project(vPos);
}`;

/** Warm smoke behind the bottles. The noise runs per grid point, so a full screen costs nothing. */
export const smokeVertex = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNormal;
varying vec4 vShade;
uniform vec4 uSmoke;  // time, horizon (clip y), width/height, center of the glow (clip x)
float hash(vec2 p) { p = fract(p*vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float smoke(vec2 p) { return noise(p)*0.66 + noise(p*2.1 + 7.3)*0.34; }
void main() {
  vec2 p = vec2(aPos.x*uSmoke.z, aPos.y)*1.7 + 20.0;
  float t = uSmoke.x*0.05;
  float bent = smoke(p + vec2(t, -t*1.6));
  float s = smoke(p*vec2(1.4, 0.8) + bent*1.3 + vec2(-t, -t*2.0));
  vec2 g = vec2((aPos.x - uSmoke.w)*uSmoke.z*1.15, (aPos.y - uSmoke.y - 0.34)*0.95);
  float glow = exp(-dot(g, g)*3.1);
  float above = smoothstep(-0.25, 0.12, aPos.y - uSmoke.y);
  vShade = vec4(vec3(0.200, 0.088, 0.040)*glow*(0.35 + 1.25*smoothstep(0.32, 0.72, s))*above, 1.0);
  gl_Position = vec4(aPos.xy, 0.0, 1.0);
}`;
export const smokeFragment = `
${studio}
varying vec4 vShade;
void main() {
  // The dither hides color bands in the dark gradient.
  float d = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.547) - 0.5;
  vec3 col = show(vShade.rgb*(0.25 + 0.75*uLight));
  gl_FragColor = vec4(max(col, vec3(0.039, 0.035, 0.031)) + d*0.008, 1.0);
}`;

/** Polished dark marble; its alpha lets the mirrored objects drawn below show through. */
export const floorFragment = `
${studio}
varying vec3 vPos;
varying vec3 vNormal;
uniform vec3 uSpots[3]; // x, z and radius of what stands on the floor
float hash(vec2 p) { p = fract(p*vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vPos.xz + 30.0;
  // Long diagonal veins, bent a little and broken up.
  float line = dot(p, vec2(0.62, 1.05)) + noise(p*0.8)*2.6 + noise(p*2.9)*0.35;
  float vein = smoothstep(0.030, 0.0, abs(fract(line*0.42) - 0.5))*smoothstep(0.35, 0.8, noise(p*1.3 + 4.0));
  vec3 col = vec3(0.0065, 0.0055, 0.0050) + vec3(0.055, 0.046, 0.040)*vein;
  float shadow = 1.0;
  for (int i = 0; i < 3; i++) {
    float d = length(vPos.xz - uSpots[i].xy)/uSpots[i].z;
    shadow *= 1.0 - 0.85*exp(-pow(max(d - 0.75, 0.0)*3.2, 2.0));
    // Light that went through the perfume falls in front of the glass.
    vec2 q = (vPos.xz - uSpots[i].xy - vec2(0.12, 0.95)*uSpots[i].z)/uSpots[i].z;
    col += vec3(0.115, 0.036, 0.006)*exp(-dot(q*vec2(1.1, 0.9), q*vec2(1.1, 0.9))*1.4);
  }
  col *= mix(0.35, 1.0, shadow);
  float back = smoothstep(-7.0, -1.2, vPos.z);
  float alpha = mix(0.0, 0.80, back);
  alpha = mix(alpha, 0.97, smoothstep(1.2, 5.2, vPos.z));
  gl_FragColor = vec4(show(col*uLight*1.4), alpha);
}`;
