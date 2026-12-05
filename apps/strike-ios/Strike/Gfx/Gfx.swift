import Foundation
import OpenGLES

/// Shader sources are byte-identical to the Android build (GLSL ES 3.0).
enum Shaders {
    static let LIT_VS = """
#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in float aMat;
uniform mat4 uVP;
uniform mat4 uModel;
out vec3 vW; out vec3 vN; out vec3 vC; out float vM; out vec3 vL;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz; vN = mat3(uModel) * aNrm; vC = aCol; vM = aMat; vL = aPos;
  gl_Position = uVP * w;
}
"""

    // uMode: 0 world, 1 actor, 2 viewmodel (camera space), 3 sky
    static let LIT_FS = """
#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in vec3 vC; in float vM; in vec3 vL;
uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uFog;
uniform float uFogD; uniform vec4 uTint; uniform float uMode; uniform float uFlash; uniform vec3 uRim;
uniform vec4 uLights[8]; uniform vec3 uLightCol[8]; uniform int uLightN;
out vec4 frag;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*0.5 + noise(p*2.03)*0.25 + noise(p*4.07)*0.125; }
vec3 tone(vec3 c){ c = max(c, 0.0); return c * (1.0 + c / 9.0) / (1.0 + c); }
void main(){
  vec3 n = normalize(vN);
  if (uMode > 2.5) {
    vec3 d = normalize(vW - uCam);
    float h = d.y;
    vec3 col = mix(vec3(0.98, 0.66, 0.42), vec3(0.30, 0.45, 0.70), smoothstep(-0.02, 0.55, h));
    col = mix(col, vec3(0.16, 0.20, 0.30), smoothstep(0.55, 1.0, h));
    float sd = max(dot(d, uSun), 0.0);
    col += vec3(1.0, 0.85, 0.6) * pow(sd, 18.0) * 0.55 + vec3(1.0, 0.95, 0.85) * smoothstep(0.9975, 0.999, sd);
    if (h > 0.0) { vec2 cp = d.xz / (h + 0.15) * 1.6; float cl = smoothstep(0.55, 0.9, fbm(cp + vec2(3.1, 1.7)));
      col = mix(col, vec3(1.0, 0.78, 0.62) * (0.75 + 0.35 * sd), cl * 0.55 * smoothstep(0.0, 0.25, h)); }
    col = mix(col, uFog, smoothstep(0.08, -0.05, h));
    frag = vec4(tone(col * 1.05), 1.0); return;
  }
  int m = int(vM + 0.5);
  vec3 base = vC * uTint.rgb;
  vec3 P = uMode > 0.5 ? vL * 9.0 : vW;
  vec3 an = abs(n);
  vec2 uv = an.y > 0.5 ? P.xz : (an.x > 0.5 ? P.zy : P.xy);
  float spec = 0.06; float shin = 12.0;
  if (m == 8) { frag = vec4(tone(base * 2.4), 1.0); return; }
  if (m == 0) {
    float g = fbm(uv * 0.9); float fine = noise(uv * 7.0);
    base *= 0.80 + 0.28 * g + 0.08 * fine;
    vec2 s = abs(fract(uv / 4.0) - 0.5);
    base *= mix(0.82, 1.0, smoothstep(0.0, 0.01, 0.5 - max(s.x, s.y)));
    float puddle = smoothstep(0.62, 0.7, fbm(uv * 0.35 + 7.0));
    base *= 1.0 - puddle * 0.25; spec = 0.05 + puddle * 0.45; shin = 10.0 + puddle * 60.0;
  } else if (m == 1) {
    base *= 0.84 + 0.22 * fbm(uv * 1.7) + 0.06 * noise(uv * 13.0);
    float seam = abs(fract(uv.x / 2.0) - 0.5); base *= mix(0.78, 1.0, smoothstep(0.0, 0.012, 0.5 - seam));
  } else if (m == 2) {
    float along = an.x > 0.5 ? P.z : P.x;
    if (an.y > 0.5) along = P.x;
    float rib = sin(along * 15.7);
    base *= 0.86 + 0.14 * smoothstep(-0.3, 0.3, rib);
    float rust = smoothstep(0.55, 0.85, fbm(vec2(along * 0.8, P.y * 3.0)));
    base = mix(base, vec3(0.42, 0.24, 0.14), rust * 0.35);
    spec = 0.22; shin = 28.0;
  } else if (m == 3) {
    float plank = fract(uv.y * 3.2);
    base *= 0.84 + 0.12 * noise(vec2(uv.x * 1.5, floor(uv.y * 3.2) * 7.0)) + 0.06 * noise(vec2(uv.x * 30.0, uv.y * 3.0));
    base *= mix(0.62, 1.0, smoothstep(0.0, 0.06, plank) * smoothstep(1.0, 0.94, plank));
  } else if (m == 4) {
    base *= 0.92 + 0.08 * noise(uv * 25.0); spec = 0.45; shin = 40.0;
  } else if (m == 5) {
    float st = step(0.5, fract((uv.x + uv.y) * 1.4));
    base = mix(vec3(0.07, 0.07, 0.08), base, st); spec = 0.15; shin = 20.0;
  } else if (m == 6) {
    vec2 b = vec2(uv.x * 2.0, uv.y * 4.0); b.x += step(1.0, mod(b.y, 2.0)) * 0.5;
    vec2 f = fract(b); vec2 id = floor(b);
    float mortar = smoothstep(0.0, 0.05, f.x) * smoothstep(1.0, 0.95, f.x) * smoothstep(0.0, 0.08, f.y) * smoothstep(1.0, 0.92, f.y);
    base *= 0.82 + 0.25 * hash(id);
    base = mix(vec3(0.62, 0.58, 0.52), base, mortar);
    base *= 0.9 + 0.12 * fbm(uv * 0.6);
  } else if (m == 7) {
    base *= 0.85 + 0.15 * fbm(uv * 3.0);
  } else if (m == 9) {
    base *= 0.94 + 0.06 * noise(uv * 40.0); spec = 0.12; shin = 18.0;
  } else if (m == 10) {
    spec = 0.75; shin = 56.0; base *= 0.95 + 0.05 * noise(uv * 30.0);
  } else if (m == 11) {
    base *= 0.9 + 0.1 * noise(uv * 18.0) + 0.04 * sin(uv.x * 60.0);
  }
  vec3 col;
  if (uMode > 1.5) {
    vec3 V = normalize(-vW);
    vec3 key = normalize(vec3(-0.35, 0.75, 0.55));
    vec3 fill = normalize(vec3(0.7, 0.1, 0.4));
    float k = max(dot(n, key), 0.0); float fl = max(dot(n, fill), 0.0);
    float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    vec3 H = normalize(key + V);
    float sp = pow(max(dot(n, H), 0.0), shin) * (spec * 2.2 + 0.08);
    vec3 amb = mix(uGnd, uSky, n.y * 0.5 + 0.5) * 0.75 + vec3(0.16);
    col = base * (amb + uSunCol * k * 0.95 + vec3(0.55, 0.62, 0.75) * fl * 0.35) + uSunCol * sp + vec3(1.0, 0.8, 0.6) * rim * 0.22;
    col += base * uFlash * vec3(2.4, 1.6, 0.8);
    frag = vec4(tone(col), 1.0); return;
  }
  float ndl = max(dot(n, uSun), 0.0);
  vec3 hemi = mix(uGnd, uSky, n.y * 0.5 + 0.5);
  float ao = 1.0;
  if (uMode < 0.5) ao = mix(0.55, 1.0, smoothstep(0.0, 1.1, vW.y)) * (an.y > 0.5 ? 1.0 : 0.92);
  vec3 V = normalize(uCam - vW);
  vec3 H = normalize(uSun + V);
  float sp = pow(max(dot(n, H), 0.0), shin) * spec * ndl;
  col = base * (hemi * ao + uSunCol * ndl) + uSunCol * sp;
  for (int i = 0; i < 8; i++) {
    if (i >= uLightN) break;
    vec3 L = uLights[i].xyz - vW; float d = length(L);
    float att = uLights[i].w / (1.0 + d * d * 0.35);
    col += base * uLightCol[i] * att * (0.35 + 0.65 * max(dot(n, L / d), 0.0));
  }
  if (uMode > 0.5) {
    float rim = pow(1.0 - max(dot(n, V), 0.0), 2.2);
    col += uRim * rim * 1.15 + uRim * 0.10;
    col = mix(col, vec3(1.0, 0.95, 0.9), uFlash * 0.75);
  }
  float dist = length(uCam - vW);
  float f = 1.0 - exp(-pow(dist * uFogD, 1.6));
  col = mix(col, uFog, clamp(f, 0.0, uMode > 0.5 ? 0.3 : 0.85));   // figures keep their contrast through haze
  frag = vec4(tone(col), uTint.a);
}
"""

