// The flying flag, spinning ball, brass lettering and circular cup of the island.
#pragma once
#include "lettering.hpp"
#include "lagoon.hpp"
void cylinder(Hit &hit, V eye, V dir, V centre, float rad, float h, int material, int top) {
  V base = eye - centre;
  float y = base.y - h;
  float t = -y / dir.y;
  V p = base + t * dir;
  if (sq(p.x) + sq(p.z) < sq(rad))
    hit.set(t, {0, 1, 0}, top, rad - sqrtf(sq(p.x) + sq(p.z)), 0);
  float q = sq(dir.x) + sq(dir.z), s = base.x * dir.x + base.z * dir.z;
  float k = s * s - q * (sq(base.x) + sq(base.z) - rad * rad);
  if (k <= 0)
    return;
  t = (-s - sqrtf(k)) / q;
  p = base + t * dir;
  if (p.y < 0 || p.y > h)
    return;
  hit.set(t, V(p.x, 0, p.z) / rad, material, p.y / h, atan2f(p.x, p.z));
}
struct Monument {
  Lettering top, lower;
  Lagoon lagoon;
  Camera cam;
  V ball = V(0, 4.954f, -.144f);
  float time = 0;
  static constexpr float rad = .735f;
  void init(string hdr) {
    lagoon.init(hdr);
    top.make("NEXTGEN", 2.877f, 1.3f, .03f, .508f, .045f, White);
    lower.make("PUTT", .76f, 2.095f, .27f, .81f, .088f, Copper);
  }
  void set(float t, float aspect) {
    time = t;
    lagoon.set(time);
    float travel = smooth(-.44f, 4.76f, t);
    float steady = smooth(3.8f, 10.5f, t);
    float near = 1 - travel;
    float orbit = -1.24f * near + steady * .07f;
    float dist = 1.985f + travel * 11.85f + steady * .62f;
    float portrait = clip((1.45f - aspect) * 1.45f);
    dist -= portrait * 2.08f * travel;
    V pos = V(dist * sinf(orbit), 4.87f - 2.67f * travel + .35f * steady, dist * cosf(orbit));
    V look =
        V(-.12f * near, ball.y - .02f - (2.62f + .48f * portrait) * travel + .072f * steady, -.04f);
    cam.look(pos, look, 65.f - 4.f * travel - 2.3f * steady, .088f * near);
  }
  void flag(V origin, V d, Hit &hit) const {
    const V root = V(3.98f, .7f, -.21f);
    const float h = 3.36f;
    const V pole = V(.255f, 1, 0);
    V local = origin - root;
    V sh = V(local.x - .255f * local.y, local.y, local.z);
    V beam = V(d.x - .255f * d.y, d.y, d.z);
    cylinder(hit, sh, beam, {}, .048f, h, Pin, Pin);
    V tip = root + h * pole;
    float s = sphere(origin, d, tip, .074f);
    if (s > 0)
      hit.set(s, unit(origin + d * s - tip), Brass);
    V eye = origin - tip;
    float lo = .0001f, hi = hit.t;
    if (!bounds(eye, d, V(-.246f, -1.15f, -.22f), V(1.63f, .12f, .22f), lo, hi))
      return;
    // Intersect the actual waving cloth, including at a grazing camera angle.
    float depth = lo;
    for (int k = 0; k < 44; k++) {
      V p = eye + depth * d;
      float u = p.x - .255f * p.y;
      float z = .111f * sinf(5.f * u - 4 * time + .49f * p.y) * clip(u * 2.7f) +
                .031f * sinf(9.1f * u - 6.1f * time);
      float delta = fabsf(p.z - z);
      if (delta < .00028f)
        break;
      depth += delta * .564f;
      if (depth > hi)
        return;
    }
    V p = eye + depth * d;
    float u = p.x - .255f * p.y;
    float v = .084f * sinf(u * 4.68f - 4 * time) * u - .077f - p.y;
    if (u < 0 || u > 1.55f || v < .14f * u || v > .81f - .376f * u)
      return;
    float dz = .555f * cosf(5 * u - 4 * time + .49f * p.y) * clip(u * 2.7f) +
               .282f * cosf(9.1f * u - 6.1f * time);
    hit.set(depth, unit(V(-dz, .155f * dz, 1)), Banner, u, v);
  }
  V dimples(V n, float &ao) const {
    V q = yaw(n, time * 1.72f / (1 + .24f * time) - .64f);
    float phi = asinf(q.y), az = atan2f(q.x, q.z);
    float best = 1;
    V pit;
    constexpr int rings = 17;
    int j = int(floorf((phi / pi + .5f) * rings));
    for (int i = j; i <= j + 1; i++) {
      float v = (float(i) / rings - .5f) * pi;
      float c = cosf(v);
      int sides = max(1, int(roundf(tau * c * (rings * .894f / pi))));
      float phase = (i & 1) * .5f;
      float theta = (floorf(az * sides / tau + .5f - phase) + phase) * tau / sides;
      V centre = V(sinf(theta) * c, sinf(v), cosf(theta) * c);
      float distance = dot(q - centre, q - centre);
      if (distance < best) {
        best = distance;
        pit = centre;
      }
    }
    float d = sqrtf(best) / .087f;
    float inside = clip(1 - d * d);
    ao = 1 - .114f * inside;
    V normal = q;
    if (inside > 0)
      normal = unit(q - (q - pit) * (.32f / .087f) * smooth(1, .82f, d));
    return yaw(normal, .64f - time * 1.72f / (1 + .24f * time));
  }
  Hit trace(V eye, V d) const {
    Hit hit;
    float s = sphere(eye, d, ball, rad);
    if (s > 0)
      hit.set(s, unit(eye + s * d - ball), Porcelain);
    if (d.y < 0)
      hit.set((horizonHeight - eye.y) / d.y, V(0, 1, 0), Sea);
    flag(eye, d, hit);
    cylinder(hit, eye, d, {0, 4.15f, -.15f}, .39f, .075f, Lip, Inlay);
    cylinder(hit, eye, d, {0, 4.21f, -.15f}, .32f, .065f, Brass, Lip);
    top.trace(eye, d, hit);
    lower.trace(eye, d, hit);
    if (eye.y + hit.t * d.y < .85f) {
      for (const auto &b : lagoon.beams) {
        V core = b.origin - V(0, .35f, 0);
        cylinder(hit, eye, d, core, .368f, .225f, Drum, Brass);
        cylinder(hit, eye, d, core, .231f, .328f, Inlay, Pin);
        cylinder(hit, eye, d, core + V(0, .298f, 0), .143f, .053f, Glow, Glow);
      }
      cylinder(hit, eye, d, {0, 0, 0}, 5.05f, .24f, Drum, Brass);
      cylinder(hit, eye, d, {0, .2f, 0}, 4.89f, .13f, Brass, Lip);
      cylinder(hit, eye, d, {0, .3f, 0}, 4.71f, .28f, Inlay, Brass);
      cylinder(hit, eye, d, {0, .56f, 0}, 4.66f, .195f, Lip, Turf);
    }
    return hit;
  }
  V lit(V p, V d, Hit hit) const {
    V n = hit.n;
    float edge = clip(1 + dot(d, n)), rim = sq(edge) * edge;
    float burst = smooth(2.48f, 3.98f, time);
    float flare = expf(-sq((time - 4.58f) * 5));
    float position = -6.f + 3.45f * (time - 2.81f);
    float reflection = expf(-sq((p.x - .58f * p.y - position) * 1.62f));
    V key = unit(V(-.7f, .93f, .52f));
    V fill = unit(V(.89f, .31f, -.18f));
    float t = hit.u;
    if (hit.mat == Glow)
      return V(.382f, .853f, 1.11f) * 6.f;
    if (hit.mat == Porcelain) {
      float cavity = 1;
      V detail = dimples(n, cavity);
      V r = reflect(d, detail);
      float ks = clip(dot(key, detail));
      float a = clip(dot(detail, sun));
      float back = clip(dot(detail, fill));
      float point = powf(clip(dot(r, sun)), 80.f);
      float soft = powf(clip(dot(r, key)), 18.f);
      V c = V(.112f, .20f, .38f) * (.38f + .62f * n.y);
      c += pearl * (ks * 1.14f + .065f) + V(.18f, .33f, .54f) * back;
      c += honey * (2.5f * a + .31f * back + point * 6.6f) + V(1) * soft;
      c += ice * (.83f * rim + .032f) * smooth(-.8f, 1.f, n.x);
      c += V(.37f, .19f, .047f) * clip(-n.y * .64f);
      return maxv(c * .67f * cavity * smooth(-1.154f, -.72f, n.y), .016f);
    }
    float focus = clip(dot(n, key)), right = clip(dot(n, fill));
    if (hit.mat == Banner) {
      V c = V(1.61f, .041f, .017f);
      if (t < .067f || (t < .08f && fract(t * 52) < .24f))
        c = pearl;
      return c * (.39f + .83f * focus + .16f * right + rim * .3f + .031f * sinf(hit.v * 135.f));
    }
    if (hit.mat == Turf) {
      float contact = smooth(.16f, 1.42f, p.z);
      float penumbra = .075f + .24f * abs(p.z);
      float g = lower.at(V(p.x - .2f * p.z, .997f, 0)).x;
      float occlusion = 1.f - .92f * smooth(penumbra, -penumbra, g) * smooth(1.48f, .09f, abs(p.z));
      float dist = sqrtf(sq(p.x) + sq(p.z));
      if (t < .053f || fabsf(dist - 4.48f) < .024f)
        return honey * (1.1f + .09f * p.z);
      if (fabsf(dist - 4.235f) < .013f)
        return V(.53f, .71f, .54f);
      return V(.042f, .277f, .202f) * occlusion * (.53f + .295f * noise(94 * p.x, 128 * p.z)) *
             mix(.26f, 1.f, contact);
    }
    V r = reflect(d, n);
    float kk = max(0.f, dot(r, key));
    float sunset = clip(dot(r, sun));
    float spec = powf(kk, 24.f) * 3.3f + powf(sunset, 56.f) * 6.12f;
    float lamp = expf(-sq((abs(r.x) - .719f) * 14)) * clip(.36f + 1.26f * r.y);
    float bevel =
        2.93f * lamp + .126f + .72f * focus + 1.16f * right + 4.4f * clip(n.y) + 2.05f * rim + spec;
    V gold = V(1, .506f, .098f);
    V metal = gold * bevel + pearl * (spec + lamp * .42f + reflection * .68f);
    if (hit.mat == Pin)
      return honey * (.8f + .47f * n.y) + metal * .39f;
    if (hit.mat == Drum || (hit.mat == Inlay && p.y < .75f)) {
      float ring = smooth(.06f, .01f, min(t, 1 - t));
      float keyline = abs(fract(hit.v * 27 / pi) - .5f);
      float lights = smooth(.044f, .017f, keyline);
      return V(.012f, .056f, .083f) * (.54f + .39f * fabsf(sinf(hit.v * 120))) +
             honey * (.94f * ring + lights * expf(-sq(3.12f * (t - .5f))) * 2.34f);
    }
    if (hit.mat == Inlay) {
      float z = hit.u;
      float goldRim = smooth(.018f, .004f, fabsf(z - .256f));
      float channel = .5f + .5f * cosf(z * 22.f);
      return mix(V(.012f, .056f, .083f) * (.18f + channel) + .037f * metal, metal * .34f, goldRim);
    }
    if (p.y < .75f)
      return metal * (.34f + .16f * sin(t * pi) + .076f * sinf(81.f * hit.v));
    float opening = .37f + .48f * burst;
    if (hit.mat == White || hit.mat == Copper) {
      float shade = .56f + .29f * hit.v;
      float vertical = sin(pi * t);
      float plane = t + .038f * p.x + .072f * cosf(.8f * time + hit.v);
      float gleam = .22f + .12f * (1 - t) + 1.15f * smooth(.42f, .975f, plane);
      gleam += .82f * expf(-sq((plane - .48f) * 15)) + .63f * smooth(.36f, .0f, plane);
      float under = smooth(.0f, .20f, t);
      float grad = 0.91f + .19f * vertical;
      float brush = .962f + .038f * noise(p.x * 49, p.y * 245);
      V brushed = mix(V(1.f, .286f, .046f), V(1.f, .794f, .355f), smooth(.19f, .86f, t));
      V base =
          hit.mat == White ? V(1, .82f, .523f) * (.7f + .46f * t + .29f * gleam) : brushed * gleam;
      float fine = (.08f * noise(p.x * 222, p.y * 185) + brush);
      return base * ((1.30f * grad + .58f * shade) * fine * opening * (.65f + .35f * under)) +
             pearl * (.34f * flare + reflection * (.74f + .54f * vertical)) + ice * (.12f * rim);
    }
    if (hit.mat == Lip) {
      float stripe = hit.u > .34f ? .47f : hit.u < .08f ? .80f : .30f;
      return metal * (stripe * opening) + V(.042f, .014f, .009f);
    }
    return metal * (opening + .16f + flare) + pearl * (reflection * .92f);
  }
  V pixel(float x, float y) const {
    V d = cam.ray(x, y), eye = cam.eye;
    Hit hit = trace(eye, d);
    V at = eye + d * hit.t;
    V shade;
    if (!hit.mat)
      shade = lagoon.air(eye, d);
    else if (hit.mat == Sea)
      shade = lagoon.ocean(at, d);
    else
      shade = lit(at, d, hit);
    shade += lagoon.shine(eye, d, hit.t);
    return shade;
  }
};
