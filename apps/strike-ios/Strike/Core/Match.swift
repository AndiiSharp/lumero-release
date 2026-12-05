import Foundation

enum Difficulty: Int, CaseIterable {
    case EASY = 0, MEDIUM, HARD
    var label: String { ["LEICHT", "MITTEL", "SCHWER"][rawValue] }
    var reaction: Float { [0.78, 0.46, 0.26][rawValue] }
    var aimErr: Float { [7.5 * DEG, 4.0 * DEG, 2.0 * DEG][rawValue] }
    var spreadMul: Float { [2.4, 1.6, 1.15][rawValue] }
    var turnRate: Float { [140 * DEG, 230 * DEG, 340 * DEG][rawValue] }
    var coverChance: Float { [0.15, 0.5, 0.85][rawValue] }
    var flankChance: Float { [0.1, 0.35, 0.6][rawValue] }
    var hearing: Float { [16, 22, 28][rawValue] }
    var track: Float { [1.6, 2.6, 3.8][rawValue] }
}

enum Phase { case COUNTDOWN, LIVE, END }

/// 1.2 game modes. Raw value = settings index.
enum GameMode: Int, CaseIterable {
    case TEAM = 0, ROUNDS, DRILL
    var label: String { ["TEAM-GEFECHT", "AUSSCHALTUNG", "TRAINING"][rawValue] }
    var blurb: String {
        ["5 gegen 5 · Wiedereinstieg · bis 30 Ausschaltungen",
         "5 gegen 5 · kein Wiedereinstieg · 4 Rundensiege",
         "60 Sekunden · Gegner schießen nicht zurück · Treffer zählen"][rawValue]
    }
}

struct MatchConfig {
    var difficulty: Difficulty = .MEDIUM
    var weapon: WeaponId = .AR
    var scoreLimit = 30
    var timeLimit: Float = 240
    var seed: Int64 = 7
    var perTeam = 5
    var countdown: Float = 3
    var mode: GameMode = .TEAM
    var roundTime: Float = 75     // ROUNDS: one round, decided by survivors when it runs out

    static func forMode(_ mode: GameMode, _ difficulty: Difficulty, _ weapon: WeaponId, _ seed: Int64) -> MatchConfig {
        switch mode {
        case .TEAM: return MatchConfig(difficulty: difficulty, weapon: weapon, seed: seed)
        case .ROUNDS: return MatchConfig(difficulty: difficulty, weapon: weapon, scoreLimit: 4, timeLimit: 1e9, seed: seed, mode: .ROUNDS)
        case .DRILL: return MatchConfig(difficulty: difficulty, weapon: weapon, scoreLimit: 100000, timeLimit: 60, seed: seed, mode: .DRILL)
        }
    }
    /// Allies incl. the player / enemies.
    func teamSize(_ team: Int) -> Int { team == 0 && mode == .DRILL ? 1 : perTeam }
}

enum Ev {
    case shot(shooter: Int, from: V3, to: V3, weapon: WeaponId, hitActor: Bool)
    case impact(pos: V3, normal: V3)
    case damage(victim: Int, attacker: Int, amount: Float, zone: Zone, killed: Bool, at: V3)
    case kill(killer: Int, victim: Int, weapon: WeaponId, head: Bool)
    case reload(actor: Int)
    case step(actor: Int)
    case empty(actor: Int)
    case swap(actor: Int)
    case roundStart
    case roundEnd(winner: Int)
    /// ROUNDS: one round decided (team, or -1 draw); the match goes on unless roundEnd follows.
    case roundWon(team: Int, round: Int)
}

enum BotState { case PATROL, HOLD, ENGAGE, COVER, RELOAD_COVER, SEARCH, FLANK }

final class Brain {
    let rnd: JRandom
    var state = BotState.PATROL
    var path: [V3]? = nil
    var pathIdx = 0
    var goal: V3? = nil
    var target = -1
    var visible = false
    var lastKnown: V3? = nil
    var lastSeenAgo: Float = 99
    var reaction: Float = 0
    var errYaw: Float = 0, errPitch: Float = 0
    var burstLeft = 0
    var burstPause: Float = 0
    var holdT: Float = 0
    var thinkT: Float = 0
    var stuckClock: Float = 0, stuckX: Float = 0, stuckZ: Float = 0
    var stuckCount = 0
    var unseenT: Float = 99   // 1.2: seconds since the target was last actually SEEN (sound cues do not count)
    var strafe: Float = 1, strafeT: Float = 0
    var crouchWant = false
    var lookYaw: Float = 0
    var cover: CoverNode? = nil
    var coverT: Float = 0
    init(_ seed: Int64) { rnd = JRandom(seed) }
}

final class Actor {
    let id: Int, team: Int, isPlayer: Bool, name: String
    var x: Float = 0, y: Float = 0, z: Float = 0
    var vy: Float = 0
    var yaw: Float = 0, pitch: Float = 0
    var health: Float = 100
    var alive = true
    var respawnT: Float = 0, deathT: Float = 0
    var crouch: Float = 0
    var wantCrouch = false
    var walkPhase: Float = 0, moveBlend: Float = 0
    var kick: Float = 0, hitFlash: Float = 0, spawnProtect: Float = 0
    var speed: Float = 0
    var sprint = false
    let weapon: WeaponState
    let pose = Pose()
    var kills = 0, deaths = 0, shots = 0, hits = 0, heads = 0
    var brain: Brain? = nil
    var lastStepPhase = 0

