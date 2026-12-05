import Foundation
import OpenGLES
import UIKit

final class Input {
    var moveX: Float = 0, moveY: Float = 0
    var fire = false, ads = false, crouch = false
    var reloadReq = false, swapReq = false
    private var ly: Float = 0, lp: Float = 0
    func addLook(_ y: Float, _ p: Float) { ly += y; lp += p }
    func takeLook() -> (Float, Float) { let r = (ly, lp); ly = 0; lp = 0; return r }
    func reset() { moveX = 0; moveY = 0; fire = false; ads = false; crouch = false; reloadReq = false; swapReq = false; _ = takeLook() }
}

final class Haptics {
    private let settings: Settings
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    init(_ s: Settings) { settings = s; light.prepare(); medium.prepare(); heavy.prepare() }
    /// Same call shape as Android (duration ms, amplitude 1..255) mapped to impact styles.
    func pulse(_ ms: Int, _ amp: Int) {
        if !settings.haptics { return }
        let k = CGFloat(min(max(amp, 1), 255)) / 255
        if ms >= 40 || amp >= 200 { heavy.impactOccurred(intensity: max(0.6, k)) }
        else if ms >= 15 { medium.impactOccurred(intensity: max(0.4, k)) }
        else { light.impactOccurred(intensity: max(0.3, k)) }
    }
}

protocol UiBridge: AnyObject { func matchEnded() }

final class Particle {
    var shape: Float, pos: V3, vel: V3, life: Float; let max: Float; var size: Float; let grow: Float
    let r: Float, g: Float, b: Float, a: Float, add: Bool, grav: Float
    init(_ shape: Float, _ pos: V3, _ vel: V3, _ life: Float, _ max: Float, _ size: Float, _ grow: Float,
         _ r: Float, _ g: Float, _ b: Float, _ a: Float, _ add: Bool, _ grav: Float) {
        self.shape = shape; self.pos = pos; self.vel = vel; self.life = life; self.max = max; self.size = size; self.grow = grow
        self.r = r; self.g = g; self.b = b; self.a = a; self.add = add; self.grav = grav
    }
}
final class Tracer { let a: V3, b: V3; var t: Float; let w: Float, r: Float, g: Float, bl: Float
    init(_ a: V3, _ b: V3, _ t: Float, _ w: Float, _ r: Float, _ g: Float, _ bl: Float) { self.a = a; self.b = b; self.t = t; self.w = w; self.r = r; self.g = g; self.bl = bl } }
final class Hole { let p: V3, n: V3; var t: Float; init(_ p: V3, _ n: V3, _ t: Float) { self.p = p; self.n = n; self.t = t } }

/// Owns the match, renders world / actors / FX / viewmodel and feeds the HUD snapshot (port of the Android GameRenderer).
final class GameRenderer {
    enum Mode { case MENU, MATCH }

    var mode = Mode.MENU
    var paused = false
    var hud = HudSnap()
    var menuWeapon = WeaponId.AR
    var showScoreboard = false
    var hudHidden = false
    private(set) var match: Match? = nil

    // Frame diagnostics (QA scene "perf", DEBUG builds): skip parts of the frame and time CPU / GPU separately.
    struct PerfFlags { var noScene = false, noShadows = false, noFx = false }
    var perfFlags = PerfFlags()
    var perfMeasure = false
    private(set) var tSimMs: Double = 0, tCpuMs: Double = 0, tGpuMs: Double = 0, simSteps = 0
    let input = Input()

    private let settings: Settings, audio: Audio, haptics: Haptics
    weak var ui: UiBridge?

    private var lit: Program!, fxp: Program!
    private var world: Mesh!
    private var cubes: [Float: Mesh] = [:]
    private var alphaFx: FxBatch!, addFx: FxBatch!, shadowFx: FxBatch!, vmFx: FxBatch!

    private var proj = [Float](repeating: 0, count: 16)
    private var view = [Float](repeating: 0, count: 16)
    private var vp = [Float](repeating: 0, count: 16)
    private var vmProj = [Float](repeating: 0, count: 16)
    private var ident = [Float](repeating: 0, count: 16)
    private var model = [Float](repeating: 0, count: 16)
    private var gunM = [Float](repeating: 0, count: 16)
    private var tmpM = [Float](repeating: 0, count: 16)
    private var w = 1, h = 1
    private var aspect: Float = 1.7
    private var last: CFTimeInterval = 0
    private var fpsAcc: Float = 0, fpsN = 0, fps = 0
    private let rnd = JRandom(99)
    private var clock: Float = 0

    private var camPos = V3(0, 1.6, 0), camFwd = V3(0, 0, -1), camRight = V3(1, 0, 0), camUp = V3.UP
    private var vFov: Float = 50
    private var shake: Float = 0
    private var lookVelX: Float = 0, lookVelY: Float = 0
    private var swayX: Float = 0, swayY: Float = 0
    private var muzzleFlashT: Float = 0, muzzleRot: Float = 0
    private var muzzleWorld = V3.ZERO
    private var kickAnim: Float = 0

    private var parts: [Particle] = []
    private var tracers: [Tracer] = []
    private var holes: [Hole] = []
    private var flashes: [(V3, Float)] = []
    private var scheduled: [(Float, Audio.S)] = []

    private var feed: [KillLine] = []
    private var dmg: [DmgInd] = []
    private var hitT: Float = 0, hitHead = false, hitKill = false
    private var streak = 0, streakText = "", streakT: Float = 0
    private var endShownT: Float = -1
    private var stepAlt = false

    private let sun = V3(0.52, 0.62, 0.34).norm()
    private let sunCol: [Float] = [1.30, 1.06, 0.82]
    private let skyCol: [Float] = [0.50, 0.56, 0.70]
    private let gndCol: [Float] = [0.36, 0.30, 0.25]
    private let fogCol: [Float] = [0.78, 0.62, 0.50]

    init(_ settings: Settings, _ audio: Audio, _ haptics: Haptics) {
        self.settings = settings; self.audio = audio; self.haptics = haptics
        Mat4.identity(&ident)
    }

    // ---------------------------------------------------------------- match control
    func startMatch(_ cfg: MatchConfig, _ qa: String? = nil) {
        let m = Match(cfg)
        m.autoFire = settings.autoFire
        m.aimAssist = settings.aimAssist
        match = m
        parts.removeAll(); tracers.removeAll(); holes.removeAll(); feed.removeAll(); dmg.removeAll(); flashes.removeAll(); scheduled.removeAll()
        hitT = 0; streak = 0; streakT = 0; endShownT = -1
        input.reset()
        paused = false
        showScoreboard = false
        hudHidden = false
        mode = .MATCH
        if let qa = qa { Qa.setup(self, m, qa) }
    }

