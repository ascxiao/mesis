// Smallest useful MP4 writer: one H.264 track, constant frame rate, index at the front so it plays while loading.
const u8 = (...a) => new Uint8Array(a), u16 = v => u8(v >> 8 & 255, v & 255), u32 = v => u8(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255), str = s => new TextEncoder().encode(s)
const cat = list => { const a = list.flat(9), o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length } return o }
const box = (type, ...parts) => { const b = cat(parts); return cat([u32(b.length + 8), str(type), b]) }
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts)
const MATRIX = [65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000].map(u32)
/** frames: [{data: Uint8Array, key: bool}], avcc: decoder configuration from the encoder */
export function mp4(frames, avcc, w, h, fps) {
  const ts = fps * 512, dur = frames.length * 512, size = frames.reduce((n, f) => n + f.data.length, 0)
  const avc1 = box('avc1', new Uint8Array(6), u16(1), new Uint8Array(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u16(0xffff), box('avcC', avcc), box('colr', str('nclx'), u16(1), u16(1), u16(1), u8(0)))
  const moov = at => box('moov',
    full('mvhd', 0, u32(0), u32(0), u32(ts), u32(dur), u32(65536), u16(256), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(2)),
    box('trak', full('tkhd', 3, u32(0), u32(0), u32(1), u32(0), u32(dur), new Uint8Array(16), MATRIX, u32(w << 16), u32(h << 16)),
      box('mdia', full('mdhd', 0, u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0)), full('hdlr', 0, u32(0), str('vide'), new Uint8Array(12), str('Video\0')),
        box('minf', full('vmhd', 1, new Uint8Array(8)), box('dinf', full('dref', 0, u32(1), full('url ', 1))),
          box('stbl', full('stsd', 0, u32(1), avc1), full('stts', 0, u32(1), u32(frames.length), u32(512)), full('stss', 0, u32(frames.filter(f => f.key).length), frames.flatMap((f, i) => f.key ? [u32(i + 1)] : [])),
            full('stsc', 0, u32(1), u32(1), u32(frames.length), u32(1)), full('stsz', 0, u32(0), u32(frames.length), frames.map(f => u32(f.data.length))), full('stco', 0, u32(1), u32(at)))))))
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), at = ftyp.length + moov(0).length + 8
  return cat([ftyp, moov(at), u32(size + 8), str('mdat'), frames.map(f => f.data)])
}
/** draws n frames with draw(i) -> canvas and encodes them */
export async function encode(draw, n, w, h, fps) {
  const frames = []; let avcc = null, bad = null
  const enc = new VideoEncoder({output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); frames.push({data: d, key: c.type === 'key'}); if (m?.decoderConfig?.description) avcc = new Uint8Array(m.decoderConfig.description.slice?.(0) || m.decoderConfig.description) }, error: e => { bad = e }})
  try {
    enc.configure({codec: 'avc1.640033', width: w, height: h, framerate: fps, bitrate: Math.round(w * h * fps * .28), latencyMode: 'quality', avc: {format: 'avc'}})
    for (let i = 0; i < n && !bad; i++) { const v = new VideoFrame(draw(i), {timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps)}); enc.encode(v, {keyFrame: i % fps === 0}); v.close(); while (enc.encodeQueueSize > 4 && !bad) await new Promise(r => setTimeout(r, 4)) }
    if (!bad) await enc.flush()
  } finally { if (enc.state !== 'closed') enc.close() }
  if (bad || !avcc || frames.length !== n) throw bad || Error('The video could not be encoded')
  return mp4(frames, avcc, w, h, fps)
}