    static let FX_VS = """
#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aUv;
layout(location=2) in vec4 aCol;
uniform mat4 uVP;
out vec3 vUv; out vec4 vC;
void main(){ vUv = aUv; vC = aCol; gl_Position = uVP * vec4(aPos, 1.0); }
"""

    // shapes: 0 soft glow, 1 tracer, 2 flash star, 3 smoke, 4 shadow blob, 5 flat (stencil shadow), 6 hole
    static let FX_FS = """
#version 300 es
precision mediump float;
in vec3 vUv; in vec4 vC;
out vec4 frag;
void main(){
  vec2 p = vUv.xy * 2.0 - 1.0;
  int s = int(vUv.z + 0.5);
  float a = 1.0;
  float r = length(p);
  if (s == 0) a = pow(max(1.0 - r, 0.0), 2.0);
  else if (s == 1) a = pow(max(1.0 - abs(p.x), 0.0), 2.0) * smoothstep(-1.0, -0.2, p.y);
  else if (s == 2) { float ang = atan(p.y, p.x); float star = 0.55 + 0.45 * pow(abs(cos(ang * 3.0)), 6.0);
    a = smoothstep(star, star * 0.25, r) + pow(max(1.0 - r * 2.2, 0.0), 1.5); }
  else if (s == 3) a = smoothstep(1.0, 0.2, r) * 0.9;
  else if (s == 4) a = smoothstep(1.0, 0.1, r);
  else if (s == 5) a = 1.0;
  else if (s == 6) a = smoothstep(1.0, 0.55, r);
  a *= vC.a;
  frag = vec4(vC.rgb * a, a);
}
"""
}

