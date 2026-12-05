import Foundation

/// A part of a viewmodel in gun space (metres, -Z forward).
struct Part {
    let c: V3, s: V3, col: Int, mat: Float, role: Int
    var r: Float { Float((col >> 16) & 255) / 255 }
    var g: Float { Float((col >> 8) & 255) / 255 }
    var b: Float { Float(col & 255) / 255 }
    static let GUN = 0, MAG = 1, SLIDE = 2, HAND = 3
}

/// Arm segment in gun space (from a to b), drawn as an oriented box.
struct Seg { let a: V3, b: V3, w: Float, d: Float, col: Int, mat: Float }

struct GunModel {
    let parts: [Part]
    let arms: [Seg]
    let sight: V3    // point on the line of sight (camera centre in ADS)
    let muzzle: V3   // muzzle socket
    let dot: V3?     // red-dot reticle position (emissive)
    let adsDist: Float
}

enum Models {
    private static let POLY = 0x3A3E44, POLY2 = 0x4C525A, STEEL = 0x2A2E34, ACCENT = 0xE2571E
    private static let GLOVE = 0x8A7560, GLOVE2 = 0x6E5D4B, SLEEVE = 0x3D4239, CUFF = 0x4C7FA8

    private static func p(_ cx: Float, _ cy: Float, _ cz: Float, _ sx: Float, _ sy: Float, _ sz: Float, _ col: Int, _ mat: Float, _ role: Int = Part.GUN) -> Part {
        Part(c: V3(cx, cy, cz), s: V3(sx, sy, sz), col: col, mat: mat, role: role)
    }

    private static func rifleArms(_ gripZ: Float, _ foreZ: Float) -> [Seg] {
        [
            Seg(a: V3(0.028, -0.085, gripZ + 0.06), b: V3(0.15, -0.26, gripZ + 0.40), w: 0.085, d: 0.09, col: SLEEVE, mat: 11),
            Seg(a: V3(0.026, -0.082, gripZ + 0.055), b: V3(0.04, -0.10, gripZ + 0.085), w: 0.092, d: 0.096, col: CUFF, mat: 11),
            Seg(a: V3(-0.022, -0.07, foreZ + 0.04), b: V3(-0.17, -0.27, foreZ + 0.32), w: 0.08, d: 0.085, col: SLEEVE, mat: 11),
            Seg(a: V3(-0.024, -0.072, foreZ + 0.045), b: V3(-0.036, -0.09, foreZ + 0.07), w: 0.088, d: 0.092, col: CUFF, mat: 11),
        ]
    }

    /// Gloved hands: right hand wraps the grip, left hand cups the handguard.
    private static func rifleHands(_ gripZ: Float, _ gripY: Float, _ foreZ: Float, _ foreBottom: Float, _ foreHalfW: Float) -> [Part] {
        [
            p(0, gripY + 0.005, gripZ + 0.002, 0.052, 0.08, 0.062, GLOVE, 9, Part.HAND),
            p(0.004, gripY + 0.03, gripZ + 0.045, 0.056, 0.05, 0.05, GLOVE2, 9, Part.HAND),
            p(0.027, -0.028, gripZ - 0.03, 0.012, 0.014, 0.05, GLOVE, 9, Part.HAND),
            p(0, foreBottom - 0.016, foreZ, 0.07, 0.032, 0.10, GLOVE, 9, Part.HAND),
            p(-foreHalfW - 0.009, foreBottom + 0.022, foreZ - 0.004, 0.018, 0.05, 0.085, GLOVE2, 9, Part.HAND),
            p(foreHalfW + 0.007, foreBottom + 0.012, foreZ + 0.025, 0.014, 0.03, 0.04, GLOVE2, 9, Part.HAND),
        ]
    }

