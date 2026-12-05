import XCTest
import UIKit
@testable import Strike

/// Regression tests for 1.0.1. Run: xcodebuild test -project Strike.xcodeproj -scheme Strike -destination '<iPhone simulator>'
final class MatchRegressionTests: XCTestCase {
    /// 1.0: dying with the secondary in hand respawned the player with the secondary,
    /// and the primary kept its old (here: empty) ammo for the rest of the match.
    func testPlayerRespawnsWithPrimaryAndFullAmmo() {
        let m = Match(MatchConfig(weapon: .AR, seed: 5))
        m.startNow(); m.freezeBots = true
        let p = m.player
        p.weapon.mag = 0; p.weapon.reserve = 0
        m.swapTo(.PISTOL)
        m.damage(p, m.actors[5], 500, .TORSO, p.eye)
        XCTAssertFalse(p.alive)
        m.respawn(p)
        XCTAssertEqual(p.weapon.spec.id, .AR)
        XCTAssertEqual(p.weapon.mag, Weapons.AR.mag)
        XCTAssertEqual(p.weapon.reserve, Weapons.AR.reserve)
        m.swapTo(.PISTOL)
        XCTAssertEqual(p.weapon.mag, Weapons.PISTOL.mag)
        XCTAssertEqual(p.weapon.reserve, Weapons.PISTOL.reserve)
    }
}

final class OverlayTests: XCTestCase {
    /// 1.0: the empty menu overlay sat above the HUD and swallowed every in-match touch.
    func testEmptyOverlayLetsTouchesThrough() {
        let o = PassthroughView(frame: CGRect(x: 0, y: 0, width: 100, height: 100))
        XCTAssertNil(o.hitTest(CGPoint(x: 50, y: 50), with: nil))
        let child = UIView(frame: o.bounds)
        o.addSubview(child)
        XCTAssertTrue(o.hitTest(CGPoint(x: 50, y: 50), with: nil) === child)
    }
}

final class SettingsCompatTests: XCTestCase {
    private let keys = ["sens", "weapon", "difficulty", "leftHand", "hintControls"]

    /// Values stored by 1.0 must be read unchanged by 1.0.1; the new key defaults to "not seen".
    func testReadsValuesWrittenBy10() {
        let d = UserDefaults.standard
        let backup = keys.map { d.object(forKey: $0) }
        defer { for (k, v) in zip(keys, backup) { if let v = v { d.set(v, forKey: k) } else { d.removeObject(forKey: k) } } }
        d.set(Float(1.7), forKey: "sens"); d.set(2, forKey: "weapon"); d.set(0, forKey: "difficulty")
        d.set(true, forKey: "leftHand"); d.removeObject(forKey: "hintControls")
        let s = Settings()
        XCTAssertEqual(s.sens, 1.7, accuracy: 0.001)
        XCTAssertEqual(s.weapon, .PISTOL)
        XCTAssertEqual(s.difficulty, .EASY)
        XCTAssertTrue(s.leftHand)
        XCTAssertFalse(s.controlsHintSeen)
        s.controlsHintSeen = true
        s.save()
        let again = Settings()
        XCTAssertTrue(again.controlsHintSeen)
        XCTAssertEqual(again.sens, 1.7, accuracy: 0.001)
        XCTAssertEqual(again.weapon, .PISTOL)
    }
}

/// 1.2: game modes (Ausschaltung, Training) and the two new weapons. Mirrors the Android ModeTests / WeaponTests.
final class ModeTests: XCTestCase {
    private func killAll(_ m: Match, _ team: Int, _ by: Actor) {
        for a in m.actors where a.team == team && a.alive { m.damage(a, by, 999, .TORSO, a.chest) }
    }
    private func run(_ m: Match, _ frames: Int) { for _ in 0..<frames { m.step(1 / 60) } }

