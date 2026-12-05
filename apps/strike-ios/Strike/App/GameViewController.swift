import UIKit
import GLKit
import OpenGLES

// MARK: - small UIKit helpers (same look as the Android build)

private let GREY_A = UIColor(argb: 0xFF9C978E)
private let GREY_B = UIColor(argb: 0xFFB5B0A6)

final class GradientView: UIView {
    override class var layerClass: AnyClass { CAGradientLayer.self }
    var g: CAGradientLayer { layer as! CAGradientLayer }
}

/// Holds the menu screens above the HUD. Where it has no content of its own it lets touches through,
/// so the in-match controls underneath stay usable (a plain UIView would swallow every touch).
final class PassthroughView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let v = super.hitTest(point, with: event)
        return v === self ? nil : v
    }
}

final class TapView: UIView {
    var onTap: (() -> Void)?
    override init(frame: CGRect) {
        super.init(frame: frame)
        addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tap)))
    }
    required init?(coder: NSCoder) { fatalError() }
    @objc private func tap() { onTap?() }
}

extension UIView {
    @discardableResult func size(_ w: CGFloat?, _ h: CGFloat?) -> Self {
        translatesAutoresizingMaskIntoConstraints = false
        if let w = w { widthAnchor.constraint(equalToConstant: w).isActive = true }
        if let h = h { heightAnchor.constraint(equalToConstant: h).isActive = true }
        return self
    }
    func pin(_ v: UIView, _ insets: UIEdgeInsets = .zero) {
        v.translatesAutoresizingMaskIntoConstraints = false
        addSubview(v)
        NSLayoutConstraint.activate([
            v.leadingAnchor.constraint(equalTo: leadingAnchor, constant: insets.left),
            v.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -insets.right),
            v.topAnchor.constraint(equalTo: topAnchor, constant: insets.top),
            v.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -insets.bottom)])
    }
    func center(_ v: UIView) {
        v.translatesAutoresizingMaskIntoConstraints = false
        addSubview(v)
        NSLayoutConstraint.activate([v.centerXAnchor.constraint(equalTo: centerXAnchor), v.centerYAnchor.constraint(equalTo: centerYAnchor)])
    }
    func rounded(_ fill: UIColor, _ r: CGFloat, _ stroke: UIColor? = nil) {
        backgroundColor = fill; layer.cornerRadius = r
        if let s = stroke { layer.borderWidth = 1.2; layer.borderColor = s.cgColor } else { layer.borderWidth = 0 }
    }
}

private func vstack(_ align: UIStackView.Alignment = .center) -> UIStackView {
    let s = UIStackView(); s.axis = .vertical; s.alignment = align; return s
}
private func hstack(_ spacing: CGFloat = 0) -> UIStackView {
    let s = UIStackView(); s.axis = .horizontal; s.alignment = .center; s.spacing = spacing; return s
}
private func label(_ t: String, _ size: CGFloat, _ col: UIColor, bold: Bool = true, spacing: CGFloat = 0) -> UILabel {
    let l = UILabel()
    let f = bold ? condFont(size) : (UIFont(name: "AvenirNextCondensed-Medium", size: size) ?? .systemFont(ofSize: size))
    l.attributedText = NSAttributedString(string: t, attributes: [.font: f, .foregroundColor: col, .kern: spacing * size])
    return l
}
private extension UIStackView {
    func add(_ v: UIView, gap: CGFloat = 0) {
        if let last = arrangedSubviews.last { setCustomSpacing(gap, after: last) }
        addArrangedSubview(v)
    }
}

// MARK: - controller

final class GameViewController: UIViewController, GLKViewDelegate, UiBridge {
    private let settings = Settings()
    private lazy var audio = Audio(settings)
    private lazy var renderer = GameRenderer(settings, audio, Haptics(settings))
    private var glv: GLKView { view as! GLKView }
    private var ctx: EAGLContext!
    private var hudView: HudView!
    private let overlay = PassthroughView()
    private var lastW = 0, lastH = 0
    private var glReady = false
    private var link: CADisplayLink?
    private var frames = 0
    private var inBackground = false
    private var pendingQa = Qa.requested

    private enum Screen { case MAIN, LOADOUT, SETTINGS, PAUSE, END, MATCH }
    private var screen = Screen.MAIN

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    override func loadView() { view = GLKView(frame: UIScreen.main.bounds) }