    func toMenu() {
        mode = .MENU
        match = nil
        paused = false
        showScoreboard = false
        input.reset()
    }

    func applySettings() {
        if let m = match { m.autoFire = settings.autoFire; m.aimAssist = settings.aimAssist }
    }

    /// Fast-forward the simulation headlessly (QA scenes).
    func simulate(_ seconds: Float, autopilot: Bool = true) {
        guard let m = match else { return }
        let n = Int(seconds * 60)
        if autopilot { m.player.brain = Brain(4242) }
        for _ in 0..<n { m.step(1 / 60); handleEvents(m, quiet: true) }
        m.player.brain = nil
        m.adsT = 0; m.recoilP = 0; m.recoilY = 0
        parts.removeAll(); tracers.removeAll(); flashes.removeAll(); hitT = 0; dmg.removeAll(); scheduled.removeAll()
    }

    // ---------------------------------------------------------------- GL lifecycle
    func surfaceCreated() {
        lit = Program(Shaders.LIT_VS, Shaders.LIT_FS)
        fxp = Program(Shaders.FX_VS, Shaders.FX_FS)
        let map = Match.sharedMap
        world = Models.world(map)
        cubes = Models.unitCubes()
        alphaFx = FxBatch(1200)
        addFx = FxBatch(1200)
        vmFx = FxBatch(64)
        shadowFx = FxBatch(800)
        buildShadows(map)
        last = CACurrentMediaTime()
    }

    func surfaceChanged(_ width: Int, _ height: Int) {
        w = max(1, width); h = max(1, height)
        aspect = Float(w) / Float(h)
    }

    private func buildShadows(_ map: GameMap) {
        shadowFx.clear()
        let off = V3(-sun.x / sun.y, 0, -sun.z / sun.y)
        func sweep(_ x0: Float, _ z0: Float, _ x1: Float, _ z1: Float, _ hgt: Float, _ y: Float) {
            let o = off * hgt
            let yy = y + 0.02
            let c = [V3(x0, yy, z0), V3(x1, yy, z0), V3(x1, yy, z1), V3(x0, yy, z1)]
            let c2 = c.map { $0 + o }
            shadowFx.quad(c[0], c[3], c[2], c[1], 5, 0, 0, 0, 1)
            shadowFx.quad(c2[0], c2[3], c2[2], c2[1], 5, 0, 0, 0, 1)
            for i in 0...3 {
                let j = (i + 1) % 4
                shadowFx.quad(c[i], c[j], c2[j], c2[i], 5, 0, 0, 0, 1)
                shadowFx.quad(c[i], c2[i], c2[j], c[j], 5, 0, 0, 0, 1)
            }
        }
        for s in map.solids {
            let b = s.box
            if b.min.x < map.minX - 0.5 || b.max.x > map.maxX + 0.5 || b.min.z < map.minZ - 0.5 || b.max.z > map.maxZ + 0.5 {
                sweep(max(b.min.x, map.minX - 0.01), max(b.min.z, map.minZ - 0.01), min(b.max.x, map.maxX + 0.01), min(b.max.z, map.maxZ + 0.01), b.max.y, 0)
                continue
            }
            if b.min.y > 0.05 {
                if abs(b.min.y - 2.2) < 0.05 { sweep(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y - b.min.y, 2.2) }
                continue
            }
            sweep(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y, 0)
        }
    }

    // ---------------------------------------------------------------- frame
    func drawFrame() {
        let now = CACurrentMediaTime()
        // 1.2: the game clock follows real time down to 5 fps (simulation in sub-steps), so a slow frame no longer
        // turns into slow motion. Above 0.2 s (stall, debugger) the rest is dropped.
        let real = min(0.2, Float(now - last))
        let dt = min(0.05, real)
        last = now
        clock += real
        fpsAcc += real; fpsN += 1
        if fpsAcc >= 0.5 { fps = Int(Float(fpsN) / fpsAcc); fpsAcc = 0; fpsN = 0 }

        let m = match
        let t0 = CACurrentMediaTime()
        if mode == .MATCH, let m = m {
            if !paused { stepMatch(m, real) } else { _ = input.takeLook() }
            setupMatchCamera(m, dt)
        } else { setupMenuCamera() }
        let t1 = CACurrentMediaTime()

        updateFx(paused ? 0 : real)
        renderScene(m)
        publishHud(m)
        let t2 = CACurrentMediaTime()
        if perfMeasure {
            glFinish()
            tSimMs = (t1 - t0) * 1000; tCpuMs = (t2 - t1) * 1000; tGpuMs = (CACurrentMediaTime() - t2) * 1000
        }
    }

    private func stepMatch(_ m: Match, _ real: Float) {
        let n = max(1, Int(ceilf(real / 0.034)))
        simSteps = n
        let sub = real / Float(n)
        applyInput(m, real)
        for _ in 0..<n {
            m.step(sub)
            handleEvents(m, quiet: false)
            tickScheduled(sub)
            checkEnd(m, sub)
        }
    }

    private func applyInput(_ m: Match, _ dt: Float) {
        let look = input.takeLook()
        let p = m.player
        m.moveX = input.moveX
        m.moveY = input.moveY
        m.fireHeld = input.fire
        m.adsHeld = input.ads
        p.wantCrouch = input.crouch
        if input.reloadReq { input.reloadReq = false; m.requestReload() }
        if input.swapReq {
            input.swapReq = false
            let cur = p.weapon.spec.id
            let primary = settings.weapon
            let secondary = Weapons.secondaryOf(primary)
            m.swapTo(cur == primary ? secondary : primary)
        }
        m.look(look.0, look.1)
        lookVelX = lerp(lookVelX, look.0 / max(dt, 1e-3), min(1, dt * 12))
        lookVelY = lerp(lookVelY, look.1 / max(dt, 1e-3), min(1, dt * 12))
    }

    private func tickScheduled(_ dt: Float) {
        var i = scheduled.count - 1
        while i >= 0 {
            let (t, s) = scheduled[i]
            let nt = t - dt
            if nt <= 0 { audio.play(s, 0.8); scheduled.remove(at: i) } else { scheduled[i] = (nt, s) }
            i -= 1
        }
    }

    private func checkEnd(_ m: Match, _ dt: Float) {
        if m.phase == .END {
            if endShownT < 0 { endShownT = 0 }
            endShownT += dt
            if endShownT > 1.6 && endShownT - dt <= 1.6 { ui?.matchEnded() }
        }
    }

