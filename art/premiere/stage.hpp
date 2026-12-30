// NEXTGEN PUTT · Created by Johan Caripson · GPL-3.0-only
// Shared geometry for the First Flight title film. Right-handed, +Y up, camera on +Z.
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <fstream>
#include <limits>
#include <string>
#include <thread>
#include <vector>

using namespace std;
constexpr float pi = 3.14159265359f;
constexpr float tau = 2 * pi;
float sq(float x) {
  return x * x;
}
float clip(float x) {
  return max(0.f, min(1.f, x));
}
float ramp(float x) {
  return sq(x) * (3 - 2 * x);
}
float smooth(float l, float r, float a) {
  return ramp(clip((a - l) / (r - l)));
}
float fract(float a) {
  return a - floorf(a);
}
template <class T> T mix(T a, T b, float s) {
  return a + (b - a) * s;
}
struct V {
  float x, y, z;
  V(float n = 0) : x(n), y(n), z(n) {}
  V(float a, float b, float c) : x(a), y(b), z(c) {}
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-() const { return {-x, -y, -z}; }
  V operator*(V b) const { return {x * b.x, y * b.y, z * b.z}; }
  V operator*(float b) const { return {x * b, y * b, z * b}; }
  V operator/(float b) const { return *this * (1.f / b); }
  V &operator+=(V b) { return *this = *this + b; }
};
V operator*(float s, V a) {
  return a * s;
}
V maxv(V a, float b) {
  return {max(a.x, b), max(a.y, b), max(a.z, b)};
}
float dot(V a, V b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
V cross(V a, V b) {
  return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}
float len(V a) {
  return sqrtf(dot(a, a));
}
V unit(V a) {
  return a / sqrtf(max(1.e-16f, dot(a, a)));
}
V reflect(V a, V n) {
  return a - 2 * dot(n, a) * n;
}
V yaw(V p, float u) {
  return {p.x * cosf(u) + p.z * sinf(u), p.y, p.z * cosf(u) - p.x * sinf(u)};
}
float grainHash(int x, int y = 0) {
  uint32_t m = uint32_t(x) * 73856093u ^ uint32_t(y) * 19349663u ^ 0xD5C9B201u;
  m = (m ^ (m >> 16)) * 0x7feb352du;
  m = (m ^ (m >> 15)) * 0x846ca68bu;
  return float(m ^ (m >> 16)) * 2.3283064e-10f;
}
float noise(float x, float y) {
  int i = int(floorf(x)), j = int(floorf(y));
  float a = ramp(x - i), b = ramp(y - j);
  return mix(mix(grainHash(i, j), grainHash(i + 1, j), a),
             mix(grainHash(i, j + 1), grainHash(i + 1, j + 1), a), b);
}
float ridge(float x, float y, int levels = 6) {
  float w = .5f, f = 0;
  while (levels-- > 0) {
    f += w * noise(x, y);
    float v = 1.6f * x + 1.23f * y;
    y = -1.23f * x + 1.6f * y;
    x = v;
    w *= .53f;
  }
  return f;
}
struct Camera {
  V eye, aim, right, up, forward;
  float horizontal;
  void look(V from, V at, float fov, float roll) {
    eye = from;
    aim = at;
    forward = unit(at - eye);
    V a = unit(cross(forward, V(0, 1, 0))), b = cross(a, forward);
    right = cosf(roll) * a + sinf(roll) * b;
    up = cross(right, forward);
    horizontal = tanf(fov * pi / 360);
  }
  V ray(float x, float y) const { return unit(forward + horizontal * (right * x + up * y)); }
  V project(V a) const {
    a = a - eye;
    return {dot(a, right) / dot(a, forward) / horizontal, dot(a, up) / dot(a, forward) / horizontal,
            dot(a, forward)};
  }
};
struct Image {
  int w = 0, h = 0;
  vector<V> data;
  void init(int width, int height) {
    w = width;
    h = height;
    data.assign(w * h, V(0));
  }
  V &at(int x, int y) { return data[y * w + x]; }
  V sample(float x, float y) const {
    x = min(float(w - 1.001), max(0.f, x));
    y = min(float(h - 1.001), max(0.f, y));
    int a = int(x), b = int(y);
    auto p = data.data() + (b * w + a);
    return mix(mix(p[0], p[1], x - a), mix(p[w], p[w + 1], x - a), y - b);
  }
};
struct Hit {
  float t = 1e5;
  V n;
  int mat = 0;
  float u = 0, v = 0;
  void set(float d, V normal, int id, float a = 0, float b = 0) {
    if (d > .0001f && d < t) {
      t = d;
      n = normal;
      mat = id;
      u = a;
      v = b;
    }
  }
};
float sphere(V eye, V dir, V centre, float rad) {
  V q = eye - centre;
  float t = -dot(q, dir);
  float disc = sq(rad) - dot(q, q) + sq(t);
  return disc > 0 ? t - sqrtf(disc) : -1;
}
bool bounds(const V &eye, const V &dir, V low, V top, float &lo, float &hi) {
  auto range = [&](float a, float ray, float b, float c) {
    float p = (b - a) / ray, q = (c - a) / ray;
    lo = max(lo, min(p, q));
    hi = min(hi, max(p, q));
    return lo < hi;
  };
  return range(eye.z, dir.z, low.z, top.z) && range(eye.y, dir.y, low.y, top.y) &&
         range(eye.x, dir.x, low.x, top.x);
}
enum Surface {
  Sea = 1,
  Brass,
  White,
  Lip,
  Inlay,
  Drum,
  Pin,
  Banner,
  Porcelain,
  Turf,
  Lit,
  Glow,
  Copper
};
constexpr int threadCount = 2;
template <class F> void rows(int n, const F &work) {
  atomic<int> row = 0;
  array<thread, threadCount> threads;
  for (auto &t : threads)
    t = thread([&] {
      for (int y = row++; y < n; y = row++)
        work(y);
    });
  for (auto &t : threads)
    t.join();
}
