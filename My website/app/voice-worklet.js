/* Hands the microphone's sound to voice.js in small pieces. Nothing is kept here */
registerProcessor("mic", class extends AudioWorkletProcessor {
  constructor() { super(); this.box = new Float32Array(1024); this.n = 0; }
  process([input]) {
    const a = input[0]; if (!a) return true;
    for (let i = 0; i < a.length; i++) { this.box[this.n++] = a[i]; if (this.n === 1024) { this.port.postMessage(this.box, [this.box.buffer]); this.box = new Float32Array(1024); this.n = 0; } }
    return true;
  }
});