    init(_ id: Int, _ team: Int, _ isPlayer: Bool, _ name: String, _ w: WeaponId) {
        self.id = id; self.team = team; self.isPlayer = isPlayer; self.name = name
        weapon = WeaponState(Weapons.of(w))
    }
    var feet: V3 { V3(x, y, z) }
    var eyeH: Float { lerp(1.62, 1.08, crouch) }
    var eye: V3 { V3(x, y + eyeH, z) }
    var chest: V3 { pose.pelvis + pose.up * 0.38 }
}

struct Trace { let t: Float, actor: Int, zone: Zone, normal: V3 }

/// Team deathmatch on Werkhof: player + 4 allies (Nordlicht) vs 5 bots (Suedwall). Pure logic.
final class Match {
    static let sharedMap = GameMap()
    static let NAMES = [["DU", "Falk", "Ilka", "Joris", "Mika", "Smilla"], ["Brann", "Tessa", "Kuno", "Reva", "Odo", "Lasse"]]
    static let RADIUS: Float = 0.36
    static let HEIGHT: Float = 1.8
    static let ENGAGE_MEMORY: Float = 0.6   // s a lost target keeps a bot engaged
    static let REACQUIRE: Float = 1.0       // s within which a re-sighted target needs no new reaction time

    let cfg: MatchConfig
    let map: GameMap
    let rnd: JRandom
    var actors: [Actor] = []
    var player: Actor { actors[0] }
    var phase = Phase.COUNTDOWN
    var countdown: Float
    var time: Float = 0
    var score = [0, 0]
    var winner = -1
    var events: [Ev] = []

    var moveX: Float = 0, moveY: Float = 0
    var fireHeld = false, adsHeld = false, autoFire = false, aimAssist = true
    var adsT: Float = 0
    var recoilP: Float = 0, recoilY: Float = 0, recoilSign: Float = 1
    var freezeBots = false
    var liveBots = Set<Int>()
    var bobPhase: Float = 0
    var autoFireDelay: Float = 0
    var assistTarget = -1
    var playerAmmo: [WeaponId: (Int, Int)] = [:]
    // ROUNDS
    var round = 1
    var roundT: Float = 0
    var mode: GameMode { cfg.mode }

    init(_ cfg: MatchConfig, _ map: GameMap = Match.sharedMap) {
        self.cfg = cfg
        self.map = map
        rnd = JRandom(cfg.seed)
        countdown = cfg.countdown
        var id = 0
        for team in 0...1 {
            for k in 0..<cfg.teamSize(team) {
                let isPlayer = team == 0 && k == 0
                let w: WeaponId = isPlayer ? cfg.weapon : (k % 3 == 2 ? .SMG : .AR)
                let a = Actor(id, team, isPlayer, Match.NAMES[team][k], w)
                if !isPlayer { a.brain = Brain(cfg.seed * 31 + Int64(id)) }
                actors.append(a)
                id += 1
            }
        }
        for a in actors { place(a, startSpawn(a)) }
        updatePoses()
    }

    private func startSpawn(_ a: Actor) -> V3 {
        let list = map.spawns[a.team]
        return list[(a.team == 0 ? a.id : a.id - cfg.teamSize(0)) % list.count]
    }

    func alive(_ team: Int) -> Int { actors.reduce(0) { $0 + ($1.team == team && $1.alive ? 1 : 0) } }

    /// Seconds left on the clock the HUD shows (match clock, or the round clock in ROUNDS).
    func timeLeft() -> Float { mode == .ROUNDS ? max(0, cfg.roundTime - roundT) : max(0, cfg.timeLimit - time) }

    private func place(_ a: Actor, _ p: V3) {
        a.x = p.x; a.z = p.z; a.y = map.supportHeight(p.x, p.z, 0.5)
        a.yaw = a.team == 0 ? PIf / 2 : -PIf / 2
        a.pitch = 0
        a.brain?.lookYaw = a.yaw
    }

    func enemyOf(_ a: Actor, _ b: Actor) -> Bool { a.team != b.team }

    func viewYaw() -> Float { player.yaw + recoilY }
    func viewPitch() -> Float { player.pitch + recoilP }
    func viewDir() -> V3 { forward(viewYaw(), viewPitch()) }

    func currentSpread(_ a: Actor? = nil) -> Float {
        let a = a ?? player
        let s = a.weapon.spec
        let base = lerp(s.spreadHip, s.spreadAds, adsT)
        let mv = clamp(a.speed / 4.5, 0, 1.3) * s.spreadMove * lerp(1, 0.35, adsT)
        let bloom = Float(min(a.weapon.shotsInBurst, 8)) * 0.12 * DEG * lerp(1, 0.4, adsT)
        return (base + mv + bloom) * lerp(1, 0.8, a.crouch)
    }

