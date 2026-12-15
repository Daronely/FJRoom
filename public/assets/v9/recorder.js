// Buffer at most 15 seconds of mono samples, only in this device's memory.
class LocalRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(15 * sampleRate);
    this.offset = 0;
    this.port.onmessage = () => this.finish();
  }
  finish() {
    if (!this.buffer) return;
    const samples = this.buffer.slice(0, this.offset);
    this.port.postMessage(samples, [samples.buffer]);
    this.buffer = null;
  }
  process(inputs) {
    if (!this.buffer) return false;
    const block = inputs[0]?.[0];
    if (block) {
      const n = Math.min(block.length, this.buffer.length - this.offset);
      this.buffer.set(block.subarray(0, n), this.offset);
      this.offset += n;
      if (this.offset === this.buffer.length) this.finish();
    }
    return !!this.buffer;
  }
}
registerProcessor('local-recorder', LocalRecorder);
