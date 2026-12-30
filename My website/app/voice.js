/* The voice in a live recording: listens to the microphone only while it records, on the phone itself. film.js puts it in the video. */
const KINDS = [["mp4a.40.2", "aac"], ["opus", "opus"]]; // the first one plays everywhere; the second is for computers that can't make it
async function kindFor(sampleRate) {
  if (!("AudioEncoder" in window) || !("AudioWorkletNode" in window) || !navigator.mediaDevices?.getUserMedia) return null;
  for (const [codec, name] of KINDS) for (const bitrate of [128e3, 96e3]) { const set = { codec, sampleRate, numberOfChannels: 1, bitrate }; try { if ((await AudioEncoder.isConfigSupported(set)).supported) return { set, name }; } catch { /* the next one */ } }
  return null;
}
export const canTalk = async () => !!(await kindFor(48e3));

/* Call it right from a tap: phones only open the microphone then.
   -> { start(): from the video's first frame. level(): 0..1. stop(): a promise of { name, rate, chunks, heard }. close(): turns the microphone off } */
export async function openMic() {
  const ctx = new AudioContext({ sampleRate: 48e3 }); ctx.resume().catch(() => {}); let stream = null, open = true;
  const close = () => { if (!open) return; open = false; stream?.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}); };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    await ctx.audioWorklet.addModule("/app/voice-worklet.js"); await ctx.resume(); const rate = ctx.sampleRate, kind = await kindFor(rate); if (!kind) throw Error("no sound encoder");
    const node = new AudioWorkletNode(ctx, "mic", { channelCount: 1, channelCountMode: "explicit" }), mute = new GainNode(ctx, { gain: 0 }); ctx.createMediaStreamSource(stream).connect(node).connect(mute).connect(ctx.destination); // silent: he doesn't hear himself
    const chunks = []; let t0 = null, wrote = 0, loud = 0, now = 0, wrong = null;
    const encoder = new AudioEncoder({ output: (chunk, meta) => chunks.push([chunk, meta]), error: (e) => { wrong = e; console.warn("Voice:", e); } }); encoder.configure(kind.set);
    const put = (data) => { if (encoder.state !== "configured") return; const a = new AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: data.length, numberOfChannels: 1, timestamp: Math.round(wrote / rate * 1e6), data }); encoder.encode(a); a.close(); wrote += data.length; };
    const fill = (upTo) => { while (upTo - wrote > rate * 0.3) put(new Float32Array(Math.min(4096, upTo - wrote))); }; // a call or another app took the microphone: silence, so the voice after it stays in its place
    node.port.onmessage = ({ data }) => {
      let top = 0; for (const v of data) top = Math.max(top, Math.abs(v)); now = Math.max(top, now * 0.8); if (t0 === null) return; loud = Math.max(loud, top); fill(Math.round((performance.now() - t0) / 1e3 * rate) - data.length); put(data);
    };
    return {
      start: () => { t0 = performance.now(); }, level: () => Math.min(1, now * 2.2), close,
      async stop() { node.port.onmessage = null; close(); try { if (encoder.state === "configured") await encoder.flush(); } catch (e) { wrong = e; } if (encoder.state !== "closed") encoder.close(); return { name: kind.name, rate, chunks: wrong ? [] : chunks, heard: loud > 0.004 }; },
    };
  } catch (e) { close(); throw e; }
}