    func testRoundsNoRespawnInsideRound() {
        let m = Match(MatchConfig.forMode(.ROUNDS, .MEDIUM, .AR, 21)); m.startNow(); m.freezeBots = true
        let e = m.actors[6]
        m.damage(e, m.player, 999, .TORSO, e.chest)
        run(m, 600)
        XCTAssertFalse(e.alive, "no respawn inside a round")
        XCTAssertEqual(m.score[0], 0)
        XCTAssertEqual(m.alive(1), 4)
    }

    func testRoundsEliminationWinsRoundAndResets() {
        let m = Match(MatchConfig.forMode(.ROUNDS, .MEDIUM, .AR, 22)); m.startNow(); m.freezeBots = true
        m.player.weapon.mag = 1
        killAll(m, 1, m.player)
        XCTAssertEqual(m.score[0], 1); XCTAssertEqual(m.round, 2)
        XCTAssertEqual(m.phase, .COUNTDOWN)
        XCTAssertTrue(m.actors.allSatisfy { $0.alive && $0.health == 100 })
        XCTAssertEqual(m.player.weapon.mag, m.player.weapon.spec.mag)
        XCTAssertLessThan(m.player.x, -15, "player back at own spawn side")
        run(m, 300)
        XCTAssertEqual(m.phase, .LIVE)
    }

    func testRoundsFourWinsEndMatch() {
        let m = Match(MatchConfig.forMode(.ROUNDS, .MEDIUM, .AR, 23)); m.startNow(); m.freezeBots = true
        for r in 0..<4 {
            XCTAssertNotEqual(m.phase, .END)
            killAll(m, 1, m.player)
            if r < 3 { run(m, 300); XCTAssertEqual(m.phase, .LIVE) }
        }
        XCTAssertEqual(m.phase, .END); XCTAssertEqual(m.winner, 0); XCTAssertEqual(m.score[0], 4)
    }

    func testRoundsTimeoutGoesToSurvivors() {
        let m = Match(MatchConfig(scoreLimit: 4, timeLimit: 1e9, seed: 24, mode: .ROUNDS, roundTime: 3)); m.startNow(); m.freezeBots = true
        m.damage(m.actors[1], m.actors[6], 999, .TORSO, m.actors[1].chest)   // allies 4, enemies 5
        run(m, 240)
        XCTAssertEqual(m.score[1], 1); XCTAssertEqual(m.score[0], 0); XCTAssertEqual(m.round, 2)
    }

    func testDrillOnlyPlayerAgainstNonShootingBots() {
        let m = Match(MatchConfig.forMode(.DRILL, .HARD, .AR, 25)); m.startNow()
        XCTAssertEqual(m.actors.filter { $0.team == 0 }.count, 1)
        XCTAssertEqual(m.actors.filter { $0.team == 1 }.count, 5)
        var shotsByBots = 0
        for _ in 0..<(60 * 30) {
            m.step(1 / 60)
            for ev in m.events { if case let .shot(shooter, _, _, _, _) = ev, shooter != 0 { shotsByBots += 1 } }
            m.events.removeAll()
        }
        XCTAssertEqual(shotsByBots, 0)
        XCTAssertEqual(m.player.health, 100)
        let e = m.actors[1]
        m.damage(e, m.player, 999, .HEAD, e.pose.head)
        XCTAssertEqual(m.score[0], 1)
        run(m, 120)
        XCTAssertTrue(e.alive, "targets come back quickly")
        run(m, 60 * 40)
        XCTAssertEqual(m.phase, .END)
    }

    func testTeamModeUnchanged() {
        let c = MatchConfig.forMode(.TEAM, .MEDIUM, .AR, 26)
        XCTAssertEqual(c.scoreLimit, 30); XCTAssertEqual(c.timeLimit, 240)
        let m = Match(c)
        XCTAssertEqual(m.actors.count, 10)
        XCTAssertEqual(m.actors[5].x, Match(MatchConfig(seed: 26)).actors[5].x)
    }
}

