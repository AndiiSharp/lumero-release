import Foundation
import AVFoundation
import QuartzCore

/// All sounds are synthesised at first start (no third-party audio) and played from memory as WAV.
final class Audio {
    enum S: Int, CaseIterable { case AR, SMG, PISTOL, FAR, MAG_OUT, MAG_IN, BOLT, EMPTY, STEP, STEP2, HIT, HEAD, KILL, HURT, START, END, CLICK, SWAP, IMPACT }

    private let settings: Settings
    private var players: [[AVAudioPlayer]] = []
    private var next: [Int] = []

    /// Synthesis runs on a background queue so app launch never waits for it; sounds play once ready.
    init(_ settings: Settings) {
        self.settings = settings
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        DispatchQueue.global(qos: .userInitiated).async {
            let t0 = CACurrentMediaTime()
            var all: [[AVAudioPlayer]] = []
            for s in S.allCases {
                let wav = Audio.wav(Synth.make(s))
                let voices = (s == .AR || s == .SMG || s == .PISTOL || s == .FAR || s == .STEP || s == .STEP2 || s == .HIT || s == .IMPACT) ? 6 : 2
                var list: [AVAudioPlayer] = []
                for _ in 0..<voices {
                    if let p = try? AVAudioPlayer(data: wav) { p.enableRate = true; p.prepareToPlay(); list.append(p) }
                }
                all.append(list)
            }
            NSLog("STRIKE audio ready in %.2f s", CACurrentMediaTime() - t0)
            DispatchQueue.main.async {
                self.players = all
                self.next = [Int](repeating: 0, count: all.count)
            }
        }
    }

    /// After an interruption (call, Siri, alarm) the session can stay inactive; re-activate it when the app is active again.
    func reactivate() { try? AVAudioSession.sharedInstance().setActive(true) }

    func play(_ s: S, _ vol: Float = 1, _ pan: Float = 0, _ rate: Float = 1) {
        if players.count <= s.rawValue { return }
        let v = clamp(vol * settings.volume, 0, 1)
        if v <= 0.01 { return }
        let list = players[s.rawValue]
        if list.isEmpty { return }
        let i = next[s.rawValue]
        next[s.rawValue] = (i + 1) % list.count
        let p = list[i]
        p.stop()
        p.currentTime = 0
        p.volume = v
        p.pan = clamp(pan, -1, 1) * 0.7
        p.rate = clamp(rate, 0.5, 2)
        p.play()
    }

    private static func wav(_ pcm: [Int16]) -> Data {
        let sr = UInt32(Synth.SR)
        var d = Data()
        func u32(_ v: UInt32) { var x = v.littleEndian; d.append(Data(bytes: &x, count: 4)) }
        func u16(_ v: UInt16) { var x = v.littleEndian; d.append(Data(bytes: &x, count: 2)) }
        d.append("RIFF".data(using: .ascii)!); u32(UInt32(36 + pcm.count * 2)); d.append("WAVE".data(using: .ascii)!)
        d.append("fmt ".data(using: .ascii)!); u32(16); u16(1); u16(1); u32(sr); u32(sr * 2); u16(2); u16(16)
        d.append("data".data(using: .ascii)!); u32(UInt32(pcm.count * 2))
        pcm.withUnsafeBufferPointer { b in
            for s in b { var x = s.littleEndian; d.append(Data(bytes: &x, count: 2)) }
        }
        return d
    }
}

enum Synth {
    static let SR = 44100
    private static let TAU = Float.pi * 2

    private static func n(_ sec: Float) -> Int { Int(sec * Float(SR)) }
    private static func tt(_ i: Int) -> Float { Float(i) / Float(SR) }

    private static func lp(_ x: [Float], _ cutoff: Float) -> [Float] {
        let k = 1 - expf(-TAU * cutoff / Float(SR))
        var y: Float = 0
        return x.map { v in y += (v - y) * k; return y }
    }

    private static func hp(_ x: [Float], _ cutoff: Float) -> [Float] {
        let l = lp(x, cutoff)
        return zip(x, l).map { $0 - $1 }
    }

    private static func noise(_ count: Int, _ seed: Int) -> [Float] {
        let r = JRandom(Int64(seed))
        return (0..<count).map { _ in r.nextFloat() * 2 - 1 }
    }

    /// Layered gunshot: transient crack + filtered body + pitch-dropping thump + room tail.
    private static func shot(_ sec: Float, _ crack: Float, _ bodyCut: Float, _ bodyDecay: Float, _ thumpF: Float, _ thumpDecay: Float, _ tail: Float, _ seed: Int, far: Bool = false) -> [Float] {
        let cnt = n(sec)
        let nz = noise(cnt, seed)
        let body = lp(hp(nz, 180), bodyCut)
        let tailN = lp(noise(cnt, seed + 7), 900)
        var out = [Float](repeating: 0, count: cnt)
        var ph: Float = 0
        for i in 0..<cnt {
            let t = tt(i)
            let cr: Float = t < 0.004 ? nz[i] * crack * (1 - t / 0.004) : 0
            let bd = body[i] * expf(-t / bodyDecay) * 1.6
            let f = thumpF * (0.55 + 0.45 * expf(-t / 0.03))
            ph += TAU * f / Float(SR)
            let th = sinf(ph) * expf(-t / thumpDecay) * 1.2
            let tl = tailN[i] * expf(-t / tail) * 0.55 * (1 - expf(-t / 0.01))
            out[i] = cr + bd + th + tl
        }
        if far { out = lp(out, 1400).map { $0 * 1.7 } }
        return out
    }