    /// Apply touch look in radians (already sensitivity-scaled).
    func look(_ dYaw: Float, _ dPitch: Float) {
        if !player.alive || phase == .END { return }
        let k: Float = aimAssist && assistTarget >= 0 ? 0.62 : 1
        player.yaw = wrapAngle(player.yaw + dYaw * k)
        player.pitch = clamp(player.pitch + dPitch * k, -1.35, 1.35)
    }

    func trace(_ shooter: Actor, _ o: V3, _ d: V3, _ range: Float) -> Trace {
        let tw = map.raycast(o, d, range)
        var lim = tw < 0 ? range : tw
        var normal = tw < 0 ? V3.UP : map.hitNormal
        var who = -1
        var zone = Zone.TORSO
        for a in actors {
            if a === shooter || !a.alive || !enemyOf(a, shooter) { continue }
            if !Body.near(a.pose, o, d) { continue }
            guard let h = Body.ray(a.pose, o, d) else { continue }
            if h.t < lim { lim = h.t; who = a.id; zone = h.zone; normal = -d }
        }
        return Trace(t: lim, actor: who, zone: zone, normal: normal)
    }

    private func fire(_ a: Actor, _ yaw: Float, _ pitch: Float, _ spread: Float) {
        let w = a.weapon
        if !w.canFire() {
            if w.mag == 0 && w.cooldown <= 0 && !w.reloading && w.swapT <= 0 {
                if a.isPlayer && w.semiReady { events.append(.empty(actor: a.id)) }
                w.semiReady = false
                if w.startReload() { events.append(.reload(actor: a.id)) }
            }
            return
        }
        w.mag -= 1
        w.cooldown += w.spec.interval
        if w.cooldown < 0 { w.cooldown = w.spec.interval }
        w.sinceShot = 0
        w.shotsInBurst += 1
        a.shots += 1
        a.kick = 1
        a.sprint = false
        let o = a.eye
        for _ in 0..<w.spec.pellets {
            let ang = rnd.nextFloat() * 2 * PIf
            // pellets: ring-ish pattern plus jitter, so a centred shotgun blast is reliable up close
            let rad = w.spec.pellets > 1 ? spread * (0.35 + 0.65 * sqrtf(rnd.nextFloat())) : sqrtf(rnd.nextFloat()) * spread
            let d = forward(yaw + cosf(ang) * rad, pitch + sinf(ang) * rad)
            let tr = trace(a, o, d, 140)
            let end = o + d * tr.t
            events.append(.shot(shooter: a.id, from: o, to: end, weapon: w.spec.id, hitActor: tr.actor >= 0))
            if tr.actor >= 0 {
                damage(actors[tr.actor], a, w.spec.damageAt(tr.t) * tr.zone.mul, tr.zone, end)
            } else if tr.t < 139 {
                events.append(.impact(pos: end, normal: tr.normal))
            }
        }
        for b in actors {
            guard let br = b.brain else { continue }
            if !b.alive || !enemyOf(a, b) || br.visible { continue }
            let dx = b.x - a.x, dz = b.z - a.z
            let hr = cfg.difficulty.hearing
            if dx * dx + dz * dz < hr * hr { br.lastKnown = a.feet; br.lastSeenAgo = 0.5 }
        }
        if a.isPlayer {
            let s = w.spec
            let adsMul = lerp(1, 0.75, adsT) * lerp(1, 0.85, a.crouch)
            recoilP += s.recoilUp * adsMul * (1 + 0.04 * Float(min(w.shotsInBurst, 10)))
            recoilSign = rnd.nextFloat() < 0.72 ? recoilSign : -recoilSign
            recoilY += s.recoilSide * adsMul * recoilSign * (0.4 + rnd.nextFloat() * 0.6)
            recoilP = min(recoilP, 7 * DEG)
            recoilY = clamp(recoilY, -2.5 * DEG, 2.5 * DEG)
        }
        if !w.spec.auto { w.semiReady = false }
        if w.mag == 0 && w.reserve > 0 && !a.isPlayer { if w.startReload() { events.append(.reload(actor: a.id)) } }
    }

    func damage(_ v: Actor, _ src: Actor, _ amount: Float, _ zone: Zone, _ at: V3) {
        if !v.alive || v.spawnProtect > 0 || phase != .LIVE {
            events.append(.damage(victim: v.id, attacker: src.id, amount: 0, zone: zone, killed: false, at: at)); return
        }
        src.hits += 1
        if zone == .HEAD { src.heads += 1 }
        v.health -= amount
        v.hitFlash = 1
        let killed = v.health <= 0
        events.append(.damage(victim: v.id, attacker: src.id, amount: amount, zone: zone, killed: killed, at: at))
        if let br = v.brain {
            if br.target < 0 || !br.visible { br.lastKnown = src.feet; br.lastSeenAgo = 0; br.lookYaw = yawTo(src.x - v.x, src.z - v.z) }
            if v.health < 55 && br.rnd.nextFloat() < cfg.difficulty.coverChance && br.state != .COVER { _ = seekCover(v, src.feet, .COVER) }
        }
        if killed {
            v.health = 0
            v.alive = false
            v.deathT = 0
            switch mode { case .TEAM: v.respawnT = 3.2; case .ROUNDS: v.respawnT = 1e9; case .DRILL: v.respawnT = 1.4 }
            v.deaths += 1
            src.kills += 1
            events.append(.kill(killer: src.id, victim: v.id, weapon: src.weapon.spec.id, head: zone == .HEAD))
            if mode == .ROUNDS {
                if alive(v.team) == 0 { roundOver(src.team) }
            } else {
                score[src.team] += 1
                if score[src.team] >= cfg.scoreLimit { end() }
            }
        }
    }

