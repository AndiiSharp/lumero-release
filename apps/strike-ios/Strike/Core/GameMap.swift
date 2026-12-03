import Foundation

/// Surface materials; the id drives procedural shading in the renderer.
enum Mat {
    static let GROUND: Float = 0
    static let CONCRETE: Float = 1
    static let CONTAINER: Float = 2
    static let WOOD: Float = 3
    static let METAL: Float = 4
    static let HAZARD: Float = 5
    static let BRICK: Float = 6
    static let PAINT: Float = 7
    static let LAMP: Float = 8
}

final class Solid {
    let box: Aabb, mat: Float, r: Float, g: Float, b: Float, blocks: Bool
    init(_ box: Aabb, _ mat: Float, _ r: Float, _ g: Float, _ b: Float, blocks: Bool = true) {
        self.box = box; self.mat = mat; self.r = r; self.g = g; self.b = b; self.blocks = blocks
    }
    var height: Float { box.max.y - box.min.y }
}

/// Ramp rising along X from height h0 at x0 to h1 at x1.
final class Ramp {
    let x0: Float, x1: Float, z0: Float, z1: Float, h0: Float, h1: Float
    init(_ x0: Float, _ x1: Float, _ z0: Float, _ z1: Float, _ h0: Float, _ h1: Float) {
        self.x0 = x0; self.x1 = x1; self.z0 = z0; self.z1 = z1; self.h0 = h0; self.h1 = h1
    }
    func contains(_ x: Float, _ z: Float) -> Bool { x >= min(x0, x1) && x <= max(x0, x1) && z >= z0 && z <= z1 }
    func heightAt(_ x: Float) -> Float { lerp(h0, h1, clamp((x - x0) / (x1 - x0), 0, 1)) }
}

struct CoverNode { let x: Float, z: Float, y: Float, nx: Float, nz: Float, full: Bool }

/// "Werkhof": dusk-lit industrial yard, 48 x 32 m, three lanes along X, two connectors, a raised loading dock.
/// Nordlicht spawns west (-X), Suedwall east (+X).
final class GameMap {
    let minX: Float = -24, maxX: Float = 24, minZ: Float = -16, maxZ: Float = 16
    var solids: [Solid] = []
    var decals: [Solid] = []
    var ramps: [Ramp] = []
    var lamps: [V3] = []
    var spawns: [[V3]] = [[], []]
    var patrolPoints: [V3] = []
    var nav: NavGrid!
    var covers: [CoverNode] = []
    var hitNormal = V3.UP

    init() {
        build()
        nav = NavGrid(self)
        nav.pruneUnreachable(spawns[0][0])
        buildCovers()
    }

    private func rgb(_ c: Int) -> (Float, Float, Float) {
        (Float((c >> 16) & 255) / 255, Float((c >> 8) & 255) / 255, Float(c & 255) / 255)
    }

    private func solid(_ x0: Float, _ z0: Float, _ x1: Float, _ z1: Float, _ h: Float, _ mat: Float, _ c: Int, _ y0: Float = 0) {
        let (r, g, b) = rgb(c)
        solids.append(Solid(Aabb(V3(min(x0, x1), y0, min(z0, z1)), V3(max(x0, x1), y0 + h, max(z0, z1))), mat, r, g, b))
    }

    private func decal(_ x0: Float, _ z0: Float, _ x1: Float, _ z1: Float, _ mat: Float, _ c: Int, _ y: Float = 0.005, _ h: Float = 0.01) {
        let (r, g, b) = rgb(c)
        decals.append(Solid(Aabb(V3(min(x0, x1), y, min(z0, z1)), V3(max(x0, x1), y + h, max(z0, z1))), mat, r, g, b, blocks: false))
    }

    private func crate(_ x: Float, _ z: Float, _ s: Float = 1.1, _ y: Float = 0) { solid(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s, Mat.WOOD, 0xA87A4A, y) }
    private func containerX(_ x: Float, _ z: Float, _ len: Float, _ c: Int, _ y: Float = 0) { solid(x - len / 2, z - 1.22, x + len / 2, z + 1.22, 2.6, Mat.CONTAINER, c, y) }
    private func containerZ(_ x: Float, _ z: Float, _ len: Float, _ c: Int, _ y: Float = 0) { solid(x - 1.22, z - len / 2, x + 1.22, z + len / 2, 2.6, Mat.CONTAINER, c, y) }
    private func barrier(_ x0: Float, _ z0: Float, _ x1: Float, _ z1: Float) { solid(x0, z0, x1, z1, 1.05, Mat.CONCRETE, 0xB8B2A6) }