    override func viewDidLoad() {
        super.viewDidLoad()
        ctx = EAGLContext(api: .openGLES3)
        glv.context = ctx
        glv.delegate = self
        glv.drawableColorFormat = .RGBA8888
        glv.drawableDepthFormat = .format24
        glv.drawableStencilFormat = .format8
        glv.enableSetNeedsDisplay = false
        glv.isMultipleTouchEnabled = true
        renderer.ui = self
        renderer.menuWeapon = settings.weapon
        DispatchQueue.global(qos: .userInitiated).async { let t0 = CACurrentMediaTime(); _ = Match.sharedMap; NSLog("STRIKE map ready in %.2f s", CACurrentMediaTime() - t0) }
        applyRenderScale()

        hudView = HudView(renderer, settings) { [weak self] in self?.openPause() }
        view.pin(hudView)
        view.pin(overlay)
        showMain()
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(willResign), name: UIApplication.willResignActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(didEnterBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        nc.addObserver(self, selector: #selector(willEnterForeground), name: UIApplication.willEnterForegroundNotification, object: nil)
        nc.addObserver(self, selector: #selector(didBecomeActive), name: UIApplication.didBecomeActiveNotification, object: nil)

        // own frame loop: GL work starts on the first tick, after the first screen is already up
        let l = CADisplayLink(target: self, selector: #selector(tick))
        l.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
        l.add(to: .main, forMode: .common)
        link = l
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
    }

    @objc private func willResign() {
        settings.save()   // slider/toggle changes are live; persist them even if the app is closed from the settings screen
        if screen == .MATCH { openPause() }
    }
    @objc private func didBecomeActive() { audio.reactivate() }
    @objc private func didEnterBackground() { inBackground = true; glFinish() }
    @objc private func willEnterForeground() { inBackground = false }

    @objc private func tick() {
        if inBackground || view.window == nil { return }
        EAGLContext.setCurrent(ctx)
        if !glReady {
            let t0 = CACurrentMediaTime()
            renderer.surfaceCreated()
            glReady = true
            NSLog("STRIKE gl ready in %.2f s", CACurrentMediaTime() - t0)
        }
        // QA scene after 30 frames or 1 s, whichever comes first (a slow first frame must not hold the scene back)
        if let qa = pendingQa, frames >= 30 || (frames >= 1 && CACurrentMediaTime() - startT > 1) || qa == "perf" {
            pendingQa = nil; NSLog("STRIKE qa %@", qa); handleQa(qa)
        }
        #if DEBUG
        perfBefore()
        #endif
        let tDisp = CACurrentMediaTime()
        glv.display()
        let dispMs = (CACurrentMediaTime() - tDisp) * 1000
        frames += 1
        if frames == 1 { NSLog("STRIKE first frame (display %.0f ms)", dispMs) }
        #if DEBUG
        perfAfter(dispMs)
        if frames % 120 == 0 { NSLog("STRIKE frames %ld screen %@", frames, "\(screen)") }   // CI: shows whether the frame loop keeps ticking
        #endif
        // the HUD is a full-screen CoreGraphics layer: redraw it only while a match is up (and once after it closes)
        let hudLive = renderer.mode == .MATCH || settings.showFps
        if hudLive || hudWasLive { hudView.setNeedsDisplay() }
        hudWasLive = hudLive
    }

    private let startT = CACurrentMediaTime()
    private var hudWasLive = true

    #if DEBUG
    // MARK: frame diagnostics (QA scene "perf")
    // Separates: fixed per-frame overhead (empty frame), fill rate (quarter pixels), shadows/FX cost, HUD cost.
    private let perfPlan: [(String, Int)] = [("empty", 3), ("quarter", 4), ("noShadowFx", 3), ("full", 4), ("noMsaa", 3), ("noHud", 3)]
    private var perfOn = false, perfIdx = 0, perfLeft = 0, perfLastTick: CFTimeInterval = 0

    private func perfStart() {
        perfOn = true; perfIdx = 0; perfLeft = perfPlan[0].1
        renderer.perfMeasure = true
        perfApply()
    }

    private func perfApply() {
        let name = perfIdx < perfPlan.count ? perfPlan[perfIdx].0 : "full"
        var f = GameRenderer.PerfFlags()
        f.noScene = name == "empty"
        f.noShadows = name == "noShadowFx"; f.noFx = name == "noShadowFx"
        renderer.perfFlags = f
        renderer.hudHidden = name == "noHud"
        glv.contentScaleFactor = UIScreen.main.nativeScale * (name == "quarter" ? 0.5 : CGFloat(settings.renderScale))
        glv.drawableMultisample = name == "noMsaa" || settings.quality < 2 ? .multisampleNone : .multisample4X
        NSLog("STRIKE pf phase %@", name)
    }

    private func perfBefore() {
        if !perfOn { return }
        if perfLeft <= 0 {
            perfIdx += 1
            if perfIdx < perfPlan.count { perfLeft = perfPlan[perfIdx].1 } else { perfLeft = Int.max }
            perfApply()
        }
    }

    private func perfAfter(_ dispMs: Double) {
        if !perfOn { return }
        let now = CACurrentMediaTime()
        let wall = perfLastTick > 0 ? (now - perfLastTick) * 1000 : 0
        perfLastTick = now
        perfLeft -= 1
        let name = perfIdx < perfPlan.count ? perfPlan[perfIdx].0 : "full"
        if perfIdx < perfPlan.count || frames % 30 == 0 {
            NSLog("STRIKE pf %@ f=%ld wall=%.0f disp=%.0f sim=%.1f cpu=%.1f gpu=%.0f hudPrev=%.1f steps=%ld px=%ldx%ld mtime=%.2f",
                  name, frames, wall, dispMs, renderer.tSimMs, renderer.tCpuMs, renderer.tGpuMs, hudView.lastDrawMs,
                  renderer.simSteps, glv.drawableWidth, glv.drawableHeight, renderer.match?.time ?? -1)
        }
    }
    #endif

    private func handleQa(_ qa: String) {
        let toMenu = { if self.screen != .MAIN && self.screen != .LOADOUT && self.screen != .SETTINGS { self.renderer.toMenu() }; self.showMain() }
        switch qa {
        case "menu": toMenu()
        case "loadout": toMenu(); showLoadout()
        case "settings": toMenu(); showSettings(.MAIN)
        case "pause": startMatch("spawn"); DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { self.openPause() }
        #if DEBUG
        case "perf": startMatch("perf"); hudView.qaSync(); perfStart()
        // 1.2 scenes: mode / weapon chosen for this run only (not saved)
        case "rounds", "roundsdead": settings.mode = .ROUNDS; startMatch(qa); hudView.qaSync()
        case "drill", "drillend": settings.mode = .DRILL; startMatch(qa); hudView.qaSync()
        case "dmr", "dmrads": settings.weapon = .DMR; startMatch(qa); hudView.qaSync()
        case "shotgun": settings.weapon = .SHOTGUN; startMatch(qa); hudView.qaSync()
        #endif
        default: startMatch(qa); hudView.qaSync()
        }
    }

    private func applyRenderScale() {
        glv.contentScaleFactor = UIScreen.main.nativeScale * CGFloat(settings.renderScale)
        // 1.2: 4x MSAA on "Hoch" against the stair-stepped edges of the block geometry (main cause of the "blurry" look
        // at native resolution: shimmering edges, not resolution). Tile GPUs resolve MSAA on chip.
        glv.drawableMultisample = settings.quality >= 2 ? .multisample4X : .multisampleNone
        #if DEBUG && targetEnvironment(simulator)
        // CI simulator has no GPU: the procedural fragment shader costs ~40 s per full-resolution frame there
        // (measured with QA scene "perf"). QA screenshot runs render at 0.2 scale so scenes appear within seconds.
        if let qa = Qa.requested, qa != "perf" {
            glv.contentScaleFactor = UIScreen.main.nativeScale * 0.2
            glv.drawableMultisample = .multisampleNone
        }
        #endif
    }

    func glkView(_ view: GLKView, drawIn rect: CGRect) {
        if !glReady { return }
        let w = view.drawableWidth, h = view.drawableHeight
        if w != lastW || h != lastH { lastW = w; lastH = h; renderer.surfaceChanged(w, h) }
        renderer.drawFrame()
    }
    // MARK: flow
    private func click() { audio.play(.CLICK, 0.5) }

    private func clearOverlay() { overlay.subviews.forEach { $0.removeFromSuperview() } }

    private func startMatch(_ qa: String? = nil) {
        clearOverlay()
        hudView.resetControls()
        hudView.layoutButtons()
        screen = .MATCH
        let cfg = MatchConfig.forMode(settings.mode, settings.difficulty, settings.weapon, Int64(DispatchTime.now().uptimeNanoseconds & 0xFFFF))
        renderer.startMatch(cfg, qa)
    }

    private func openPause() {
        if screen != .MATCH && screen != .SETTINGS { return }
        renderer.paused = true
        hudView.resetControls()
        screen = .PAUSE
        clearOverlay()
        let dim = scrim(UIColor(argb: 0xCC101114))
        let col = vstack()
        col.add(label("PAUSE", 40, Pal.BONE))
        col.add(label("\(settings.mode.label) · WERKHOF", 12, GREY_A), gap: 2)
        col.add(primaryButton("FORTSETZEN") { [weak self] in self?.resume() }.size(260, 52), gap: 26)
        col.add(secondaryButton("EINSTELLUNGEN") { [weak self] in self?.showSettings(.PAUSE) }.size(260, 46), gap: 10)
        col.add(secondaryButton("MATCH BEENDEN") { [weak self] in self?.backToMenu() }.size(260, 46), gap: 10)
        dim.center(col)
    }

    private func resume() {
        clearOverlay(); screen = .MATCH; renderer.paused = false
    }

    private func backToMenu() {
        renderer.toMenu(); hudView.resetControls(); showMain()
    }

    func matchEnded() { DispatchQueue.main.async { self.showEnd() } }

    // MARK: screens
    private func scrim(_ c: UIColor) -> UIView {
        let v = TapView(); v.backgroundColor = c; v.onTap = {}
        overlay.pin(v)
        return v
    }

    private var safeL: CGFloat { view.safeAreaInsets.left }
    private var safeR: CGFloat { view.safeAreaInsets.right }

    private func showMain() {
        screen = .MAIN
        renderer.menuWeapon = settings.weapon
        clearOverlay()
        let root = UIView()
        overlay.pin(root)
        let sc = GradientView()
        sc.g.colors = [UIColor(argb: 0xF2101114).cgColor, UIColor(argb: 0xC0101114).cgColor, UIColor(argb: 0x00101114).cgColor]
        sc.g.startPoint = CGPoint(x: 0, y: 0.5); sc.g.endPoint = CGPoint(x: 1, y: 0.5)
        sc.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(sc)
        NSLayoutConstraint.activate([sc.leadingAnchor.constraint(equalTo: root.leadingAnchor), sc.topAnchor.constraint(equalTo: root.topAnchor),
                                     sc.bottomAnchor.constraint(equalTo: root.bottomAnchor), sc.widthAnchor.constraint(equalTo: root.widthAnchor, multiplier: 0.58)])

        let col = vstack(.leading)
        col.add(label("LUMVERO", 14, Pal.ORANGE, spacing: 0.45))
        col.add(label("STRIKE", 46, Pal.BONE, spacing: 0.04), gap: -6)
        col.add(label("Offline-Taktikgefecht · Karte „Werkhof“", 13, GREY_B, bold: false), gap: -2)
        let bar = UIView(); bar.backgroundColor = Pal.ORANGE
        col.add(bar.size(56, 3), gap: 8)
        // 1.2: mode first, then the one big action. The line under the selector says what the mode is about.
        col.add(label("MODUS", 10, GREY_A, spacing: 0.2), gap: 12)
        let blurb = label(settings.mode.blurb, 12, GREY_B, bold: false)
        col.add(segmented(GameMode.allCases.map { $0.label }, settings.mode.rawValue) { [weak self] i in
            guard let s = self else { return }
            s.settings.mode = GameMode(rawValue: i) ?? .TEAM; s.settings.save(); blurb.text = s.settings.mode.blurb
        }.size(330, 38), gap: 6)
        col.add(blurb, gap: 6)
        col.add(primaryButton("SPIELEN") { [weak self] in self?.startMatch() }.size(330, 54), gap: 10)
        let row = hstack(10)
        row.addArrangedSubview(secondaryButton("AUSRÜSTUNG") { [weak self] in self?.showLoadout() }.size(160, 44))
        row.addArrangedSubview(secondaryButton("EINSTELLUNGEN") { [weak self] in self?.showSettings(.MAIN) }.size(160, 44))
        col.add(row, gap: 10)
        col.add(label("GEGNER", 10, GREY_A, spacing: 0.2), gap: 12)
        col.add(segmented(Difficulty.allCases.map { $0.label }, settings.difficulty.rawValue) { [weak self] i in
            guard let s = self else { return }
            s.settings.difficulty = Difficulty(rawValue: i) ?? .MEDIUM; s.settings.save()
        }.size(330, 36), gap: 6)
        col.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(col)
        NSLayoutConstraint.activate([col.leadingAnchor.constraint(equalTo: root.safeAreaLayoutGuide.leadingAnchor, constant: 32),
                                     col.topAnchor.constraint(equalTo: root.topAnchor, constant: 14)])

        let spec = Weapons.of(settings.weapon)
        let card = vstack(.leading)
        card.isLayoutMarginsRelativeArrangement = true
        card.layoutMargins = UIEdgeInsets(top: 12, left: 16, bottom: 12, right: 16)
        let bg = UIView(); bg.rounded(UIColor(argb: 0xB3101114), 8, UIColor(argb: 0x33E8E4DA))
        card.pin(bg); card.sendSubviewToBack(bg)
        card.add(label("PRIMÄRWAFFE", 10, Pal.ORANGE, spacing: 0.2))
        card.add(label(spec.name, 26, Pal.BONE))
        card.add(label(spec.cls + " · Zweitwaffe: " + Weapons.of(Weapons.secondaryOf(spec.id)).name, 11, GREY_B, bold: false))
        for (n, v) in statList(spec) { card.add(statBar(n, v).size(220, 14), gap: 5) }
        card.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(card)
        NSLayoutConstraint.activate([card.trailingAnchor.constraint(equalTo: root.safeAreaLayoutGuide.trailingAnchor, constant: -24),
                                     card.bottomAnchor.constraint(equalTo: root.bottomAnchor, constant: -20)])
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        let ver = label("v\(version) · 100 % offline · keine Werbung", 10, UIColor(argb: 0x88E8E4DA), bold: false)
        ver.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(ver)
        NSLayoutConstraint.activate([ver.leadingAnchor.constraint(equalTo: root.safeAreaLayoutGuide.leadingAnchor, constant: 32),
                                     ver.bottomAnchor.constraint(equalTo: root.bottomAnchor, constant: -8)])
    }

    private func statList(_ s: WeaponSpec) -> [(String, Float)] {
        [("SCHADEN", s.barDamage), ("FEUERRATE", s.barRate), ("KONTROLLE", s.barControl), ("MOBILITÄT", s.barMobility)]
    }

    private func showLoadout() {
        screen = .LOADOUT
        clearOverlay()
        let dim = scrim(UIColor(argb: 0xD9101114))
        let col = vstack()
        col.add(label("AUSRÜSTUNG", 30, Pal.BONE))
        col.add(label("Primärwaffe wählen – die Zweitwaffe wird automatisch ergänzt.", 12, GREY_B, bold: false), gap: 2)
        let row = hstack(8)
        row.alignment = .fill
        var cards: [TapView] = []
        let n = CGFloat(WeaponId.allCases.count)
        let cw: CGFloat = min(180, (view.bounds.width - 2 * max(safeL, safeR) - 24 - 8 * (n - 1)) / n)
        func paint() {
            for (k, c) in cards.enumerated() {
                let sel = k == settings.weapon.rawValue
                c.rounded(UIColor(argb: sel ? 0xE61A1B20 : 0xB3101114), 8, sel ? Pal.ORANGE : UIColor(argb: 0x33E8E4DA))
                c.layer.borderWidth = sel ? 2.5 : 1.2   // selection is shown by border weight too, not by colour alone
                c.accessibilityTraits = sel ? [.button, .selected] : .button
            }
        }
        for id in WeaponId.allCases {
            let spec = Weapons.of(id)
            let c = TapView()
            let inner = vstack(.leading)
            inner.add(label(spec.cls.uppercased(), 10, Pal.ORANGE, spacing: 0.15))
            inner.add(label(spec.name, 22, Pal.BONE))
            inner.add(label("\(spec.mag) Schuss · \(Int(spec.rpm))/min · \(spec.auto ? "Auto" : "Einzel")", 10.5, GREY_B, bold: false))
            let role = label(spec.role, 10.5, Pal.BONE, bold: false)
            role.numberOfLines = 2; role.preferredMaxLayoutWidth = cw - 24
            inner.add(role.size(cw - 24, 28), gap: 4)
            for (n, v) in statList(spec) { inner.add(statBar(n, v).size(cw - 24, 14), gap: 4) }
            inner.isUserInteractionEnabled = false
            c.pin(inner, UIEdgeInsets(top: 10, left: 12, bottom: 12, right: 12))
            c.size(cw, nil)
            c.isAccessibilityElement = true
            c.accessibilityLabel = "\(spec.name), \(spec.cls), \(spec.mag) Schuss, \(spec.auto ? "Automatik" : "Einzelfeuer"). \(spec.role)"
            c.onTap = { [weak self] in
                guard let s = self else { return }
                s.click(); s.settings.weapon = id; s.settings.save(); s.renderer.menuWeapon = id; paint()
            }
            cards.append(c)
            row.addArrangedSubview(c)
        }
        paint()
        col.add(row, gap: 16)
        col.add(primaryButton("ÜBERNEHMEN") { [weak self] in self?.showMain() }.size(240, 48), gap: 18)
        dim.center(col)
    }

    private func showSettings(_ from: Screen) {
        screen = .SETTINGS
        clearOverlay()
        let dim = scrim(UIColor(argb: 0xE6101114))
        let outer = vstack(.fill)
        let head = hstack()
        head.addArrangedSubview(label("EINSTELLUNGEN", 26, Pal.BONE))
        head.addArrangedSubview(UIView())
        head.addArrangedSubview(primaryButton("ZURÜCK") { [weak self] in
            guard let s = self else { return }
            s.settings.save(); s.renderer.applySettings(); s.applyRenderScale(); s.hudView.layoutButtons()
            if from == .PAUSE { s.screen = .SETTINGS; s.openPause() } else { s.showMain() }
        }.size(150, 40))
        outer.add(head)
        let scroll = UIScrollView()
        scroll.indicatorStyle = .white
        let grid = UIStackView(); grid.axis = .horizontal; grid.alignment = .top; grid.distribution = .fillEqually; grid.spacing = 36
        let left = vstack(.fill), right = vstack(.fill)
        left.add(section("STEUERUNG"))
        left.add(slider("Blick-Sensitivität", 0.2, 3, settings.sens, { String(format: "%.2f", $0) }) { [weak self] in self?.settings.sens = $0 })
        left.add(slider("Ziel-Sensitivität (ADS)", 0.2, 2, settings.adsSens, { String(format: "%.2f", $0) }) { [weak self] in self?.settings.adsSens = $0 })
        left.add(toggle("Zielhilfe (sanft)", settings.aimAssist) { [weak self] in self?.settings.aimAssist = $0 })
        left.add(toggle("Auto-Feuer", settings.autoFire) { [weak self] in self?.settings.autoFire = $0 })
        left.add(toggle("Linkshänder-Modus", settings.leftHand) { [weak self] in self?.settings.leftHand = $0 })
        left.add(toggle("Vibration", settings.haptics) { [weak self] in self?.settings.haptics = $0 })
        right.add(section("BILD & TON"))
        right.add(slider("Sichtfeld (FOV)", 70, 100, settings.fov, { "\(Int($0))°" }) { [weak self] in self?.settings.fov = $0 })
        right.add(slider("Lautstärke", 0, 1, settings.volume, { "\(Int($0 * 100)) %" }) { [weak self] in self?.settings.volume = $0 })
        right.add(label("Grafikqualität", 13, Pal.BONE, bold: false), gap: 10)
        let seg = segmented(["LEISTUNG", "AUSGEWOGEN", "HOCH"], settings.quality) { [weak self] in self?.settings.quality = $0 }
        seg.heightAnchor.constraint(equalToConstant: 34).isActive = true
        right.add(seg, gap: 6)
        right.add(toggle("FPS anzeigen", settings.showFps) { [weak self] in self?.settings.showFps = $0 })
        grid.addArrangedSubview(left); grid.addArrangedSubview(right)
        grid.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(grid)
        NSLayoutConstraint.activate([
            grid.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor),
            grid.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
            grid.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor),
            grid.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -12),
            grid.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor)])
        outer.add(scroll, gap: 8)
        dim.pin(outer, UIEdgeInsets(top: 16, left: 32 + max(safeL, safeR), bottom: 8, right: 32 + max(safeL, safeR)))
    }

