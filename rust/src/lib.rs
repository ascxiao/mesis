//! Heavy pixel work, compiled to WebAssembly (build.sh -> app/fast.wasm). No dependencies; app/fast.js copies arrays in and out.
//! All pictures are straight-alpha RGBA, row by row.

mod crisp;
mod wash;

#[no_mangle]
pub extern "C" fn alloc(n: usize) -> *mut u8 {
    let mut v = vec![0u8; n].into_boxed_slice();
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}
#[no_mangle]
/// # Safety
/// p must come from alloc(n)
pub unsafe extern "C" fn dealloc(p: *mut u8, n: usize) {
    drop(Box::from_raw(std::slice::from_raw_parts_mut(p, n)));
}

type C3 = [f32; 3];
fn d2(a: &C3, b: &C3) -> f32 {
    (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)
}

/// Recolours each ink on its own. A pixel is read as a blend of the two inks it lies closest between, so soft edges and shading survive.
/// from/to: k RGB triples as f32
#[no_mangle]
/// # Safety
/// pointers come from alloc and hold w*h*4 bytes / k*3 floats
pub unsafe extern "C" fn inks(px: *mut u8, n: usize, from: *const f32, to: *const f32, k: usize) {
    let px = std::slice::from_raw_parts_mut(px, n * 4);
    let rd = |p: *const f32| -> Vec<C3> { (0..k).map(|i| [*p.add(i * 3), *p.add(i * 3 + 1), *p.add(i * 3 + 2)]).collect() };
    recolour(px, &rd(from), &rd(to));
}
pub fn recolour(px: &mut [u8], f: &[C3], t: &[C3]) {
    let k = f.len();
    if k == 0 {
        return;
    }
    let (mut last, mut out) = ([0u8; 3], [0u8; 3]);
    let mut have = false;
    for p in px.chunks_exact_mut(4) {
        if p[3] == 0 {
            continue;
        }
        let key = [p[0], p[1], p[2]];
        if !(have && key == last) {
            let c = [p[0] as f32, p[1] as f32, p[2] as f32];
            let (mut b, mut bi, mut bj, mut bt) = (f32::MAX, 0, 0, 0f32);
            for i in 0..k {
                let d = d2(&c, &f[i]);
                if d < b {
                    (b, bi, bj, bt) = (d, i, i, 0.);
                }
            }
            if b > 100. {
                for i in 0..k {
                    for j in i + 1..k {
                        let v = [f[j][0] - f[i][0], f[j][1] - f[i][1], f[j][2] - f[i][2]];
                        let l = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
                        if l < 1. {
                            continue;
                        }
                        let s = (((c[0] - f[i][0]) * v[0] + (c[1] - f[i][1]) * v[1] + (c[2] - f[i][2]) * v[2]) / l).clamp(0., 1.);
                        let d = d2(&c, &[f[i][0] + v[0] * s, f[i][1] + v[1] * s, f[i][2] + v[2] * s]);
                        if d < b - 25. {
                            (b, bi, bj, bt) = (d, i, j, s);
                        }
                    }
                }
            }
            for m in 0..3 {
                let was = f[bi][m] * (1. - bt) + f[bj][m] * bt;
                let now = t[bi][m] * (1. - bt) + t[bj][m] * bt;
                out[m] = (now + c[m] - was).clamp(0., 255.) as u8;
            }
            last = key;
            have = true;
        }
        p[0] = out[0];
        p[1] = out[1];
        p[2] = out[2];
    }
}

const NONE: u8 = 255;

/// distance in pixels from each pixel to the nearest one where `edge` is true (3-4 chamfer)
fn distance(w: usize, h: usize, edge: impl Fn(usize) -> bool) -> Vec<f32> {
    let mut d: Vec<f32> = (0..w * h).map(|i| if edge(i) { 0. } else { 1e9 }).collect();
    let (a, b) = (1.0f32, std::f32::consts::SQRT_2);
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let mut v = d[i];
            if x > 0 {
                v = v.min(d[i - 1] + a);
            }
            if y > 0 {
                v = v.min(d[i - w] + a);
                if x > 0 {
                    v = v.min(d[i - w - 1] + b);
                }
                if x + 1 < w {
                    v = v.min(d[i - w + 1] + b);
                }
            }
            d[i] = v;
        }
    }
    for y in (0..h).rev() {
        for x in (0..w).rev() {
            let i = y * w + x;
            let mut v = d[i];
            if x + 1 < w {
                v = v.min(d[i + 1] + a);
            }
            if y + 1 < h {
                v = v.min(d[i + w] + a);
                if x > 0 {
                    v = v.min(d[i + w - 1] + b);
                }
                if x + 1 < w {
                    v = v.min(d[i + w + 1] + b);
                }
            }
            d[i] = v;
        }
    }
    d
}