    private func build() {
        let wall = 0x8A6A58
        let conc = 0x9C978E
        solid(minX - 1, minZ - 1, maxX + 1, minZ, 5, Mat.BRICK, wall)
        solid(minX - 1, maxZ, maxX + 1, maxZ + 1, 5, Mat.BRICK, wall)
        solid(minX - 1, minZ, minX, maxZ, 5, Mat.BRICK, wall)
        solid(maxX, minZ, maxX + 1, maxZ, 5, Mat.BRICK, wall)

        for sz: Float in [1, -1] {
            let za = 4 * sz, zb = 7.5 * sz
            solid(-17, za, -9.5, zb, 4.2, Mat.BRICK, wall)
            solid(-6, za, 6, zb, 4.2, Mat.BRICK, sz > 0 ? 0x7E6656 : 0x86705E)
            solid(9.5, za, 17, zb, 4.2, Mat.BRICK, wall)
            solid(-9.5, za, -9.3, zb, 2.2, Mat.HAZARD, 0xE2571E)
            solid(9.3, za, 9.5, zb, 2.2, Mat.HAZARD, 0xE2571E)
            solid(-6.2, za, -6, zb, 2.2, Mat.HAZARD, 0xE2571E)
            solid(6, za, 6.2, zb, 2.2, Mat.HAZARD, 0xE2571E)
        }

        // mid lane
        containerZ(-2.6, -1.2, 5.6, 0x3F6E8C)
        containerZ(2.6, 1.2, 5.6, 0x7A3A2E)
        crate(2.6, 2.6, 1.0, 2.6)
        containerX(-7.75, 0, 4.0, 0x4F6B4A)
        containerX(7.75, 0, 4.0, 0x8C5A2E)
        crate(-11.5, 2.3); crate(-11.5, 1.2, 1.0); crate(-11.5, 2.3, 0.9, 1.1)
        crate(11.5, -2.3); crate(11.5, -1.2, 1.0); crate(11.5, -2.3, 0.9, 1.1)

        // north lane: dock + ramp
        solid(-4.5, 11.2, 4.5, 16, 2.2, Mat.CONCRETE, conc)
        solid(-4.5, 11.15, 4.5, 11.2, 0.3, Mat.HAZARD, 0xE2571E, 1.9)
        ramps.append(Ramp(9.5, 4.5, 12.3, 15.2, 0, 2.2))
        solid(4.5, 12.1, 9.5, 12.3, 0.9, Mat.METAL, 0x5C6066, 0)
        solid(-4.3, 11.25, -0.8, 11.4, 1.0, Mat.METAL, 0x6A6E74, 2.2)
        solid(0.8, 11.25, 4.3, 11.4, 1.0, Mat.METAL, 0x6A6E74, 2.2)
        solid(-6.6, 10.4, -4.5, 11.2, 2.2, Mat.WOOD, 0xA87A4A)
        crate(-3.2, 14.6, 1.1, 2.2)
        crate(1.8, 15.2, 1.0, 2.2)
        solid(-8.6, 9.3, -7.0, 11.2, 2.6, Mat.WOOD, 0x9A7048)
        solid(6.2, 7.5, 7.8, 9.4, 2.6, Mat.WOOD, 0x9A7048)
        solid(-1.0, 7.5, 1.0, 8.6, 2.1, Mat.WOOD, 0xA87A4A)
        solid(12.2, 9.6, 13.6, 11.6, 2.4, Mat.WOOD, 0x9A7048)
        solid(-13.4, 7.5, -12.0, 9.4, 2.4, Mat.WOOD, 0x9A7048)
        crate(-15.2, 12.5); crate(15.0, 14.6, 1.2)
        containerZ(-19.5, 13.2, 5.0, 0x7A3A2E)
        containerZ(19.5, 13.0, 5.4, 0x3F6E8C)

        // south lane
        containerZ(-3.0, -12.9, 6.2, 0x8C5A2E)
        containerZ(3.0, -10.6, 6.2, 0x4F6B4A)
        containerX(-11.5, -8.72, 5, 0x3F6E8C)
        containerX(11.5, -14.78, 5, 0x7A3A2E)
        crate(-7.0, -14.8); crate(-6.0, -14.8, 1.0); crate(7.0, -8.4)
        barrier(-15.0, -13.4, -14.0, -11.4)
        barrier(14.0, -11.6, 15.0, -9.6)
        containerZ(19.5, -13.2, 5.0, 0x2E5A7A)
        containerZ(-19.5, -13.0, 5.4, 0x4F6B4A)

        // spawn plazas
        for s: Float in [-1, 1] {
            solid(24 * s, 0.5 * s, 21.0 * s, 2.5 * s, 2.8, Mat.BRICK, 0x8E7A66)
            solid(21.8 * s, -2.5 * s, 19.4 * s, -0.5 * s, 2.4, Mat.METAL, 0x4E5359)
            crate(19.0 * s, 9.6, 1.2)
            crate(19.0 * s, -9.6, 1.2)
            solid(17.0 * s, 4.0, 18.2 * s, 7.5, 4.2, Mat.BRICK, wall)
            solid(17.0 * s, -7.5, 18.2 * s, -4.0, 4.2, Mat.BRICK, wall)
        }

        // ground markings
        decal(-17, -0.08, 17, 0.08, Mat.PAINT, 0xD9C9A0)
        for z: Float in [9.6, -9.6] { decal(-17, z - 0.06, 17, z + 0.06, Mat.PAINT, 0xC8B890) }
        for s: Float in [-1, 1] {
            decal(22.6 * s - 0.6, -6.5, 22.6 * s + 0.6, -3.6, Mat.PAINT, s < 0 ? 0x4C7FA8 : 0xE2571E)
            decal(22.6 * s - 0.6, 3.6, 22.6 * s + 0.6, 6.5, Mat.PAINT, s < 0 ? 0x4C7FA8 : 0xE2571E)
            decal(7.75 * s - 1.75, 4.0, 7.75 * s + 1.75, 4.6, Mat.HAZARD, 0xE2571E)
            decal(7.75 * s - 1.75, -4.6, 7.75 * s + 1.75, -4.0, Mat.HAZARD, 0xE2571E)
        }

        for p in [V3(-14, 0, 7.75), V3(14, 0, -7.75), V3(-14, 0, -15.6), V3(14, 0, 15.6), V3(0, 0, 3.85), V3(0, 0, -3.85), V3(-23.6, 0, -6), V3(23.6, 0, 6)] {
            solid(p.x - 0.08, p.z - 0.08, p.x + 0.08, p.z + 0.08, 4.4, Mat.METAL, 0x34383C)
            lamps.append(V3(p.x, 4.5, p.z))
        }

        for z: Float in [-11, -6, 4, 7, 11] {
            spawns[0].append(V3(-22.3, 0, z == 4 ? -3.5 : z))
            spawns[1].append(V3(22.3, 0, z == 4 ? 3.5 : -z))
        }
        patrolPoints = [
            V3(-14, 0, 2.6), V3(-5, 0, 2.8), V3(0, 0, 0), V3(5, 0, -2.8), V3(14, 0, -2.6), V3(-14, 0, -2.6), V3(14, 0, 2.6),
            V3(-14, 0, 10.5), V3(-4, 0, 9.4), V3(4, 0, 10.2), V3(10.5, 0, 9.0), V3(16, 0, 11), V3(-16, 0, 14.5),
            V3(-14, 0, -11.5), V3(-5.5, 0, -9), V3(0, 0, -11.8), V3(5.5, 0, -14.5), V3(14, 0, -11.5), V3(16, 0, -15),
            V3(-7.75, 0, 5.75), V3(7.75, 0, 5.75), V3(-7.75, 0, -5.75), V3(7.75, 0, -5.75),
            V3(0, 2.2, 13.5), V3(-3, 2.2, 12.0), V3(3.2, 2.2, 12.0),
        ]
    }