@inline(__always) func E(_ v: Int32) -> GLenum { GLenum(v) }
@inline(__always) func off(_ bytes: Int) -> UnsafeRawPointer? { UnsafeRawPointer(bitPattern: bytes) }

final class Program {
    let id: GLuint
    private var locs: [String: GLint] = [:]

    init(_ vs: String, _ fs: String) {
        let v = Program.compile(E(GL_VERTEX_SHADER), vs)
        let f = Program.compile(E(GL_FRAGMENT_SHADER), fs)
        id = glCreateProgram()
        glAttachShader(id, v); glAttachShader(id, f)
        glLinkProgram(id)
        var ok: GLint = 0
        glGetProgramiv(id, E(GL_LINK_STATUS), &ok)
        if ok == 0 { fatalError("link: " + Program.log(id, program: true)) }
    }

    private static func compile(_ type: GLenum, _ src: String) -> GLuint {
        let s = glCreateShader(type)
        src.withCString { p in
            var ptr: UnsafePointer<GLchar>? = p
            glShaderSource(s, 1, &ptr, nil)
        }
        glCompileShader(s)
        var ok: GLint = 0
        glGetShaderiv(s, E(GL_COMPILE_STATUS), &ok)
        if ok == 0 { fatalError("shader: " + log(s, program: false)) }
        return s
    }