    private func showEnd() {
        guard let m = renderer.match else { return }
        screen = .END
        renderer.hudHidden = true
        hudView.resetControls()
        clearOverlay()
        let p = m.player
        let dim = scrim(UIColor(argb: 0xE6101114))
        let col = vstack()
        let drill = m.mode == .DRILL
        var newBest = false
        if drill && p.kills > settings.bestDrill { settings.bestDrill = p.kills; settings.save(); newBest = true }
        let (title, color): (String, UIColor) = drill ? (newBest ? "NEUER BESTWERT" : "TRAINING BEENDET", Pal.ORANGE)
            : (m.winner == 0 ? ("SIEG", Pal.ORANGE) : (m.winner == 1 ? ("NIEDERLAGE", GREY_B) : ("UNENTSCHIEDEN", Pal.BONE)))
        col.add(label(title, 54, color, spacing: 0.05))
        let score = hstack()
        if drill {
            score.addArrangedSubview(label("\(p.kills) AUSSCHALTUNGEN IN 60 S  ·  BESTWERT \(settings.bestDrill)", 16, Pal.BONE))
        } else {
            score.addArrangedSubview(label("NORDLICHT  ", 15, Pal.BLUE_L))
            score.addArrangedSubview(label("\(m.score[0])  :  \(m.score[1])", 22, Pal.BONE))
            score.addArrangedSubview(label(m.mode == .ROUNDS ? "  SÜDWALL  ·  RUNDEN" : "  SÜDWALL", 15, Pal.ORANGE))
        }
        col.add(score)
        let stats = hstack(12)
        let kd: Float = p.deaths == 0 ? Float(p.kills) : Float(p.kills) / Float(p.deaths)
        let acc = p.shots == 0 ? 0 : Int(100 * Float(p.hits) / Float(p.shots))
        for (n, v) in [("AUSSCHALTUNGEN", "\(p.kills)"), ("TODE", "\(p.deaths)"), ("K/D", String(format: "%.2f", kd)), ("TREFFERQUOTE", "\(acc) %"), ("KOPFTREFFER", "\(p.heads)")] {
            let c = UIView(); c.rounded(UIColor(argb: 0xB31A1B20), 6, UIColor(argb: 0x33E8E4DA))
            let inner = vstack()
            inner.add(label(v, 26, Pal.BONE))
            inner.add(label(n, 9, GREY_A, spacing: 0.12))
            c.pin(inner, UIEdgeInsets(top: 10, left: 6, bottom: 10, right: 6))
            stats.addArrangedSubview(c.size(108, nil))
        }
        col.add(stats, gap: 16)
        if !drill, let best = m.actors.max(by: { $0.kills < $1.kills }) {
            col.add(label("Bester Spieler: \(best.name) (\(best.kills) Ausschaltungen)", 12, GREY_B, bold: false), gap: 12)
        }
        let row = hstack(12)
        row.addArrangedSubview(primaryButton("NOCHMAL SPIELEN") { [weak self] in self?.startMatch() }.size(230, 50))
        row.addArrangedSubview(secondaryButton("HAUPTMENÜ") { [weak self] in self?.backToMenu() }.size(180, 50))
        col.add(row, gap: 16)
        dim.center(col)
    }