fn hash(a: i32, b: i32, c: i32) -> f32 {
    let mut n = (a as u32).wrapping_mul(0x9E37_79B1) ^ (b as u32).wrapping_mul(0x85EB_CA77) ^ (c as u32).wrapping_mul(0xC2B2_AE3D);
    n = (n ^ (n >> 15)).wrapping_mul(0x2C1B_3C6D);
    (n ^ (n >> 12)) as f32 / u32::MAX as f32
}
/// half circle over 0..1
fn arc(t: f32) -> f32 {
    (1. - (2. * t - 1.).powi(2)).max(0.).sqrt()
}

/// one closed outline of a region, pixel corners in order, region on the right
fn outlines(w: usize, h: usize, lab: &[u8]) -> Vec<(u8, Vec<(f32, f32)>)> {
    let at = |x: i32, y: i32| if x < 0 || y < 0 || x >= w as i32 || y >= h as i32 { NONE } else { lab[y as usize * w + x as usize] };
    let mut seen = vec![false; (w + 1) * (h + 1)]; // top edges already walked
    let mut out = vec![];
    for y in 0..h as i32 {
        for x in 0..w as i32 {
            let l = at(x, y);
            if l == NONE || at(x, y - 1) == l || seen[y as usize * (w + 1) + x as usize] {
                continue;
            }
            // directions: 0 right, 1 down, 2 left, 3 up. The region is on the right of the walk.
            let (mut cx, mut cy, mut dir) = (x, y, 0);
            let mut pts = vec![];
            loop {
                if dir == 0 {
                    let s = &mut seen[cy as usize * (w + 1) + cx as usize];
                    if *s {
                        break;
                    }
                    *s = true;
                }
                pts.push((cx as f32, cy as f32));
                let (dx, dy) = [(1, 0), (0, 1), (-1, 0), (0, -1)][dir];
                cx += dx;
                cy += dy;
                // pixels ahead-right and ahead-left of the new corner
                let (r, f) = match dir {
                    0 => (at(cx, cy), at(cx, cy - 1)),
                    1 => (at(cx - 1, cy), at(cx, cy)),
                    2 => (at(cx - 1, cy - 1), at(cx - 1, cy)),
                    _ => (at(cx, cy - 1), at(cx - 1, cy - 1)),
                };
                dir = if r != l { (dir + 1) % 4 } else if f == l { (dir + 3) % 4 } else { dir };
                if pts.len() > 4_000_000 {
                    break;
                }
            }
            out.push((l, pts));
        }
    }
    out
}