    private static func log(_ obj: GLuint, program: Bool) -> String {
        var buf = [GLchar](repeating: 0, count: 4096)
        var len: GLsizei = 0
        if program { glGetProgramInfoLog(obj, 4096, &len, &buf) } else { glGetShaderInfoLog(obj, 4096, &len, &buf) }
        return String(cString: buf)
    }

    func u(_ name: String) -> GLint {
        if let l = locs[name] { return l }
        let l = glGetUniformLocation(id, name)
        locs[name] = l
        return l
    }
}

/// Interleaved mesh: pos3 nrm3 col3 mat1.
final class Mesh {
    let vbo: GLuint
    let count: Int32

    init(_ data: [Float]) {
        var b: GLuint = 0
        glGenBuffers(1, &b)
        vbo = b
        count = Int32(data.count / 10)
        glBindBuffer(E(GL_ARRAY_BUFFER), vbo)
        data.withUnsafeBytes { glBufferData(E(GL_ARRAY_BUFFER), $0.count, $0.baseAddress, E(GL_STATIC_DRAW)) }
    }

    func draw() {
        glBindBuffer(E(GL_ARRAY_BUFFER), vbo)
        glEnableVertexAttribArray(0); glVertexAttribPointer(0, 3, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(0))
        glEnableVertexAttribArray(1); glVertexAttribPointer(1, 3, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(12))
        glEnableVertexAttribArray(2); glVertexAttribPointer(2, 3, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(24))
        glEnableVertexAttribArray(3); glVertexAttribPointer(3, 1, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(36))
        glDrawArrays(E(GL_TRIANGLES), 0, count)
    }
}

final class MeshBuilder {
    private var d: [Float] = []
    init() { d.reserveCapacity(1 << 16) }

    private func v(_ p: V3, _ nn: V3, _ r: Float, _ g: Float, _ b: Float, _ m: Float) {
        d.append(contentsOf: [p.x, p.y, p.z, nn.x, nn.y, nn.z, r, g, b, m])
    }

    /// Quad a-b-c-d counter-clockwise seen from the front, with per-vertex shade multipliers.
    func quad(_ a: V3, _ b: V3, _ c: V3, _ dd: V3, _ nn: V3, _ r: Float, _ g: Float, _ bl: Float, _ m: Float,
              _ sa: Float = 1, _ sb: Float = 1, _ sc: Float = 1, _ sd: Float = 1) {
        v(a, nn, r * sa, g * sa, bl * sa, m); v(b, nn, r * sb, g * sb, bl * sb, m); v(c, nn, r * sc, g * sc, bl * sc, m)
        v(a, nn, r * sa, g * sa, bl * sa, m); v(c, nn, r * sc, g * sc, bl * sc, m); v(dd, nn, r * sd, g * sd, bl * sd, m)
    }

    func tri(_ a: V3, _ b: V3, _ c: V3, _ nn: V3, _ r: Float, _ g: Float, _ bl: Float, _ m: Float) {
        v(a, nn, r, g, bl, m); v(b, nn, r, g, bl, m); v(c, nn, r, g, bl, m)
    }

    /// Axis-aligned box, bottom vertices slightly darkened (baked contact AO).
    func box(_ mn: V3, _ mx: V3, _ r: Float, _ g: Float, _ b: Float, _ m: Float, aoBottom: Float = 0.82, skipBottom: Bool = true) {
        let x0 = mn.x, y0 = mn.y, z0 = mn.z, x1 = mx.x, y1 = mx.y, z1 = mx.z
        let lo = aoBottom
        quad(V3(x0, y0, z1), V3(x1, y0, z1), V3(x1, y1, z1), V3(x0, y1, z1), V3(0, 0, 1), r, g, b, m, lo, lo, 1, 1)
        quad(V3(x1, y0, z0), V3(x0, y0, z0), V3(x0, y1, z0), V3(x1, y1, z0), V3(0, 0, -1), r, g, b, m, lo, lo, 1, 1)
        quad(V3(x1, y0, z1), V3(x1, y0, z0), V3(x1, y1, z0), V3(x1, y1, z1), V3(1, 0, 0), r, g, b, m, lo, lo, 1, 1)
        quad(V3(x0, y0, z0), V3(x0, y0, z1), V3(x0, y1, z1), V3(x0, y1, z0), V3(-1, 0, 0), r, g, b, m, lo, lo, 1, 1)
        quad(V3(x0, y1, z1), V3(x1, y1, z1), V3(x1, y1, z0), V3(x0, y1, z0), V3.UP, r * 1.04, g * 1.04, b * 1.04, m)
        if !skipBottom { quad(V3(x0, y0, z0), V3(x1, y0, z0), V3(x1, y0, z1), V3(x0, y0, z1), V3(0, -1, 0), r, g, b, m) }
    }

