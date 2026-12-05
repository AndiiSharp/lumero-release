import UIKit

enum Pal {
    static let BLACK = UIColor(rgb: 0x101114)
    static let BONE = UIColor(rgb: 0xE8E4DA)
    static let ORANGE = UIColor(rgb: 0xE2571E)
    static let BLUE = UIColor(rgb: 0x4C7FA8)
    static let BLUE_L = UIColor(rgb: 0x7FB2DB)
    static let RED = UIColor(rgb: 0xE0403A)
}

extension UIColor {
    convenience init(rgb: Int, a: CGFloat = 1) {
        self.init(red: CGFloat((rgb >> 16) & 255) / 255, green: CGFloat((rgb >> 8) & 255) / 255, blue: CGFloat(rgb & 255) / 255, alpha: a)
    }
    /// Android style 0xAARRGGBB
    convenience init(argb: UInt32) {
        self.init(red: CGFloat((argb >> 16) & 255) / 255, green: CGFloat((argb >> 8) & 255) / 255, blue: CGFloat(argb & 255) / 255, alpha: CGFloat((argb >> 24) & 255) / 255)
    }
    static func argb(_ a: Int, _ r: Int, _ g: Int, _ b: Int) -> UIColor {
        UIColor(red: CGFloat(r) / 255, green: CGFloat(g) / 255, blue: CGFloat(b) / 255, alpha: CGFloat(min(max(a, 0), 255)) / 255)
    }
}

func condFont(_ size: CGFloat) -> UIFont { UIFont(name: "AvenirNextCondensed-Bold", size: size) ?? UIFont.boldSystemFont(ofSize: size) }
func condDemi(_ size: CGFloat) -> UIFont { UIFont(name: "AvenirNextCondensed-DemiBold", size: size) ?? UIFont.systemFont(ofSize: size, weight: .semibold) }

/// In-match HUD + two-thumb controls. Interactive elements sit in the outer columns; the middle 65 % only shows crosshair & hit feedback.
final class HudView: UIView {
    private let r: GameRenderer
    private let settings: Settings
    private let onPause: () -> Void

    enum B: Int, CaseIterable { case FIRE, FIRE_L, ADS, RELOAD, CROUCH, SWAP, PAUSE, SCORE }
    private final class Btn { let id: B; var x: CGFloat = 0, y: CGFloat = 0, r: CGFloat = 0; init(_ id: B) { self.id = id } }
    private let btns = B.allCases.map { Btn($0) }
    private func btn(_ b: B) -> Btn { btns[b.rawValue] }

    private var joyTouch: UITouch? = nil
    private var joyBaseX: CGFloat = 0, joyBaseY: CGFloat = 0
    private var joyX: CGFloat = 0, joyY: CGFloat = 0
    private var lookTouch: UITouch? = nil
    private var lookLast = CGPoint.zero
    private var fireTouches: [ObjectIdentifier: CGPoint] = [:]
    private var owner: [ObjectIdentifier: B] = [:]
    private var adsToggle = false, crouchToggle = false
    private var pressed = Set<B>()

    init(_ r: GameRenderer, _ settings: Settings, onPause: @escaping () -> Void) {
        self.r = r; self.settings = settings; self.onPause = onPause
        super.init(frame: .zero)
        isMultipleTouchEnabled = true
        isOpaque = false
        backgroundColor = .clear
        contentMode = .redraw
    }
    required init?(coder: NSCoder) { fatalError() }

    override func layoutSubviews() { super.layoutSubviews(); layoutButtons() }

