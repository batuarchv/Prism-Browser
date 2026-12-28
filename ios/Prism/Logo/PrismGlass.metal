// The Mac's live logo (src/prism-live.js) in Metal: a glass pyramid ray traced as one soft body with rounded edges, its
// light and colours in the same picture. Keep the two in step; PrismLogo.swift sets the pose, camera and light.
#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

// The pyramid: base side 1 on z = 0, height H; K and O belong to its slanted planes.
constant float H = 0.86179;
constant float K = 0.9963343;
constant float O = 0.4324804;

struct Glass { float yaw; float dark; float light; float scale; float softness; };

static float ease(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

static float3 turned(float3 v, float a) { float c = cos(a), s = sin(a); return float3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }

// Signed distance to the soft body (w) and its normal (xyz); r is how round it is. part = how much one face owns the point.
static float4 body(float3 p, float r, thread float &part) {
    float z = 0.5 / K * p.z - O;
    float4 a = float4(z + H / K * p.x, z - H / K * p.x, z + H / K * p.y, z - H / K * p.y);
    float e = -p.z, m = max(max(max(a.x, a.y), max(a.z, a.w)), e);
    float4 w = exp((a - m) / r);
    float b = exp((e - m) / r), s = w.x + w.y + w.z + w.w + b;
    part = max(max(max(w.x, w.y), max(w.z, w.w)), b) / s;
    return float4(float3(H / K * (w.x - w.y), H / K * (w.z - w.w), 0.5 / K * (w.x + w.y + w.z + w.w) - b) / s, m + r * log(s));
}

static void cut(float n, float t, thread float &a, thread float &b) { if (n < 0.0) a = max(a, t); else b = min(b, t); }

// Where a ray enters and leaves the sharp planes: the soft body lies inside them, so Newton steps from there are safe.
static float2 planes(float3 o, float3 d, float grow) {
    float4 n = float4(H * d.x, -H * d.x, H * d.y, -H * d.y) / K + 0.5 / K * d.z;
    float4 t = (O + grow - (float4(H * o.x, -H * o.x, H * o.y, -H * o.y) / K + 0.5 / K * o.z)) / n;
    float a = -1e4, b = 1e4;
    cut(n.x, t.x, a, b); cut(n.y, t.y, a, b); cut(n.z, t.z, a, b); cut(n.w, t.w, a, b);
    float f = -(o.z + grow) / d.z;
    if (d.z > 0.0) a = max(a, f); else b = min(b, f);
    return float2(a, b);
}

// The studio: one very large soft light on the left, a quiet one on the right, a bright floor. Nothing in it has an edge.
static float3 room(float3 d, Glass g) {
    d = turned(d, g.yaw);
    float up = d.z * 0.5 + 0.5;
    float a = ease(0.05, 1.0, dot(d, normalize(float3(-0.80, -0.30, 0.45))));
    float b = ease(0.25, 1.0, dot(d, normalize(float3(0.85, -0.25, 0.20))));
    float t = ease(0.3, 1.0, dot(d, normalize(float3(0.05, 0.65, 0.75))));
    float3 day = mix(float3(0.93, 0.945, 0.965), float3(0.47, 0.535, 0.62), ease(0.30, 0.98, up)) + float3(0.44, 0.42, 0.38) * a + float3(0.16, 0.16, 0.18) * b + t * 0.06;
    float3 night = mix(float3(0.24, 0.275, 0.355), float3(0.035, 0.045, 0.075), ease(0.22, 0.92, up)) + float3(0.82, 0.90, 1.0) * a * a + float3(0.34, 0.38, 0.56) * b * b + t * float3(0.08, 0.10, 0.14);
    return mix(day, night, g.dark);
}

static float3 bend(float3 d, float3 n, float ior) {
    float c = dot(d, n), q = max(1.0 - ior * ior * (1.0 - c * c), 0.0);
    return normalize(ior * (d - n * c) + n * sqrt(q));
}

static float4 leave(float3 p, float3 d, float r, thread float3 &at) {
    float t = planes(p, d, 0.0).y, x;
    for (int i = 0; i < 4; i++) { float4 f = body(p + d * t, 0.0125, x); t -= f.w / max(dot(f.xyz, d), 0.08); }
    t = max(t, 0.0);
    at = p + d * t;
    return float4(normalize(body(at, min(r, 0.11 * (1.0 - at.z / H) + 0.014), x).xyz), t);
}

static float3 inside(float3 p, float3 d, Glass g) {
    float3 at, a2;
    float4 e = leave(p, d, 0.10, at);
    float3 n = e.xyz;
    float c = dot(d, n), sin2 = 2.16 * (1.0 - c * c);
    float3 out1 = float3(room(bend(d, n, 1.44), g).x, room(bend(d, n, 1.47), g).y, room(bend(d, n, 1.515), g).z);
    // Past the critical angle the light stays inside for one more soft pass; the change is a gradient, not a line.
    float keep = mix(0.05, 1.0, ease(0.55, 1.45, sin2));
    float3 r = reflect(d, n);
    float4 f = leave(at - n * 0.02, r, 0.2, a2);
    float3 out2 = room(normalize(mix(r, bend(r, f.xyz, 1.47), 0.55)), g);
    return mix(out1, out2, keep) * exp(-(e.w + f.w * keep) * mix(float3(0.12, 0.065, 0.035), float3(0.14, 0.07, 0.02), g.dark));
}

static float4 shade(float2 q, float3 camX, float3 camY, float3 camZ, float3 o, Glass g) {
    float px = 5.5 / g.scale, r = max(0.0125, px * 0.8 * g.softness), x = 1.0;
    float3 d = normalize(camX * q.x + camY * q.y + camZ);
    float2 s = planes(o, d, 2.0 * px);
    if (s.x > s.y) return float4(0.0);
    // Newton closes in from outside; a ray that misses jumps past its nearest point, which then lies between two tangents.
    float t = s.x;
    float4 f = float4(0.0);
    float3 lo = float3(0.0), hi = float3(0.0);
    for (int i = 0; i < 10; i++) {
        f = body(o + d * t, r, x);
        float v = dot(f.xyz, d);
        if (v < 0.0) lo = float3(t, f.w, v); else hi = float3(t, f.w, v);
        if (i == 9 || f.w < px * 0.02) break;
        if (hi.z > 0.0) {
            float m = (hi.y - lo.y + lo.z * lo.x - hi.z * hi.x) / (lo.z - hi.z);
            if (abs(m - t) < px * 0.02) break;
            t = m;
        } else t -= f.w / min(v, -1e-4);
    }
    float hit = 1.0 - ease(px * 0.15, px * 0.85, f.w);
    if (hit <= 0.0) return float4(0.0);
    float3 p = o + d * t, n = normalize(f.xyz);
    float face = max(dot(-d, n), 0.0), F = 0.04 + 0.96 * pow(max(1.0 - face, 0.0), 5.0), y = clamp(p.z / H, 0.0, 1.0);
    float3 c = inside(p - n * 0.004, refract(d, n, 0.68), g);
    float lit = dot(turned(n, g.yaw), normalize(float3(-0.62, -0.52, 0.58)));
    c *= mix(float3(0.93 + 0.13 * lit), float3(0.88 + 0.42 * lit) * mix(1.12, 0.42, ease(0.05, 0.95, y)), g.dark);
    c = mix(c, room(reflect(d, n), g), clamp(F * 1.15, 0.0, 1.0));
    // The rounded edges collect the big light, as polished bevels do.
    float rim = ease(0.10, 0.62, 1.0 - x);
    c += rim * (0.18 + 0.55 * ease(-0.35, 0.8, lit)) * mix(float3(0.62), float3(0.50, 0.58, 0.72), g.dark);
    // In bright rooms the outline needs a breath of tone, or white glass would melt into a white page.
    c *= 1.0 - (1.0 - g.dark) * 0.30 * ease(0.55, 0.0, face) * float3(1.0, 0.72, 0.45);
    return float4(clamp(c, 0.0, 1.0) * hit, hit);
}

// Colour across the spectrum, 0 (red) to 1 (violet): each colour melts into the next, so there are no bands.
static float3 hue(float t) {
    t *= 6.0;
    float3 c = mix(float3(1.0, 0.27, 0.33), float3(1.0, 0.52, 0.22), ease(0.0, 1.2, t));
    c = mix(c, float3(1.0, 0.80, 0.30), ease(1.0, 2.2, t));
    c = mix(c, float3(0.45, 0.86, 0.52), ease(2.0, 3.3, t));
    c = mix(c, float3(0.22, 0.74, 0.95), ease(3.0, 4.1, t));
    c = mix(c, float3(0.33, 0.47, 1.0), ease(4.0, 5.0, t));
    return mix(c, float3(0.62, 0.36, 0.98), ease(4.9, 6.0, t));
}

// The light, in parts of the image, gone before the image's edge. A soft white beam reaches the glass, widens and starts
// to part into colours inside it, and leaves as one smooth fan that thins out into the air.
static float4 beam(float2 p, float glassy, float4 ray, float4 fan, Glass g) {
    float2 E = ray.xy, X = ray.zw, ax = normalize(X - E), nx = float2(-ax.y, ax.x);
    float L = length(X - E), u = dot(p - E, ax), v = dot(p - E, nx), w = fan.z, w1 = w * 1.9;
    float before = ease(-0.50, -0.02, u), into = ease(-0.03, 0.05, u);
    float k = clamp(u / L, 0.0, 1.0), wi = mix(w, w1, k * k);
    // Past the exit: polar around a point behind it, so the fan starts exactly as wide as the beam inside.
    float2 dir = float2(cos(fan.x), sin(fan.x));
    float back = w1 / tan(fan.y);
    float2 q = p - (X - dir * back);
    float r = length(q), an = atan2(dir.x * q.y - dir.y * q.x, dot(q, dir)), go = ease(-0.05, 0.05, dot(p - X, dir));
    float s = mix(v / wi, an / fan.y, go), far = max(r - back, 0.0);
    float side = exp(-s * s * mix(1.35, 0.95, go)), split = mix(0.62 * ease(0.15, 1.0, k), 1.0, go), fall = mix(1.0, exp(-far * far * mix(4.6, 3.6, g.dark)), go);
    float3 white = mix(float3(0.80, 0.88, 0.98), float3(1.0), g.dark);
    float3 col = mix(mix(white, float3(1.0), glassy), hue(clamp(s * 0.44 + 0.5, 0.0, 1.0)), split);
    float a = side * fall * mix(before * mix(0.78, 0.80, into), 1.0, go);
    a *= mix(1.0, mix(0.55, 0.72, g.dark), glassy);
    a *= ease(0.0, 0.20, fan.w - p.x) * ease(0.0, 0.16, p.x - fan.w + 1.0);
    return float4(col, 1.0) * clamp(a * mix(1.0, 1.3, g.dark * go), 0.0, 1.0) * g.light;
}

/// pixels: screen pixels in a point. view: scale, centre x and y (pixels), size of the image box (pixels).
/// look: yaw, dark, light, softness. ray: where the light enters and leaves (parts of the box); fan: way, spread, width, right edge.
[[ stitchable ]] half4 prismGlass(float2 position, half4 color, float pixels, float4 view, float3 camX, float3 camY, float3 camZ, float3 eye, float4 look, float4 ray, float4 fan) {
    Glass g = { look.x, look.y, look.z, view.x, look.w };
    float2 at = position * pixels, middle = float2(view.y, view.z);
    float4 s = shade((at + float2(-0.125, -0.375) - middle) / view.x, camX, camY, camZ, eye, g);
    s += shade((at + float2(0.375, -0.125) - middle) / view.x, camX, camY, camZ, eye, g);
    s += shade((at + float2(-0.375, 0.125) - middle) / view.x, camX, camY, camZ, eye, g);
    s += shade((at + float2(0.125, 0.375) - middle) / view.x, camX, camY, camZ, eye, g);
    s *= 0.25;
    if (g.light > 0.003) {
        float2 p = (at - middle) / view.w;
        float4 b = beam(p, s.w, ray, fan, g);
        float3 own = s.xyz / max(s.w, 0.004);
        // Light adds to the glass; outside it is laid over the page.
        float3 lit = 1.0 - (1.0 - own) * (1.0 - b.xyz * mix(0.85, 0.92, g.dark));
        lit = mix(lit, mix(own, b.xyz / max(b.w, 0.001), b.w * 0.42), 1.0 - g.dark);
        // A little of the spectrum glows in the glass around the way out.
        float near = length(p - ray.zw) / 0.13;
        lit += exp(-near * near) * g.light * mix(float3(0.05, 0.03, 0.02), float3(0.20, 0.15, 0.17), g.dark);
        s = float4(min(lit, 1.0) * s.w, s.w) + b * (1.0 - s.w);
    }
    float n = fract(sin(dot(at, float2(12.9898, 78.233))) * 43758.5453) - 0.5;
    return half4(half3(clamp(s.xyz + n * s.w / 255.0, 0.0, s.w)), half(s.w));
}