    func build() -> Mesh { Mesh(d) }
}

/// Dynamic FX buffer: pos3 uv3 col4.
final class FxBatch {
    private var data: [Float]
    private var n = 0
    private let vbo: GLuint

    init(_ maxQuads: Int) {
        data = [Float](repeating: 0, count: maxQuads * 6 * 10)
        var b: GLuint = 0
        glGenBuffers(1, &b)
        vbo = b
        glBindBuffer(E(GL_ARRAY_BUFFER), vbo)
        glBufferData(E(GL_ARRAY_BUFFER), data.count * 4, nil, E(GL_DYNAMIC_DRAW))
    }

    func clear() { n = 0 }
    var empty: Bool { n == 0 }

    @inline(__always) private func v(_ p: V3, _ u: Float, _ vv: Float, _ s: Float, _ r: Float, _ g: Float, _ b: Float, _ a: Float) {
        data[n] = p.x; data[n + 1] = p.y; data[n + 2] = p.z
        data[n + 3] = u; data[n + 4] = vv; data[n + 5] = s
        data[n + 6] = r; data[n + 7] = g; data[n + 8] = b; data[n + 9] = a
        n += 10
    }

    func quad(_ a: V3, _ b: V3, _ c: V3, _ d: V3, _ shape: Float, _ r: Float, _ g: Float, _ bl: Float, _ al: Float) {
        if n + 60 > data.count { return }
        v(a, 0, 0, shape, r, g, bl, al); v(b, 1, 0, shape, r, g, bl, al); v(c, 1, 1, shape, r, g, bl, al)
        v(a, 0, 0, shape, r, g, bl, al); v(c, 1, 1, shape, r, g, bl, al); v(d, 0, 1, shape, r, g, bl, al)
    }

    func billboard(_ c: V3, _ right: V3, _ up: V3, _ size: Float, _ shape: Float, _ r: Float, _ g: Float, _ b: Float, _ a: Float) {
        let rr = right * size, uu = up * size
        quad(c - rr - uu, c + rr - uu, c + rr + uu, c - rr + uu, shape, r, g, b, a)
    }

    /// Camera-facing ribbon from p0 to p1.
    func ribbon(_ p0: V3, _ p1: V3, _ cam: V3, _ width: Float, _ shape: Float, _ r: Float, _ g: Float, _ b: Float, _ a: Float) {
        let side = (p1 - p0).cross(cam - p0).norm() * width
        quad(p0 - side, p0 + side, p1 + side, p1 - side, shape, r, g, b, a)
    }

    func draw() {
        if n == 0 { return }
        glBindBuffer(E(GL_ARRAY_BUFFER), vbo)
        data.withUnsafeBytes { glBufferSubData(E(GL_ARRAY_BUFFER), 0, n * 4, $0.baseAddress) }
        glEnableVertexAttribArray(0); glVertexAttribPointer(0, 3, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(0))
        glEnableVertexAttribArray(1); glVertexAttribPointer(1, 3, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(12))
        glEnableVertexAttribArray(2); glVertexAttribPointer(2, 4, E(GL_FLOAT), GLboolean(GL_FALSE), 40, off(24))
        glDisableVertexAttribArray(3)
        glDrawArrays(E(GL_TRIANGLES), 0, GLsizei(n / 10))
    }
}