    func layoutButtons() {
        let W = bounds.width, H = bounds.height
        func place(_ b: B, _ xFromRight: CGFloat, _ yFromBottom: CGFloat, _ rad: CGFloat, fromTop: Bool = false, fromLeft: Bool = false) {
            let bb = btn(b)
            var x = fromLeft ? xFromRight : W - xFromRight
            if settings.leftHand { x = W - x }
            bb.x = x
            bb.y = fromTop ? yFromBottom : H - yFromBottom
            bb.r = rad
        }
        let side: CGFloat = max(safeAreaInsets.left, safeAreaInsets.right) > 0 ? 18 : 0   // keep clear of the notch / Dynamic Island
        place(.FIRE, 80 + side, 124, 44)
        place(.ADS, 58 + side, 226, 30)
        place(.RELOAD, 132 + side, 210, 24)
        place(.CROUCH, 46 + side, 36, 23)
        place(.SWAP, 118 + side, 36, 23)
        place(.FIRE_L, 86 + side, 156, 30, fromTop: true, fromLeft: true)
        place(.PAUSE, 30 + side, 30, 19, fromTop: true, fromLeft: true)
        place(.SCORE, 76 + side, 30, 19, fromTop: true, fromLeft: true)
    }

    private func hitBtn(_ p: CGPoint) -> Btn? {
        for b in btns where hypot(p.x - b.x, p.y - b.y) <= b.r * 1.25 { return b }
        return nil
    }

    private func moveSide(_ x: CGFloat) -> Bool { settings.leftHand ? x > bounds.width / 2 : x < bounds.width / 2 }