/// Turns artwork into stitches. px is replaced by the sewn picture.
/// pal: k thread colours (RGB f32). ppc: pixels per cm on the garment. kind: 1 = 3D puff, 2 = quick (no numbers). angle: fill direction in degrees.
/// stats: [area cm2, outline cm, share of the area that is thinner than 0.8 mm, stitches, share of the area in satin columns, pixels per thread 0..k as area cm2 from index 8]
#[no_mangle]
/// # Safety
/// pointers come from alloc: w*h*4 bytes, k*3 floats, 8+k floats
pub unsafe extern "C" fn stitch(px: *mut u8, w: usize, h: usize, pal: *const f32, k: usize, ppc: f32, kind: u32, angle: f32, stats: *mut f32) {
    let px = std::slice::from_raw_parts_mut(px, w * h * 4);
    let pal: Vec<C3> = (0..k).map(|i| [*pal.add(i * 3), *pal.add(i * 3 + 1), *pal.add(i * 3 + 2)]).collect();
    let st = std::slice::from_raw_parts_mut(stats, 8 + k);
    sew(px, w, h, &pal, ppc, kind & 1 == 1, angle, st, kind & 2 == 2);
}
#[allow(clippy::too_many_arguments)]
pub fn sew(px: &mut [u8], w: usize, h: usize, pal: &[C3], ppc: f32, puff: bool, angle: f32, st: &mut [f32], quick: bool) {
    let k = pal.len();
    st.fill(0.);
    if k == 0 || w < 3 || h < 3 {
        return;
    }
    // 1. which thread each pixel belongs to
    let mut lab: Vec<u8> = px
        .chunks_exact(4)
        .map(|p| {
            if p[3] < 110 {
                return NONE;
            }
            let c = [p[0] as f32, p[1] as f32, p[2] as f32];
            (0..k).min_by(|&a, &b| d2(&c, &pal[a]).total_cmp(&d2(&c, &pal[b]))).unwrap() as u8
        })
        .collect();
    for _ in 0..2 {
        // the blur between two colours must not become a thin line of a third one
        let src = lab.clone();
        for y in 1..h - 1 {
            for x in 1..w - 1 {
                let i = y * w + x;
                let me = src[i];
                if src[i - 1] == me && src[i + 1] == me && src[i - w] == me && src[i + w] == me {
                    continue;
                }
                let n = [src[i - w - 1], src[i - w], src[i - w + 1], src[i - 1], src[i + 1], src[i + w - 1], src[i + w], src[i + w + 1]];
                let same = n.iter().filter(|&&v| v == me).count();
                if same < 4 {
                    let best = *n.iter().max_by_key(|&&v| n.iter().filter(|&&q| q == v).count()).unwrap();
                    if n.iter().filter(|&&q| q == best).count() >= 4 {
                        lab[i] = best;
                    }
                }
            }
        }
    }
    let inner = distance(w, h, |i| {
        let (x, y, l) = (i % w, i / w, lab[i]);
        x == 0 || y == 0 || x == w - 1 || y == h - 1 || lab[i - 1] != l || lab[i + 1] != l || lab[i - w] != l || lab[i + w] != l
    });

    // 2. tatami fill: straight rows, stitch ends staggered, one direction per thread
    let tw = (0.055 * ppc).max(2.0); // a thread is 0.4 mm; drawn a little wider so it survives the texture's resolution
    let sl = 0.4 * ppc;
    let turn = [0., 52., -38., 85., 24., -66., 12., -14.];
    let dirs: Vec<(f32, f32)> = (0..k).map(|i| ((angle + turn[i % 8]).to_radians()).sin_cos()).collect();
    let mut lit = vec![1f32; w * h];
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let l = lab[i];
            if l == NONE {
                continue;
            }
            let (s, c) = dirs[l as usize];
            let (xf, yf) = (x as f32, y as f32);
            let v = (yf * c - xf * s) / tw;
            let row = v.floor();
            let along = (xf * c + yf * s) / sl + row * 0.37 + hash(row as i32, l as i32, 7) * 0.12;
            let seg = along.floor();
            let end = ((along - seg) * sl).min((seg + 1. - along) * sl);
            lit[i] = 0.64 + 0.28 * arc(v - row) + (hash(row as i32, seg as i32, l as i32) - 0.5) * 0.12 - if end < 1.2 { 0.16 } else { 0. } + 0.06 * c.abs();
        }
    }

    // 3. satin: along every outline, straight across narrow shapes and as a border on wide ones
    let wide = 0.75 * ppc;
    let border = if puff { 0.32 * ppc } else { 0.13 * ppc };
    let mut satin = vec![false; w * h];
    let mut length = 0f32;
    let mut narrow = 0f32;
    let mut loops = outlines(w, h, &lab);
    loops.sort_by_key(|l| std::cmp::Reverse(l.1.len()));
    for (l, pts) in &loops {
        let n = pts.len();
        if (n as f32) < 0.12 * ppc {
            continue;
        }
        let r = ((0.06 * ppc) as usize).clamp(2, n / 4 + 1);
        let smooth = |i: usize, r: usize| {
            let (mut a, mut b) = (0., 0.);
            for j in 0..=2 * r {
                let p = pts[(i + n * 2 + j - r) % n];
                a += p.0;
                b += p.1;
            }
            let m = (2 * r + 1) as f32;
            (a / m, b / m)
        };
        let line: Vec<(f32, f32)> = (0..n).map(|i| smooth(i, r)).collect();
        let mut s = 0f32;
        for i in 0..n {
            let (a, b) = (line[i], line[(i + 1) % n]);
            let d = ((b.0 - a.0).powi(2) + (b.1 - a.1).powi(2)).sqrt();
            length += d;
            let (p, q) = (line[(i + n - r) % n], line[(i + r) % n]);
            let (tx, ty) = (q.0 - p.0, q.1 - p.1);
            let tl = (tx * tx + ty * ty).sqrt();
            if tl < 1e-3 {
                s += d;
                continue;
            }
            let (nx, ny) = (-ty / tl, tx / tl); // into the region
            let steps = ((d / 0.4).ceil() as usize).max(1);
            for q in 0..steps {
                let f = q as f32 / steps as f32;
                let (ox, oy) = (a.0 + (b.0 - a.0) * f, a.1 + (b.1 - a.1) * f);
                // how far across until the shape ends
                let mut run = 0f32;
                let mut miss = 0;
                let mut t = 0.5f32;
                while t < wide + 1. {
                    let (xx, yy) = ((ox + nx * t) as i32, (oy + ny * t) as i32);
                    if xx >= 0 && yy >= 0 && xx < w as i32 && yy < h as i32 && lab[yy as usize * w + xx as usize] == *l {
                        run = t;
                    } else if t > 2. || miss > 3 {
                        break;
                    } else {
                        miss += 1;
                    }
                    t += 0.7;
                }
                if run < 1. {
                    continue;
                }
                let across = run < wide;
                let len = if across { run + 0.7 } else { border };
                if across {
                    narrow += d / steps as f32 * len * 0.5;
                }
                let ss = s + d * f;
                let groove = arc((ss / tw).fract()) * 0.24 - 0.16 + (hash((ss / tw) as i32, *l as i32, 3) - 0.5) * 0.10;
                let sheen = 0.05 * nx * nx;
                let tilt = -(0.75 * ny + 0.5 * nx);
                let mut t = 0.3f32;
                while t < len {
                    let (xx, yy) = ((ox + nx * t) as i32, (oy + ny * t) as i32);
                    t += 0.5;
                    if xx < 0 || yy < 0 || xx >= w as i32 || yy >= h as i32 {
                        continue;
                    }
                    let j = yy as usize * w + xx as usize;
                    if lab[j] != *l || satin[j] {
                        continue;
                    }
                    satin[j] = true;
                    let at = ((t - 0.5) / len).clamp(0., 1.);
                    let u = arc(at);
                    // a column is round: the side facing the light (top left) is brighter
                    let side = tilt * (at * 2. - 1.) * if puff { 0.17 } else { 0.07 };
                    lit[j] = if puff { 0.46 + 0.52 * u } else { 0.62 + 0.36 * u } + groove + sheen - side;
                }
            }
            s += d;
        }
    }

    // 4. colour x light, soft dark line where two threads meet
    for i in 0..w * h {
        let l = lab[i];
        let p = &mut px[i * 4..i * 4 + 4];
        if l == NONE {
            p[3] = 0;
            continue;
        }
        let e = if inner[i] < 1. { 0.90 } else { 1. };
        let f = lit[i] * e;
        let c = pal[l as usize];
        let lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
        let shine = 110. - lum * 0.4;
        // light thread needs deeper grooves, or the scene's lights wash them out
        let g = (1. - (0.98 - f).max(0.) * (1. + lum / 255. * 0.2)) * (1. - lum / 255. * 0.06);
        for m in 0..3 {
            // dark thread still shines: light adds a little on top
            p[m] = (c[m] * g.max(0.15) + (f - 0.84).max(0.) * shine).clamp(0., 255.) as u8;
        }
        p[3] = p[3].max(200);
    }

    if quick {
        return;
    }
    // 5. numbers for the factory
    let cm2 = 1. / (ppc * ppc);
    let core = 0.04 * ppc;
    let far = distance(w, h, |i| lab[i] != NONE && inner[i] + 0.5 >= core);
    let (mut area, mut thin) = (0f32, 0f32);
    for i in 0..w * h {
        if lab[i] != NONE {
            area += 1.;
            st[8 + lab[i] as usize] += cm2;
            if far[i] > core + 1.5 {
                thin += 1.;
            }
        }
    }
    let (a, len, nar) = (area * cm2, length / ppc, (narrow * cm2).min(area * cm2));
    st[0] = a;
    st[1] = len;
    st[2] = if area > 0. { thin / area } else { 0. };
    // rows 0.4 mm apart with 4 mm stitches, satin 0.4 mm apart, a third more for what lies underneath
    st[3] = ((a - nar) * 62.5 + len * 25. + (if puff { nar * 40. } else { 0. })) * 1.35;
    st[4] = if a > 0. { nar / a } else { 0. };
}

