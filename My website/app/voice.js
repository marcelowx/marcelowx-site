/* The voice in a live recording: listens to the microphone only while it records, on the phone itself. film.js puts it in the video.
   It is taken in two ways at once, because phones sometimes give silence to one of them: the phone's own recorder, and the raw sound. The raw one is used when it is whole; if not, the other. */
const KINDS = [["mp4a.40.2", "aac"], ["opus", "opus"]], RATE = 48e3; // the first kind plays everywhere; the second is for computers that can't make it
async function kindFor(sampleRate) {
  if (!("AudioEncoder" in window) || !navigator.mediaDevices?.getUserMedia) return null;
  for (const [codec, name] of KINDS) for (const bitrate of [128e3, 96e3]) { const set = { codec, sampleRate, numberOfChannels: 1, bitrate }; try { if ((await AudioEncoder.isConfigSupported(set)).supported) return { set, name }; } catch { /* the next one */ } }
  return null;
}
export const canTalk = async () => !!(await kindFor(RATE));
const peak = (a) => { let top = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > top) top = v; } return top; };
const wait = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(Error("too slow")), ms))]);
const decode = async (buffer) => (await wait(new OfflineAudioContext(1, 1, RATE).decodeAudioData(buffer), 15e3)).getChannelData(0); // always comes out at RATE
/* How loud the sound inside a finished video is, or -1 when it has none that can be read */
export const loudness = async (blob) => { try { return peak(await decode(await blob.arrayBuffer())); } catch { return -1; } };

async function encode(data, notes) {
  const kind = await kindFor(RATE), chunks = []; let wrong = null; if (!kind) throw Error("no sound encoder");
  const top = peak(data), up = top > 0.004 ? Math.min(6, Math.max(1, 0.7 / top)) : 1, encoder = new AudioEncoder({ output: (chunk, meta) => chunks.push([chunk, meta]), error: (e) => { wrong = e; } }); encoder.configure(kind.set); // a quiet voice is made louder
  for (let i = 0; i < data.length && !wrong; i += 4800) {
    const part = data.slice(i, i + 4800); if (up > 1) for (let k = 0; k < part.length; k++) part[k] *= up;
    const a = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round(i / RATE * 1e6), data: part }); encoder.encode(a); a.close(); while (encoder.encodeQueueSize > 40 && !wrong) await new Promise((r) => setTimeout(r, 4));
  }
  if (!wrong) await wait(encoder.flush(), 15e3); if (encoder.state !== "closed") encoder.close(); if (wrong) throw wrong; notes.push(`${kind.name} ${chunks.length}`);
  return { name: kind.name, rate: RATE, chunks: kind.name === "aac" ? chunks.map(([k], i) => [k, undefined, Math.round(i * 1024 / RATE * 1e6)]) : chunks }; // AAC pieces always hold 1024 samples: exact times, and the standard description
}

/* Call it right from a tap: phones only open the microphone then.
   -> { start(): from the video's first frame. level(): 0..1. stop(): a promise of { name, rate, chunks, heard, notes }; it never fails. close(): turns the microphone off } */
export async function openMic() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }), notes = [], pieces = [], blobs = [];
  let ctx = null, on = false, t0 = 0, now = 0, open = true, recorder = null, ended = null;
  const close = () => { if (!open) return; open = false; if (recorder?.state === "recording") recorder.stop(); stream.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {}); };
  try { // the raw sound: also moves the green circle
    ctx = new AudioContext(); await wait(ctx.audioWorklet.addModule("/app/voice-worklet.js"), 5e3); if (ctx.state !== "running") await wait(ctx.resume(), 2e3).catch(() => notes.push("asleep"));
    const node = new AudioWorkletNode(ctx, "mic", { channelCount: 1, channelCountMode: "explicit" }), mute = new GainNode(ctx, { gain: 0 }); openMic.keep = ctx.createMediaStreamSource(stream); openMic.keep.connect(node).connect(mute).connect(ctx.destination); // silent: he doesn't hear himself
    node.port.onmessage = ({ data }) => { now = Math.max(peak(data), now * 0.8); if (on) pieces.push(data); };
  } catch (e) { notes.push(`raw ${e.name}`); }
  try { // the phone's own recorder
    const type = ["audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)); recorder = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 128e3 } : {});
    ended = new Promise((ok) => { recorder.onstop = ok; recorder.onerror = ok; }); recorder.ondataavailable = (e) => { if (e.data.size) blobs.push(e.data); };
  } catch (e) { recorder = null; notes.push(`rec ${e.name}`); }
  return {
    start: () => { on = true; t0 = performance.now(); try { recorder?.start(); } catch (e) { recorder = null; notes.push(`start ${e.name}`); } }, level: () => Math.min(1, now * 2.2), close,
    async stop() {
      on = false; const long = (performance.now() - t0) / 1e3, rate = ctx?.sampleRate || RATE; notes.push(`${ctx?.state || "none"} ${rate}`); let raw = new Float32Array(0), own = raw; const listening = recorder && recorder.state !== "inactive"; close();
      try {
        if (pieces.length) { raw = new Float32Array(pieces.length * 1024); pieces.forEach((p, i) => raw.set(p, i * 1024)); }
        if (listening) try { await wait(ended, 5e3); const b = new Blob(blobs, { type: recorder.mimeType }); notes.push(`${Math.round(b.size / 1024)}K`); own = await decode(await b.arrayBuffer()); } catch (e) { notes.push(`rec ${e.name}`); }
        const a = peak(raw), b = peak(own); notes.push(`raw ${a.toFixed(3)}`, `rec ${b.toFixed(3)}`);
        const whole = a >= 0.004 && Math.abs(raw.length / rate - long) < Math.max(0.25, long * 0.03); let best = raw; // whole: nothing is missing, so it stays in step with the picture
        if (!whole && b >= 0.004) { const late = Math.max(0, Math.round(Math.min(1, long - own.length / RATE) * RATE)); best = new Float32Array(own.length + late); best.set(own, late); notes.push("used rec"); } // the recorder takes a moment to start
        else if (raw.length && rate !== RATE) { const off = new OfflineAudioContext(1, Math.ceil(raw.length * RATE / rate), RATE), from = off.createBufferSource(), buf = off.createBuffer(1, raw.length, rate); buf.copyToChannel(raw, 0); from.buffer = buf; from.connect(off.destination); from.start(); best = (await off.startRendering()).getChannelData(0); }
        if (!best.length) return { chunks: [], heard: false, notes };
        return { ...(await encode(best, notes)), heard: Math.max(a, b) > 0.004, notes };
      } catch (e) { notes.push(`${e.name}: ${e.message}`.slice(0, 80)); return { chunks: [], heard: false, notes }; }
    },
  };
}