    private static func click(_ sec: Float, _ f: Float, _ decay: Float, _ seed: Int, _ noiseAmt: Float = 0.6) -> [Float] {
        let cnt = n(sec)
        let nz = hp(noise(cnt, seed), 1500)
        return (0..<cnt).map { i in
            let t = tt(i)
            return (sinf(TAU * f * t) * 0.6 + nz[i] * noiseAmt) * expf(-t / decay)
        }
    }

    private static func mix(_ sec: Float, _ parts: [(Float, [Float])]) -> [Float] {
        var out = [Float](repeating: 0, count: n(sec))
        for (at, p) in parts {
            let o = Int(at * Float(SR))
            for i in 0..<p.count where o + i < out.count { out[o + i] += p[i] }
        }
        return out
    }

    private static func tone(_ sec: Float, _ freqs: [Float], _ decay: Float, _ attack: Float = 0.004, saw: Bool = false) -> [Float] {
        (0..<n(sec)).map { i in
            let t = tt(i)
            var s: Float = 0
            for f in freqs { s += saw ? (2 * fmodf(f * t, 1) - 1) * 0.5 : sinf(TAU * f * t) }
            return s / Float(freqs.count) * expf(-t / decay) * (1 - expf(-t / attack))
        }
    }

    static func make(_ s: Audio.S) -> [Int16] {
        let x: [Float]
        switch s {
        case .AR: x = shot(0.55, 1.4, 2600, 0.045, 95, 0.06, 0.16, 11)
        case .SMG: x = shot(0.38, 1.1, 3600, 0.03, 140, 0.035, 0.09, 23)
        case .PISTOL: x = shot(0.45, 1.6, 3000, 0.035, 120, 0.045, 0.12, 37)
        case .FAR: x = shot(0.6, 0.4, 1500, 0.05, 80, 0.07, 0.22, 41, far: true)
        case .MAG_OUT: x = mix(0.25, [(0, click(0.06, 900, 0.012, 3)), (0.05, lp(click(0.15, 300, 0.05, 4, 0.9), 2500))])
        case .MAG_IN: x = mix(0.25, [(0, click(0.05, 700, 0.01, 5, 1.0)), (0.03, click(0.08, 1800, 0.015, 6))])
        case .BOLT: x = mix(0.3, [(0, click(0.05, 1200, 0.01, 7)), (0.11, click(0.08, 800, 0.018, 8, 1.0))])
        case .EMPTY: x = click(0.08, 2200, 0.008, 9)
        case .STEP: x = lp(click(0.12, 70, 0.035, 12, 0.8), 700).map { $0 * 1.4 }
        case .STEP2: x = lp(click(0.12, 60, 0.04, 13, 0.8), 600).map { $0 * 1.4 }
        case .HIT: x = mix(0.12, [(0, click(0.06, 2400, 0.012, 14, 0.3)), (0, tone(0.06, [1300], 0.02))])
        case .HEAD: x = mix(0.5, [(0, click(0.05, 3000, 0.01, 15, 0.3)), (0, tone(0.5, [1760, 2640, 3520], 0.12))])
        case .KILL: x = mix(0.45, [(0, tone(0.15, [880, 1320], 0.05)), (0.09, tone(0.3, [1320, 1980], 0.09))])
        case .HURT: x = lp(shot(0.3, 0.2, 600, 0.05, 60, 0.08, 0.05, 16), 900)
        case .START: x = lp(mix(1.0, [(0, tone(0.5, [220, 330, 440], 0.25, 0.02, saw: true)), (0.42, tone(0.6, [294, 440, 588], 0.3, 0.02, saw: true))]), 2400)
        case .END: x = lp(mix(1.4, [(0, tone(0.6, [330, 494], 0.3, 0.02, saw: true)), (0.45, tone(0.9, [220, 330], 0.45, 0.02, saw: true))]), 2000)
        case .CLICK: x = click(0.05, 1600, 0.008, 17, 0.25)
        case .SWAP: x = mix(0.35, [(0, lp(click(0.2, 200, 0.06, 18, 1), 3000)), (0.16, click(0.06, 1100, 0.012, 19))])
        case .IMPACT: x = lp(click(0.12, 400, 0.02, 20, 1.0), 4000)
        }
        var peak: Float = 1e-4
        for v in x { peak = max(peak, abs(v)) }
        let g = 1.4 / peak
        return x.map { Int16(clamping: Int(tanhf($0 * g) * 0.9 * 32767)) }
    }
}
