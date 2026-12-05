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