    // MARK: widgets
    private func primaryButton(_ t: String, _ on: @escaping () -> Void) -> UIButton {
        let b = UIButton(type: .custom)
        b.setAttributedTitle(NSAttributedString(string: t, attributes: [.font: condFont(17), .foregroundColor: Pal.BLACK, .kern: 1.7]), for: .normal)
        b.rounded(Pal.ORANGE, 4)
        b.addAction(UIAction { [weak self] _ in self?.click(); on() }, for: .touchUpInside)
        return b
    }

    private func secondaryButton(_ t: String, _ on: @escaping () -> Void) -> UIButton {
        let b = UIButton(type: .custom)
        b.setAttributedTitle(NSAttributedString(string: t, attributes: [.font: condFont(14), .foregroundColor: Pal.BONE, .kern: 1.1]), for: .normal)
        b.rounded(UIColor(argb: 0x80101114), 4, UIColor(argb: 0x99E8E4DA))
        b.addAction(UIAction { [weak self] _ in self?.click(); on() }, for: .touchUpInside)
        return b
    }

    private func segmented(_ items: [String], _ sel: Int, _ on: @escaping (Int) -> Void) -> UIStackView {
        let row = UIStackView(); row.axis = .horizontal; row.distribution = .fillEqually
        row.isLayoutMarginsRelativeArrangement = true
        row.layoutMargins = UIEdgeInsets(top: 2, left: 2, bottom: 2, right: 2)
        let bg = UIView(); bg.rounded(UIColor(argb: 0x80101114), 4, UIColor(argb: 0x66E8E4DA))
        row.pin(bg); row.sendSubviewToBack(bg)
        var btns: [UIButton] = []
        func paint(_ s: Int) {
            for (k, b) in btns.enumerated() {
                let on = k == s
                b.backgroundColor = on ? Pal.BONE : .clear
                b.accessibilityTraits = on ? [.button, .selected] : .button
                b.setAttributedTitle(NSAttributedString(string: items[k], attributes: [.font: condFont(12.5), .foregroundColor: on ? Pal.BLACK : Pal.BONE, .kern: 1.25]), for: .normal)
            }
        }
        for i in items.indices {
            let b = UIButton(type: .custom)
            b.layer.cornerRadius = 3
            b.addAction(UIAction { [weak self] _ in self?.click(); paint(i); on(i) }, for: .touchUpInside)
            btns.append(b)
            row.addArrangedSubview(b)
        }
        paint(sel)
        return row
    }