    // ---------------------------------------------------------------- events
    private func handleEvents(_ m: Match, quiet: Bool) {
        let p = m.player
        sounded.removeAll(keepingCapacity: true)
        for ev in m.events {
            switch ev {
            case let .shot(shooterId, _, to, weapon, _):
                let shooter = m.actors[shooterId]
                let first = sounded.insert(shooterId).inserted   // a shotgun blast is several shot events: one sound, one kick
                let heavy = weapon == .SHOTGUN || weapon == .DMR
                if shooter.isPlayer {
                    muzzleFlashT = 0.055
                    muzzleRot = rnd.nextFloat() * 6.28
                    kickAnim = 1
                    shake = max(shake, heavy ? 0.5 : 0.25)
                    tracers.append(Tracer(muzzleWorld, to, 0, weapon == .SHOTGUN ? 0.01 : 0.018, 1, 0.86, 0.55))
                    if !quiet && first {
                        let (s, rate) = shotSound(weapon)
                        audio.play(s, 0.95, 0, rate * (0.97 + rnd.nextFloat() * 0.06))
                        haptics.pulse(heavy ? 22 : 9, heavy ? 160 : 60)
                    }
                } else {
                    let gf = shooter.pose.gunFront
                    flashes.append((gf, 0.06))
                    tracers.append(Tracer(gf, to, 0, 0.022, 1, 0.78, 0.45))
                    if !quiet && first {
                        let d = (shooter.feet - p.feet).len()
                        let vol = clamp(1.15 - d / 38, 0.1, 0.85)
                        let rel = wrapAngle(yawTo(shooter.x - p.x, shooter.z - p.z) - m.viewYaw())
                        let (s0, rate) = shotSound(weapon)
                        let s: Audio.S = d < 16 ? s0 : .FAR
                        audio.play(s, vol * 0.8, sinf(rel), (d < 16 ? rate : 1) * (0.94 + rnd.nextFloat() * 0.1))
                    }
                }
            case let .impact(pos, n):
                for _ in 0...4 {
                    let v = n * (1.5 + rnd.nextFloat() * 2) + V3(rnd.nextFloat() - 0.5, rnd.nextFloat(), rnd.nextFloat() - 0.5) * 2.5
                    parts.append(Particle(0, pos + n * 0.02, v, 0.18, 0.18, 0.025, 0, 1, 0.75, 0.4, 1, true, 9))
                }
                parts.append(Particle(3, pos + n * 0.05, n * 0.4 + V3(0, 0.25, 0), 0.7, 0.7, 0.12, 0.5, 0.55, 0.5, 0.45, 0.55, false, -0.2))
                holes.append(Hole(pos + n * 0.012, n, 0))
                if holes.count > 90 { holes.removeFirst() }
                if !quiet && (pos - p.feet).len() < 9 { audio.play(.IMPACT, 0.25) }
            case let .damage(victim, attacker, amount, zone, killed, at):
                let v = m.actors[victim]
                if attacker == p.id && amount > 0 {
                    hitT = 1; hitHead = zone == .HEAD; hitKill = killed
                    if !quiet {
                        audio.play(hitHead ? .HEAD : .HIT, hitHead ? 0.75 : 0.6)
                        haptics.pulse(killed ? 45 : 16, killed ? 255 : 140)
                    }
                }
                if amount > 0 {
                    for _ in 0...5 {
                        let dir = V3(rnd.nextFloat() - 0.5, rnd.nextFloat() * 0.8, rnd.nextFloat() - 0.5) * 2.2
                        parts.append(Particle(0, at, dir, 0.16, 0.16, 0.03, 0, 1, 0.9, 0.7, 1, true, 5))
                    }
                }
                if v.isPlayer && amount > 0 {
                    let a = m.actors[attacker]
                    dmg.append(DmgInd(angle: wrapAngle(yawTo(a.x - p.x, a.z - p.z) - m.viewYaw()), age: 0))
                    if dmg.count > 6 { dmg.removeFirst() }
                    shake = max(shake, 0.6)
                    if !quiet { audio.play(.HURT, 0.6); haptics.pulse(28, 180) }
                }
            case let .kill(killer, victim, weapon, head):
                let k = m.actors[killer], v = m.actors[victim]
                feed.insert(KillLine(killer: k.name, kTeam: k.team, victim: v.name, vTeam: v.team, weapon: Weapons.of(weapon).name, head: head, byPlayer: k.isPlayer, ofPlayer: v.isPlayer, age: 0), at: 0)
                if feed.count > 5 { feed.removeLast() }
                if k.isPlayer {
                    streak += 1
                    if head && streak < 2 { streakText = "KOPFTREFFER" }
                    else if streak == 2 { streakText = "DOPPEL-AUSSCHALTUNG" }
                    else if streak == 3 { streakText = "DREIFACH-AUSSCHALTUNG" }
                    else if streak >= 4 { streakText = "SERIE x\(streak)" }
                    else { streakText = "AUSGESCHALTET" }
                    streakT = 1.6
                    if !quiet { audio.play(.KILL, 0.7) }
                }
                if v.isPlayer { streak = 0 }
            case let .reload(actor):
                if actor == p.id && !quiet {
                    let r = p.weapon.spec.reload
                    audio.play(.MAG_OUT, 0.8)
                    scheduled.append((r * 0.55, .MAG_IN))
                    scheduled.append((r * 0.82, .BOLT))
                }
            case let .step(actor):
                if !quiet {
                    let a = m.actors[actor]
                    if a.isPlayer { stepAlt.toggle(); audio.play(stepAlt ? .STEP : .STEP2, 0.32, 0, 0.95 + rnd.nextFloat() * 0.1) }
                    else {
                        let d = (a.feet - p.feet).len()
                        if d < 14 {
                            let rel = wrapAngle(yawTo(a.x - p.x, a.z - p.z) - m.viewYaw())
                            audio.play(.STEP2, 0.35 * (1 - d / 14), sinf(rel), 0.9)
                        }
                    }
                }
            case .empty: if !quiet { audio.play(.EMPTY, 0.7) }
            case .swap: if !quiet { audio.play(.SWAP, 0.7) }
            case .roundStart: if !quiet { audio.play(.START, 0.6); haptics.pulse(30, 120) }
            case .roundEnd: if !quiet { audio.play(.END, 0.7) }
            case let .roundWon(team, round):
                if m.phase != .END {
                    streakText = team == 0 ? "RUNDE \(round) GEWONNEN" : (team == 1 ? "RUNDE \(round) VERLOREN" : "RUNDE \(round) UNENTSCHIEDEN")
                    streakT = 3.2; streak = 0
                    if !quiet { audio.play(team == 0 ? .KILL : .END, 0.7) }
                }
            }
        }
        m.events.removeAll(keepingCapacity: true)
    }