    static let AR = GunModel(
        parts: [
            p(0, 0, -0.06, 0.056, 0.072, 0.30, POLY, 9),
            p(0, 0.043, -0.08, 0.036, 0.014, 0.30, STEEL, 10),
            p(0, -0.004, -0.31, 0.062, 0.066, 0.22, POLY2, 9),
            p(0.0315, 0.012, -0.31, 0.003, 0.012, 0.13, ACCENT, 9),
            p(-0.0315, 0.012, -0.31, 0.003, 0.012, 0.13, ACCENT, 9),
            p(0, 0.006, -0.48, 0.022, 0.022, 0.14, STEEL, 10),
            p(0, 0.006, -0.565, 0.034, 0.034, 0.045, STEEL, 10),
            p(0, -0.105, -0.10, 0.044, 0.15, 0.072, POLY2, 9, Part.MAG),
            p(0, -0.178, -0.11, 0.048, 0.014, 0.08, STEEL, 10, Part.MAG),
            p(0, -0.075, 0.045, 0.038, 0.10, 0.046, POLY, 9),
            p(0, -0.022, 0.06, 0.012, 0.036, 0.07, STEEL, 10),
            p(0, -0.012, 0.20, 0.046, 0.072, 0.18, POLY2, 9),
            p(0, -0.02, 0.29, 0.05, 0.10, 0.02, POLY, 9),
            p(0.032, 0.0, -0.02, 0.008, 0.03, 0.05, STEEL, 10),
            p(0, 0.058, -0.07, 0.04, 0.016, 0.07, STEEL, 10),
            p(-0.023, 0.088, -0.07, 0.008, 0.046, 0.05, POLY, 9),
            p(0.023, 0.088, -0.07, 0.008, 0.046, 0.05, POLY, 9),
            p(0, 0.115, -0.07, 0.054, 0.008, 0.05, POLY, 9),
            p(0, 0.115, -0.095, 0.054, 0.008, 0.004, ACCENT, 9),
        ] + rifleHands(0.045, -0.075, -0.30, -0.037, 0.031),
        arms: rifleArms(0.045, -0.30),
        sight: V3(0, 0.088, -0.07),
        muzzle: V3(0, 0.006, -0.6),
        dot: V3(0, 0.088, -0.09),
        adsDist: 0.24)

    static let SMG = GunModel(
        parts: [
            p(0, 0, -0.05, 0.052, 0.07, 0.24, POLY2, 9),
            p(0, 0.04, -0.06, 0.034, 0.012, 0.22, STEEL, 10),
            p(0, -0.006, -0.22, 0.058, 0.058, 0.12, POLY, 9),
            p(0, 0.002, -0.32, 0.026, 0.026, 0.10, STEEL, 10),
            p(0, 0.002, -0.38, 0.036, 0.036, 0.03, STEEL, 10),
            p(0.03, 0.012, -0.20, 0.003, 0.01, 0.09, ACCENT, 9),
            p(-0.03, 0.012, -0.20, 0.003, 0.01, 0.09, ACCENT, 9),
            p(0, -0.12, -0.12, 0.034, 0.19, 0.05, STEEL, 10, Part.MAG),
            p(0, -0.07, 0.035, 0.036, 0.095, 0.044, POLY, 9),
            p(0, -0.02, 0.055, 0.012, 0.03, 0.06, STEEL, 10),
            p(0.018, -0.005, 0.16, 0.008, 0.02, 0.18, STEEL, 10),
            p(-0.018, -0.005, 0.16, 0.008, 0.02, 0.18, STEEL, 10),
            p(0, -0.02, 0.25, 0.046, 0.06, 0.015, POLY, 9),
            p(0, 0.054, -0.04, 0.038, 0.014, 0.06, STEEL, 10),
            p(-0.021, 0.08, -0.05, 0.006, 0.04, 0.04, POLY, 9),
            p(0.021, 0.08, -0.05, 0.006, 0.04, 0.04, POLY, 9),
            p(0, 0.103, -0.05, 0.048, 0.007, 0.04, POLY, 9),
        ] + rifleHands(0.035, -0.07, -0.22, -0.035, 0.029),
        arms: rifleArms(0.035, -0.22),
        sight: V3(0, 0.08, -0.05),
        muzzle: V3(0, 0.002, -0.40),
        dot: V3(0, 0.08, -0.068),
        adsDist: 0.24)