    private func statBar(_ name: String, _ v: Float) -> UIView {
        let row = UIView()
        let l = label(name, 9.5, GREY_B, spacing: 0.1)
        l.translatesAutoresizingMaskIntoConstraints = false
        row.addSubview(l)
        let track = UIView(); track.rounded(UIColor(argb: 0x33E8E4DA), 2)
        let bar = UIView(); bar.rounded(Pal.BONE, 2)
        track.translatesAutoresizingMaskIntoConstraints = false
        bar.translatesAutoresizingMaskIntoConstraints = false
        row.addSubview(track); track.addSubview(bar)
        NSLayoutConstraint.activate([
            l.leadingAnchor.constraint(equalTo: row.leadingAnchor), l.centerYAnchor.constraint(equalTo: row.centerYAnchor),
            track.leadingAnchor.constraint(equalTo: row.leadingAnchor, constant: 78), track.trailingAnchor.constraint(equalTo: row.trailingAnchor),
            track.centerYAnchor.constraint(equalTo: row.centerYAnchor), track.heightAnchor.constraint(equalToConstant: 5),
            bar.leadingAnchor.constraint(equalTo: track.leadingAnchor), bar.topAnchor.constraint(equalTo: track.topAnchor),
            bar.bottomAnchor.constraint(equalTo: track.bottomAnchor), bar.widthAnchor.constraint(equalTo: track.widthAnchor, multiplier: CGFloat(max(0.01, v)))])
        return row
    }