    private var sounded = Set<Int>()

    /// Precision rifle fully aimed: the HUD draws the scope, the 3D gun would only block the view.
    private func scoped(_ m: Match) -> Bool { m.player.weapon.spec.id == .DMR && m.adsT > 0.85 }

    /// Synth sample + playback rate per weapon (the two 1.2 weapons reuse samples at another pitch).
    private func shotSound(_ w: WeaponId) -> (Audio.S, Float) {
        switch w {
        case .AR: return (.AR, 1); case .SMG: return (.SMG, 1); case .PISTOL: return (.PISTOL, 1)
        case .DMR: return (.AR, 0.72); case .SHOTGUN: return (.PISTOL, 0.6)
        }
    }

    private func updateFx(_ dt: Float) {
        var i = parts.count - 1
        while i >= 0 {
            let q = parts[i]
            q.life -= dt
            if q.life <= 0 { parts.remove(at: i) } else {
                q.vel = q.vel - V3(0, q.grav * dt, 0)
                q.pos = q.pos + q.vel * dt
                q.size += q.grow * dt
            }
            i -= 1
        }
        tracers.forEach { $0.t += dt }
        tracers.removeAll { $0.t * 420 > ($0.b - $0.a).len() + 8 }
        flashes = flashes.compactMap { $0.1 - dt <= 0 ? nil : ($0.0, $0.1 - dt) }
        for hh in holes { hh.t += dt }
        muzzleFlashT = max(0, muzzleFlashT - dt)
        hitT = max(0, hitT - dt * 3.5)
        for k in dmg.indices { dmg[k].age += dt }
        dmg.removeAll { $0.age > 1.3 }
        for k in feed.indices { feed[k].age += dt }
        feed.removeAll { $0.age > 6 }
        streakT = max(0, streakT - dt)
        shake = max(0, shake - dt * 3)
        kickAnim = max(0, kickAnim - dt * 10)
    }

    // ---------------------------------------------------------------- cameras
    private func hFovToV(_ hDeg: Float) -> Float { 2 * atanf(tanf(hDeg * Float.pi / 360) / aspect) * 180 / Float.pi }

    private func setupMatchCamera(_ m: Match, _ dt: Float) {
        let p = m.player
        let zoom = lerp(1, p.weapon.spec.adsZoom, smooth(m.adsT))
        vFov = hFovToV(settings.fov) * zoom
        var yaw = m.viewYaw()
        var pitch = m.viewPitch()
        var eye = p.eye
        if !p.alive { deadT += dt } else { deadT = 0; specId = -1 }
        if let mate = spectateTarget(m) {
            // 1.2 AUSSCHALTUNG: out for the round -> follow a living team-mate over the shoulder (wall-clipped)
            let back = flatForward(mate.yaw) * -1
            let o = mate.eye + V3(0, 0.5, 0)
            let dir = (back + flatRight(mate.yaw) * 0.3 + V3(0, 0.3, 0)).norm()
            let hit = m.map.raycast(o, dir, 3.0)
            let want = o + dir * (hit < 0 ? 2.8 : max(0.3, hit - 0.25))
            let k: Float = specSnap ? 1 : min(1, dt * 8)
            specSnap = false
            specEye = specEye + (want - specEye) * k
            specYaw = specYaw + wrapAngle(mate.yaw - specYaw) * k
            eye = specEye; yaw = specYaw; pitch = mate.pitch * 0.6 - 0.1
            vFov = hFovToV(settings.fov)
        } else if !p.alive {
            eye = V3(p.x, p.y + lerp(1.6, 0.45, smooth(p.deathT)), p.z)
            pitch -= 0.25 * p.deathT
        } else {
            let bob = (1 - m.adsT) * min(1, p.speed / 4.5)
            eye = eye + V3(0, sinf(m.bobPhase * 2) * 0.035 * bob, 0) + flatRight(yaw) * (sinf(m.bobPhase) * 0.02 * bob)
        }
        if shake > 0 {
            let k: Float = UIAccessibility.isReduceMotionEnabled ? 0.0015 : 0.006   // "Bewegung reduzieren": much calmer camera
            yaw += (rnd.nextFloat() - 0.5) * shake * k
            pitch += (rnd.nextFloat() - 0.5) * shake * k
        }
        setCamera(eye, yaw, pitch)
    }

    private var deadT: Float = 0
    private var specId = -1
    private var specSnap = true
    private var specEye = V3(0, 0, 0)
    private var specYaw: Float = 0

    /// Living team-mate to watch (ROUNDS only, 1.6 s after going down); keeps the same one while it lives.
    private func spectateTarget(_ m: Match) -> Actor? {
        if m.mode != .ROUNDS || m.player.alive || deadT < 1.6 || m.phase != .LIVE { return nil }
        if specId >= 0, m.actors[specId].alive { return m.actors[specId] }
        guard let next = m.actors.first(where: { $0.team == 0 && !$0.isPlayer && $0.alive }) else { return nil }
        specId = next.id; specSnap = true
        return next
    }

    private func setupMenuCamera() {
        let t = clock * 0.06
        let eye = V3(sinf(t) * 19, 13 + sinf(t * 0.7) * 1.0, cosf(t) * 13)
        let target = V3(-2 + sinf(t) * 3, 0.5, 0)
        let d = (target - eye).norm()
        vFov = hFovToV(80)
        setCamera(eye, yawTo(d.x, d.z), asinf(d.y))
    }

    private func setCamera(_ eye: V3, _ yaw: Float, _ pitch: Float) {
        camPos = eye
        camFwd = forward(yaw, pitch)
        camRight = flatRight(yaw)
        camUp = camRight.cross(camFwd)
        Mat4.perspective(&proj, vFov, aspect, 0.05, 220)
        Mat4.lookAt(&view, eye, eye + camFwd, camUp)
        Mat4.mul(&vp, proj, view)
        Mat4.perspective(&vmProj, 54, aspect, 0.01, 10)
    }