    /// Height of the walkable surface under (x,z) reachable from feet height y (step 0.45 m).
    func supportHeight(_ x: Float, _ z: Float, _ y: Float, _ r: Float = 0) -> Float {
        var h: Float = 0
        for rp in ramps where rp.contains(x, z) { h = max(h, rp.heightAt(x)) }
        for s in solids {
            let b = s.box
            if x >= b.min.x - r && x <= b.max.x + r && z >= b.min.z - r && z <= b.max.z + r && b.max.y <= y + 0.45 {
                if r == 0 || (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z) { h = max(h, b.max.y) }
            }
        }
        return h
    }

    /// True if a body cylinder (radius r, height hgt) at feet (x,y,z) overlaps a solid.
    func blocked(_ x: Float, _ y: Float, _ z: Float, _ r: Float, _ hgt: Float) -> Bool {
        if x - r < minX || x + r > maxX || z - r < minZ || z + r > maxZ { return true }
        for s in solids where circleBox(x, z, r, s.box) && s.box.max.y > y + 0.45 && s.box.min.y < y + hgt { return true }
        return false
    }

    private func circleBox(_ x: Float, _ z: Float, _ r: Float, _ b: Aabb) -> Bool {
        let dx = x - clamp(x, b.min.x, b.max.x)
        let dz = z - clamp(z, b.min.z, b.max.z)
        return dx * dx + dz * dz < r * r
    }