final class WeaponTests: XCTestCase {
    private func duel(_ w: WeaponId, _ dist: Float, _ seed: Int64 = 30) -> (Match, Actor) {
        let m = Match(MatchConfig(weapon: w, seed: seed)); m.startNow(); m.freezeBots = true
        let p = m.player, e = m.actors[6]
        for a in m.actors where a !== p && a !== e { m.put(a, a.team == 0 ? -23 : 23, -15 + Float(a.id), 0) }
        m.put(p, -16, 3.3, PIf / 2)
        m.put(e, -16 + dist, 3.3, -PIf / 2)
        e.spawnProtect = 0
        let d = e.chest - p.eye
        p.yaw = yawTo(d.x, d.z); p.pitch = pitchTo(d.y, d.lenXZ())
        return (m, e)
    }

    func testEveryWeaponFiresHitsReloadsSwaps() {
        for id in WeaponId.allCases {
            let (m, e) = duel(id, 7, 31 + Int64(id.rawValue))
            let p = m.player, w = p.weapon
            XCTAssertEqual(w.spec.id, id)
            m.adsHeld = true
            for _ in 0..<30 { m.step(1 / 60) }
            var hits = 0
            for i in 0..<400 {
                m.fireHeld = i % 2 == 0 || w.spec.auto
                m.step(1 / 60)
                for ev in m.events { if case let .damage(victim, _, amount, _, _, _) = ev, victim == e.id, amount > 0 { hits += 1 } }
                m.events.removeAll()
                if !e.alive { break }
            }
            XCTAssertGreaterThan(hits, 0, "\(id)")
            XCTAssertFalse(e.alive, "\(id) kills at 7 m")
            m.fireHeld = false; m.step(1 / 60)
            w.mag = 0
            m.fireHeld = true; for _ in 0..<60 { m.step(1 / 60) }; m.fireHeld = false
            XCTAssertTrue(w.reloading, "\(id) reloads when empty")
            for _ in 0..<(Int(w.spec.reload * 60) + 3) { m.step(1 / 60) }
            XCTAssertEqual(w.mag, w.spec.mag, "\(id) mag after reload")
            let sec = Weapons.secondaryOf(id)
            w.mag = 2
            m.swapTo(sec); XCTAssertEqual(p.weapon.spec.id, sec); XCTAssertEqual(p.weapon.mag, Weapons.of(sec).mag)
            m.swapTo(id); XCTAssertEqual(p.weapon.mag, 2)
        }
    }

    func testShotgunIsCloseRangeOnly() {
        func blast(_ dist: Float, _ seed: Int64) -> Float {
            let (m, e) = duel(.SHOTGUN, dist, seed)
            m.adsHeld = true; for _ in 0..<20 { m.step(1 / 60) }
            m.fireHeld = true; m.step(1 / 60)
            return 100 - (e.alive ? e.health : 0)
        }
        let near = blast(4, 40), far = blast(24, 41)
        XCTAssertGreaterThanOrEqual(near, 70, "one blast at 4 m")
        XCTAssertLessThan(far, 20, "one blast at 24 m")
    }

    func testDmrHeadshotKillsBodyNeedsTwo() {
        let s = Weapons.DMR
        XCTAssertGreaterThanOrEqual(s.damageAt(40) * Zone.HEAD.mul, 100)
        XCTAssertLessThan(s.damageAt(40) * Zone.TORSO.mul, 100)
        XCTAssertGreaterThanOrEqual(s.damageAt(40) * Zone.TORSO.mul * 2, 100)
        XCTAssertGreaterThan(s.spreadHip, 10 * s.spreadAds, "hip fire is a gamble")
        XCTAssertLessThan(s.moveMul, Weapons.AR.moveMul)
    }

    func testRespawnWithNewPrimaries() {
        for id in [WeaponId.DMR, .SHOTGUN] {
            let m = Match(MatchConfig(weapon: id, seed: 42)); m.startNow(); m.freezeBots = true
            let p = m.player
            m.swapTo(Weapons.secondaryOf(id))
            m.damage(p, m.actors[6], 999, .TORSO, p.chest)
            for _ in 0..<(60 * 4) { m.step(1 / 60) }
            XCTAssertTrue(p.alive); XCTAssertEqual(p.weapon.spec.id, id); XCTAssertEqual(p.weapon.mag, p.weapon.spec.mag)
        }
    }
}