    // ---------------------------------------------------------------- rendering helpers
    private func uMat(_ name: String, _ m: [Float]) { m.withUnsafeBufferPointer { glUniformMatrix4fv(lit.u(name), 1, GLboolean(GL_FALSE), $0.baseAddress) } }
    private func fxMat(_ m: [Float]) { m.withUnsafeBufferPointer { glUniformMatrix4fv(fxp.u("uVP"), 1, GLboolean(GL_FALSE), $0.baseAddress) } }

    private func litCommon(_ mode: Float) {
        glUseProgram(lit.id)
        uMat("uVP", vp)
        glUniform3f(lit.u("uCam"), camPos.x, camPos.y, camPos.z)
        glUniform3f(lit.u("uSun"), sun.x, sun.y, sun.z)
        glUniform3f(lit.u("uSunCol"), sunCol[0], sunCol[1], sunCol[2])
        glUniform3f(lit.u("uSky"), skyCol[0], skyCol[1], skyCol[2])
        glUniform3f(lit.u("uGnd"), gndCol[0], gndCol[1], gndCol[2])
        glUniform3f(lit.u("uFog"), fogCol[0], fogCol[1], fogCol[2])
        glUniform1f(lit.u("uFogD"), 0.012)
        glUniform4f(lit.u("uTint"), 1, 1, 1, 1)
        glUniform1f(lit.u("uMode"), mode)
        glUniform1f(lit.u("uFlash"), 0)
        glUniform3f(lit.u("uRim"), 0, 0, 0)
    }

    private func setLights(_ m: Match?) {
        let map = Match.sharedMap
        var pos = [Float](repeating: 0, count: 32)
        var col = [Float](repeating: 0, count: 24)
        var n = 0
        let lamps = map.lamps.sorted { ($0 - camPos).len() < ($1 - camPos).len() }
        for l in lamps.prefix(5) {
            pos[n * 4] = l.x; pos[n * 4 + 1] = l.y - 0.4; pos[n * 4 + 2] = l.z; pos[n * 4 + 3] = 2.2
            col[n * 3] = 1; col[n * 3 + 1] = 0.72; col[n * 3 + 2] = 0.42
            n += 1
        }
        if m != nil && muzzleFlashT > 0 {
            let p = muzzleWorld
            pos[n * 4] = p.x; pos[n * 4 + 1] = p.y; pos[n * 4 + 2] = p.z; pos[n * 4 + 3] = 4
            col[n * 3] = 1; col[n * 3 + 1] = 0.75; col[n * 3 + 2] = 0.4
            n += 1
        }
        for (fp, _) in flashes {
            if n >= 8 { break }
            pos[n * 4] = fp.x; pos[n * 4 + 1] = fp.y; pos[n * 4 + 2] = fp.z; pos[n * 4 + 3] = 3
            col[n * 3] = 1; col[n * 3 + 1] = 0.7; col[n * 3 + 2] = 0.35
            n += 1
        }
        pos.withUnsafeBufferPointer { glUniform4fv(lit.u("uLights"), 8, $0.baseAddress) }
        col.withUnsafeBufferPointer { glUniform3fv(lit.u("uLightCol"), 8, $0.baseAddress) }
        glUniform1i(lit.u("uLightN"), GLint(n))
    }

    private func renderScene(_ m: Match?) {
        glEnable(E(GL_DEPTH_TEST))
        glEnable(E(GL_CULL_FACE))
        glCullFace(E(GL_BACK))
        glFrontFace(E(GL_CCW))
        glClearColor(fogCol[0], fogCol[1], fogCol[2], 1)
        glClearStencil(0)
        glDepthMask(GLboolean(GL_TRUE))
        glClear(GLbitfield(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT))
        if perfFlags.noScene { return }

        // sky
        litCommon(3)
        Mat4.identity(&model)
        Mat4.translate(&model, camPos.x, camPos.y, camPos.z)
        Mat4.scale(&model, 150, 150, 150)
        uMat("uModel", model)
        glUniform1i(lit.u("uLightN"), 0)
        glDepthMask(GLboolean(GL_FALSE))
        glDisable(E(GL_CULL_FACE))
        cubes[Mat.CONCRETE]!.draw()
        glEnable(E(GL_CULL_FACE))
        glDepthMask(GLboolean(GL_TRUE))

        // world
        litCommon(0)
        setLights(m)
        uMat("uModel", ident)
        world.draw()

        // stencil ground shadows
        glUseProgram(fxp.id)
        fxMat(vp)
        glEnable(E(GL_BLEND))
        glDepthMask(GLboolean(GL_FALSE))
        glDisable(E(GL_CULL_FACE))
        glEnable(E(GL_STENCIL_TEST))
        glStencilFunc(E(GL_EQUAL), 0, 0xFF)
        glStencilOp(E(GL_KEEP), E(GL_KEEP), E(GL_INCR))
        glEnable(E(GL_POLYGON_OFFSET_FILL))
        glPolygonOffset(-2, -2)
        glBlendFunc(E(GL_CONSTANT_ALPHA), E(GL_ONE_MINUS_CONSTANT_ALPHA))
        glBlendColor(0, 0, 0, 0.34)
        if !perfFlags.noShadows { shadowFx.draw() }
        glBlendFunc(E(GL_ONE), E(GL_ONE_MINUS_SRC_ALPHA))
        glDisable(E(GL_STENCIL_TEST))

        // bullet holes + blob shadows
        alphaFx.clear()
        for hh in holes {
            let n = hh.n
            let t1 = (abs(n.y) > 0.9 ? V3(1, 0, 0) : V3.UP).cross(n).norm()
            let t2 = n.cross(t1)
            alphaFx.billboard(hh.p, t1, t2, 0.045, 6, 0.05, 0.05, 0.05, 0.85 * clamp(1 - (hh.t - 20) / 5, 0, 1))
        }
        if let m = m {
            for a in m.actors where !(a.isPlayer || (!a.alive && a.respawnT < 0.3)) {
                alphaFx.billboard(V3(a.x, a.y + 0.03, a.z), V3(1, 0, 0), V3(0, 0, -1), 0.55, 4, 0, 0, 0, 0.45)
            }
        }
        alphaFx.draw()
        glDisable(E(GL_POLYGON_OFFSET_FILL))
        glDepthMask(GLboolean(GL_TRUE))
        glDisable(E(GL_BLEND))
        glEnable(E(GL_CULL_FACE))

        // actors
        if let m = m {
            litCommon(1)
            setLights(m)
            for a in m.actors where !a.isPlayer && (a.alive || a.respawnT > 0.3) && (a.pose.head - camPos).len() > 0.7 { drawActor(a) }
        }

        // particles / tracers / flashes
        glUseProgram(fxp.id)
        fxMat(vp)
        glEnable(E(GL_BLEND))
        glDepthMask(GLboolean(GL_FALSE))
        glDisable(E(GL_CULL_FACE))
        alphaFx.clear(); addFx.clear()
        for q in parts {
            let a = q.a * (q.life / q.max)
            if q.add { addFx.billboard(q.pos, camRight, camUp, q.size, q.shape, q.r * a, q.g * a, q.b * a, a) }
            else { alphaFx.billboard(q.pos, camRight, camUp, q.size, q.shape, q.r, q.g, q.b, a) }
        }
        for t in tracers {
            let dir = t.b - t.a
            let len = dir.len()
            if len < 0.5 { continue }
            let dn = dir * (1 / len)
            let head = min(len, t.t * 420 + 1.2)
            let tail = max(0, head - 7)
            if tail >= len { continue }
            addFx.ribbon(t.a + dn * tail, t.a + dn * head, camPos, t.w, 1, t.r * 0.9, t.g * 0.9, t.bl * 0.9, 0.9)
        }
        for (fp, t) in flashes {
            let k = t / 0.06
            addFx.billboard(fp, camRight, camUp, 0.22 * (0.7 + k * 0.5), 2, 1 * k, 0.8 * k, 0.45 * k, k)
            addFx.billboard(fp, camRight, camUp, 0.5, 0, 0.6 * k, 0.4 * k, 0.15 * k, k * 0.6)
        }
        glBlendFunc(E(GL_ONE), E(GL_ONE_MINUS_SRC_ALPHA))
        if !perfFlags.noFx { alphaFx.draw() }
        glBlendFunc(E(GL_ONE), E(GL_ONE))
        if !perfFlags.noFx { addFx.draw() }
        glDepthMask(GLboolean(GL_TRUE))
        glDisable(E(GL_BLEND))
        glEnable(E(GL_CULL_FACE))

        // viewmodel pass: own depth, own projection, own lights
        glClear(GLbitfield(GL_DEPTH_BUFFER_BIT))
        if let m = m, m.player.alive, !scoped(m) { drawViewmodel(m) }
        else if mode == .MENU { drawMenuWeapon() }
    }