    /// ROUNDS: `team` takes the round (-1 = draw). Everyone comes back at the start spawns after the countdown.
    private func roundOver(_ team: Int) {
        if team >= 0 { score[team] += 1 }
        events.append(.roundWon(team: team, round: round))
        if team >= 0 && score[team] >= cfg.scoreLimit { end(); return }
        round += 1
        roundT = 0
        phase = .COUNTDOWN
        countdown = cfg.countdown + 1
        for a in actors { respawn(a, atStart: true) }
    }

    private func end() {
        if phase == .END { return }
        phase = .END
        winner = score[0] > score[1] ? 0 : (score[1] > score[0] ? 1 : -1)
        events.append(.roundEnd(winner: winner))
    }

    func forceEnd() { end() }

    func step(_ dtIn: Float) {
        let dt = clamp(dtIn, 0, 0.05)
        updatePoses()
        switch phase {
        case .COUNTDOWN:
            countdown -= dt
            if countdown <= 0 { phase = .LIVE; events.append(.roundStart) }
        case .LIVE:
            time += dt
            if mode == .ROUNDS {
                roundT += dt
                if roundT >= cfg.roundTime {
                    let a0 = alive(0), a1 = alive(1)
                    roundOver(a0 > a1 ? 0 : (a1 > a0 ? 1 : -1))
                }
            } else if time >= cfg.timeLimit { end() }
        case .END: break
        }
        let live = phase == .LIVE
        for a in actors { tickActor(a, dt, live) }
        stepPlayer(dt, live)
        if !freezeBots { for a in actors where a.brain != nil && a.alive { stepBot(a, dt, live) } }
        if freezeBots { for id in liveBots.sorted() { let a = actors[id]; if a.alive && a.brain != nil { stepBot(a, dt, live) } } }
        separate()
        updatePoses()
    }

    private func tickActor(_ a: Actor, _ dt: Float, _ live: Bool) {
        a.kick = max(0, a.kick - dt * 9)
        a.hitFlash = max(0, a.hitFlash - dt * 6)
        a.spawnProtect = max(0, a.spawnProtect - dt)
        a.crouch = approach(a.crouch, a.wantCrouch ? 1 : 0, dt * 6)
        if !a.alive {
            a.deathT = min(1, a.deathT + dt * 2.2)
            a.respawnT -= dt
            if a.respawnT <= 0 && phase != .END { respawn(a) }
            return
        }
        _ = a.weapon.tick(dt)
        let sup = map.supportHeight(a.x, a.z, a.y)
        if a.y > sup + 0.01 {
            a.vy -= 18 * dt
            a.y = max(sup, a.y + a.vy * dt)
        } else { a.y = sup; a.vy = 0 }
        if a.speed > 0.5 {
            a.walkPhase += dt * a.speed * 2.3
            let k = Int(a.walkPhase / PIf)
            if k != a.lastStepPhase { a.lastStepPhase = k; if a.crouch < 0.5 { events.append(.step(actor: a.id)) } }
        }
        a.moveBlend = approach(a.moveBlend, clamp(a.speed / 4, 0, 1), dt * 5)
    }

    func respawn(_ a: Actor, atStart: Bool = false) {
        let list = map.spawns[a.team]
        var best = atStart ? startSpawn(a) : list[0]
        var bestScore: Float = -1e9
        for p in list where !atStart {
            var minD: Float = 1e9
            var seen = false
            for e in actors where e.alive && enemyOf(a, e) {
                minD = min(minD, (e.feet - p).lenXZ())
                if map.lineOfSight(e.eye, p + V3(0, 1.5, 0)) { seen = true }
            }
            let s = minD - (seen ? 100 : 0) + rnd.nextFloat() * 3
            if s > bestScore { bestScore = s; best = p }
        }
        place(a, best)
        a.alive = true
        a.health = 100
        a.deathT = 0
        a.spawnProtect = 1.5
        a.weapon.refill()
        a.weapon.swapT = a.weapon.spec.swapTime
        a.wantCrouch = false
        if let b = a.brain { b.state = .PATROL; b.path = nil; b.target = -1; b.visible = false; b.lastKnown = nil; b.cover = nil }
        if a.isPlayer {
            recoilP = 0; recoilY = 0; adsT = 0
            // Respawn with the chosen primary and fresh ammo for both weapons. Before 1.0.1 the player came back
            // with whatever was in hand, and the other weapon kept its old (possibly empty) ammo for the rest of the match.
            playerAmmo.removeAll()
            a.weapon.spec = Weapons.of(cfg.weapon)
            a.weapon.refill()
            a.weapon.swapT = a.weapon.spec.swapTime
            a.weapon.shotsInBurst = 0
        }
    }

