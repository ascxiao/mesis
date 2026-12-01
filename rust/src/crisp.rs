//! Enlarges small artwork without blur. Flat artwork (logos, text) gets new clean edges; photos get a sharp bicubic.
use crate::{d2, C3};

/// weights of the 4 source pixels around a position, for a kernel with parameters B and C
fn weights(t: f32, b: f32, c: f32) -> [f32; 4] {
    let k = |x: f32| -> f32 {
        let x = x.abs();
        if x < 1. {
            ((12. - 9. * b - 6. * c) * x * x * x + (-18. + 12. * b + 6. * c) * x * x + (6. - 2. * b)) / 6.
        } else if x < 2. {
            ((-b - 6. * c) * x * x * x + (6. * b + 30. * c) * x * x + (-12. * b - 48. * c) * x + (8. * b + 24. * c)) / 6.
        } else {
            0.
        }
    };
    [k(1. + t), k(t), k(1. - t), k(2. - t)]
}
/// one plane, f times larger both ways
fn grow(src: &[f32], w: usize, h: usize, f: usize, b: f32, c: f32) -> Vec<f32> {
    let (ow, oh) = (w * f, h * f);
    let pos = |i: usize, n: usize| -> ([usize; 4], [f32; 4]) {
        let x = (i as f32 + 0.5) / f as f32 - 0.5;
        let x0 = x.floor();
        let at = |d: i32| -> usize { (x0 as i32 + d).clamp(0, n as i32 - 1) as usize };
        ([at(-1), at(0), at(1), at(2)], weights(x - x0, b, c))
    };
    let cols: Vec<_> = (0..ow).map(|i| pos(i, w)).collect();
    let mut mid = vec![0f32; ow * h];
    for y in 0..h {
        let (s, d) = (&src[y * w..(y + 1) * w], &mut mid[y * ow..(y + 1) * ow]);
        for (o, (i, k)) in d.iter_mut().zip(&cols) {
            *o = s[i[0]] * k[0] + s[i[1]] * k[1] + s[i[2]] * k[2] + s[i[3]] * k[3];
        }
    }
    let mut out = vec![0f32; ow * oh];
    for y in 0..oh {
        let (i, k) = pos(y, h);
        let r: Vec<&[f32]> = i.iter().map(|&j| &mid[j * ow..(j + 1) * ow]).collect();
        for (x, o) in out[y * ow..(y + 1) * ow].iter_mut().enumerate() {
            *o = r[0][x] * k[0] + r[1][x] * k[1] + r[2][x] * k[2] + r[3][x] * k[3];
        }
    }
    out
}
/// out: w*f x h*f RGBA. pal: the k flat colours of the artwork, or k = 0 for a photo
#[no_mangle]
/// # Safety
/// pointers come from alloc: w*h*f*f*4 bytes, w*h*4 bytes, k*3 floats
pub unsafe extern "C" fn crisp(out: *mut u8, px: *const u8, w: usize, h: usize, f: usize, pal: *const f32, k: usize) {
    let out = std::slice::from_raw_parts_mut(out, w * h * f * f * 4);
    let px = std::slice::from_raw_parts(px, w * h * 4);
    let pal: Vec<C3> = (0..k).map(|i| [*pal.add(i * 3), *pal.add(i * 3 + 1), *pal.add(i * 3 + 2)]).collect();
    enlarge(out, px, w, h, f, &pal);
}
pub fn enlarge(out: &mut [u8], px: &[u8], w: usize, h: usize, f: usize, pal: &[C3]) {
    let k = pal.len();
    if k == 0 {
        let planes: Vec<Vec<f32>> = (0..4).map(|c| grow(&px.chunks_exact(4).map(|p| if c == 3 { p[3] as f32 } else { p[c] as f32 * p[3] as f32 / 255. }).collect::<Vec<_>>(), w, h, f, 0., 0.75)).collect();
        for (i, o) in out.chunks_exact_mut(4).enumerate() {
            let a = planes[3][i].clamp(0., 255.);
            for c in 0..3 {
                o[c] = if a < 0.5 { 0 } else { (planes[c][i] * 255. / a).clamp(0., 255.) as u8 };
            }
            o[3] = a as u8;
        }
        return;
    }
    // how much of each colour every source pixel holds; plane k = transparent
    let mut m = vec![vec![0f32; w * h]; k + 1];
    let (mut last, mut mem) = ([0u8; 4], (0usize, 0usize, 0f32));
    let mut have = false;
    for (i, p) in px.chunks_exact(4).enumerate() {
        let a = p[3] as f32 / 255.;
        m[k][i] = 1. - a;
        if p[3] == 0 {
            continue;
        }
        if !(have && last[..3] == p[..3]) {
            let c = [p[0] as f32, p[1] as f32, p[2] as f32];
            let mut best = (f32::MAX, 0, 0, 0f32);
            for x in 0..k {
                let d = d2(&c, &pal[x]);
                if d < best.0 {
                    best = (d, x, x, 0.);
                }
            }
            if best.0 > 64. {
                for x in 0..k {
                    for y in x + 1..k {
                        let v = [pal[y][0] - pal[x][0], pal[y][1] - pal[x][1], pal[y][2] - pal[x][2]];
                        let l = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
                        if l < 1. {
                            continue;
                        }
                        let t = (((c[0] - pal[x][0]) * v[0] + (c[1] - pal[x][1]) * v[1] + (c[2] - pal[x][2]) * v[2]) / l).clamp(0., 1.);
                        let q = [pal[x][0] + v[0] * t, pal[x][1] + v[1] * t, pal[x][2] + v[2] * t];
                        let d = d2(&c, &q) + 1.;
                        if d < best.0 {
                            best = (d, x, y, t);
                        }
                    }
                }
            }
            mem = (best.1, best.2, best.3);
            last = [p[0], p[1], p[2], 0];
            have = true;
        }
        m[mem.0][i] += a * (1. - mem.2);
        m[mem.1][i] += a * mem.2;
    }
    // Mitchell keeps corners without ringing
    let g: Vec<Vec<f32>> = m.iter().map(|p| grow(p, w, h, f, 1. / 3., 1. / 3.)).collect();
    let gain = f as f32 * 0.62;
    for (i, o) in out.chunks_exact_mut(4).enumerate() {
        let (mut a, mut b) = ((f32::MIN, 0), (f32::MIN, 0));
        for (c, p) in g.iter().enumerate() {
            let v = p[i];
            if v > a.0 {
                b = a;
                a = (v, c);
            } else if v > b.0 {
                b = (v, c);
            }
        }
        let t = (0.5 + (a.0 - b.0) * gain * 0.5).clamp(0., 1.);
        let (col, alpha) = if a.1 == k {
            (pal[b.1.min(k - 1)], 1. - t)
        } else if b.1 == k {
            (pal[a.1], t)
        } else {
            let (p, q) = (pal[a.1], pal[b.1]);
            ([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t, q[2] + (p[2] - q[2]) * t], 1.)
        };
        for c in 0..3 {
            o[c] = (col[c] + 0.5).clamp(0., 255.) as u8;
        }
        o[3] = (alpha * 255. + 0.5) as u8;
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_small_disc_becomes_a_clean_large_disc() {
        let (n, f) = (24usize, 8usize);
        let mut p = vec![0u8; n * n * 4];
        for y in 0..n {
            for x in 0..n {
                let d = (x as f32 + 0.5 - 12.).hypot(y as f32 + 0.5 - 12.);
                p[(y * n + x) * 4..][..4].copy_from_slice(&[200, 30, 40, ((8.5 - d).clamp(0., 1.) * 255.) as u8]);
            }
        }
        let mut o = vec![0u8; n * n * f * f * 4];
        enlarge(&mut o, &p, n, n, f, &[[200., 30., 40.]]);
        let soft = o.chunks(4).filter(|q| q[3] > 10 && q[3] < 245).count() as f32;
        assert!(soft / (2. * std::f32::consts::PI * 8. * f as f32) < 3.2, "edge is {} px wide", soft / (2. * std::f32::consts::PI * 8. * f as f32));
        let area = o.chunks(4).map(|q| q[3] as f32 / 255.).sum::<f32>() / (f * f) as f32;
        assert!((area - std::f32::consts::PI * 64.).abs() < 8., "{area}");
    }
    #[test]
    fn photos_and_tiny_pictures_work() {
        let p: Vec<u8> = (0..6 * 4 * 4).map(|i| (i * 7 % 256) as u8).collect();
        let mut o = vec![0u8; 6 * 4 * 9 * 4];
        enlarge(&mut o, &p, 6, 4, 3, &[]);
        enlarge(&mut vec![0u8; 4 * 4], &[10, 20, 30, 255], 1, 1, 2, &[[10., 20., 30.]]);
    }
}
