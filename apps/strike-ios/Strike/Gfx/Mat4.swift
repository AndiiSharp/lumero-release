import Foundation

/// Column-major 4x4 matrices with the same semantics as android.opengl.Matrix (angles in degrees).
enum Mat4 {
    static func identity(_ m: inout [Float]) {
        for i in 0..<16 { m[i] = 0 }
        m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1
    }

    static func mul(_ r: inout [Float], _ a: [Float], _ b: [Float]) {
        var t = [Float](repeating: 0, count: 16)
        for c in 0..<4 {
            for rw in 0..<4 {
                var s: Float = 0
                for k in 0..<4 { s += a[k * 4 + rw] * b[c * 4 + k] }
                t[c * 4 + rw] = s
            }
        }
        r = t
    }

    static func mulV(_ m: [Float], _ v: (Float, Float, Float, Float)) -> (Float, Float, Float, Float) {
        (m[0] * v.0 + m[4] * v.1 + m[8] * v.2 + m[12] * v.3,
         m[1] * v.0 + m[5] * v.1 + m[9] * v.2 + m[13] * v.3,
         m[2] * v.0 + m[6] * v.1 + m[10] * v.2 + m[14] * v.3,
         m[3] * v.0 + m[7] * v.1 + m[11] * v.2 + m[15] * v.3)
    }

    static func perspective(_ m: inout [Float], _ fovy: Float, _ aspect: Float, _ near: Float, _ far: Float) {
        let f = 1 / tanf(fovy * Float.pi / 360)
        let rangeRecip = 1 / (near - far)
        for i in 0..<16 { m[i] = 0 }
        m[0] = f / aspect
        m[5] = f
        m[10] = (far + near) * rangeRecip
        m[11] = -1
        m[14] = 2 * far * near * rangeRecip
    }

    static func lookAt(_ m: inout [Float], _ eye: V3, _ center: V3, _ up: V3) {
        let f = (center - eye).norm()
        let s = f.cross(up).norm()
        let u = s.cross(f)
        m[0] = s.x; m[1] = u.x; m[2] = -f.x; m[3] = 0
        m[4] = s.y; m[5] = u.y; m[6] = -f.y; m[7] = 0
        m[8] = s.z; m[9] = u.z; m[10] = -f.z; m[11] = 0
        m[12] = 0; m[13] = 0; m[14] = 0; m[15] = 1
        translate(&m, -eye.x, -eye.y, -eye.z)
    }

    /// m = m * T
    static func translate(_ m: inout [Float], _ x: Float, _ y: Float, _ z: Float) {
        for i in 0..<4 { m[12 + i] += m[i] * x + m[4 + i] * y + m[8 + i] * z }
    }

    /// m = m * S
    static func scale(_ m: inout [Float], _ x: Float, _ y: Float, _ z: Float) {
        for i in 0..<4 { m[i] *= x; m[4 + i] *= y; m[8 + i] *= z }
    }

    /// m = m * R(a deg around axis)
    static func rotate(_ m: inout [Float], _ a: Float, _ x: Float, _ y: Float, _ z: Float) {
        if a == 0 { return }
        var r = [Float](repeating: 0, count: 16)
        let rad = a * Float.pi / 180
        let s = sinf(rad), c = cosf(rad)
        let len = sqrtf(x * x + y * y + z * z)
        let nx = x / len, ny = y / len, nz = z / len
        let nc = 1 - c
        r[0] = nx * nx * nc + c; r[4] = nx * ny * nc - nz * s; r[8] = nx * nz * nc + ny * s
        r[1] = ny * nx * nc + nz * s; r[5] = ny * ny * nc + c; r[9] = ny * nz * nc - nx * s
        r[2] = nx * nz * nc - ny * s; r[6] = ny * nz * nc + nx * s; r[10] = nz * nz * nc + c
        r[15] = 1
        mul(&m, m, r)
    }
}
