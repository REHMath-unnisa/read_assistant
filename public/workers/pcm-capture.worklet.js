class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.position = 0;
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;

    for (const sample of samples) {
      this.buffer[this.position] = sample;
      this.position += 1;
      if (this.position === this.buffer.length) {
        const chunk = this.buffer;
        this.buffer = new Float32Array(2048);
        this.position = 0;
        this.port.postMessage(chunk.buffer, [chunk.buffer]);
      }
    }

    return true;
  }
}

registerProcessor("pcm-capture", PcmCaptureProcessor);