    private func stepPlayer(_ dt: Float, _ live: Bool) {
        let p = player
        let w = p.weapon
        if !p.alive { p.speed = 0; return }
        if p.brain != nil { return }   // autopilot (QA fast-forward)
        let wantAds = adsHeld && !w.reloading && w.swapT <= 0 && live
        adsT = approach(adsT, wantAds ? 1 : 0, dt / w.spec.adsTime)
        let mag = clamp(sqrtf(moveX * moveX + moveY * moveY), 0, 1)
        p.sprint = mag > 0.93 && moveY > 0.6 && adsT < 0.1 && !fireHeld && p.crouch < 0.2
        var spd: Float = 4.6 * w.spec.moveMul
        if p.sprint { spd = 6.4 * w.spec.moveMul }
        spd *= lerp(1, 0.55, adsT) * lerp(1, 0.5, p.crouch)
        let dir = flatForward(p.yaw) * moveY + flatRight(p.yaw) * moveX
        let k: Float = mag > 1e-3 ? min(1, mag / max(mag, 1e-3)) : 0
        let dx = dir.x * spd * dt * k
        let dz = dir.z * spd * dt * k
        let ox = p.x, oz = p.z
        if phase == .LIVE {
            let n = map.move(p.x, p.y, p.z, dx, dz, Match.RADIUS, Match.HEIGHT)
            p.x = n.0; p.z = n.1
        }
        p.speed = sqrtf((p.x - ox) * (p.x - ox) + (p.z - oz) * (p.z - oz)) / max(dt, 1e-4)
        bobPhase += dt * p.speed * 1.9
        assistTarget = -1
        if aimAssist {
            let vd = viewDir()
            var bestA: Float = (adsT > 0.5 ? 5 : 3.5) * DEG
            for e in actors where e.alive && enemyOf(p, e) {
                let to = e.chest - p.eye
                if to.len() > 45 { continue }
                let ang = acosf(clamp(to.norm().dot(vd), -1, 1))
                if ang < bestA && map.lineOfSight(p.eye, e.chest) { bestA = ang; assistTarget = e.id }
            }
            if assistTarget >= 0 && (fireHeld || p.speed > 0.5) {
                let e = actors[assistTarget]
                let ty = yawTo(e.chest.x - p.x, e.chest.z - p.z)
                p.yaw = approachAngle(p.yaw, ty - recoilY, 1.6 * DEG * dt * 4)
            }
        }
        var trigger = fireHeld
        if autoFire && live {
            let tr = trace(p, p.eye, viewDir(), 60)
            if tr.actor >= 0 { autoFireDelay += dt; if autoFireDelay > 0.06 { trigger = true } } else { autoFireDelay = 0 }
        }
        if !trigger { w.semiReady = true }
        if live && trigger && (w.spec.auto || w.semiReady) { fire(p, viewYaw(), viewPitch(), currentSpread(p)) }
        if w.sinceShot > 0.12 {
            let kk = expf(-dt * (w.sinceShot > 0.35 ? 14 : 5))
            recoilP *= kk; recoilY *= kk
        }
        w.triggerHeld = trigger
    }

    func requestReload() {
        let p = player
        if p.alive && p.weapon.startReload() { events.append(.reload(actor: p.id)); adsT = min(adsT, 0.3) }
    }

    func swapTo(_ id: WeaponId) {
        let p = player
        if !p.alive || p.weapon.spec.id == id { return }
        let old = p.weapon
        playerAmmo[old.spec.id] = (old.mag, old.reserve)
        old.spec = Weapons.of(id)
        if let st = playerAmmo[id] { old.mag = st.0; old.reserve = st.1 } else { old.mag = old.spec.mag; old.reserve = old.spec.reserve }
        old.reloadT = 0
        old.cooldown = 0
        old.swapT = old.spec.swapTime
        old.shotsInBurst = 0
        events.append(.swap(actor: p.id))
    }

    // ---------------- bots ----------------
    @discardableResult
    private func seekCover(_ a: Actor, _ threat: V3, _ st: BotState) -> Bool {
        guard let br = a.brain else { return false }
        var best: CoverNode? = nil
        var bd: Float = 1e9
        for c in map.covers {
            let dx = c.x - a.x, dz = c.z - a.z
            let d2 = dx * dx + dz * dz
            if d2 > 14 * 14 || d2 > bd { continue }
            let tx = threat.x - c.x, tz = threat.z - c.z
            if tx * c.nx + tz * c.nz > 0 { continue }
            let eyeY = c.y + (c.full ? 1.6 : 1.0)
            if map.lineOfSight(V3(threat.x, threat.y + 1.5, threat.z), V3(c.x, eyeY, c.z)) { continue }
            bd = d2; best = c
        }
        guard let b = best, let path = map.nav.path(a.feet, V3(b.x, b.y, b.z)) else { return false }
        br.cover = b
        br.path = path
        br.pathIdx = 0
        br.state = st
        br.coverT = 0
        return true
    }