    /// Slide a body from (x,z) by (dx,dz) with axis-separated collision. Returns new x,z.
    func move(_ x: Float, _ y: Float, _ z: Float, _ dx: Float, _ dz: Float, _ r: Float, _ hgt: Float) -> (Float, Float) {
        var nx = x, nz = z
        let steps = max(1, Int(max(abs(dx), abs(dz)) / 0.12) + 1)
        let sx = dx / Float(steps), sz = dz / Float(steps)
        var cy = y
        for _ in 0..<steps {
            if !blocked(nx + sx, cy, nz, r, hgt) { nx += sx }
            if !blocked(nx, cy, nz + sz, r, hgt) { nz += sz }
            let sup = supportHeight(nx, nz, cy)
            if sup >= cy - 0.5 { cy = sup }
        }
        return (nx, nz)
    }

    /// First blocking-solid hit along ray, -1 if none. Sets hitNormal.
    func raycast(_ o: V3, _ d: V3, _ maxT: Float) -> Float {
        var best: Float = -1
        var lim = maxT
        if d.y < -1e-5 {
            let tg = -o.y / d.y
            if tg >= 0 && tg <= lim { best = tg; lim = tg; hitNormal = V3.UP }
        }
        for s in solids {
            let t = Ray.aabb(o, d, s.box, lim)
            if t >= 0 { best = t; lim = t; hitNormal = Ray.lastNormal }
        }
        for rp in ramps {
            let tr = rampHit(o, d, rp, lim)
            if tr >= 0 { best = tr; lim = tr; hitNormal = V3.UP }
        }
        return best
    }

    private func rampHit(_ o: V3, _ d: V3, _ rp: Ramp, _ lim: Float) -> Float {
        let bb = Aabb(V3(min(rp.x0, rp.x1), 0, rp.z0), V3(max(rp.x0, rp.x1), max(rp.h0, rp.h1), rp.z1))
        let te = Ray.aabb(o, d, bb, lim)
        if te < 0 { return -1 }
        var t = te
        let end = min(lim, te + 8)
        while t < end {
            let p = o + d * t
            if rp.contains(p.x, p.z) && p.y < rp.heightAt(p.x) { return t }
            t += 0.1
        }
        return -1
    }

    func lineOfSight(_ a: V3, _ b: V3) -> Bool {
        let d = b - a
        let l = d.len()
        if l < 1e-4 { return true }
        return raycast(a, d * (1 / l), l - 0.05) < 0
    }

    private func buildCovers() {
        let g = nav!
        for j in 0..<g.h {
            for i in 0..<g.w {
                if !g.walk[g.idx(i, j)] { continue }
                let x = g.cx(i), z = g.cz(j), y = g.ht[g.idx(i, j)]
                for s in solids {
                    let b = s.box
                    if b.max.y - y < 0.95 || b.min.y > y + 0.3 { continue }
                    let dx = x - clamp(x, b.min.x, b.max.x)
                    let dz = z - clamp(z, b.min.z, b.max.z)
                    let dist = sqrtf(dx * dx + dz * dz)
                    if dist >= 0.3 && dist <= 0.75 && (i + j) % 2 == 0 {
                        covers.append(CoverNode(x: x, z: z, y: y, nx: dx / dist, nz: dz / dist, full: b.max.y - y > 1.7))
                        break
                    }
                }
            }
        }
    }

