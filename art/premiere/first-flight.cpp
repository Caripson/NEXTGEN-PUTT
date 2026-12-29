// NEXTGEN PUTT · First Flight · An original procedural title film by Johan Caripson.
// Render one image for a lighting review, or a sequence for the release encode.
#include "monument.hpp"
#include <chrono>
#include <stdexcept>
#include <iostream>

struct Film {
  Monument stage;
  Image picture;
  vector<Image> halation;
  int width, height;
  float aspect;
  int aa = 1;
  void init(string hdr, int w, int h, int quality) {
    stage.init(hdr);
    width = w;
    height = h;
    aspect = float(w) / h;
    aa = quality;
    picture.init(w, h);
    for (int s = 2; w / s >= 6 && h / s >= 6; s *= 2) {
      Image image;
      image.init(w / s, h / s);
      halation.push_back(std::move(image));
    }
  }
  void light() {
    const Image *from = &picture;
    for (Image &to : halation) {
      rows(to.h, [&](int row) {
        for (int x = 0; x < to.w; x++) {
          int t = 2 * (row * from->w + x);
          V a = from->data[t] + from->data[t + 1] + from->data[t + from->w] +
                from->data[t + from->w + 1];
          to.at(x, row) = maxv(a * .25f - (from == &picture ? V(.68f) : V()), 0);
        }
      });
      from = &to;
    }
  }
  V grade(V c, int col, int row, float x, float y) const {
    V haze;
    float weight = .019f;
    for (int i = 1; i < int(halation.size()); i++) {
      float r = 1.f / float(2 << i);
      haze += halation[i].sample((col + .5f) * r - .5f, (row + .5f) * r - .5f) * weight;
      weight += .002f;
    }
    V sunpos = stage.cam.project(sun * 300);
    float t = stage.time;
    float hit = expf(-sq((t - 4.43f) * 3.35f));
    float sweep = expf(-sq((t - 4.42f) * 1.98f));
    V flare;
    float sx = x - sunpos.x, sy = y - sunpos.y;
    float lens = .004f / (.02f + sq(sx) + sq(sy));
    if (sunpos.z > 0)
      flare += amber * ((lens + expf(-fabsf(sy) * 234.f) * .086f) * clip(1.46f - fabsf(sunpos.x)));
    float f = sq(x - .284f) + sq(y - .069f);
    flare += pearl * ((.018f / (.0021f + f) + .6f * expf(-fabsf(y - .069f) * 180.f)) * hit);
    flare += honey * (sweep * .046f);
    float vignette = 1 - .53f * smooth(.28f, 1.52f, x * x + y * y * aspect * aspect * .83f);
    V result = (c + haze + flare) * (.87f * vignette);
    float show = smooth(4.64f, 5.7f, t);
    if (show > 0) {
      float y0 = aspect > 1.3f ? -.438f : -.79f;
      float scale = aspect > 1.3f ? 1.f : 1.88f;
      float rise = .052f * (1 - show);
      result = mix(result, V(.0018f, .011f, .023f),
                   show * .997f * smooth(.195f * scale, .082f * scale, y - y0));
      auto print = [&](const string &title, float pos, float size, float track, V color) {
        float v = (y - pos + rise) / size + .5f;
        if (v < -.18f || v > 1.18f)
          return;
        float d = caption(title, x / size, v, track);
        float mask = smooth(1.15f, -1.15f, d * size * width);
        result = mix(result, color, show * mask);
      };
      print("CREATED BY", y0 + .059f * scale, .025f * scale, 1.41f, honey * 2.12f);
      print("JOHAN CARIPSON", y0, .047f * scale, 1.097f, pearl * 3.1f);
      float rule = smooth(.163f, .177f, abs(x) / scale) * smooth(.355f, .183f, abs(x) / scale) *
                   smooth(.0033f, .00044f, abs(y - y0 + rise - .059f * scale) / scale);
      result += honey * (rule * show);
    }
    return result;
  }
  void sparks(float t) {
    // Project warm airborne flecks and small travelling glints onto the lens.
    auto sprite = [&](V position, float size, V tint, bool glint = false) {
      auto point = stage.cam.project(position);
      if (point.z < .1f || abs(point.x) > 1.3f || abs(point.y) > 1.4f / aspect)
        return;
      float u = (point.x + 1) * .5f * width, v = (height - point.y * width) * .5f;
      float spread = max(1.f, width * size);
      float bound = glint ? spread * 12.f : spread * 2.8f;
      for (int y = max(0, int(v - bound)); y < min(height, int(v + bound + 1)); y++)
        for (int x = max(0, int(u - bound)); x < min(width, int(u + bound + 1)); x++) {
          float a = (x + .5f - u) / spread, b = (y + .5f - v) / spread;
          float d = a * a + b * b;
          float lum = expf(-d * 1.17f);
          if (glint)
            lum += .38f * expf(-sq(a * .16f) - sq(b * 4)) + .48f * expf(-sq(b * .22f) - sq(a * 4));
          picture.at(x, y) += tint * lum;
        }
    };
    float reveal = smooth(.3f, 3.8f, t);
    for (const auto &beam : stage.lagoon.beams) {
      auto pos = stage.cam.project(beam.origin);
      if (fabsf(pos.x) < .58f || pos.z < 2)
        continue;
      sprite(beam.origin, .014f, ice * .31f * reveal);
    }
    for (int i = 1; i <= 240; i++) {
      float r = grainHash(112, i);
      float omega = grainHash(331, i) * tau;
      float u = fract(t * (.046f + r * .126f) + grainHash(i, 412));
      float a = omega + .23f * t;
      float h = u * 7.2f + .55f;
      float orbit = 4.8f + 1.48f * grainHash(i, 732) + .36f * cosf(.8f * h + i);
      V p(orbit * cosf(a), h, orbit * sinf(a));
      float power = sin(u * pi) * sq(.4f + .41f * cosf(i + t * (1 + r)));
      auto pt = stage.cam.project(p);
      if (fabsf(pt.x) < .49f && pt.y < .34f)
        power *= .09f;
      float size = .00042f + .00112f * (1 - r);
      sprite(p, size, (i % 3 == 0 ? ice : honey) * (power * reveal * 3.74f));
    }
    for (int i = 0; i < 5; i++) {
      float tm = t - (3.14f + 1.21f * i);
      const V knots[] = {{-3.85f, 4.13f, .06f},
                         {2.06f, 2.77f, .31f},
                         {.16f, 4.22f, .01f},
                         {-3.02f, .81f, .31f},
                         {4.81f, 4.12f, -.2f}};
      sprite(knots[i], .0054f, pearl * (expf(-sq(tm * 5.36f)) * 6.f), true);
    }
  }
  static unsigned char pixel(float c, float grain) {
    float v = max(0.f, c - .0035f);
    float m = (v * (1.9f * v + .065f)) / (v * (1.86f * v + .62f) + .19f);
    return (unsigned char)(clip(powf(clip(m), 1.f / 2.2f) + grain) * 255.f + .5f);
  }
  void render(float time, string file) {
    stage.set(time, aspect);
    rows(height, [&](int y) {
      for (int x = 0; x < width; x++) {
        V c;
        for (int a = 0; a < aa; a++) {
          float dx = (float(a) + .5f) / aa;
          float dy = fract(a * .618034f + .5f / aa);
          if (aa == 4) {
            dx = fract(.375f + a * .25f);
            dy = fract(.125f + a * .5f + float(a / 2) * .25f);
          }
          c += stage.pixel((2 * (x + dx) - width) / width, (height - 2 * (y + dy)) / width);
        }
        picture.at(x, y) = c * (1.f / aa);
      }
    });
    sparks(time);
    light();
    vector<unsigned char> data(3 * width * height);
    rows(height, [&](int row) {
      for (int x = 0; x < width; x++) {
        V c = grade(picture.at(x, row), x, row, (2.f * x + 1 - width) / width,
                    (height - 2.f * row - 1) / width);
        unsigned char *p = data.data() + 3 * (row * width + x);
        float grain = (grainHash(x, row) - .5f) * .0063f;
        p[0] = pixel(c.x, grain);
        p[1] = pixel(c.y, grain);
        p[2] = pixel(c.z, grain);
      }
    });
    ofstream output(file, ios::binary);
    output << "P6\n" << width << " " << height << "\n255\n";
    if (!output.write(reinterpret_cast<char *>(data.data()), data.size()))
      throw runtime_error("Write failed");
  }
};
int main(int argc, char **argv) try {
  if (argc != 9) {
    cerr << "first-flight sunset.ppm output-directory width height samples start-frame end-frame "
            "fps\n";
    return 2;
  }
  const int width = stoi(argv[3]), height = stoi(argv[4]), samples = stoi(argv[5]);
  const int from = stoi(argv[6]), end = stoi(argv[7]), fps = stoi(argv[8]);
  if (width < 64 || height < 64 || width > 8192 || height > 8192 || samples < 1 || samples > 64 ||
      from < 0 || end <= from || end > 10000 || fps < 1 || fps > 240)
    throw invalid_argument("Check the frame size, sampling and frame interval");
  Film f;
  f.init(argv[1], width, height, samples);
  for (int n = from; n < end; n++) {
    auto start = chrono::steady_clock::now();
    char name[16];
    snprintf(name, sizeof(name), "/%04d.ppm", n);
    f.render((n + .5f) / fps, string(argv[2]) + name);
    double seconds = chrono::duration<double>(chrono::steady_clock::now() - start).count();
    cerr << n << " in " << seconds << "s\n";
  }
} catch (const exception &error) {
  cerr << "First Flight: " << error.what() << "\n";
  return 1;
}
