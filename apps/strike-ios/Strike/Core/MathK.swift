import Foundation

/// Immutable 3D vector. World: +Y up, yaw 0 looks along -Z, yaw grows to the right.
struct V3: Equatable {
    var x: Float, y: Float, z: Float
    init(_ x: Float, _ y: Float, _ z: Float) { self.x = x; self.y = y; self.z = z }
    static func + (a: V3, b: V3) -> V3 { V3(a.x + b.x, a.y + b.y, a.z + b.z) }
    static func - (a: V3, b: V3) -> V3 { V3(a.x - b.x, a.y - b.y, a.z - b.z) }
    static func * (a: V3, s: Float) -> V3 { V3(a.x * s, a.y * s, a.z * s) }
    static prefix func - (a: V3) -> V3 { V3(-a.x, -a.y, -a.z) }
    func dot(_ o: V3) -> Float { x * o.x + y * o.y + z * o.z }
    func cross(_ o: V3) -> V3 { V3(y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x) }
    func len() -> Float { sqrtf(dot(self)) }
    func lenXZ() -> Float { sqrtf(x * x + z * z) }
    func norm() -> V3 { let l = len(); return l < 1e-6 ? V3.ZERO : self * (1 / l) }
    static let ZERO = V3(0, 0, 0)
    static let UP = V3(0, 1, 0)
}

let PIf: Float = Float.pi
let DEG: Float = Float.pi / 180

@inline(__always) func clamp(_ v: Float, _ a: Float, _ b: Float) -> Float { max(a, min(b, v)) }
@inline(__always) func lerp(_ a: Float, _ b: Float, _ t: Float) -> Float { a + (b - a) * t }
func lerp(_ a: V3, _ b: V3, _ t: Float) -> V3 { V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)) }
func smooth(_ t: Float) -> Float { let c = clamp(t, 0, 1); return c * c * (3 - 2 * c) }

func wrapAngle(_ a: Float) -> Float {
    var r = a
    while r > PIf { r -= 2 * PIf }
    while r < -PIf { r += 2 * PIf }
    return r
}

/// Moves cur toward target by at most step (angles, wrap-aware).
func approachAngle(_ cur: Float, _ target: Float, _ step: Float) -> Float {
    let d = wrapAngle(target - cur)
    return abs(d) <= step ? target : wrapAngle(cur + step * (d > 0 ? 1 : -1))
}

func approach(_ cur: Float, _ target: Float, _ step: Float) -> Float {
    cur < target ? min(target, cur + step) : max(target, cur - step)
}

func forward(_ yaw: Float, _ pitch: Float) -> V3 {
    let cp = cosf(pitch)
    return V3(sinf(yaw) * cp, sinf(pitch), -cosf(yaw) * cp)
}

func flatForward(_ yaw: Float) -> V3 { V3(sinf(yaw), 0, -cosf(yaw)) }
func flatRight(_ yaw: Float) -> V3 { V3(cosf(yaw), 0, sinf(yaw)) }

/// Yaw that looks from a to b.
func yawTo(_ dx: Float, _ dz: Float) -> Float { atan2f(dx, -dz) }
func pitchTo(_ dy: Float, _ horiz: Float) -> Float { atan2f(dy, horiz) }

/// Axis-aligned box.
struct Aabb {
    var min: V3, max: V3
    init(_ mn: V3, _ mx: V3) { min = mn; max = mx }
    func contains(_ p: V3, _ pad: Float = 0) -> Bool {
        p.x >= min.x - pad && p.x <= max.x + pad && p.y >= min.y - pad && p.y <= max.y + pad &&
            p.z >= min.z - pad && p.z <= max.z + pad
    }
}

enum Ray {
    /// Set by the last successful aabb() call.
    static var lastNormal = V3.UP

    /// Slab test; returns entry distance in [0,maxT] or -1.
    static func aabb(_ o: V3, _ d: V3, _ b: Aabb, _ maxT: Float) -> Float {
        var tmin: Float = 0
        var tmax = maxT
        var n = V3.UP
        let ox = [o.x, o.y, o.z], dd = [d.x, d.y, d.z]
        let mn = [b.min.x, b.min.y, b.min.z], mx = [b.max.x, b.max.y, b.max.z]
        for i in 0..<3 {
            if abs(dd[i]) < 1e-8 {
                if ox[i] < mn[i] || ox[i] > mx[i] { return -1 }
            } else {
                let inv = 1 / dd[i]
                var t1 = (mn[i] - ox[i]) * inv
                var t2 = (mx[i] - ox[i]) * inv
                var sign: Float = -1
                if t1 > t2 { swap(&t1, &t2); sign = 1 }
                if t1 > tmin {
                    tmin = t1
                    n = i == 0 ? V3(sign, 0, 0) : (i == 1 ? V3(0, sign, 0) : V3(0, 0, sign))
                }
                if t2 < tmax { tmax = t2 }
                if tmin > tmax { return -1 }
            }
        }
        lastNormal = n
        return tmin
    }

    static func sphere(_ o: V3, _ d: V3, _ c: V3, _ r: Float) -> Float {
        let oc = o - c
        let b = oc.dot(d)
        let cc = oc.dot(oc) - r * r
        let h = b * b - cc
        if h < 0 { return -1 }
        let t = -b - sqrtf(h)
        return t >= 0 ? t : (cc <= 0 ? 0 : -1)
    }

    /// Ray (unit d) vs capsule segment pa-pb radius r.
    static func capsule(_ o: V3, _ d: V3, _ pa: V3, _ pb: V3, _ r: Float) -> Float {
        let ba = pb - pa, oa = o - pa
        let baba = ba.dot(ba), bard = ba.dot(d), baoa = ba.dot(oa), rdoa = d.dot(oa), oaoa = oa.dot(oa)
        let a = baba - bard * bard
        if a > 1e-7 {
            let b = baba * rdoa - baoa * bard
            let c = baba * oaoa - baoa * baoa - r * r * baba
            let h = b * b - a * c
            if h < 0 { return -1 }
            let t = (-b - sqrtf(h)) / a
            let y = baoa + t * bard
            if y > 0 && y < baba && t >= 0 { return t }
        }
        let s1 = sphere(o, d, pa, r), s2 = sphere(o, d, pb, r)
        if s1 < 0 { return s2 }
        if s2 < 0 { return s1 }
        return min(s1, s2)
    }
}

/// Deterministic random (java.util.Random compatible LCG) so bots behave like on Android.
final class JRandom {
    private var seed: Int64
    init(_ s: Int64) { seed = (s ^ 0x5DEECE66D) & ((1 << 48) - 1) }
    private func next(_ bits: Int) -> Int32 {
        seed = (seed &* 0x5DEECE66D &+ 0xB) & ((1 << 48) - 1)
        return Int32(truncatingIfNeeded: seed >> (48 - bits))
    }
    func nextFloat() -> Float { Float(next(24)) / Float(1 << 24) }
    func nextInt(_ bound: Int) -> Int {
        let b = Int32(bound)
        if (b & -b) == b { return Int((Int64(b) &* Int64(next(31))) >> 31) }
        var bits: Int32, val: Int32
        repeat { bits = next(31); val = bits % b } while bits &- val &+ (b &- 1) < 0
        return Int(val)
    }
    func nextBoolean() -> Bool { next(1) != 0 }
}
