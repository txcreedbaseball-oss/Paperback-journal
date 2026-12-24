/* Makes a video ready to keep, on this device. An iPhone .mov is repackaged as .mp4 without touching the picture;
   only a video over the size limit is made smaller. Place and camera details are left behind either way. */
import { Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, MP4, QTFF, WEBM } from './lib/mediabunny.js';

export async function fitVideo(file, limit, progress = () => {}) {
  if (file.type === 'video/webm' && file.size <= limit) return file;
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM] });
  const make = async shrink => {
    const target = new BufferTarget, output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    let video = {}, audio = {};
    if (shrink) {
      const t = await input.getPrimaryVideoTrack(), w = await t.getDisplayWidth(), h = await t.getDisplayHeight(), secs = await input.computeDuration();
      const rate = Math.min(5e6, limit * .88 * 8 / secs - 128e3);
      if (rate < 5e5) throw { code: 'too_long' };
      const k = Math.min(1, (rate < 3.5e6 ? 1280 : 1920) / Math.max(w, h)), even = n => Math.max(2, Math.round(n * k / 2) * 2);
      video = { width: even(w), height: even(h), fit: 'fill', codec: 'avc', bitrate: Math.round(rate), forceTranscode: true };
      audio = { codec: 'aac', bitrate: 128e3 };
    }
    const job = await Conversion.init({ input, output, tracks: 'primary', video, audio, tags: {}, showWarnings: false });
    if (!job.isValid || job.discardedTracks.some(d => d.track.type === 'video')) throw { code: 'unreadable' };
    job.onProgress = progress;
    await job.execute();
    return new Blob([target.buffer], { type: 'video/mp4' });
  };
  if (file.size <= limit) { const same = await make(false); if (same.size <= limit) return same; }
  const small = await make(true);
  if (small.size > limit) throw { code: 'too_long' };
  return small;
}