    private func seg(_ a: V3, _ b: V3, _ wd: Float, _ dp: Float, _ ref: V3, _ col: [Float], _ mat: Float, _ yOff: Float = 0) {
        var y = b - a
        let len = y.len()
        if len < 1e-4 { return }
        y = y * (1 / len)
        var x = ref.cross(y)
        if x.len() < 1e-3 { x = V3(1, 0, 0).cross(y) }
        x = x.norm()
        let z = x.cross(y)
        let c = (a + b) * 0.5
        model[0] = x.x * wd; model[1] = x.y * wd; model[2] = x.z * wd; model[3] = 0
        model[4] = y.x * len; model[5] = y.y * len; model[6] = y.z * len; model[7] = 0
        model[8] = z.x * dp; model[9] = z.y * dp; model[10] = z.z * dp; model[11] = 0
        model[12] = c.x; model[13] = c.y + yOff; model[14] = c.z; model[15] = 1
        uMat("uModel", model)
        glUniform4f(lit.u("uTint"), col[0], col[1], col[2], 1)
        cubes[mat]!.draw()
    }

    private let nordVest: [Float] = [0.30, 0.50, 0.66], suedVest: [Float] = [0.89, 0.34, 0.12]
    private let nordCloth: [Float] = [0.22, 0.25, 0.30], suedCloth: [Float] = [0.15, 0.14, 0.16]   // 1.2: charcoal, stands off brick/wood
    private let dark: [Float] = [0.12, 0.13, 0.14], glove: [Float] = [0.20, 0.19, 0.17], face: [Float] = [0.26, 0.25, 0.24]
    private let visorN: [Float] = [0.45, 0.85, 1.0], visorS: [Float] = [1.0, 0.7, 0.25]

    private func drawActor(_ a: Actor) {
        let p = a.pose
        let vest = a.team == 0 ? nordVest : suedVest
        let cloth = a.team == 0 ? nordCloth : suedCloth
        let yOff: Float = !a.alive ? -max(0, 0.9 - a.respawnT) * 1.2 : 0
        glUniform1f(lit.u("uFlash"), a.hitFlash)
        glUniform3f(lit.u("uRim"), vest[0] * 0.9, vest[1] * 0.9, vest[2] * 0.9)
        let f = p.fwd, up = p.up
        seg(p.hipL, p.knL, 0.17, 0.18, f, cloth, 11, yOff)
        seg(p.knL, p.ftL + up * 0.04, 0.15, 0.16, f, cloth, 11, yOff)
        seg(p.hipR, p.knR, 0.17, 0.18, f, cloth, 11, yOff)
        seg(p.knR, p.ftR + up * 0.04, 0.15, 0.16, f, cloth, 11, yOff)
        seg(p.ftL - up * 0.06 + f * 0.03, p.ftL + up * 0.06 + f * 0.03, 0.13, 0.27, f, dark, 9, yOff)
        seg(p.ftR - up * 0.06 + f * 0.03, p.ftR + up * 0.06 + f * 0.03, 0.13, 0.27, f, dark, 9, yOff)
        seg(p.knL - up * 0.05 + f * 0.07, p.knL + up * 0.07 + f * 0.07, 0.13, 0.06, f, dark, 9, yOff)
        seg(p.knR - up * 0.05 + f * 0.07, p.knR + up * 0.07 + f * 0.07, 0.13, 0.06, f, dark, 9, yOff)
        seg(p.pelvis - up * 0.1, p.pelvis + up * 0.12, 0.36, 0.22, f, cloth, 11, yOff)
        seg(p.pelvis + up * 0.08, p.neck, 0.40, 0.24, f, cloth, 11, yOff)
        seg(p.pelvis + up * 0.16, p.neck - up * 0.05, 0.43, 0.30, f, vest, 11, yOff)
        seg(p.pelvis + up * 0.2 + f * 0.16, p.pelvis + up * 0.34 + f * 0.16, 0.30, 0.05, f, dark, 9, yOff)
        seg(p.shL, p.elL, 0.12, 0.12, f, cloth, 11, yOff)
        seg(p.elL, p.haL, 0.105, 0.105, f, cloth, 11, yOff)
        seg(p.shR, p.elR, 0.12, 0.12, f, cloth, 11, yOff)
        seg(p.elR, p.haR, 0.105, 0.105, f, cloth, 11, yOff)
        seg(p.shL - up * 0.02, p.shL + up * 0.08, 0.15, 0.15, f, vest, 11, yOff)
        seg(p.shR - up * 0.02, p.shR + up * 0.08, 0.15, 0.15, f, vest, 11, yOff)
        seg(p.haL - (p.haL - p.elL).norm() * 0.04, p.haL + (p.haL - p.elL).norm() * 0.05, 0.09, 0.09, f, glove, 9, yOff)
        seg(p.haR - (p.haR - p.elR).norm() * 0.04, p.haR + (p.haR - p.elR).norm() * 0.05, 0.09, 0.09, f, glove, 9, yOff)
        seg(p.neck - up * 0.02, p.head - up * 0.08, 0.11, 0.11, f, face, 11, yOff)
        seg(p.head - up * 0.12, p.head + up * 0.10, 0.21, 0.24, f, face, 11, yOff)
        seg(p.head + up * 0.03, p.head + up * 0.17, 0.28, 0.31, f, vest.map { $0 * 0.8 }, 11, yOff)
        seg(p.head + f * 0.115 - up * 0.035, p.head + f * 0.115 + up * 0.045, 0.2, 0.035, f, a.team == 0 ? visorN : visorS, Mat.LAMP, yOff)
        let gd = (p.gunFront - p.gunBack).norm()
        seg(p.gunBack, p.gunFront, 0.055, 0.085, up, dark, 10, yOff)
        seg(p.gunBack + gd * 0.25 - up * 0.02, p.gunBack + gd * 0.25 - up * 0.17, 0.04, 0.06, f, dark, 9, yOff)
        glUniform1f(lit.u("uFlash"), 0)
    }

