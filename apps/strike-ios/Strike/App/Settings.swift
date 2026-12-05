import Foundation

final class Settings {
    private let d = UserDefaults.standard

    var sens: Float, adsSens: Float, fov: Float
    var autoFire: Bool, aimAssist: Bool
    var volume: Float
    var haptics: Bool, leftHand: Bool
    var quality: Int          // 0 Leistung, 1 Ausgewogen, 2 Hoch
    var weapon: WeaponId
    var difficulty: Difficulty
    var showFps: Bool
    var controlsHintSeen: Bool   // new in 1.0.1 (key "hintControls"); all 1.0 keys are read unchanged
    var mode: GameMode           // new in 1.2 (key "mode")
    var bestDrill: Int           // new in 1.2: best TRAINING score (hits)

    init() {
        let d = UserDefaults.standard
        func f(_ k: String, _ def: Float) -> Float { d.object(forKey: k) == nil ? def : d.float(forKey: k) }
        func b(_ k: String, _ def: Bool) -> Bool { d.object(forKey: k) == nil ? def : d.bool(forKey: k) }
        func i(_ k: String, _ def: Int) -> Int { d.object(forKey: k) == nil ? def : d.integer(forKey: k) }
        sens = f("sens", 1.0); adsSens = f("adsSens", 0.8); fov = f("fov", 88)
        autoFire = b("autoFire", false); aimAssist = b("aimAssist", true)
        volume = f("volume", 0.85)
        haptics = b("haptics", true); leftHand = b("leftHand", false)
        quality = i("quality", 2)
        weapon = WeaponId(rawValue: min(max(i("weapon", 0), 0), WeaponId.allCases.count - 1)) ?? .AR
        difficulty = Difficulty(rawValue: min(max(i("difficulty", 1), 0), 2)) ?? .MEDIUM
        showFps = b("showFps", false)
        controlsHintSeen = b("hintControls", false)
        mode = GameMode(rawValue: min(max(i("mode", 0), 0), GameMode.allCases.count - 1)) ?? .TEAM
        bestDrill = i("bestDrill", 0)
    }

    func save() {
        d.set(sens, forKey: "sens"); d.set(adsSens, forKey: "adsSens"); d.set(fov, forKey: "fov")
        d.set(autoFire, forKey: "autoFire"); d.set(aimAssist, forKey: "aimAssist")
        d.set(volume, forKey: "volume"); d.set(haptics, forKey: "haptics"); d.set(leftHand, forKey: "leftHand")
        d.set(quality, forKey: "quality"); d.set(weapon.rawValue, forKey: "weapon"); d.set(difficulty.rawValue, forKey: "difficulty")
        d.set(showFps, forKey: "showFps"); d.set(controlsHintSeen, forKey: "hintControls")
        d.set(mode.rawValue, forKey: "mode"); d.set(bestDrill, forKey: "bestDrill")
    }

    var renderScale: Float { quality == 0 ? 0.62 : (quality == 1 ? 0.8 : 1) }
}

/// Per-frame copy of what the HUD needs (written on the render loop, read by the HUD view; both on main thread on iOS).
struct KillLine { let killer: String, kTeam: Int, victim: String, vTeam: Int, weapon: String, head: Bool, byPlayer: Bool, ofPlayer: Bool; var age: Float }
struct DmgInd { let angle: Float; var age: Float }
struct Row { let name: String, team: Int, kills: Int, deaths: Int, isPlayer: Bool, alive: Bool }

final class HudSnap {
    var inMatch = false
    var phase = 0                 // 0 countdown, 1 live, 2 end
    var countdown: Float = 0
    var timeLeft: Float = 0
    var scoreN = 0, scoreS = 0, scoreLimit = 30
    var health: Float = 100
    var alive = true
    var respawnT: Float = 0
    var mag = 0, reserve = 0, magSize = 0
    var weaponName = "", weaponCls = ""
    var reloading: Float = 0
    var ads: Float = 0
    var spreadPx: Float = 0
    var sprint = false
    var hitT: Float = 0
    var hitHead = false, hitKill = false
    var dmg: [DmgInd] = []
    var feed: [KillLine] = []
    var rows: [Row] = []
    var fps = 0
    var crouch = false
    var assist = false
    var streakText = ""
    var streakT: Float = 0
    var protect = false
    var goal = ""                 // 1.2: line under the score (target / round / training)
    var deadText = ""             // 1.2: banner while the player is down
    var scope = false             // 1.2: precision rifle fully aimed -> scope overlay
}