    private func stepBot(_ a: Actor, _ dt: Float, _ live: Bool) {
        let br = a.brain!
        let d = cfg.difficulty
        let w = a.weapon
        if w.reserve < w.spec.mag { w.reserve += w.spec.mag }
        if !live { a.speed = 0; return }
        br.lastSeenAgo += dt
        br.unseenT += dt
        br.thinkT -= dt
        if br.thinkT <= 0 { br.thinkT = 0.1; perceive(a, br) }

        var moveTo: V3? = nil
        var speed: Float = 4.2 * w.spec.moveMul
        let tgt: Actor? = br.target >= 0 ? actors[br.target] : nil

        if br.visible, let tgt = tgt, tgt.alive {
            if br.state != .RELOAD_COVER && br.state != .COVER { br.state = .ENGAGE }
            br.lastKnown = tgt.feet
            br.lastSeenAgo = 0
            br.unseenT = 0
            let aim = tgt.chest + V3(0, d == .HARD && br.rnd.nextFloat() < 0.02 ? 0.3 : 0, 0)
            let ty = yawTo(aim.x - a.x, aim.z - a.z)
            let dh = sqrtf((aim.x - a.x) * (aim.x - a.x) + (aim.z - a.z) * (aim.z - a.z))
            let tp = pitchTo(aim.y - a.eye.y, dh)
            br.errYaw *= expf(-d.track * dt); br.errPitch *= expf(-d.track * dt)
            let wob = d.aimErr * 0.35
            let wantYaw = ty + br.errYaw + (br.rnd.nextFloat() - 0.5) * wob * 0.2
            a.yaw = approachAngle(a.yaw, wantYaw, d.turnRate * dt)
            a.pitch = approach(a.pitch, tp + br.errPitch, d.turnRate * dt * 0.7)
            br.reaction -= dt
            let aligned = abs(wrapAngle(ty - a.yaw)) < 6 * DEG
            if br.burstPause > 0 { br.burstPause -= dt }
            // 1.2: never fire through a team-mate standing in the line (bullets pass allies, but it looks broken); sidestep instead
            let blocked = aligned && allyInLine(a, (tgt.chest - a.eye).len())
            if blocked && br.strafeT > 0.15 { br.strafeT = 0.15 }
            if br.reaction <= 0 && aligned && !blocked && br.burstPause <= 0 && w.canFire() && a.spawnProtect <= 0 && mode != .DRILL {
                if br.burstLeft <= 0 { br.burstLeft = 3 + br.rnd.nextInt(d == .HARD ? 5 : 3) }
                fire(a, a.yaw, a.pitch, w.spec.spreadHip * 0.35 * d.spreadMul + (a.speed > 1 ? w.spec.spreadMove * 0.4 : 0))
                br.burstLeft -= 1
                if br.burstLeft <= 0 { br.burstPause = 0.22 + br.rnd.nextFloat() * (d == .EASY ? 0.7 : 0.4) }
            }
            if w.mag == 0 {
                if !(br.state == .RELOAD_COVER) && br.rnd.nextFloat() < d.coverChance + 0.2 && seekCover(a, tgt.feet, .RELOAD_COVER) {
                } else if w.startReload() { events.append(.reload(actor: a.id)) }
            }
            if br.state == .ENGAGE {
                br.strafeT -= dt
                if br.strafeT <= 0 {
                    br.strafeT = 0.5 + br.rnd.nextFloat() * 1.0
                    br.strafe = br.rnd.nextBoolean() ? 1 : -1
                    br.crouchWant = d != .EASY && br.rnd.nextFloat() < 0.25
                }
                a.wantCrouch = br.crouchWant
                let dist = (tgt.feet - a.feet).lenXZ()
                let side = flatRight(a.yaw) * br.strafe
                let fwd = flatForward(a.yaw)
                let adv: Float = dist > 20 ? 0.7 : (dist < 6 ? -0.4 : 0)
                moveTo = a.feet + (side + fwd * adv) * 2
                speed = 2.4
                if a.health < 45 && br.rnd.nextFloat() < d.coverChance * dt * 2 { seekCover(a, tgt.feet, .COVER) }
            }
        } else {
            a.wantCrouch = false
            // 1.2: short memory - a target that drops out of sight for a few frames keeps the bot engaged and aiming
            // at where it was; before, every flicker flipped ENGAGE <-> SEARCH and re-rolled the reaction
            if br.state == .ENGAGE, let lk0 = br.lastKnown, br.lastSeenAgo < Match.ENGAGE_MEMORY {
                a.yaw = approachAngle(a.yaw, yawTo(lk0.x - a.x, lk0.z - a.z), d.turnRate * 0.6 * dt)
            } else if br.state == .ENGAGE {
                br.state = br.lastKnown != nil ? (br.rnd.nextFloat() < d.flankChance ? .FLANK : .SEARCH) : .PATROL
                br.path = nil
            }
            if Float(w.mag) < Float(w.spec.mag) * 0.4 && !w.reloading && br.lastSeenAgo > 1.5 { if w.startReload() { events.append(.reload(actor: a.id)) } }
        }

        switch br.state {
        case .COVER, .RELOAD_COVER:
            if let c = br.cover {
                let atCover = (V3(c.x, a.y, c.z) - a.feet).lenXZ() < 0.6
                if atCover {
                    br.coverT += dt
                    a.wantCrouch = !c.full && !br.visible
                    if br.state == .RELOAD_COVER && !w.reloading && w.mag < w.spec.mag { if w.startReload() { events.append(.reload(actor: a.id)) } }
                    let done = br.state == .RELOAD_COVER ? (!w.reloading && br.coverT > 0.4) : br.coverT > 1.6 + br.rnd.nextFloat()
                    if done {
                        a.wantCrouch = false
                        br.state = br.lastKnown != nil ? (br.rnd.nextFloat() < d.flankChance ? .FLANK : .SEARCH) : .PATROL
                        br.path = nil
                        br.cover = nil
                    }
                } else { moveTo = follow(a, br) }
                speed = 4.6
            } else { br.state = .PATROL }
        case .ENGAGE: break
        case .SEARCH, .FLANK:
            if br.path == nil {
                if let lk = br.lastKnown, br.lastSeenAgo <= 9 {
                    var via: V3? = nil
                    if br.state == .FLANK {
                        var bestS: Float = -1e9
                        for pp in map.patrolPoints {
                            let toT = (lk - pp).lenXZ()
                            if toT < 5 || toT > 16 { continue }
                            let dirA = (lk - a.feet).norm(), dirP = (pp - a.feet).norm()
                            let s = -dirA.dot(dirP) * 4 - toT * 0.2 + br.rnd.nextFloat() * 2
                            if s > bestS { bestS = s; via = pp }
                        }
                    }
                    let p1 = via != nil ? map.nav.path(a.feet, via!) : nil
                    let p2 = map.nav.path(via ?? a.feet, lk)
                    if let p1 = p1, let p2 = p2 { br.path = p1 + p2 } else { br.path = p2 }
                    br.pathIdx = 0
                    if br.path == nil { br.state = .PATROL }
                } else { br.state = .PATROL }
            }
            if br.path != nil {
                moveTo = follow(a, br)
                if moveTo == nil { br.state = .HOLD; br.holdT = 1.5; br.path = nil; br.lastKnown = nil }
            }
        case .PATROL:
            if br.path == nil {
                let pts = map.patrolPoints
                var pick = pts[br.rnd.nextInt(pts.count)]
                for _ in 0...3 {
                    let c = pts[br.rnd.nextInt(pts.count)]
                    let push = a.team == 0 ? c.x : -c.x
                    if push > -6 || br.rnd.nextFloat() < 0.3 { pick = c; break }
                }
                br.goal = pick
                br.path = map.nav.path(a.feet, pick)
                br.pathIdx = 0
                if br.path == nil { br.holdT = 0.5; br.state = .HOLD }
            }
            if br.path != nil {
                moveTo = follow(a, br)
                if moveTo == nil {
                    br.path = nil
                    br.state = .HOLD
                    br.holdT = 1.0 + br.rnd.nextFloat() * 2.2
                    br.lookYaw = (a.team == 0 ? PIf / 2 : -PIf / 2) + (br.rnd.nextFloat() - 0.5) * 1.6
                }
            }
        case .HOLD:
            br.holdT -= dt
            a.yaw = approachAngle(a.yaw, br.lookYaw, d.turnRate * 0.4 * dt)
            a.pitch = approach(a.pitch, 0, dt)
            if br.holdT <= 0 { br.state = br.lastKnown != nil && br.lastSeenAgo < 6 ? .SEARCH : .PATROL }
        }

        let ox = a.x, oz = a.z
        if let mt = moveTo {
            let dx = mt.x - a.x, dz = mt.z - a.z
            let l = sqrtf(dx * dx + dz * dz)
            if l > 0.05 {
                let sp = speed * lerp(1, 0.5, a.crouch)
                let st = min(l, sp * dt)
                let n = map.move(a.x, a.y, a.z, dx / l * st, dz / l * st, Match.RADIUS, Match.HEIGHT)
                a.x = n.0; a.z = n.1
                if !br.visible {
                    // 1.2: when closing in on a last known position, check it instead of looking down the path
                    var face = yawTo(dx, dz)
                    if br.state == .SEARCH || br.state == .FLANK, let lk = br.lastKnown, (lk - a.feet).lenXZ() < 14,
                       map.lineOfSight(a.eye, lk + V3(0, 1.2, 0)) { face = yawTo(lk.x - a.x, lk.z - a.z) }
                    a.yaw = approachAngle(a.yaw, face, d.turnRate * 0.8 * dt)
                    a.pitch = approach(a.pitch, 0, dt)
                }
            }
        }
        a.speed = sqrtf((a.x - ox) * (a.x - ox) + (a.z - oz) * (a.z - oz)) / max(dt, 1e-4)
        br.stuckClock += dt
        if br.stuckClock > 1.0 {
            let moved = sqrtf((a.x - br.stuckX) * (a.x - br.stuckX) + (a.z - br.stuckZ) * (a.z - br.stuckZ))
            if moveTo != nil && moved < 0.25 && br.state != .ENGAGE {
                br.stuckCount += 1
                br.path = nil
                if br.stuckCount >= 2 { br.state = .PATROL; br.stuckCount = 0; br.lastKnown = nil }
            } else { br.stuckCount = 0 }
            br.stuckClock = 0; br.stuckX = a.x; br.stuckZ = a.z
        }
    }

