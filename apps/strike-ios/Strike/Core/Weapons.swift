import Foundation

enum WeaponId: Int, CaseIterable { case AR = 0, SMG, PISTOL }

/// Gameplay tuning for one weapon. Angles in radians, times in seconds, distances in metres.
final class WeaponSpec {
    let id: WeaponId, name: String, cls: String
    let rpm: Float, auto: Bool, damage: Float, mag: Int, reserve: Int, reload: Float
    let recoilUp: Float, recoilSide: Float, spreadHip: Float, spreadAds: Float, spreadMove: Float
    let adsTime: Float, adsZoom: Float, falloffStart: Float, falloffEnd: Float, minDamageMul: Float
    let swapTime: Float, moveMul: Float
    let barDamage: Float, barRate: Float, barControl: Float, barMobility: Float

    init(_ id: WeaponId, _ name: String, _ cls: String, rpm: Float, auto: Bool, damage: Float, mag: Int, reserve: Int,
         reload: Float, recoilUp: Float, recoilSide: Float, spreadHip: Float, spreadAds: Float, spreadMove: Float,
         adsTime: Float, adsZoom: Float, falloffStart: Float, falloffEnd: Float, minDamageMul: Float,
         swapTime: Float, moveMul: Float, barDamage: Float, barRate: Float, barControl: Float, barMobility: Float) {
        self.id = id; self.name = name; self.cls = cls; self.rpm = rpm; self.auto = auto; self.damage = damage
        self.mag = mag; self.reserve = reserve; self.reload = reload; self.recoilUp = recoilUp; self.recoilSide = recoilSide
        self.spreadHip = spreadHip; self.spreadAds = spreadAds; self.spreadMove = spreadMove; self.adsTime = adsTime
        self.adsZoom = adsZoom; self.falloffStart = falloffStart; self.falloffEnd = falloffEnd; self.minDamageMul = minDamageMul
        self.swapTime = swapTime; self.moveMul = moveMul; self.barDamage = barDamage; self.barRate = barRate
        self.barControl = barControl; self.barMobility = barMobility
    }

    var interval: Float { 60 / rpm }

    func damageAt(_ dist: Float) -> Float {
        if dist <= falloffStart { return damage }
        let t = clamp((dist - falloffStart) / (falloffEnd - falloffStart), 0, 1)
        return damage * lerp(1, minDamageMul, t)
    }
}

enum Weapons {
    static let AR = WeaponSpec(.AR, "KANTE", "Sturmgewehr", rpm: 620, auto: true, damage: 27, mag: 30, reserve: 120,
        reload: 2.1, recoilUp: 0.55 * DEG, recoilSide: 0.22 * DEG, spreadHip: 2.6 * DEG, spreadAds: 0.25 * DEG,
        spreadMove: 2.0 * DEG, adsTime: 0.22, adsZoom: 0.72, falloffStart: 26, falloffEnd: 55, minDamageMul: 0.72,
        swapTime: 0.45, moveMul: 0.95, barDamage: 0.72, barRate: 0.62, barControl: 0.7, barMobility: 0.6)
    static let SMG = WeaponSpec(.SMG, "RASPEL", "Maschinenpistole", rpm: 880, auto: true, damage: 20, mag: 32, reserve: 160,
        reload: 1.75, recoilUp: 0.42 * DEG, recoilSide: 0.32 * DEG, spreadHip: 2.0 * DEG, spreadAds: 0.6 * DEG,
        spreadMove: 1.1 * DEG, adsTime: 0.17, adsZoom: 0.82, falloffStart: 12, falloffEnd: 30, minDamageMul: 0.6,
        swapTime: 0.38, moveMul: 1.05, barDamage: 0.5, barRate: 0.9, barControl: 0.55, barMobility: 0.9)
    static let PISTOL = WeaponSpec(.PISTOL, "LOT", "Pistole", rpm: 400, auto: false, damage: 34, mag: 12, reserve: 60,
        reload: 1.3, recoilUp: 1.1 * DEG, recoilSide: 0.3 * DEG, spreadHip: 1.6 * DEG, spreadAds: 0.3 * DEG,
        spreadMove: 1.0 * DEG, adsTime: 0.14, adsZoom: 0.85, falloffStart: 16, falloffEnd: 38, minDamageMul: 0.65,
        swapTime: 0.25, moveMul: 1.1, barDamage: 0.8, barRate: 0.35, barControl: 0.62, barMobility: 1.0)

    static func of(_ id: WeaponId) -> WeaponSpec {
        switch id { case .AR: return AR; case .SMG: return SMG; case .PISTOL: return PISTOL }
    }
}

enum Zone {
    case HEAD, TORSO, LIMB
    var mul: Float { switch self { case .HEAD: return 2.4; case .TORSO: return 1.0; case .LIMB: return 0.75 } }
}

final class WeaponState {
    var spec: WeaponSpec
    var mag: Int, reserve: Int
    var cooldown: Float = 0
    var reloadT: Float = 0      // >0 while reloading (counts down)
    var swapT: Float = 0        // >0 while raising
    var shotsInBurst = 0
    var sinceShot: Float = 10
    var triggerHeld = false
    var semiReady = true

    init(_ spec: WeaponSpec) { self.spec = spec; mag = spec.mag; reserve = spec.reserve }

    func refill() { mag = spec.mag; reserve = spec.reserve; reloadT = 0; cooldown = 0 }
    var reloading: Bool { reloadT > 0 }
    func canFire() -> Bool { mag > 0 && cooldown <= 0 && reloadT <= 0 && swapT <= 0 }
    func startReload() -> Bool {
        if reloadT > 0 || mag >= spec.mag || reserve <= 0 { return false }
        reloadT = spec.reload
        return true
    }
    /// Returns true on the frame a reload completes.
    func tick(_ dt: Float) -> Bool {
        cooldown -= dt
        sinceShot += dt
        if swapT > 0 { swapT -= dt }
        if reloadT > 0 {
            reloadT -= dt
            if reloadT <= 0 {
                let take = min(spec.mag - mag, reserve)
                mag += take; reserve -= take
                reloadT = 0
                return true
            }
        }
        if sinceShot > 0.35 { shotsInBurst = 0 }
        return false
    }
}