    /// Builds the gun matrix in camera space. Returns muzzle position in camera space.
    private func gunMatrix(_ m: Match, _ gm: GunModel) -> V3 {
        let p = m.player
        let w = p.weapon
        let t = smooth(m.adsT)
        let hip = V3(0.155, -0.165, -0.30)
        let ads = V3(0, 0, -gm.adsDist) - gm.sight
        var pos = lerp(hip, ads, t)
        let moving = min(1, p.speed / 4.5) * (1 - t * 0.85)
        pos = pos + V3(sinf(m.bobPhase) * 0.012 * moving, -abs(cosf(m.bobPhase)) * 0.012 * moving, 0)
        swayX = lerp(swayX, clamp(-lookVelX * 0.012, -0.03, 0.03), 0.15)
        swayY = lerp(swayY, clamp(lookVelY * 0.012, -0.03, 0.03), 0.15)
        pos = pos + V3(swayX * (1 - t * 0.8), swayY * (1 - t * 0.8), 0)
        let kick = p.kick
        pos = pos + V3(0, kick * 0.006, kick * lerp(0.035, 0.018, t))
        var rx = kick * lerp(3.5, 1.2, t)
        var ry = lerp(-3.0, 0, t)
        var rz: Float = 0
        if w.reloading {
            let k = 1 - w.reloadT / w.spec.reload
            let e = sinf(clamp(k, 0, 1) * PIf)
            rz += -32 * e; rx += -14 * e
            pos = pos + V3(-0.02 * e, -0.06 * e, 0.02 * e)
        }
        if w.swapT > 0 {
            let k = clamp(w.swapT / w.spec.swapTime, 0, 1)
            pos = pos + V3(0, -0.28 * k, 0); rx += -35 * k
        }
        if p.sprint { rz += 18; ry += 22; pos = pos + V3(0.02, -0.04, 0.04) }
        if p.crouch > 0.5 && t < 0.5 { rz += 4 }
        Mat4.identity(&gunM)
        Mat4.translate(&gunM, pos.x, pos.y, pos.z)
        Mat4.rotate(&gunM, ry, 0, 1, 0)
        Mat4.rotate(&gunM, rx, 1, 0, 0)
        Mat4.rotate(&gunM, rz, 0, 0, 1)
        return xform(gunM, gm.muzzle)
    }

    private func xform(_ mm: [Float], _ p: V3) -> V3 {
        let r = Mat4.mulV(mm, (p.x, p.y, p.z, 1))
        return V3(r.0, r.1, r.2)
    }

    private func drawGunParts(_ gm: GunModel, _ base: [Float], _ magDrop: Float, _ slideBack: Float, hands: Bool = true) {
        for pt in gm.parts {
            if !hands && pt.role == Part.HAND { continue }
            Mat4.identity(&tmpM)
            let dy: Float = pt.role == Part.MAG ? -magDrop : 0
            let dz: Float = pt.role == Part.SLIDE ? slideBack : 0
            Mat4.translate(&tmpM, pt.c.x, pt.c.y + dy, pt.c.z + dz)
            Mat4.scale(&tmpM, pt.s.x, pt.s.y, pt.s.z)
            Mat4.mul(&model, base, tmpM)
            uMat("uModel", model)
            glUniform4f(lit.u("uTint"), pt.r, pt.g, pt.b, 1)
            cubes[pt.mat]!.draw()
        }
    }

    private func drawArms(_ gm: GunModel, _ base: [Float]) {
        for s in gm.arms {
            var y = s.b - s.a
            let len = y.len()
            y = y * (1 / len)
            var x = V3(0, 0, -1).cross(y)
            if x.len() < 1e-3 { x = V3(1, 0, 0) }
            x = x.norm()
            let z = x.cross(y)
            let c = (s.a + s.b) * 0.5
            tmpM[0] = x.x * s.w; tmpM[1] = x.y * s.w; tmpM[2] = x.z * s.w; tmpM[3] = 0
            tmpM[4] = y.x * len; tmpM[5] = y.y * len; tmpM[6] = y.z * len; tmpM[7] = 0
            tmpM[8] = z.x * s.d; tmpM[9] = z.y * s.d; tmpM[10] = z.z * s.d; tmpM[11] = 0
            tmpM[12] = c.x; tmpM[13] = c.y; tmpM[14] = c.z; tmpM[15] = 1
            Mat4.mul(&model, base, tmpM)
            uMat("uModel", model)
            glUniform4f(lit.u("uTint"), Float((s.col >> 16) & 255) / 255, Float((s.col >> 8) & 255) / 255, Float(s.col & 255) / 255, 1)
            cubes[s.mat]!.draw()
        }
    }

    private func vmCommon() {
        litCommon(2)
        uMat("uVP", vmProj)
    }