    /// True if a living team-mate is within 0.6 m of the shot line in front of the target (margin for spread).
    private func allyInLine(_ a: Actor, _ dist: Float) -> Bool {
        let o = a.eye
        let d = forward(a.yaw, a.pitch)
        for b in actors where b !== a && b.alive && b.team == a.team {
            let rel = b.chest - o
            let s = rel.dot(d)
            if s <= 0.2 || s >= dist { continue }
            let perp = rel - d * s
            if perp.x * perp.x + perp.z * perp.z < 0.36 && abs(perp.y) < 1.0 { return true }
        }
        return false
    }

    private func follow(_ a: Actor, _ br: Brain) -> V3? {
        guard let p = br.path else { return nil }
        while br.pathIdx < p.count {
            let wp = p[br.pathIdx]
            let dx = wp.x - a.x, dz = wp.z - a.z
            if dx * dx + dz * dz < 0.45 * 0.45 { br.pathIdx += 1 } else { return wp }
        }
        return nil
    }

    private func perceive(_ a: Actor, _ br: Brain) {
        let d = cfg.difficulty
        var best = -1
        var bestD: Float = 1e9
        let eye = a.eye
        for e in actors where e.alive && enemyOf(a, e) {
            let dx = e.x - a.x, dz = e.z - a.z
            let dist = sqrtf(dx * dx + dz * dz)
            if dist > 60 { continue }
            let gap = abs(wrapAngle(yawTo(dx, dz) - a.yaw))
            let cone = (e.id == br.target && br.visible ? 75 : 55) * DEG
            let heard = dist < 7 && e.speed > 3 && e.crouch < 0.5
            if gap > cone && dist > 2.5 && !heard { continue }
            let seen = map.lineOfSight(eye, e.chest) || map.lineOfSight(eye, e.pose.head)
            if !seen { continue }
            if gap > cone && heard { br.lastKnown = e.feet; br.lastSeenAgo = 0; br.lookYaw = yawTo(dx, dz); continue }
            if dist < bestD { bestD = dist; best = e.id }
        }
        if best >= 0 {
            if best != br.target || (!br.visible && br.unseenT > Match.REACQUIRE) {   // 1.2: no fresh reaction roll after a short flicker
                br.reaction = d.reaction * (0.8 + br.rnd.nextFloat() * 0.45) + (actors[best].isPlayer ? 0.05 : 0)
                br.errYaw = (br.rnd.nextFloat() - 0.5) * 2 * d.aimErr * 2.5
                br.errPitch = (br.rnd.nextFloat() - 0.5) * 2 * d.aimErr
            }
            br.target = best
            br.visible = true
        } else {
            br.visible = false
            if br.lastKnown != nil && br.state == .PATROL && br.lastSeenAgo < 4 { br.state = .SEARCH; br.path = nil }
        }
    }