    static let PISTOL = GunModel(
        parts: [
            p(0, 0.03, -0.08, 0.032, 0.036, 0.19, STEEL, 10, Part.SLIDE),
            p(0.0165, 0.034, -0.04, 0.002, 0.02, 0.05, ACCENT, 9, Part.SLIDE),
            p(0, 0.0, -0.075, 0.03, 0.026, 0.16, POLY, 9),
            p(0, -0.06, 0.005, 0.03, 0.11, 0.046, POLY, 9),
            p(0, -0.11, 0.008, 0.032, 0.014, 0.05, STEEL, 10, Part.MAG),
            p(0, -0.015, -0.03, 0.01, 0.022, 0.045, STEEL, 10),
            p(-0.008, 0.053, 0.0, 0.007, 0.01, 0.008, STEEL, 10, Part.SLIDE),
            p(0.008, 0.053, 0.0, 0.007, 0.01, 0.008, STEEL, 10, Part.SLIDE),
            p(0, 0.052, -0.165, 0.004, 0.01, 0.006, ACCENT, 9, Part.SLIDE),
            p(0.004, -0.055, 0.008, 0.05, 0.09, 0.06, GLOVE, 9, Part.HAND),
            p(-0.03, -0.06, -0.005, 0.02, 0.085, 0.07, GLOVE2, 9, Part.HAND),
            p(0.022, -0.018, -0.035, 0.012, 0.012, 0.045, GLOVE, 9, Part.HAND),
        ],
        arms: [
            Seg(a: V3(0.02, -0.09, 0.05), b: V3(0.13, -0.24, 0.38), w: 0.085, d: 0.09, col: SLEEVE, mat: 11),
            Seg(a: V3(0.018, -0.085, 0.05), b: V3(0.03, -0.10, 0.08), w: 0.09, d: 0.095, col: CUFF, mat: 11),
            Seg(a: V3(-0.035, -0.08, 0.04), b: V3(-0.17, -0.25, 0.36), w: 0.08, d: 0.085, col: SLEEVE, mat: 11),
        ],
        sight: V3(0, 0.056, -0.08),
        muzzle: V3(0, 0.03, -0.18),
        dot: nil,
        adsDist: 0.30)

    /// 1.2 NADEL: long receiver, free-floating barrel, closed scope tube; the dot sits inside the tube.
    static let DMR = GunModel(
        parts: [
            p(0, 0, -0.08, 0.054, 0.07, 0.36, STEEL, 10),             // receiver
            p(0, -0.006, -0.36, 0.05, 0.056, 0.22, POLY, 9),          // handguard
            p(0.026, 0.006, -0.36, 0.003, 0.01, 0.16, ACCENT, 9),
            p(-0.026, 0.006, -0.36, 0.003, 0.01, 0.16, ACCENT, 9),
            p(0, 0.008, -0.60, 0.02, 0.02, 0.28, STEEL, 10),          // barrel
            p(0, 0.008, -0.75, 0.03, 0.03, 0.04, STEEL, 10),          // muzzle
            p(0, -0.10, -0.06, 0.05, 0.09, 0.08, POLY2, 9, Part.MAG),
            p(0, -0.075, 0.05, 0.038, 0.10, 0.046, POLY, 9),          // grip
            p(0, -0.022, 0.065, 0.012, 0.036, 0.07, STEEL, 10),
            p(0, -0.01, 0.22, 0.05, 0.08, 0.22, POLY2, 9),            // stock
            p(0, 0.03, 0.17, 0.03, 0.03, 0.10, POLY, 9),              // cheek rest
            p(0, -0.02, 0.33, 0.054, 0.11, 0.02, POLY, 9),
            // scope: rings + tube, open at both ends
            p(0, 0.052, -0.03, 0.03, 0.03, 0.016, STEEL, 10),
            p(0, 0.052, -0.14, 0.03, 0.03, 0.016, STEEL, 10),
            p(-0.026, 0.086, -0.085, 0.006, 0.05, 0.24, STEEL, 10),
            p(0.026, 0.086, -0.085, 0.006, 0.05, 0.24, STEEL, 10),
            p(0, 0.114, -0.085, 0.058, 0.006, 0.24, STEEL, 10),
            p(0, 0.058, -0.085, 0.058, 0.006, 0.24, STEEL, 10),
            p(0, 0.114, -0.205, 0.058, 0.006, 0.006, ACCENT, 9),
        ] + rifleHands(0.05, -0.075, -0.36, -0.034, 0.025),
        arms: rifleArms(0.05, -0.36),
        sight: V3(0, 0.086, -0.085),
        muzzle: V3(0, 0.008, -0.78),
        dot: V3(0, 0.086, -0.19),
        adsDist: 0.2)

