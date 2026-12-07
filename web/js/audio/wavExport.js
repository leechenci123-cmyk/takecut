// Pure in-browser 16-bit PCM WAV renderer for static web demo mode.
// Renders the exact same renderList (audio frame ranges + inserted silence + 3 ms join fades)
// as takecut/render.py so exported audio matches the edited timeline and captions.

const FADE_SEC = 0.003;

function writeStr(view, offset, str) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

export function renderWavBlob(buffer, segments) {
  const sr = buffer.sampleRate;
  const ch = buffer.numberOfChannels;
  const fade = Math.max(1, Math.round(FADE_SEC * sr));
  const totalFrames = segments.reduce((sum, s) => sum + (s.type === "silence" ? s.frames : Math.max(0, s.end - s.start)), 0);

  const bytesPerSample = 2;
  const dataSize = totalFrames * ch * bytesPerSample;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  writeStr(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(view, 8, "WAVE");
  writeStr(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, ch, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * ch * bytesPerSample, true);
  view.setUint16(32, ch * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(view, 36, "data");
  view.setUint32(40, dataSize, true);

  const channels = [];
  for (let c = 0; c < ch; c++) channels.push(buffer.getChannelData(c));

  let pos = 44;
  for (const seg of segments) {
    if (seg.type === "silence") {
      pos += seg.frames * ch * bytesPerSample;
      continue;
    }
    const start = Math.max(0, Math.min(buffer.length, seg.start));
    const end = Math.max(start, Math.min(buffer.length, seg.end));
    const len = end - start;
    const doFade = len > 2 * fade;
    for (let i = 0; i < len; i++) {
      let gain = 1;
      if (doFade) {
        if (i < fade) gain = i / fade;
        else if (i >= len - fade) gain = (len - 1 - i) / fade;
      }
      const idx = start + i;
      for (let c = 0; c < ch; c++) {
        const s = Math.max(-1, Math.min(1, channels[c][idx] * gain));
        view.setInt16(pos, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true);
        pos += 2;
      }
    }
  }

  return new Blob([ab], { type: "audio/wav" });
}