    private func separate() {
        for i in 0..<actors.count {
            let a = actors[i]
            if !a.alive { continue }
            for j in (i + 1)..<actors.count where j < actors.count {
                let b = actors[j]
                if !b.alive || abs(a.y - b.y) > 1 { continue }
                let dx = b.x - a.x, dz = b.z - a.z
                let d2 = dx * dx + dz * dz
                if d2 < 0.7 * 0.7 && d2 > 1e-6 {
                    let d = sqrtf(d2)
                    let push = (0.7 - d) * 0.5
                    let nx = dx / d * push, nz = dz / d * push
                    if !map.blocked(a.x - nx, a.y, a.z - nz, Match.RADIUS, Match.HEIGHT) { a.x -= nx; a.z -= nz }
                    if !map.blocked(b.x + nx, b.y, b.z + nz, Match.RADIUS, Match.HEIGHT) { b.x += nx; b.z += nz }
                }
            }
        }
    }

    func updatePoses() {
        for a in actors {
            Body.compute(a.pose, a.feet, a.yaw, a.pitch, a.crouch, a.walkPhase, a.moveBlend, a.alive ? 0 : a.deathT, a.kick)
        }
    }

    /// QA helper: put an actor at a spot facing a yaw.
    func put(_ a: Actor, _ x: Float, _ z: Float, _ yaw: Float, _ yHint: Float = 0) {
        a.x = x; a.z = z; a.y = map.supportHeight(x, z, yHint); a.yaw = yaw; a.pitch = 0
        a.brain?.lookYaw = yaw
        updatePoses()
    }

    func startNow() { phase = .LIVE; countdown = 0 }
}
