// First Flight · HDR image-based lighting, karst islands, water and light shafts.
#pragma once
#include "stage.hpp"
const V amber(1, .50f, .17f), honey(1, .69f, .32f), pearl(1, .90f, .71f), ice(.38f, .76f, 1);
V sun = unit(V(-.445f, .102f, -1));
struct Sky {
  Image pano;
  void load(string file) {
    ifstream input(file, ios::binary);
    string magic;
    int w = 0, h = 0, n = 0;
    input >> magic >> w >> h >> n;
    if (magic != "P6" || w != 4096 || h != 1024 || n != 255)
      throw runtime_error("Use the Qwantani 4k RGB PPM");
    input.get();
    vector<unsigned char> bytes(w * h * 3);
    if (!input.read(reinterpret_cast<char *>(bytes.data()), bytes.size()))
      throw runtime_error("truncated texture");
    pano.init(w, h);
    float lut[256];
    for (int i = 0; i < 256; i++)
      lut[i] = i < 32    ? sq(i / 64.f)
               : i < 192 ? exp2f((i - 112) * .025f)
                         : min(24.f, exp2f((i - 184) * .25f));
    for (int i = 0; i < w * h; i++)
      pano.data[i] = V(lut[bytes[i * 3]], lut[bytes[i * 3 + 1]], lut[bytes[i * 3 + 2]]);
  }
  V lookup(V d, float time) const {
    float lat = asinf(clip(d.y)), alt = lat / (pi * .5f);
    float lon = atan2f(d.x, -d.z) / tau;
    float x = fract(.59998f + lon + .06665f - .00034f * time);
    V a = pano.sample(x * pano.w, (1 - alt) * pano.h);
    float r = clip(d.y * 3.1f), h = 1 - smooth(.015f, .37f, d.y);
    float scale = .102f + .086f * h;
    V deep = V(.004f, .012f, .038f);
    V color = deep + a * mix(V(.41f, .177f, .193f), V(.04f, .134f, .38f), r) * scale;
    float sn = dot(d, sun), l = max(0.f, 1 - sn);
    color += amber * (.0028f / (.021f + l) + .00092f / (.00032f + l));
    color += pearl * (6.8f * smooth(.00015f, .00007f, l));
    return color + V(.095f, .023f, .033f) * h * h;
  }
};
struct Beam {
  V origin, axis, color;
  float width;
  void setup(int i, float t) {
    float wing = i < 3 ? -1 : 1, k = i % 3;
    float x = wing * (k == 0 ? 6.28f : k == 1 ? 3.7f : 9.f);
    float angle = wing * (.14f + sinf(.56f * t + 1.6f * k + .35f * i) * .71f);
    origin = {x, .35f, k == 0 ? -4.f : k == 1 ? -7.f : -10.f};
    axis = unit({tanf(angle), 1, -.28f + .24f * cosf(.7f * t + 2 * i)});
    width = .042f + .011f * k;
    color = mix(ice, pearl, k == 1 ? .88f : .15f) * (.66f + .18f * cosf(.55f * t + .7f * i));
  }
  // Integrate an elliptical Gaussian in the plane normal to a shaft.
  V mist(V o, V d, float t) const {
    V delta = o - origin;
    float slope = dot(d, axis), denom = max(.001f, 1 - slope * slope);
    float m = dot(delta, axis);
    float lambda = (m * slope - dot(delta, d)) / denom, distance = m + lambda * slope;
    if (lambda > t + .1f || distance < 0 || lambda < 0)
      return {};
    float r = width * distance + .034f;
    V q = delta + lambda * d - distance * axis;
    float rr = dot(q, q) / sq(r);
    if (rr > 11.f)
      return {};
    float e = (.74f * expf(-1.75f * rr) + .26f * expf(-.50f * rr));
    return color * (e * (.43f + 1.7f / (1 + distance)) * expf(-distance * .048f) / sqrtf(denom));
  }
};
const float horizonHeight = .06f;
struct Lagoon {
  Sky sky;
  Image ridgeMap;
  array<Beam, 6> beams;
  float time = 0;
  void init(string file) {
    sky.load(file);
    ridgeMap.init(8192, 2);
    for (int plane = 0; plane < 2; plane++)
      for (int x = 0; x < ridgeMap.w; x++) {
        float a = tau * (float(x) / ridgeMap.w - .5f);
        float h = 0;
        for (int i = -18; i <= 18; i++) {
          float pos = (i + .45f + grainHash(i, plane) * .54f) * .194f + .09f * plane;
          float width = .043f + .091f * grainHash(i + 44, plane);
          float island = 1 - sq((a - pos) / width);
          float ht =
              plane == 0 ? .08f + .16f * grainHash(i, 805) : .04f + .128f * grainHash(i, 403);
          ht *= smooth(.2f, .60f, fabsf(pos + .11f));
          if (island > 0)
            h = max(h, ht * powf(island, .285f));
        }
        float f = ridge(24 * a, plane * 7 + 1, 7);
        float v = .011f + f * .036f + h * (.50f + f * .97f);
        if (plane == 1)
          v += .015f;
        ridgeMap.at(x, plane) = {v, h, f};
      }
  }
  void set(float t) {
    time = t;
    for (int i = 0; i < 6; i++)
      beams[i].setup(i, t);
  }
  V shine(V o, V d, float limit) const {
    V volume;
    for (const auto &b : beams)
      volume += b.mist(o, d, limit);
    return volume;
  }
  V air(V o, V d, bool reflect = false) const {
    V skyColor = sky.lookup(d, time);
    if (d.y > .45f)
      return skyColor;
    float u = fract(.5f + atan2f(d.x, -d.z) / tau);
    float x = u * ridgeMap.w;
    for (int i = 0; i < 2; i++) {
      float height = d.y + (o.y - horizonHeight) / (86 + 90 * i);
      V c = ridgeMap.sample(x + o.x * (i == 0 ? 14.f : 7.f), i);
      if (height > c.x + .0005f)
        continue;
      float sunward = expf(-max(0.f, 1 - dot(d, sun)) * 11);
      float rock = ridge(x * .072f, height * 32 + 7 * i, 4);
      V tone = mix(V(.007f, .019f, .029f), V(.05f, .036f, .081f), float(i));
      tone = tone * (.36f + .61f * rock + .14f * c.z) + V(.035f, .014f, .012f) * sunward;
      if (!reflect && height < .018f) {
        float window = grainHash(int(x * 2.35f), int(height * 525));
        if (window > .991f)
          tone += honey * (2 + 3 * window);
      }
      float haze = (.051f + i * .032f) * expf(-13 * max(0.f, height));
      return mix(tone, skyColor, min(.65f, haze + smooth(c.x - .00045f, c.x + .00049f, height)));
    }
    return skyColor;
  }
  V ocean(V p, V d) const {
    float f = .34f * time;
    float l = expf(d.y * 1.7f);
    float ripple = (noise(p.x * 3.f + f, p.z * 13.f + f * 3) + noise(p.x * .56f, p.z * 4.74f - f) +
                    .51f * noise(p.x * 11.f + f, p.z * 22.2f) - 1.255f);
    float dx = noise(p.x + p.z * 2 + f, p.z * 6.28f - f) - .5f;
    V n = unit(V(dx * .095f, 1.f, ripple * .159f * l));
    V r = reflect(d, n);
    r.y = max(.002f, r.y);
    V skyColor = air(p, r, true) + shine(p, r, 1e4);
    float v = max(0.f, 1 - dot(r, sun));
    float specular = .0012f / (.002f + v) + 2.21f * smooth(.001f, .00045f, v);
    V base = V(.003f, .053f, .082f) * (.82f + .39f * noise(p.x * 4, p.z * 9 + f));
    float rad = sqrtf(sq(p.x) + sq(p.z));
    float bead = grainHash(int(p.z * 18), int(p.x * 7));
    float lamp = powf(clip(1 - abs(fract(p.x * .485f + ripple * .15f) - .5f)), 13);
    V gold = honey * (.04f + lamp * .46f) * (1.f + bead * .4f) * expf(-max(0.f, rad - 5) * .81f);
    return base + skyColor * (.036f + .28f * powf(clip(1 + d.y), 4)) + gold +
           amber * (specular * l);
  }
};