    func cell(_ x: Float, _ z: Float) -> Int { nav.cellOf(x, z) }
}

/// 0.5 m walkability grid with heights, used by A* and cover search.
final class NavGrid {
    unowned let map: GameMap
    let size: Float = 0.5
    let w: Int, h: Int
    var walk: [Bool]
    var ht: [Float]

    init(_ map: GameMap) {
        self.map = map
        w = Int((map.maxX - map.minX) / 0.5)
        h = Int((map.maxZ - map.minZ) / 0.5)
        walk = [Bool](repeating: false, count: w * h)
        ht = [Float](repeating: 0, count: w * h)
        for j in 0..<h {
            for i in 0..<w {
                let x = cx(i), z = cz(j)
                let y = map.supportHeight(x, z, 10, 0)
                ht[idx(i, j)] = y
                walk[idx(i, j)] = !map.blocked(x, y, z, 0.42, 1.7)
            }
        }
    }

    @inline(__always) func idx(_ i: Int, _ j: Int) -> Int { j * w + i }
    func cx(_ i: Int) -> Float { map.minX + (Float(i) + 0.5) * size }
    func cz(_ j: Int) -> Float { map.minZ + (Float(j) + 0.5) * size }
    func cellOf(_ x: Float, _ z: Float) -> Int {
        let i = min(max(Int(floorf((x - map.minX) / size)), 0), w - 1)
        let j = min(max(Int(floorf((z - map.minZ) / size)), 0), h - 1)
        return idx(i, j)
    }

    private func linked(_ a: Int, _ b: Int) -> Bool { walk[a] && walk[b] && abs(ht[a] - ht[b]) <= 0.36 }

    /// A* over 8-connected cells. Returns smoothed waypoint list in world space, or nil.
    func path(_ from: V3, _ to: V3) -> [V3]? {
        guard let s = nearestWalkable(cellOf(from.x, from.z), from.y),
              let g0 = nearestWalkable(cellOf(to.x, to.z), to.y) else { return nil }
        if s == g0 { return [V3(cx(g0 % w), ht[g0], cz(g0 / w))] }
        let n = w * h
        var gs = [Float](repeating: Float.greatestFiniteMagnitude, count: n)
        var came = [Int](repeating: -1, count: n)
        var closed = [Bool](repeating: false, count: n)
        let heap = MinHeap(n)
        gs[s] = 0
        heap.push(s, heur(s, g0))
        let gx = g0 % w, gz = g0 / w
        while heap.size > 0 {
            let c = heap.pop()
            if c == g0 { break }
            if closed[c] { continue }
            closed[c] = true
            let ci = c % w, cj = c / w
            for dj in -1...1 {
                for di in -1...1 {
                    if di == 0 && dj == 0 { continue }
                    let ni = ci + di, nj = cj + dj
                    if ni < 0 || nj < 0 || ni >= w || nj >= h { continue }
                    let nb = idx(ni, nj)
                    if closed[nb] || !linked(c, nb) { continue }
                    if di != 0 && dj != 0 && (!linked(c, idx(ni, cj)) || !linked(c, idx(ci, nj))) { continue }
                    let cost = gs[c] + (di != 0 && dj != 0 ? 1.4142 : 1)
                    if cost < gs[nb] {
                        gs[nb] = cost
                        came[nb] = c
                        heap.push(nb, cost + heur2(ni, nj, gx, gz))
                    }
                }
            }
        }
        if came[g0] < 0 { return nil }
        var cells: [Int] = []
        var c = g0
        while c != s { cells.append(c); c = came[c] }
        cells.append(s)
        cells.reverse()
        var out: [V3] = []
        var anchor = 0
        var k = 1
        while k < cells.count {
            if !walkLine(cells[anchor], cells[k]) {
                anchor = k - 1
                out.append(pt(cells[anchor]))
            }
            k += 1
        }
        out.append(pt(g0))
        return out
    }

    func pt(_ c: Int) -> V3 { V3(cx(c % w), ht[c], cz(c / w)) }

