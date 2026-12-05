import Foundation

/// Scripted screenshot scenes (launch argument `-qa <scene>`, DEBUG builds only).
enum Qa {
    static var requested: String? {
        #if DEBUG
        let a = ProcessInfo.processInfo.arguments
        if let i = a.firstIndex(of: "-qa"), i + 1 < a.count { return a[i + 1] }
        #endif
        return nil
    }

    private static func clearArea(_ m: Match) {
        for a in m.actors where !a.isPlayer { m.put(a, a.team == 0 ? -23.2 : 23.2, -15.2 + Float(a.id % 5) * 0.9, 0) }
    }

    private static func aim(_ p: Actor, _ t: Actor, _ extraYaw: Float = 0) {
        let d = t.chest - p.eye
        p.yaw = yawTo(d.x, d.z) + extraYaw; p.pitch = pitchTo(d.y, d.lenXZ())
    }

    static func setup(_ r: GameRenderer, _ m: Match, _ scene: String) {
        let p = m.player
        switch scene {
        case "spawn":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -21.6, -6.2, PIf / 2 - 0.15)
            p.pitch = -0.05; p.spawnProtect = 0
        case "ads":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -16, 3.3, PIf / 2)
            m.put(m.actors[6], -7.0, 3.3, -PIf / 2)
            aim(p, m.actors[6])
            r.input.ads = true
        case "fight":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -15.5, 3.3, PIf / 2)
            let e = m.actors[6]
            m.put(e, -8.3, 3.2, -PIf / 2)
            m.liveBots.insert(6)
            aim(p, e, 0.02)
            p.spawnProtect = 0
            r.input.fire = true
        case "hit":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -15.5, 3.3, PIf / 2)
            m.put(m.actors[7], -8.0, 3.25, -PIf / 2)
            m.put(m.actors[8], -4.6, 3.45, -PIf / 2)
            aim(p, m.actors[7])
            r.input.ads = true; r.input.fire = true
        case "lineup":   // 1.2: readability check, three enemies at ~7 / 13 / 20 m down the mid lane, nobody fires
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -16, 3.3, PIf / 2)
            m.put(m.actors[6], -9, 2.6, -PIf / 2)
            m.put(m.actors[7], -3, 4.0, -PIf / 2 - 0.4)
            m.put(m.actors[8], 4, 2.9, -PIf / 2 + 0.3)
            p.yaw = PIf / 2; p.pitch = -0.02
        case "rounds":   // round 2 under way, two enemies and one ally down
            m.startNow()
            for a in m.actors where a.team == 1 { m.damage(a, p, 999, .TORSO, a.chest) }   // win round 1
            for _ in 0..<(60 * 5) { m.step(1 / 60) }
            m.damage(m.actors[5], p, 999, .TORSO, m.actors[5].chest)
            m.damage(m.actors[6], p, 999, .TORSO, m.actors[6].chest)
            m.damage(m.actors[2], m.actors[7], 999, .TORSO, m.actors[2].chest)
            m.freezeBots = true
            m.put(p, -16, 3.3, PIf / 2)
        case "roundsdead":   // player out, round goes on
            m.startNow(); m.freezeBots = true
            m.damage(p, m.actors[6], 999, .TORSO, p.chest)
            for _ in 0..<90 { m.step(1 / 60) }
        case "drill":
            m.startNow()
            m.put(p, -16, 3.3, PIf / 2)
            for _ in 0..<(60 * 6) { m.step(1 / 60) }
            m.events.removeAll()
        case "drillend":
            m.startNow(); r.simulate(61)
        case "dmr", "shotgun":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -16, 3.3, PIf / 2)
            m.put(m.actors[6], scene == "dmr" ? -2 : -11.5, 3.2, -PIf / 2)
            aim(p, m.actors[6])
            p.spawnProtect = 0
        case "dmrads":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -16, 3.3, PIf / 2)
            m.put(m.actors[6], 4, 2.9, -PIf / 2)
            let d = m.actors[6].pose.head - p.eye
            p.yaw = yawTo(d.x, d.z); p.pitch = pitchTo(d.y, d.lenXZ())
            r.input.ads = true
        case "score":
            m.startNow(); r.simulate(75); r.showScoreboard = true
        case "end":
            m.startNow(); r.simulate(200); m.forceEnd()
        case "dock":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, 1, 13.6, -PIf / 2 - 0.5, 2.2)
            p.pitch = -0.12
        case "lane":
            m.startNow(); m.freezeBots = true; clearArea(m)
            m.put(p, -14, -11.5, PIf / 2)
            m.put(m.actors[1], -9, -9.0, PIf / 2)
            m.put(m.actors[9], 1.5, -9.5, -PIf / 2)
        case "perf":
            m.startNow()   // normal round, all bots live: frame diagnostics run on top (GameViewController)
        default: break
        }
    }
}