    private func section(_ t: String) -> UIView {
        let l = label(t, 11, Pal.ORANGE, spacing: 0.25)
        let v = UIView(); v.pin(l, UIEdgeInsets(top: 8, left: 0, bottom: 2, right: 0)); return v
    }

    private func slider(_ name: String, _ min: Float, _ max: Float, _ value: Float, _ fmt: @escaping (Float) -> String, _ on: @escaping (Float) -> Void) -> UIView {
        let box = vstack(.fill)
        let head = hstack()
        let valueV = label(fmt(value), 13, Pal.ORANGE)
        head.addArrangedSubview(label(name, 13, Pal.BONE, bold: false)); head.addArrangedSubview(UIView()); head.addArrangedSubview(valueV)
        box.add(head)
        let s = UISlider()
        s.minimumValue = min; s.maximumValue = max; s.value = value
        s.minimumTrackTintColor = Pal.ORANGE; s.maximumTrackTintColor = UIColor(argb: 0x66E8E4DA); s.thumbTintColor = Pal.BONE
        s.addAction(UIAction { _ in
            valueV.attributedText = NSAttributedString(string: fmt(s.value), attributes: [.font: condFont(13), .foregroundColor: Pal.ORANGE])
            on(s.value)
        }, for: .valueChanged)
        box.add(s.size(nil, 30), gap: 2)
        let wrap = UIView(); wrap.pin(box, UIEdgeInsets(top: 8, left: 0, bottom: 0, right: 0))
        return wrap
    }

    private func toggle(_ name: String, _ value: Bool, _ on: @escaping (Bool) -> Void) -> UIView {
        let row = hstack()
        row.addArrangedSubview(label(name, 13, Pal.BONE, bold: false)); row.addArrangedSubview(UIView())
        let sw = UISwitch()
        sw.isOn = value; sw.onTintColor = UIColor(argb: 0xFFE2571E); sw.thumbTintColor = Pal.BONE
        sw.transform = CGAffineTransform(scaleX: 0.8, y: 0.8)
        sw.addAction(UIAction { [weak self] _ in self?.click(); on(sw.isOn) }, for: .valueChanged)
        row.addArrangedSubview(sw)
        let wrap = UIView(); wrap.pin(row, UIEdgeInsets(top: 8, left: 0, bottom: 0, right: 0))
        return wrap
    }
}