    private func drawViewmodel(_ m: Match) {
        let p = m.player
        let w = p.weapon
        let gm = Models.gun(w.spec.id)
        let muzzleCam = gunMatrix(m, gm)
        let clip = Mat4.mulV(vmProj, (muzzleCam.x, muzzleCam.y, muzzleCam.z, 1))
        let nx = clip.0 / clip.3, ny = clip.1 / clip.3
        let th = tanf(vFov * Float.pi / 360)
        muzzleWorld = camPos + camFwd + camRight * (nx * th * aspect) + camUp * (ny * th)

        var magDrop: Float = 0
        if w.reloading {
            let k = 1 - w.reloadT / w.spec.reload
            if k >= 0.15 && k <= 0.6 { magDrop = 0.22 * sinf((k - 0.15) / 0.45 * PIf) }
        }
        let slide: Float = w.spec.id == .PISTOL ? (p.kick * 0.03 + (w.mag == 0 ? 0.03 : 0)) : 0
        vmCommon()
        glUniform1f(lit.u("uFlash"), muzzleFlashT > 0 ? 0.35 : 0)
        drawGunParts(gm, gunM, magDrop, slide)
        drawArms(gm, gunM)
        glUniform1f(lit.u("uFlash"), 0)

        glUseProgram(fxp.id)
        fxMat(vmProj)
        glEnable(E(GL_BLEND))
        glBlendFunc(E(GL_ONE), E(GL_ONE))
        glDepthMask(GLboolean(GL_FALSE))
        glDisable(E(GL_CULL_FACE))
        vmFx.clear()
        let r = V3(1, 0, 0), u = V3(0, 1, 0)
        if let d = gm.dot {
            let dc = xform(gunM, d)
            let k = 0.6 + 0.4 * smooth(m.adsT)
            vmFx.billboard(dc, r, u, 0.0022, 0, 1 * k, 0.12 * k, 0.08 * k, k)
            vmFx.billboard(dc, r, u, 0.006, 0, 0.5 * k, 0.03 * k, 0.02 * k, k * 0.5)
        }
        if muzzleFlashT > 0 {
            let k = muzzleFlashT / 0.055
            let c = muzzleCam
            let rr = V3(cosf(muzzleRot), sinf(muzzleRot), 0)
            let uu = V3(-sinf(muzzleRot), cosf(muzzleRot), 0)
            let sz = lerp(0.075, 0.05, m.adsT)
            vmFx.billboard(c, rr, uu, sz * (0.8 + 0.4 * k), 2, 1, 0.82, 0.5, 1)
            vmFx.billboard(c, r, u, sz * 1.8, 0, 0.7 * k, 0.45 * k, 0.18 * k, k)
            let fwdAxis = (xform(gunM, gm.muzzle + V3(0, 0, -0.1)) - c).norm()
            vmFx.ribbon(c, c + fwdAxis * sz * 1.6, V3.ZERO, sz * 0.45, 0, 1 * k, 0.7 * k, 0.3 * k, k)
        }
        vmFx.draw()
        glDepthMask(GLboolean(GL_TRUE))
        glDisable(E(GL_BLEND))
        glEnable(E(GL_CULL_FACE))
    }

    private func drawMenuWeapon() {
        let gm = Models.gun(menuWeapon)
        Mat4.identity(&gunM)
        Mat4.translate(&gunM, 0.36 * aspect / 2.17, 0.10, -0.85)
        Mat4.rotate(&gunM, 78 + sinf(clock * 0.45) * 22, 0, 1, 0)
        Mat4.rotate(&gunM, 6, 1, 0, 0)
        Mat4.translate(&gunM, 0, 0, 0.15)
        vmCommon()
        drawGunParts(gm, gunM, 0, 0, hands: false)
        glUseProgram(fxp.id)
        fxMat(vmProj)
        glEnable(E(GL_BLEND))
        glBlendFunc(E(GL_ONE), E(GL_ONE))
        glDepthMask(GLboolean(GL_FALSE))
        vmFx.clear()
        if let d = gm.dot { vmFx.billboard(xform(gunM, d), V3(1, 0, 0), V3.UP, 0.004, 0, 1, 0.12, 0.08, 1) }
        vmFx.draw()
        glDepthMask(GLboolean(GL_TRUE))
        glDisable(E(GL_BLEND))
    }

    // ---------------------------------------------------------------- HUD snapshot
    private func publishHud(_ m: Match?) {
        let s = HudSnap()
        s.fps = fps
        guard let m = m, mode == .MATCH else { hud = s; return }
        let p = m.player
        let w = p.weapon
        s.inMatch = true
        s.phase = m.phase == .COUNTDOWN ? 0 : (m.phase == .LIVE ? 1 : 2)
        s.countdown = m.countdown
        s.timeLeft = m.timeLeft()
        switch m.mode {
        case .TEAM: s.goal = "ZIEL \(m.cfg.scoreLimit)"
        case .ROUNDS: s.goal = "RUNDE \(m.round) · ZIEL \(m.cfg.scoreLimit)"
        case .DRILL: s.goal = "TRAINING · TREFFER ZÄHLEN"
        }
        s.deadText = m.mode == .ROUNDS ? "AUSGESCHIEDEN · noch \(m.alive(0)) im Team · \(m.alive(1)) Gegner" + (specId >= 0 && m.actors[specId].alive ? " · Sicht: \(m.actors[specId].name)" : "")
            : String(format: "AUSGESCHALTET · Wiedereinstieg in %.1f s", max(0, p.respawnT))
        s.scope = scoped(m)
        s.scoreN = m.score[0]; s.scoreS = m.score[1]; s.scoreLimit = m.cfg.scoreLimit
        s.health = p.health; s.alive = p.alive; s.respawnT = p.respawnT
        s.mag = w.mag; s.reserve = w.reserve; s.magSize = w.spec.mag
        s.weaponName = w.spec.name; s.weaponCls = w.spec.cls
        s.reloading = w.reloading ? 1 - w.reloadT / w.spec.reload : 0
        s.ads = m.adsT
        let th = tanf(vFov * Float.pi / 360)
        s.spreadPx = tanf(m.currentSpread()) / th * 0.5   // fraction of view height; HUD scales by its own height
        s.sprint = p.sprint
        s.hitT = hitT; s.hitHead = hitHead; s.hitKill = hitKill
        s.dmg = dmg
        s.feed = feed
        s.rows = m.actors.map { Row(name: $0.name, team: $0.team, kills: $0.kills, deaths: $0.deaths, isPlayer: $0.isPlayer, alive: $0.alive) }
        s.crouch = p.crouch > 0.5
        s.assist = m.assistTarget >= 0
        s.streakText = streakText; s.streakT = streakT
        s.protect = p.spawnProtect > 0
        hud = s
    }
}
