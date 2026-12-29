// Original cut letterforms. The film needs no installed fonts or 3D assets.
#pragma once
#include "stage.hpp"
float box(float x, float y, float a, float b, float w, float h, float rad = 0.f) {
  float u = fabsf(x - a - .5f * w) - .5f * w + rad;
  float v = fabsf(y - b - .5f * h) - .5f * h + rad;
  return sqrtf(sq(max(0.f, u)) + sq(max(0.f, v))) + min(0.f, max(u, v)) - rad;
}
float line(float x, float y, float a, float b, float c, float d) {
  x -= a;
  y -= b;
  c -= a;
  d -= b;
  float t = clip((x * c + y * d) / (sq(c) + sq(d)));
  return sqrtf(sq(x - c * t) + sq(y - d * t));
}
float block(char letter, float x, float y) {
  float t = .204f;
  auto rect = [&](float a, float b, float w, float h, float r = .014f) {
    return box(x, y, a, b, w, h, r);
  };
  auto outer = rect(0, 0, .82f, 1, .235f);
  auto cut = rect(t, t, .82f - t * 2, 1 - 2 * t, .077f);
  float limit = fabsf(y - .5f) - .5f;
  switch (letter) {
  case 'N':
    return min({rect(0, 0, t, 1), rect(.82f - t, 0, t, 1),
                max(limit, (fabsf(x - .41f + (y - .5f) * .7f) - .117f) * .81f)});
  case 'E':
    return min({rect(0, 0, t, 1), rect(0, 0, .77f, t), rect(0, .405f, .661f, .188f),
                rect(0, 1 - t, .77f, t)});
  case 'X':
    return max(limit, (fabsf(fabsf(x - .41f) - fabsf(y - .5f) * .62f) - .127f) * .85f);
  case 'T':
    return min(rect(-.005f, 1 - t, .83f, t), rect(.41f - t * .55f, 0, t * 1.1f, 1));
  case 'G':
    return min(
        {max(max(outer, -cut), -rect(.42f, .55f, .5f, .142f)), rect(.401f, .37f, .419f, .18f)});
  case 'P':
    return min(rect(0, 0, t, 1),
               max(rect(0, .321f, .82f, .679f, .21f), -rect(t, .518f, .397f, .279f, .073f)));
  case 'U':
    return max(outer, -rect(t, t, .82f - 2 * t, 1, .078f));
  }
  return 3;
}
struct Lettering {
  Image mask;
  float xmin, ymin, xmax, ymax, front, back, bevel, scale;
  int surface;
  void make(string name, float base, float size, float z, float depth, float weight, int id) {
    front = z;
    back = z - depth;
    bevel = weight;
    surface = id;
    float full = .82f + (name.size() - 1) * .92f;
    xmin = -.5f * size * full - .5f;
    xmax = -xmin;
    ymin = base - .18f;
    ymax = base + size + .18f;
    scale = 212.f;
    mask.init(ceilf((xmax - xmin) * scale) + 2, ceilf((ymax - ymin) * scale) + 2);
    rows(mask.h, [&](int row) {
      float y = (row / scale + ymin - base) / size;
      for (int col = 0; col < mask.w; col++) {
        float x = (col / scale + xmin) / size - .139f * (y - .5f) + full * .5f;
        int cell = max(0, min(int(name.size()) - 1, int((x + .05f) / .92f)));
        float d = 100.f;
        for (int i = max(0, cell - 1); i <= min(int(name.size()) - 1, cell + 1); i++)
          d = min(d, block(name[i], x - .92f * i, y));
        mask.at(col, row) = {d * size, y, x / full};
      }
    });
  }
  V at(V p) const { return mask.sample((p.x - xmin) * scale, (p.y - ymin) * scale); }
  void trace(V eye, V dir, Hit &hit) const {
    float lo = .0001f, hi = hit.t;
    if (!bounds(eye, dir, {xmin, ymin, back}, {xmax, ymax, front}, lo, hi))
      return;
    float q = sqrtf(sq(dir.x) + sq(dir.y));
    for (int k = 0; k < 64 && lo < hi; k++) {
      V p = eye + dir * lo;
      V v = at(p);
      float side = v.x;
      // The deep enamel backing flares out along the last part of the extrusion.
      float trim = max(0.f, front - bevel - .105f - p.z) * .135f;
      if (trim > 0 && side <= trim) {
        hit.set(lo, V(0, 0, 1), Inlay, front - p.z, v.z);
        return;
      }
      float face = p.z - front;
      float chamfer = (side + face + bevel) * .687f;
      if (side < .00065f && chamfer < .00065f) {
        float eps = .004f;
        V n = unit(V(at(p + V(eps, 0, 0)).x - at(p - V(eps, 0, 0)).x,
                     at(p + V(0, eps, 0)).x - at(p - V(0, eps, 0)).x, 0));
        V normal = n;
        int material = Lip;
        if (side <= -bevel && face > -.001f) {
          normal = {0, 0, 1};
          material = surface;
        } else if (chamfer > side - .0009f) {
          float z = clip(-side / bevel);
          float angle = pi * .25f * (smooth(0, .16f, z) + smooth(.84f, 1, z));
          normal = n * cosf(angle) + V(0, 0, 1) * sinf(angle);
          material = Brass;
        } else if (face < -bevel - .035f && face > -bevel - .095f)
          material = Inlay;
        float fillet = smooth(.0f, .017f, -bevel - side);
        if (material == surface)
          normal = unit(normal + (.12f * (1 - fillet)) * n);
        hit.set(lo, normal, material, material == Lip ? -face : v.y, v.z);
        return;
      }
      lo += max(max((side - .0006f - trim) / max(.155f, q + .148f), chamfer * .76f), .00042f);
    }
  }
};
// A light, widely tracked secondary alphabet for the credit on the plinth.
float titleFont(char c, float x, float y) {
  float t = .046f;
  auto l = [&](float a, float b, float d, float e) { return line(x, y, a, b, d, e) - t; };
  float stem = l(.06f, .06f, .06f, .94f), base = l(.06f, .06f, .69f, .06f),
        top = l(.06f, .94f, .69f, .94f);
  float oval = abs(box(x, y, .06f, .06f, .63f, .88f, .30f)) - t;
  float bowl = abs(box(x, y, -.17f, .476f, .817f, .464f, .225f)) - t;
  switch (c) {
  case 'C':
    return max(oval, -box(x, y, .50f, .256f, .35f, .48f));
  case 'A':
    return min(
        {l(.036f, .06f, .37f, .94f), l(.37f, .94f, .71f, .06f), l(.15f, .338f, .60f, .338f)});
  case 'D':
    return min(stem, max(abs(box(x, y, -.27f, .06f, .956f, .88f, .309f)) - t, .06f - x));
  case 'E':
    return min({stem, base, top, l(.06f, .526f, .56f, .526f)});
  case 'H':
    return min({stem, l(.68f, .06f, .68f, .94f), l(.05f, .52f, .68f, .52f)});
  case 'I':
    return l(.375f, .06f, .375f, .94f);
  case 'J':
    return min(l(.61f, .94f, .61f, .329f),
               max(abs(box(x, y, .06f, .06f, .55f, 1, .27f)) - t, y - .32f));
  case 'T':
    return min(top, l(.375f, .06f, .375f, .93f));
  case 'O':
    return oval;
  case 'N':
    return min({stem, l(.69f, .06f, .69f, .94f), l(.06f, .94f, .69f, .06f)});
  case 'B':
    return min(stem, max(min(bowl, abs(box(x, y, -.16f, .06f, .83f, .424f, .209f)) - t), .06f - x));
  case 'R':
    return min({stem, max(bowl, .06f - x), l(.36f, .476f, .69f, .06f)});
  case 'P':
    return min(stem, max(bowl, .06f - x));
  case 'S':
    return min(
        max(abs(box(x, y, .06f, .506f, .62f, .437f, .21f)) - t,
            -box(x, y, .38f, .423f, .48f, .33f)),
        max(abs(box(x, y, .06f, .06f, .62f, .446f, .22f)) - t, -box(x, y, -.1f, .23f, .47f, .36f)));
  case 'Y':
    return min(
        {l(.04f, .94f, .375f, .512f), l(.705f, .94f, .375f, .512f), l(.375f, .519f, .375f, .06f)});
  case 'F':
    return min({stem, top, l(.06f, .526f, .56f, .526f)});
  case 'L':
    return min(stem, base);
  case 'G':
    return min({max(oval, -box(x, y, .52f, .50f, .39f, .21f)), l(.69f, .50f, .415f, .50f)});
  case 'M':
    return min(
        {stem, l(.69f, .06f, .69f, .94f), l(.06f, .94f, .375f, .36f), l(.69f, .94f, .375f, .36f)});
  case 'U':
    return max(abs(box(x, y, .06f, .06f, .63f, 1.29f, .30f)) - t, y - .96f);
  case 'W':
    return min({l(.025f, .94f, .17f, .06f), l(.17f, .06f, .375f, .64f), l(.375f, .64f, .58f, .06f),
                l(.58f, .06f, .725f, .94f)});
  default:
    return 99.f;
  }
}
float caption(const string &s, float x, float y, float space) {
  float u = x / space + .5f * s.size();
  int i = int(floorf(u));
  return i >= 0 && i < int(s.size()) ? titleFont(s[i], (u - i - .5f) * space + .375f, y) : 99.f;
}
