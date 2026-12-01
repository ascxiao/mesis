//! Fabric dye and wash effects, painted in real centimetres on one sewing-pattern panel.
type C3 = [f32; 3];

fn hash(x: i32, y: i32, s: u32) -> f32 {
    let mut h = (x as u32).wrapping_mul(0x8da6_b343) ^ (y as u32).wrapping_mul(0xd816_3841) ^ s.wrapping_mul(0xcb1a_b31f);
    h = (h ^ (h >> 13)).wrapping_mul(0x5bd1_e995);
    h = (h ^ (h >> 15)).wrapping_mul(0x27d4_eb2d);
    ((h ^ (h >> 16)) & 0xff_ffff) as f32 / 16_777_215.
}
/// value noise, 0 to 1
fn noise(x: f32, y: f32, s: u32) -> f32 {
    let (fx, fy) = (x.floor(), y.floor());
    let (i, j, u, v) = (fx as i32, fy as i32, x - fx, y - fy);
    let (u, v) = (u * u * (3. - 2. * u), v * v * (3. - 2. * v));
    let (a, b, c, d) = (hash(i, j, s), hash(i + 1, j, s), hash(i, j + 1, s), hash(i + 1, j + 1, s));
    let t = a + (b - a) * u;
    t + (c + (d - c) * u - t) * v
}
fn fbm(x: f32, y: f32, s: u32, n: u32) -> f32 {
    let (mut v, mut a, mut k, mut t) = (0., 1., 1., 0.);
    for o in 0..n {
        v += a * noise(x * k, y * k, s.wrapping_add(o * 17));
        t += a;
        a *= 0.5;
        k *= 2.03;
    }
    v / t
}
fn step(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
fn mix(a: C3, b: C3, t: f32) -> C3 {
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}
/// the cloth's own colour with dye taken out of it
fn fade(c: C3, t: f32) -> C3 {
    let g = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    mix(c, mix([g; 3], [236., 232., 224.], 0.62), t)
}
pub struct Wash {
    pub kind: u32,
    pub amt: f32,
    pub seed: u32,
    pub base: C3,
    pub c2: C3,
    pub c3: C3,
    /// centre of a spiral, cm
    pub centre: [f32; 2],
    /// bottom and top of the panel, cm, and how far up the garment they are (0 = bottom hem, 1 = shoulder)
    pub y: [f32; 2],
    pub up: [f32; 2],
}
/// colour of the cloth at (x, y) cm
pub fn at(w: &Wash, x: f32, y: f32) -> C3 {
    let (s, a) = (w.seed.wrapping_mul(7919), w.amt);
    let up = w.up[0] + (w.up[1] - w.up[0]) * ((y - w.y[0]) / (w.y[1] - w.y[0]).max(0.1));
    match w.kind {
        // heather: fibres of two other shades knitted in
        1 => {
            let d = (noise(x * 0.9, y * 0.9, s) - 0.5) * 0.5;
            let (p, q) = (x * 5. + y * d * 4., y * 22. + x * d * 10.);
            let f = noise(p, q, s + 1) * 0.6 + noise(p * 2.1, q * 1.7, s + 2) * 0.4;
            let g = noise(p * 0.8 + 9., q * 1.2, s + 3) * 0.6 + noise(p * 2., q * 2., s + 4) * 0.4;
            let c = mix(w.base, w.c2, step(0.5, 0.72, f) * a);
            mix(c, w.c3, step(0.54, 0.76, g) * a * 0.8)
        }
        // pigment dye: soft uneven colour, worn high points
        2 => {
            let n = fbm(x / 9., y / 9., s, 4) * 0.7 + noise(x * 7., y * 7., s + 5) * 0.3;
            let c = fade(w.base, (0.08 + step(0.3, 0.75, n) * 0.4) * a);
            mix(c, [0.; 3], step(0.62, 0.2, n) * 0.10 * a)
        }
        // stone wash: fine worn grain in clouds
        3 => {
            let cl = fbm(x / 7., y / 10., s, 3);
            let gr = fbm(x * 3.2, y * 2.4, s + 6, 3);
            fade(w.base, (step(0.36, 0.66, gr * 0.62 + cl * 0.42) * 0.62 + cl * 0.16) * a)
        }
        // acid wash: bleach caught in creases, so light veins and blotches with hard edges
        4 => {
            let (wx, wy) = (fbm(x / 5., y / 5., s + 8, 3) * 7., fbm(x / 5. + 31., y / 5., s + 9, 3) * 7.);
            let r = 1. - (fbm((x + wx) / 5.5, (y + wy) / 5.5, s, 4) * 2. - 1.).abs() * 2.2;
            let b = fbm(x / 3.4 + wx * 0.2, y / 3.4 + wy * 0.2, s + 10, 4);
            let m = step(0.42, 0.95, r * 0.62 + b * 0.5 + (noise(x * 5., y * 5., s + 11) - 0.5) * 0.22);
            mix(mix(w.base, fade(w.base, 0.35), b * a), w.c2, m * a)
        }
        // spiral tie-dye
        5 => {
            let (dx, dy) = (x - w.centre[0], y - w.centre[1]);
            let (r, th) = (dx.hypot(dy), dy.atan2(dx));
            let j = (fbm(x / 4., y / 4., s, 4) - 0.5) * 0.55 + (fbm(th * 4., r / 3., s + 3, 2) - 0.5) * 0.3;
            let t = (th / std::f32::consts::TAU * 3. + r / (9. + 22. * (1. - a)) + j * 0.6).rem_euclid(1.) * 3.;
            let pal = [w.base, w.c2, w.c3];
            let (i, f) = (t as usize % 3, t.fract());
            let c = mix(pal[i], pal[(i + 1) % 3], step(0.62, 1., f));
            let gap = step(0.80, 0.97, f) * step(0.35, 0.75, fbm(x / 1.6, y / 1.6, s + 4, 3));
            mix(c, [240., 238., 232.], gap * 0.6)
        }
        // crumple tie-dye
        6 => {
            let k = 4. + 8. * (1. - a);
            let (wx, wy) = (fbm(x / k, y / k, s, 4) * 2.4, fbm(x / k + 50., y / k, s + 1, 4) * 2.4);
            let n = fbm(x / k / 1.6 + wx, y / k / 1.6 + wy, s + 2, 4);
            let m = fbm(x / k / 1.8 + wy + 20., y / k / 1.8 + wx, s + 3, 4);
            let c = mix(w.base, w.c2, step(0.42, 0.56, n));
            let c = mix(c, w.c3, step(0.52, 0.64, m));
            mix(c, [240., 238., 232.], step(0.10, 0.02, (n - 0.49).abs() * 2.) * 0.35)
        }
        // dip dye: second colour climbs from the bottom
        7 => {
            let t = up + (fbm(x / 4., y / 12., s, 4) - 0.5) * 0.16 + (noise(x * 1.8, y / 6., s + 2) - 0.5) * 0.03;
            mix(w.c2, w.base, step(a * 0.95 - 0.16, a * 0.95 + 0.16, t))
        }
        // sun fade: bleached from the shoulders down
        9 => {
            let n = fbm(x / 8., y / 8., s, 4);
            fade(w.base, (step(0.35, 1.05, up + (n - 0.5) * 0.3) * 0.75 + step(0.4, 0.7, n) * 0.18) * a)
        }
        _ => w.base,
    }
}
/// p: [kind, amount, seed, x0 cm, y top cm, px per cm, centre x, centre y, y bottom, y top, up bottom, up top, base rgb, c2 rgb, c3 rgb]. Returns nothing, fills out (RGBA).
#[no_mangle]
/// # Safety
/// pointers come from alloc: w*h*4 bytes, 21 floats
pub unsafe extern "C" fn wash(out: *mut u8, w: usize, h: usize, p: *const f32) {
    let out = std::slice::from_raw_parts_mut(out, w * h * 4);
    paint(out, w, std::slice::from_raw_parts(p, 21));
}
pub fn paint(out: &mut [u8], w: usize, p: &[f32]) {
    let c = |i: usize| -> C3 { [p[i], p[i + 1], p[i + 2]] };
    let q = Wash { kind: p[0] as u32, amt: p[1], seed: p[2] as u32, base: c(12), c2: c(15), c3: c(18), centre: [p[6], p[7]], y: [p[8], p[9]], up: [p[10], p[11]] };
    for (i, o) in out.chunks_exact_mut(4).enumerate() {
        let v = at(&q, p[3] + ((i % w) as f32 + 0.5) / p[5], p[4] - ((i / w) as f32 + 0.5) / p[5]);
        for k in 0..3 {
            o[k] = (v[k] + 0.5).clamp(0., 255.) as u8;
        }
        o[3] = 255;
    }
    if q.kind == 8 || q.kind == 10 {
        drops(out, w, &q, p);
    }
}
/// bleach drops (8) and yarn flecks (10): each drop is painted on its own, so the cost follows the number of drops
fn drops(out: &mut [u8], w: usize, q: &Wash, p: &[f32]) {
    let (h, ppc, s) = (out.len() / 4 / w, p[5], q.seed.wrapping_mul(7919));
    let (x0, y1) = (p[3], p[4]);
    let (x1, y0) = (x0 + w as f32 / ppc, y1 - h as f32 / ppc);
    let bleach = q.kind == 8;
    let sizes: &[(f32, f32)] = if bleach { &[(13., 0.75), (5.5, 0.5), (2.2, 0.42)] } else { &[(0.42, 0.42), (0.75, 0.42)] };
    let mut cover = if bleach { vec![0f32; w * h] } else { vec![] };
    for (l, &(size, rate)) in sizes.iter().enumerate() {
        let k = s.wrapping_add(l as u32 * 101 + 5);
        for j in (y0 / size).floor() as i32 - 1..=(y1 / size).floor() as i32 + 1 {
            for i in (x0 / size).floor() as i32 - 1..=(x1 / size).floor() as i32 + 1 {
                if hash(i, j, k) > rate * q.amt {
                    continue;
                }
                let (cx, cy) = ((i as f32 + hash(i, j, k + 1)) * size, (j as f32 + hash(i, j, k + 2)) * size);
                let th = hash(i, j, k + 4) * 3.2;
                let r = if bleach { size * (0.10 + 0.22 * hash(i, j, k + 3).powi(2)) } else { 0.06 + 0.10 * hash(i, j, k + 3) };
                let reach = if bleach { r * 2.6 } else { r * 1.4 };
                let col = if bleach || hash(i, j, k + 6) > 0.5 { q.c2 } else { q.c3 };
                let cl = |v: f32, n: usize| (v.max(0.) as usize).min(n);
                for py in cl((y1 - cy - reach) * ppc, h)..cl((y1 - cy + reach) * ppc + 1., h) {
                    for px in cl((cx - reach - x0) * ppc, w)..cl((cx + reach - x0) * ppc + 1., w) {
                        let (x, y) = (x0 + (px as f32 + 0.5) / ppc, y1 - (py as f32 + 0.5) / ppc);
                        let (dx, dy) = (x - cx, y - cy);
                        if bleach {
                            let z = 2.2 / size.sqrt();
                            let d = dx.hypot(dy) / r + (fbm(x * z, y * z, k + 4, 3) - 0.5) * 1.1;
                            let c = &mut cover[py * w + px];
                            *c = c.max(step(1.15, 0.72, d)).max(step(1.9, 0.9, d) * 0.28);
                        } else {
                            let d = ((dx * th.cos() + dy * th.sin()) / r).hypot((dy * th.cos() - dx * th.sin()) / 0.035);
                            let t = step(1.3, 0.6, d);
                            let o = &mut out[(py * w + px) * 4..][..3];
                            for n in 0..3 {
                                o[n] = (o[n] as f32 + (col[n] - o[n] as f32) * t) as u8;
                            }
                        }
                    }
                }
            }
        }
    }
    for (c, o) in cover.iter().zip(out.chunks_exact_mut(4)) {
        for n in 0..3 {
            o[n] = (o[n] as f32 + (q.c2[n] - o[n] as f32) * c) as u8;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn run(kind: f32, amt: f32) -> Vec<u8> {
        let mut o = vec![0; 80 * 80 * 4];
        paint(&mut o, 80, &[kind, amt, 3., -20., 0., 2., 0., -20., -40., 0., 0., 1., 30., 40., 90., 240., 230., 210., 200., 60., 40.]);
        o
    }
    #[test]
    fn every_kind_changes_the_cloth_and_none_does_not() {
        assert!(run(0., 1.).chunks(4).all(|p| p == [30, 40, 90, 255]));
        for k in 1..=10 {
            let o = run(k as f32, 1.);
            let n = o.chunks(4).filter(|p| p[..3] != [30, 40, 90]).count();
            assert!(n > 200, "kind {k} changed {n}");
            assert!(o.chunks(4).all(|p| p[3] == 255));
        }
    }
    #[test]
    fn dip_dye_is_second_colour_at_the_bottom() {
        let o = run(7., 0.5);
        assert!(o[2] < 120 && o[79 * 80 * 4] > 200, "{:?} {:?}", &o[..4], &o[79 * 80 * 4..79 * 80 * 4 + 4]);
    }
    #[test]
    fn same_seed_same_picture() {
        assert_eq!(run(4., 0.8), run(4., 0.8));
    }
}