#[cfg(test)]
mod tests {
    use super::*;
    fn disc(n: usize) -> Vec<u8> {
        let mut p = vec![0u8; n * n * 4];
        for y in 0..n {
            for x in 0..n {
                let d = ((x as f32 - n as f32 / 2.).powi(2) + (y as f32 - n as f32 / 2.).powi(2)).sqrt();
                if d < n as f32 * 0.4 {
                    p[(y * n + x) * 4..(y * n + x) * 4 + 4].copy_from_slice(&[200, 30, 40, 255]);
                }
            }
        }
        p
    }
    #[test]
    fn area_and_mask() {
        let n = 400;
        let mut p = disc(n);
        let before: Vec<bool> = p.chunks(4).map(|q| q[3] > 0).collect();
        let mut s = vec![0f32; 9];
        sew(&mut p, n, n, &[[200., 30., 40.]], 40., false, 45., &mut s, false);
        let want = std::f32::consts::PI * 4f32.powi(2);
        assert!((s[0] - want).abs() < want * 0.01, "{} {}", s[0], want);
        assert!((s[1] - 8. * std::f32::consts::PI).abs() < 1.5, "{}", s[1]);
        assert!(s[2] < 0.01);
        let after: Vec<bool> = p.chunks(4).map(|q| q[3] > 0).collect();
        assert!(before.iter().zip(&after).filter(|(a, b)| a != b).count() < 200);
    }
    #[test]
    fn thin_lines_are_found() {
        let (w, h) = (300, 100);
        let mut p = vec![0u8; w * h * 4];
        for x in 10..290 {
            p[(50 * w + x) * 4..(50 * w + x) * 4 + 4].copy_from_slice(&[0, 0, 0, 255]);
            p[(51 * w + x) * 4..(51 * w + x) * 4 + 4].copy_from_slice(&[0, 0, 0, 255]);
        }
        let mut s = vec![0f32; 9];
        sew(&mut p, w, h, &[[0., 0., 0.]], 60., false, 0., &mut s, false);
        assert!(s[2] > 0.9, "{}", s[2]);
    }
    #[test]
    fn inks_keep_blends() {
        let mut p = vec![255, 0, 0, 255, 0, 0, 255, 255, 128, 0, 127, 255];
        recolour(&mut p, &[[255., 0., 0.], [0., 0., 255.]], &[[0., 255., 0.], [0., 0., 255.]]);
        assert_eq!(&p[0..3], &[0, 255, 0]);
        assert_eq!(&p[4..7], &[0, 0, 255]);
        assert!(p[9] > 110 && p[10] > 110 && p[8] < 8, "{:?}", &p[8..11]);
    }
    #[test]
    fn empty_and_tiny() {
        let mut s = vec![0f32; 9];
        sew(&mut [0u8; 16], 2, 2, &[[0., 0., 0.]], 40., true, 0., &mut s, false);
        sew(&mut vec![0u8; 400], 10, 10, &[[0., 0., 0.]], 40., true, 0., &mut s, false);
        assert_eq!(s[0], 0.);
        sew(&mut vec![255u8; 400], 10, 10, &[[255., 255., 255.]], 40., true, 0., &mut s, false);
    }
}