    /// 1.2 BRECHER: fat barrel over a tube magazine, sliding pump, bead sight.
    static let SHOTGUN = GunModel(
        parts: [
            p(0, 0, -0.04, 0.056, 0.07, 0.22, POLY, 9),               // receiver
            p(0, 0.018, -0.36, 0.036, 0.036, 0.44, STEEL, 10),        // barrel
            p(0, -0.022, -0.32, 0.03, 0.03, 0.38, STEEL, 10),         // tube magazine
            p(0, -0.026, -0.30, 0.06, 0.05, 0.14, POLY2, 9, Part.SLIDE), // pump
            p(0.031, -0.02, -0.30, 0.003, 0.012, 0.1, ACCENT, 9, Part.SLIDE),
            p(0, 0.04, -0.57, 0.008, 0.01, 0.008, ACCENT, 9),         // bead
            p(0, 0.038, -0.06, 0.03, 0.008, 0.16, STEEL, 10),         // rib
            p(0, -0.075, 0.04, 0.04, 0.10, 0.048, POLY, 9),           // grip
            p(0, -0.022, 0.06, 0.012, 0.036, 0.07, STEEL, 10),
            p(0, -0.02, 0.20, 0.05, 0.08, 0.20, POLY2, 9),            // stock
            p(0, -0.03, 0.30, 0.054, 0.11, 0.02, POLY, 9),
            p(0, -0.05, -0.02, 0.03, 0.04, 0.05, STEEL, 10, Part.MAG),  // loading gate
        ] + rifleHands(0.04, -0.075, -0.30, -0.05, 0.03),
        arms: rifleArms(0.04, -0.30),
        sight: V3(0, 0.045, -0.05),
        muzzle: V3(0, 0.018, -0.59),
        dot: nil,
        adsDist: 0.26)

    static func gun(_ id: WeaponId) -> GunModel {
        switch id {
        case .AR: return AR; case .SMG: return SMG; case .PISTOL: return PISTOL
        case .DMR: return DMR; case .SHOTGUN: return SHOTGUN
        }
    }

    /// Unit cube with material baked in (actor parts / viewmodel parts get the mat via this table).
    static func unitCubes() -> [Float: Mesh] {
        var out: [Float: Mesh] = [:]
        for m in [Mat.CONCRETE, Mat.METAL, Mat.LAMP, 9, 10, 11, Mat.HAZARD] {
            let mb = MeshBuilder()
            mb.box(V3(-0.5, -0.5, -0.5), V3(0.5, 0.5, 0.5), 1, 1, 1, m, aoBottom: 1, skipBottom: false)
            out[m] = mb.build()
        }
        return out
    }

