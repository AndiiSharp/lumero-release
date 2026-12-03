import Foundation

/// One skeleton, used for BOTH rendering and hit detection, so hitboxes are always where the visible body is.
final class Pose {
    var head = V3.ZERO, neck = V3.ZERO, pelvis = V3.ZERO
    var shL = V3.ZERO, shR = V3.ZERO
    var elL = V3.ZERO, elR = V3.ZERO
    var haL = V3.ZERO, haR = V3.ZERO
    var hipL = V3.ZERO, hipR = V3.ZERO
    var knL = V3.ZERO, knR = V3.ZERO
    var ftL = V3.ZERO, ftR = V3.ZERO
    var gunBack = V3.ZERO, gunFront = V3.ZERO
    var fwd = V3(0, 0, -1)
    var right = V3(1, 0, 0)
    var up = V3.UP

    static let HEAD_R: Float = 0.14
    static let TORSO_R: Float = 0.21
    static let ARM_R: Float = 0.075
    static let LEG_R: Float = 0.095
}

struct Hit { let t: Float; let zone: Zone }

enum Body {
    /// walk: cycle phase (radians), move 0..1 locomotion blend, death 0..1 fall progress, kick 0..1 fire recoil.
    static func compute(_ p: Pose, _ feet: V3, _ yaw: Float, _ pitch: Float, _ crouch: Float, _ walk: Float, _ move: Float, _ death: Float, _ kick: Float) {
        let f = flatForward(yaw)
        let r = flatRight(yaw)
        let fall = smooth(death) * 1.45
        let upv = V3.UP * cosf(fall) - f * sinf(fall)
        let fv = f * cosf(fall) + V3.UP * sinf(fall)
        p.fwd = fv; p.right = r; p.up = upv
        func at(_ side: Float, _ height: Float, _ fwdOff: Float) -> V3 { feet + r * side + upv * height + fv * fwdOff }

        let c = clamp(crouch, 0, 1)
        let pelvisH = lerp(0.98, 0.62, c)
        let chestLean = lerp(0.02, 0.16, c)
        let swing = sinf(walk) * 0.38 * move
        let lift = max(0, cosf(walk)) * 0.12 * move
        let lift2 = max(0, -cosf(walk)) * 0.12 * move
        p.pelvis = at(0, pelvisH, 0)
        p.neck = at(0, pelvisH + 0.52, chestLean)
        p.head = at(0, pelvisH + 0.70, chestLean + 0.02)
        p.hipL = at(-0.12, pelvisH - 0.04, 0)
        p.hipR = at(0.12, pelvisH - 0.04, 0)
        let kneeH = lerp(0.5, 0.42, c)
        let kneeF = lerp(0.04, 0.38, c)
        p.knL = at(-0.13, kneeH + lift, kneeF + swing * 0.55)
        p.knR = at(0.13, kneeH + lift2, kneeF - swing * 0.55)
        p.ftL = at(-0.14, 0.06 + lift * 0.6, swing * 0.7 + (c > 0.5 ? -0.05 : 0))
        p.ftR = at(0.14, 0.06 + lift2 * 0.6, -swing * 0.7 + (c > 0.5 ? 0.12 : 0))
        let shH = pelvisH + 0.44
        p.shL = at(-0.21, shH, chestLean)
        p.shR = at(0.21, shH, chestLean)
        let aimP = clamp(pitch, -1.0, 1.0) * (1 - smooth(death))
        let aimDir = (fv * cosf(aimP) + upv * sinf(aimP)).norm()
        let stock = at(0.13, shH - 0.04, chestLean + 0.12) - aimDir * (0.06 * kick)
        p.gunBack = stock
        p.gunFront = stock + aimDir * 0.72
        p.haR = stock + aimDir * 0.16 - upv * 0.06
        p.haL = stock + aimDir * 0.44 - upv * 0.05
        p.elR = lerp(p.shR, p.haR, 0.5) + r * 0.10 - upv * 0.14
        p.elL = lerp(p.shL, p.haL, 0.5) - r * 0.05 - upv * 0.16
    }

    /// Nearest hit of a ray against the pose, or nil.
    static func ray(_ p: Pose, _ o: V3, _ d: V3) -> Hit? {
        var best = Float.greatestFiniteMagnitude
        var zone = Zone.TORSO
        func test(_ t: Float, _ z: Zone) { if t >= 0 && t < best { best = t; zone = z } }
        test(Ray.sphere(o, d, p.head, Pose.HEAD_R), .HEAD)
        test(Ray.capsule(o, d, p.pelvis + p.up * 0.06, p.neck - p.up * 0.15, Pose.TORSO_R), .TORSO)
        test(Ray.capsule(o, d, p.shL, p.elL, Pose.ARM_R), .LIMB)
        test(Ray.capsule(o, d, p.elL, p.haL, Pose.ARM_R), .LIMB)
        test(Ray.capsule(o, d, p.shR, p.elR, Pose.ARM_R), .LIMB)
        test(Ray.capsule(o, d, p.elR, p.haR, Pose.ARM_R), .LIMB)
        test(Ray.capsule(o, d, p.hipL, p.knL, Pose.LEG_R), .LIMB)
        test(Ray.capsule(o, d, p.knL, p.ftL, Pose.LEG_R), .LIMB)
        test(Ray.capsule(o, d, p.hipR, p.knR, Pose.LEG_R), .LIMB)
        test(Ray.capsule(o, d, p.knR, p.ftR, Pose.LEG_R), .LIMB)
        if zone == .LIMB {
            let tt = Ray.capsule(o, d, p.pelvis + p.up * 0.06, p.neck - p.up * 0.15, Pose.TORSO_R)
            if tt >= 0 && tt - best < 0.55 { zone = .TORSO }
        }
        return best < Float.greatestFiniteMagnitude ? Hit(t: best, zone: zone) : nil
    }

    static func near(_ p: Pose, _ o: V3, _ d: V3) -> Bool {
        Ray.sphere(o, d, p.pelvis + p.up * 0.35, 1.25) >= 0 || (o - p.pelvis).len() < 1.3
    }

    static func minY(_ p: Pose) -> Float { min(min(p.ftL.y, p.ftR.y), p.head.y) }
}