    private func heur(_ a: Int, _ b: Int) -> Float { heur2(a % w, a / w, b % w, b / w) }
    private func heur2(_ ai: Int, _ aj: Int, _ bi: Int, _ bj: Int) -> Float {
        let dx = Float(abs(ai - bi)), dz = Float(abs(aj - bj))
        return max(dx, dz) + 0.4142 * min(dx, dz)
    }

    func walkLine(_ a: Int, _ b: Int) -> Bool {
        let ax = cx(a % w), az = cz(a / w), bx = cx(b % w), bz = cz(b / w)
        let len = sqrtf((bx - ax) * (bx - ax) + (bz - az) * (bz - az))
        let n = max(1, Int(len / 0.2))
        var prev = a
        for k in 1...n {
            let t = Float(k) / Float(n)
            let x = ax + (bx - ax) * t, z = az + (bz - az) * t
            for ox: Float in [-0.2, 0.2] {
                for oz: Float in [-0.2, 0.2] {
                    let c = cellOf(x + ox, z + oz)
                    if !walk[c] || abs(ht[c] - ht[prev]) > 0.6 { return false }
                }
            }
            let c = cellOf(x, z)
            if !linked(prev, c) && prev != c { return false }
            prev = c
        }
        return true
    }

    func nearestWalkable(_ c: Int, _ y: Float) -> Int? {
        if walk[c] && abs(ht[c] - y) < 0.8 { return c }
        let ci = c % w, cj = c / w
        var best: Int? = nil
        var bd = Float.greatestFiniteMagnitude
        for r in 1...6 {
            for dj in -r...r {
                for di in -r...r {
                    let ni = ci + di, nj = cj + dj
                    if ni < 0 || nj < 0 || ni >= w || nj >= h { continue }
                    let k = idx(ni, nj)
                    if !walk[k] { continue }
                    let d = Float(di * di + dj * dj) + abs(ht[k] - y) * 4
                    if d < bd { bd = d; best = k }
                }
            }
            if best != nil { return best }
        }
        return nil
    }

    func isWalkable(_ x: Float, _ z: Float) -> Bool { walk[cellOf(x, z)] }

    /// Drops cells (crate/container tops) that cannot be reached from `from`.
    func pruneUnreachable(_ from: V3) {
        guard let s = nearestWalkable(cellOf(from.x, from.z), from.y) else { return }
        var seen = [Bool](repeating: false, count: w * h)
        var q = [Int](repeating: 0, count: w * h)
        var qh = 0, qt = 0
        q[qt] = s; qt += 1; seen[s] = true
        while qh < qt {
            let c = q[qh]; qh += 1
            let ci = c % w, cj = c / w
            for (di, dj) in [(1, 0), (-1, 0), (0, 1), (0, -1)] {
                let ni = ci + di, nj = cj + dj
                if ni < 0 || nj < 0 || ni >= w || nj >= h { continue }
                let nb = idx(ni, nj)
                if !seen[nb] && linked(c, nb) { seen[nb] = true; q[qt] = nb; qt += 1 }
            }
        }
        for k in 0..<(w * h) where !seen[k] { walk[k] = false }
    }
}

final class MinHeap {
    private var keys: [Int]
    private var pri: [Float]
    var size = 0
    init(_ cap: Int) {
        keys = [Int](repeating: 0, count: cap * 4 + 16)
        pri = [Float](repeating: 0, count: cap * 4 + 16)
    }
    func push(_ k: Int, _ p: Float) {
        if size >= keys.count { return }
        var i = size; size += 1
        keys[i] = k; pri[i] = p
        while i > 0 {
            let par = (i - 1) / 2
            if pri[par] <= pri[i] { break }
            sw(i, par); i = par
        }
    }
    func pop() -> Int {
        let r = keys[0]
        size -= 1
        keys[0] = keys[size]; pri[0] = pri[size]
        var i = 0
        while true {
            let l = 2 * i + 1, rr = l + 1
            var m = i
            if l < size && pri[l] < pri[m] { m = l }
            if rr < size && pri[rr] < pri[m] { m = rr }
            if m == i { break }
            sw(i, m); i = m
        }
        return r
    }
    private func sw(_ a: Int, _ b: Int) { keys.swapAt(a, b); pri.swapAt(a, b) }
}