    /// Static world: ground, all solids, ramp, decals, backdrop skyline.
    static func world(_ map: GameMap) -> Mesh {
        let mb = MeshBuilder()
        let g: Float = 0.36
        mb.quad(V3(-90, 0, 90), V3(90, 0, 90), V3(90, 0, -90), V3(-90, 0, -90), V3.UP, g, g * 0.97, g * 0.93, Mat.GROUND)
        for s in map.solids { mb.box(s.box.min, s.box.max, s.r, s.g, s.b, s.mat) }
        for s in map.decals { mb.box(s.box.min, s.box.max, s.r, s.g, s.b, s.mat, aoBottom: 1) }
        for rp in map.ramps {
            let xl = min(rp.x0, rp.x1), xh = max(rp.x0, rp.x1)
            let hl = rp.x0 < rp.x1 ? rp.h0 : rp.h1
            let hh = rp.x0 < rp.x1 ? rp.h1 : rp.h0
            let c: Float = 0.6
            let nrm = V3(-(hh - hl), xh - xl, 0).norm()
            mb.quad(V3(xl, hl, rp.z1), V3(xh, hh, rp.z1), V3(xh, hh, rp.z0), V3(xl, hl, rp.z0), nrm, c, c * 0.98, c * 0.94, Mat.CONCRETE)
            mb.quad(V3(xl, 0, rp.z1), V3(xh, 0, rp.z1), V3(xh, hh, rp.z1), V3(xl, hl, rp.z1), V3(0, 0, 1), c, c, c, Mat.CONCRETE, 0.8, 0.8, 1, 1)
            mb.quad(V3(xh, 0, rp.z0), V3(xl, 0, rp.z0), V3(xl, hl, rp.z0), V3(xh, hh, rp.z0), V3(0, 0, -1), c, c, c, Mat.CONCRETE, 0.8, 0.8, 1, 1)
            let hz: Float = 0.15
            mb.quad(V3(xl, hl + 0.01, rp.z1), V3(xh, hh + 0.01, rp.z1), V3(xh, hh + 0.01, rp.z1 - hz), V3(xl, hl + 0.01, rp.z1 - hz), nrm, 0.89, 0.34, 0.12, Mat.HAZARD)
            mb.quad(V3(xl, hl + 0.01, rp.z0 + hz), V3(xh, hh + 0.01, rp.z0 + hz), V3(xh, hh + 0.01, rp.z0), V3(xl, hl + 0.01, rp.z0), nrm, 0.89, 0.34, 0.12, Mat.HAZARD)
        }
        for l in map.lamps {
            mb.box(V3(l.x - 0.35, l.y - 0.12, l.z - 0.18), V3(l.x + 0.35, l.y, l.z + 0.18), 0.2, 0.21, 0.22, Mat.METAL)
            mb.box(V3(l.x - 0.3, l.y - 0.14, l.z - 0.14), V3(l.x + 0.3, l.y - 0.12, l.z + 0.14), 1, 0.82, 0.55, Mat.LAMP, aoBottom: 1, skipBottom: false)
        }
        let back: [[Float]] = [
            [-40, -34, -10, -22, 11], [-8, -36, 14, -24, 14], [18, -38, 44, -22, 9],
            [-42, 22, -16, 36, 12], [-12, 24, 10, 40, 9], [14, 22, 40, 34, 15],
            [-46, -16, -32, 16, 10], [32, -14, 46, 18, 12],
        ]
        for b in back { mb.box(V3(b[0], 0, b[1]), V3(b[2], b[4], b[3]), 0.36, 0.33, 0.33, Mat.CONCRETE, aoBottom: 0.6) }
        for c in [V3(6, 0, -30), V3(-28, 0, 30), V3(36, 0, 26)] {
            mb.box(V3(c.x - 0.9, 0, c.z - 0.9), V3(c.x + 0.9, 24, c.z + 0.9), 0.45, 0.36, 0.32, Mat.BRICK, aoBottom: 0.6)
            mb.box(V3(c.x - 1.0, 20, c.z - 1.0), V3(c.x + 1.0, 20.6, c.z + 1.0), 0.85, 0.85, 0.82, Mat.CONCRETE)
        }
        return mb.build()
    }
}