    // ---------------------------------------------------------------- touch
    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        let hs = r.hud
        if !hs.inMatch || r.paused { return }
        for t in touches {
            let p = t.location(in: self)
            if let b = hitBtn(p) { press(b.id, t, p) }
            else if moveSide(p.x) {
                if joyTouch == nil {
                    joyTouch = t
                    let W = bounds.width, H = bounds.height
                    let minX = settings.leftHand ? W * 0.55 : 70
                    let maxX = settings.leftHand ? W - 70 : W * 0.45
                    joyBaseX = min(max(p.x, minX), maxX); joyBaseY = min(max(p.y, 70), H - 60)
                    joyX = 0; joyY = 0
                }
            } else if lookTouch == nil { lookTouch = t; lookLast = p }
        }
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        for t in touches {
            let p = t.location(in: self)
            if t === joyTouch {
                let rad: CGFloat = 56
                var dx = (p.x - joyBaseX) / rad, dy = (p.y - joyBaseY) / rad
                let l = hypot(dx, dy)
                if l > 1 {
                    joyBaseX += (dx / l) * (l - 1) * rad * 0.6; joyBaseY += (dy / l) * (l - 1) * rad * 0.6
                    dx /= l; dy /= l
                }
                joyX = dx; joyY = dy
                r.input.moveX = Float(dx); r.input.moveY = Float(-dy)
            } else if t === lookTouch {
                look(p.x - lookLast.x, p.y - lookLast.y); lookLast = p
            } else if let last = fireTouches[ObjectIdentifier(t)] {
                look(p.x - last.x, p.y - last.y); fireTouches[ObjectIdentifier(t)] = p
            }
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) { for t in touches { release(t) } }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) { for t in touches { release(t) } }

    private func look(_ dx: CGFloat, _ dy: CGFloat) {
        let v = Float(hypot(dx, dy))
        let accel = 1 + min(v, 40) * 0.012
        var k = 0.0040 * settings.sens * accel
        if r.hud.ads > 0.5 { k *= settings.adsSens * 0.75 }
        r.input.addLook(Float(dx) * k, -Float(dy) * k * 0.9)
    }

    private func press(_ b: B, _ t: UITouch, _ p: CGPoint) {
        pressed.insert(b)
        switch b {
        case .FIRE, .FIRE_L: fireTouches[ObjectIdentifier(t)] = p; r.input.fire = true
        case .ADS: adsToggle.toggle(); r.input.ads = adsToggle
        case .RELOAD: r.input.reloadReq = true
        case .CROUCH: crouchToggle.toggle(); r.input.crouch = crouchToggle
        case .SWAP: r.input.swapReq = true; adsToggle = false; r.input.ads = false
        case .PAUSE: onPause()
        case .SCORE: r.showScoreboard.toggle()
        }
        owner[ObjectIdentifier(t)] = b
    }

    private func release(_ t: UITouch) {
        if t === joyTouch { joyTouch = nil; r.input.moveX = 0; r.input.moveY = 0 }
        if t === lookTouch { lookTouch = nil }
        if fireTouches.removeValue(forKey: ObjectIdentifier(t)) != nil, fireTouches.isEmpty { r.input.fire = false }
        if let b = owner.removeValue(forKey: ObjectIdentifier(t)) { pressed.remove(b) }
    }

    func resetControls() {
        adsToggle = false; crouchToggle = false; joyTouch = nil; lookTouch = nil
        fireTouches.removeAll(); pressed.removeAll(); owner.removeAll()
        r.input.reset()
    }

    /// QA: show toggles as the scene set them.
    func qaSync() { adsToggle = r.input.ads; crouchToggle = r.input.crouch }

    // ---------------------------------------------------------------- drawing helpers
    private enum Al { case left, center, right }
    private func text(_ s: String, _ x: CGFloat, _ baseline: CGFloat, _ size: CGFloat, _ col: UIColor, _ al: Al = .left, demi: Bool = false) {
        let f = demi ? condDemi(size) : condFont(size)
        let a = NSAttributedString(string: s, attributes: [.font: f, .foregroundColor: col])
        let w = a.size().width
        let x0 = al == .left ? x : (al == .center ? x - w / 2 : x - w)
        a.draw(at: CGPoint(x: x0, y: baseline - f.ascender))
    }
    private func textW(_ s: String, _ size: CGFloat) -> CGFloat {
        NSAttributedString(string: s, attributes: [.font: condFont(size)]).size().width
    }
    private func line(_ c: CGContext, _ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) {
        c.move(to: CGPoint(x: x0, y: y0)); c.addLine(to: CGPoint(x: x1, y: y1)); c.strokePath()
    }
    private func circle(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ rad: CGFloat, fill: Bool) {
        let rc = CGRect(x: x - rad, y: y - rad, width: rad * 2, height: rad * 2)
        if fill { c.fillEllipse(in: rc) } else { c.strokeEllipse(in: rc) }
    }
    private func rrect(_ c: CGContext, _ l: CGFloat, _ t: CGFloat, _ rr: CGFloat, _ b: CGFloat, _ rad: CGFloat) {
        c.addPath(UIBezierPath(roundedRect: CGRect(x: l, y: t, width: rr - l, height: b - t), cornerRadius: rad).cgPath)
        c.fillPath()
    }

    // ---------------------------------------------------------------- draw
    private(set) var lastDrawMs: Double = 0

    override func draw(_ rect: CGRect) {
        let t0 = CACurrentMediaTime()
        defer { lastDrawMs = (CACurrentMediaTime() - t0) * 1000 }
        guard let c = UIGraphicsGetCurrentContext() else { return }
        c.setLineCap(.round)
        let s = r.hud
        if s.inMatch && s.phase >= 1 && !settings.controlsHintSeen { settings.controlsHintSeen = true; settings.save() }
        if !s.inMatch || r.hudHidden { if settings.showFps { drawFps(s) }; return }
        let W = bounds.width, H = bounds.height
        let cx = W / 2, cy = H / 2
        if s.alive && s.scope { drawScope(c, W, H, cx, cy) }
        if s.alive {
            if s.health < 40 { vignette(c, W, H, CGFloat((40 - s.health) / 40)) }
            drawCrosshair(c, s, cx, cy, H)
            drawHitmarker(c, s, cx, cy)
        }
        drawDamage(c, s, cx, cy)
        drawTop(c, s, W)
        drawFeed(c, s, W)
        drawBottom(c, s, W, H)
        if s.alive && s.phase != 2 { drawControls(c, s) }
        drawBanners(c, s, W, H)
        if r.showScoreboard || s.phase == 2 { drawScoreboard(c, s, W, H) }
        if settings.showFps { drawFps(s) }
    }

    /// 1.2 precision-rifle scope: dark mask with a round window, thin cross with open centre, orange dot.
    private func drawScope(_ c: CGContext, _ W: CGFloat, _ H: CGFloat, _ cx: CGFloat, _ cy: CGFloat) {
        let r = H * 0.44
        c.saveGState()
        c.addRect(CGRect(x: 0, y: 0, width: W, height: H))
        c.addEllipse(in: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2))
        c.setFillColor(UIColor(argb: 0xF00B0C0E).cgColor)
        c.fillPath(using: .evenOdd)
        c.setStrokeColor(UIColor(argb: 0xFF0B0C0E).cgColor); c.setLineWidth(10)
        c.strokeEllipse(in: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2))
        c.setStrokeColor(UIColor(argb: 0xE6101114).cgColor); c.setLineWidth(1.6)
        let g: CGFloat = 14
        line(c, cx - r, cy, cx - g, cy); line(c, cx + g, cy, cx + r, cy)
        line(c, cx, cy - r, cx, cy - g); line(c, cx, cy + g, cx, cy + r)
        c.setLineWidth(4)
        line(c, cx - r, cy, cx - r * 0.55, cy); line(c, cx + r * 0.55, cy, cx + r, cy)
        line(c, cx, cy + r * 0.55, cx, cy + r)
        c.setFillColor(Pal.ORANGE.cgColor)
        circle(c, cx, cy, 2.2, fill: true)
        c.restoreGState()
    }

    private func drawFps(_ s: HudSnap) { text("\(s.fps) FPS", 120, 22, 11, UIColor(argb: 0xAAE8E4DA)) }

    private func vignette(_ c: CGContext, _ W: CGFloat, _ H: CGFloat, _ k: CGFloat) {
        let cols = [UIColor.clear.cgColor, UIColor.argb(Int(150 * k), 160, 20, 20).cgColor] as CFArray
        guard let g = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: cols, locations: [0.55, 1]) else { return }
        c.drawRadialGradient(g, startCenter: CGPoint(x: W / 2, y: H / 2), startRadius: 0, endCenter: CGPoint(x: W / 2, y: H / 2), endRadius: max(W, H) * 0.62, options: [.drawsAfterEndLocation])
    }

    private func drawCrosshair(_ c: CGContext, _ s: HudSnap, _ cx: CGFloat, _ cy: CGFloat, _ H: CGFloat) {
        if s.ads > 0.6 || s.sprint { return }
        let a = min(max(Int((1 - s.ads / 0.6) * 255), 0), 255)
        let gap = CGFloat(s.spreadPx) * H + 5
        let len: CGFloat = 8
        c.setLineWidth(3.6); c.setStrokeColor(UIColor.argb(a / 2, 0, 0, 0).cgColor)
        lines(c, cx, cy, gap, len)
        c.setLineWidth(1.8); c.setStrokeColor((s.assist ? UIColor.argb(a, 255, 214, 190) : UIColor.argb(a, 240, 238, 232)).cgColor)
        lines(c, cx, cy, gap, len)
        c.setFillColor(UIColor.argb(a, 240, 238, 232).cgColor)
        circle(c, cx, cy, 1.4, fill: true)
    }

    private func lines(_ c: CGContext, _ cx: CGFloat, _ cy: CGFloat, _ gap: CGFloat, _ len: CGFloat) {
        line(c, cx - gap - len, cy, cx - gap, cy)
        line(c, cx + gap, cy, cx + gap + len, cy)
        line(c, cx, cy - gap - len, cx, cy - gap)
        line(c, cx, cy + gap, cx, cy + gap + len)
    }

    private func drawHitmarker(_ c: CGContext, _ s: HudSnap, _ cx: CGFloat, _ cy: CGFloat) {
        if s.hitT <= 0 { return }
        let k = CGFloat(s.hitT)
        let a = Int(255 * min(1, k * 1.6))
        let inner = 7 + (1 - k) * 4
        let outer = inner + (s.hitKill ? 11 : 8)
        for pass in 0...1 {
            c.setLineWidth(pass == 0 ? 4.2 : 2.2)
            if pass == 0 { c.setStrokeColor(UIColor.argb(a / 2, 0, 0, 0).cgColor) }
            else { c.setStrokeColor((s.hitHead || s.hitKill ? UIColor.argb(a, 0xE0, 0x40, 0x3A) : UIColor.argb(a, 255, 255, 255)).cgColor) }
            for q in 0...3 {
                let ang = CGFloat(45 + q * 90) * .pi / 180
                let dx = cos(ang), dy = sin(ang)
                line(c, cx + dx * inner, cy + dy * inner, cx + dx * outer, cy + dy * outer)
            }
        }
    }

    private func drawDamage(_ c: CGContext, _ s: HudSnap, _ cx: CGFloat, _ cy: CGFloat) {
        let rad: CGFloat = 64
        for d in s.dmg {
            let a = min(max(Int(220 * (1 - d.age / 1.3)), 0), 255)
            c.setStrokeColor(UIColor.argb(a, 226, 50, 40).cgColor)
            c.setLineWidth(5)
            let mid = CGFloat(d.angle) - .pi / 2
            c.addArc(center: CGPoint(x: cx, y: cy), radius: rad, startAngle: mid - 16 * .pi / 180, endAngle: mid + 16 * .pi / 180, clockwise: false)
            c.strokePath()
        }
    }

    private func drawTop(_ c: CGContext, _ s: HudSnap, _ W: CGFloat) {
        let cx = W / 2, y: CGFloat = 10, hgt: CGFloat = 26
        c.setFillColor(UIColor(argb: 0xB3101114).cgColor); rrect(c, cx - 96, y, cx + 96, y + hgt, hgt / 2)
        c.setFillColor(Pal.BLUE.cgColor); rrect(c, cx - 94, y + 2, cx - 46, y + hgt - 2, 11)
        c.setFillColor(Pal.ORANGE.cgColor); rrect(c, cx + 46, y + 2, cx + 94, y + hgt - 2, 11)
        text("\(s.scoreN)", cx - 70, y + 19, 16, Pal.BONE, .center)
        text("\(s.scoreS)", cx + 70, y + 19, 16, Pal.BONE, .center)
        let t = Int(s.timeLeft)
        text(String(format: "%d:%02d", t / 60, t % 60), cx, y + 18.5, 15, Pal.BONE, .center)
        text(s.goal.isEmpty ? "ZIEL \(s.scoreLimit)" : s.goal, cx, y + hgt + 11, 9, UIColor(argb: 0xB3E8E4DA), .center)
    }

    private func teamCol(_ team: Int, _ a: Int) -> UIColor { team == 0 ? UIColor.argb(a, 127, 178, 219) : UIColor.argb(a, 240, 120, 70) }

    private func drawFeed(_ c: CGContext, _ s: HudSnap, _ W: CGFloat) {
        let size: CGFloat = 11.5
        var y: CGFloat = 22
        let right = W - 14 - safeAreaInsets.right * 0.5
        for k in s.feed.prefix(4) {
            let alpha = min(max(Int(255 * min(1, (6 - k.age) / 0.6)), 0), 255)
            let mid = "  [\(k.weapon)\(k.head ? " ✦" : "")]  "
            let wV = textW(k.victim, size), wM = textW(mid, size), wK = textW(k.killer, size)
            let total = wV + wM + wK
            c.setFillColor(UIColor.argb(alpha * 3 / 5, 16, 17, 20).cgColor)
            rrect(c, right - total - 6, y - 12, right + 5, y + 4, 4)
            if k.byPlayer || k.ofPlayer {
                c.setFillColor((k.byPlayer ? UIColor.argb(alpha, 232, 228, 218) : UIColor.argb(alpha, 226, 87, 30)).cgColor)
                c.fill(CGRect(x: right - total - 6, y: y - 12, width: 2.5, height: 16))
            }
            text(k.victim, right, y, size, teamCol(k.vTeam, alpha), .right)
            text(mid, right - wV, y, size, UIColor.argb(alpha, 232, 228, 218), .right)
            text(k.killer, right - wV - wM, y, size, teamCol(k.kTeam, alpha), .right)
            y += 17
        }
    }

    private func drawBottom(_ c: CGContext, _ s: HudSnap, _ W: CGFloat, _ H: CGFloat) {
        let hx: CGFloat = settings.leftHand ? W - 330 : 170
        let hy = H - 22
        let bw: CGFloat = 150
        c.setFillColor(UIColor(argb: 0x99101114).cgColor); rrect(c, hx, hy - 9, hx + bw, hy + 3, 3)
        c.setFillColor((s.health > 40 ? Pal.BONE : Pal.RED).cgColor)
        rrect(c, hx + 2, hy - 7, hx + 2 + (bw - 4) * CGFloat(clamp(s.health / 100, 0, 1)), hy + 1, 2)
        text("\(max(0, Int(s.health)))", hx, hy - 13, 12, Pal.BONE)
        if s.protect { text("SCHUTZ", hx + 34, hy - 13, 12, Pal.BLUE_L) }
        let edge: CGFloat = settings.leftHand ? 152 : W - 152
        let alignR = !settings.leftHand
        let resS = " / \(s.reserve)"
        let resW = textW(resS, 13)
        let magS = "\(s.mag)"
        let magW = textW(magS, 24)
        let x0 = alignR ? edge - resW - magW : edge
        let lowAmmo = s.mag > 0 && s.magSize > 0 && s.mag * 4 <= s.magSize
        text(magS, x0, H - 16, 24, s.mag == 0 ? Pal.RED : (lowAmmo ? Pal.ORANGE : Pal.BONE))
        text(resS, x0 + magW, H - 16, 13, UIColor(argb: 0xCCE8E4DA))
        text("\(s.weaponName) · \(s.weaponCls.uppercased())", edge, H - 46, 10, Pal.ORANGE, alignR ? .right : .left)
        if s.reloading > 0 {
            let rx = W / 2, ry = H - 22
            c.setFillColor(UIColor(argb: 0x99101114).cgColor); rrect(c, rx - 60, ry - 4, rx + 60, ry + 2, 3)
            c.setFillColor(Pal.ORANGE.cgColor); rrect(c, rx - 60, ry - 4, rx - 60 + 120 * CGFloat(s.reloading), ry + 2, 3)
            text("NACHLADEN", rx, ry - 9, 10, Pal.BONE, .center)
        } else if s.mag == 0 && s.reserve > 0 {
            text("NACHLADEN!", W / 2, H - 22, 11, Pal.RED, .center)
        } else if lowAmmo && s.reserve > 0 {
            text("WENIG MUNITION", W / 2, H - 22, 10, Pal.ORANGE, .center)
        }
    }

    private func drawControls(_ c: CGContext, _ s: HudSnap) {
        let jr: CGFloat = 56
        let restX = settings.leftHand ? bounds.width - 96 : 96
        let restY = bounds.height - 104
        let bx = joyTouch != nil ? joyBaseX : restX
        let by = joyTouch != nil ? joyBaseY : restY
        c.setFillColor(UIColor(argb: joyTouch != nil ? 0x40E8E4DA : 0x22E8E4DA).cgColor)
        circle(c, bx, by, jr, fill: true)
        c.setStrokeColor(UIColor(argb: 0x66E8E4DA).cgColor); c.setLineWidth(1.5)
        circle(c, bx, by, jr, fill: false)
        let sprint = hypot(joyX, joyY) > 0.93 && joyY < -0.6
        c.setFillColor(UIColor(argb: sprint ? 0xCCE2571E : 0x99E8E4DA).cgColor)
        circle(c, bx + joyX * jr, by + joyY * jr, 22, fill: true)
        if sprint { text("SPRINT", bx, by - jr - 6, 9, Pal.BONE, .center) }

        for b in btns {
            let on = pressed.contains(b.id) || (b.id == .ADS && adsToggle) || (b.id == .CROUCH && crouchToggle) || (b.id == .SCORE && r.showScoreboard)
            let isFire = b.id == .FIRE || b.id == .FIRE_L
            c.setFillColor(UIColor(argb: on ? 0x99E2571E : (isFire ? 0x55E2571E : 0x3A101114)).cgColor)
            circle(c, b.x, b.y, b.r, fill: true)
            c.setStrokeColor(UIColor(argb: isFire ? 0xCCE2571E : 0x88E8E4DA).cgColor)
            c.setLineWidth(1.6)
            circle(c, b.x, b.y, b.r, fill: false)
            drawIcon(c, b)
        }
    }

    private func drawIcon(_ c: CGContext, _ b: Btn) {
        let x = b.x, y = b.y, u = b.r * 0.45
        c.setStrokeColor(Pal.BONE.cgColor); c.setLineWidth(2)
        c.setFillColor(Pal.BONE.cgColor)
        switch b.id {
        case .FIRE, .FIRE_L:
            c.move(to: CGPoint(x: x - u * 0.35, y: y + u)); c.addLine(to: CGPoint(x: x - u * 0.35, y: y - u * 0.3))
            c.addQuadCurve(to: CGPoint(x: x + u * 0.35, y: y - u * 0.3), control: CGPoint(x: x, y: y - u * 1.3))
            c.addLine(to: CGPoint(x: x + u * 0.35, y: y + u)); c.closePath(); c.fillPath()
        case .ADS:
            circle(c, x, y, u * 0.9, fill: false)
            line(c, x - u * 1.2, y, x - u * 0.4, y); line(c, x + u * 0.4, y, x + u * 1.2, y); line(c, x, y - u * 1.2, x, y - u * 0.4)
            circle(c, x, y, 1.6, fill: true)
        case .RELOAD:
            c.addArc(center: CGPoint(x: x, y: y), radius: u, startAngle: -60 * .pi / 180, endAngle: 230 * .pi / 180, clockwise: false); c.strokePath()
            line(c, x + u * 0.5, y - u * 0.87, x + u * 0.95, y - u * 0.25)
        case .CROUCH:
            line(c, x - u, y + u * 0.6, x + u, y + u * 0.6); line(c, x - u * 0.6, y - u * 0.4, x, y + u * 0.2); line(c, x, y + u * 0.2, x + u * 0.6, y - u * 0.4)
        case .SWAP: text("WAFFE", x, y + 3, 9, Pal.BONE, .center)
        case .PAUSE: line(c, x - u * 0.4, y - u * 0.7, x - u * 0.4, y + u * 0.7); line(c, x + u * 0.4, y - u * 0.7, x + u * 0.4, y + u * 0.7)
        case .SCORE: for k in -1...1 { line(c, x - u * 0.8, y + CGFloat(k) * u * 0.55, x + u * 0.8, y + CGFloat(k) * u * 0.55) }
        }
    }

    private func drawBanners(_ c: CGContext, _ s: HudSnap, _ W: CGFloat, _ H: CGFloat) {
        if s.phase == 0 {
            text("RUNDE BEGINNT", W / 2, 62, 13, Pal.BONE, .center)
            text("\(Int(s.countdown) + 1)", W / 2, 90, 26, Pal.ORANGE, .center)
            if !settings.controlsHintSeen { drawControlsHint(c, W, H) }
        }
        if s.streakT > 0 {
            let a = Int(255 * min(1, s.streakT / 0.4))
            text(s.streakText, W / 2, H - 52, 13, UIColor.argb(a, 226, 87, 30), .center)
        }
        if !s.alive && s.phase != 2 {
            c.setFillColor(UIColor(argb: 0x88101114).cgColor)
            c.fill(CGRect(x: 0, y: H - 70, width: W, height: 70))
            text(s.deadText.isEmpty ? String(format: "AUSGESCHALTET · Wiedereinstieg in %.1f s", max(0, s.respawnT)) : s.deadText, W / 2, H - 30, 15, Pal.BONE, .center)
        }
    }

    /// One-time labels on the controls during the first countdown (non-blocking; disappears when the round goes live).
    private func drawControlsHint(_ c: CGContext, _ W: CGFloat, _ H: CGFloat) {
        let stickX = settings.leftHand ? W - 96 : 96
        hintTag(c, "BEWEGEN", stickX, H - 104 - 56 - 14)
        hintTag(c, "WISCHEN: UMSEHEN", settings.leftHand ? W * 0.30 : W * 0.70, H * 0.40)
        let f = btn(.FIRE); hintTag(c, "FEUER", f.x, f.y - f.r - 12)
        let a = btn(.ADS); hintTag(c, "ZIELEN", a.x, a.y - a.r - 12)
    }

    private func hintTag(_ c: CGContext, _ s: String, _ x: CGFloat, _ baseline: CGFloat) {
        let size: CGFloat = 12
        let w = textW(s, size) + 16
        c.setFillColor(UIColor(argb: 0xCC101114).cgColor); rrect(c, x - w / 2, baseline - 15, x + w / 2, baseline + 5, 4)
        c.setFillColor(Pal.ORANGE.cgColor); c.fill(CGRect(x: x - w / 2, y: baseline + 3, width: w, height: 2))
        text(s, x, baseline, size, Pal.BONE, .center)
    }

    private func drawScoreboard(_ c: CGContext, _ s: HudSnap, _ W: CGFloat, _ H: CGFloat) {
        let pw: CGFloat = 520
        let l = (W - pw) / 2, t: CGFloat = 56, rowH: CGFloat = 22
        let ph = 76 + rowH * 6
        c.setFillColor(UIColor(argb: 0xE6101114).cgColor); rrect(c, l, t, l + pw, t + ph, 8)
        c.setFillColor(Pal.ORANGE.cgColor); c.fill(CGRect(x: l, y: t, width: pw, height: 3))
        text(s.phase == 2 ? "ENDSTAND" : "PUNKTETAFEL", l + 16, t + 26, 14, Pal.BONE)
        for team in 0...1 {
            let cx = l + 16 + CGFloat(team) * (pw / 2)
            let colW = pw / 2 - 28
            text(team == 0 ? "NORDLICHT  \(s.scoreN)" : "SÜDWALL  \(s.scoreS)", cx, t + 50, 12, team == 0 ? Pal.BLUE_L : Pal.ORANGE)
            text("A      T", cx + colW, t + 50, 10, UIColor(argb: 0x99E8E4DA), .right)
            var y = t + 72
            for row in s.rows.filter({ $0.team == team }).sorted(by: { $0.kills > $1.kills }) {
                if row.isPlayer { c.setFillColor(UIColor(argb: 0x40E2571E).cgColor); c.fill(CGRect(x: cx - 6, y: y - 15, width: colW + 12, height: 21)) }
                let col = row.alive ? Pal.BONE : UIColor(argb: 0x88E8E4DA)
                text(row.name, cx, y, 12.5, col)
                text("\(row.kills)", cx + colW - 30, y, 12.5, col, .right)
                text("\(row.deaths)", cx + colW, y, 12.5, col, .right)
                y += rowH
            }
        }
    }
}
