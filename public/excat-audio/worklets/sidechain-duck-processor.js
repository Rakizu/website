// SPDX-License-Identifier: MIT

/** CSP-safe static AudioWorkletProcessor for dual-input sidechain auto-ducking. */
class ExcatSidechainDuckProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'thresholdDb', defaultValue: -22, minValue: -60, maxValue: 0 },
      { name: 'ratio', defaultValue: 4, minValue: 1, maxValue: 20 },
      { name: 'attackMs', defaultValue: 10, minValue: 1, maxValue: 200 },
      { name: 'releaseMs', defaultValue: 250, minValue: 20, maxValue: 2000 },
    ];
  }

  constructor() {
    super();
    this.env = 0;
  }

  process(inputs, outputs, parameters) {
    const music = inputs[0];
    const sidechain = inputs[1];
    const out = outputs[0];
    if (!music || music.length === 0 || !out || out.length === 0) return true;

    const threshDb = parameters.thresholdDb[0];
    const ratio = Math.max(1, parameters.ratio[0]);
    const aAtk = Math.exp(-1 / (sampleRate * (Math.max(1, parameters.attackMs[0]) / 1000)));
    const aRel = Math.exp(-1 / (sampleRate * (Math.max(5, parameters.releaseMs[0]) / 1000)));
    const scCh = sidechain && sidechain.length > 0 ? sidechain[0] : null;
    const len = out[0].length;

    for (let i = 0; i < len; i += 1) {
      let gainLin = 1;
      if (scCh) {
        const x = Math.abs(scCh[i]);
        const coeff = x > this.env ? aAtk : aRel;
        this.env = coeff * this.env + (1 - coeff) * x;
        const db = 20 * Math.log10(this.env + 1e-6);
        if (db > threshDb) {
          gainLin = Math.pow(10, ((threshDb - db) * (1 - 1 / ratio)) / 20);
        }
      }
      for (let c = 0; c < out.length; c += 1) {
        out[c][i] = (music[c]?.[i] ?? 0) * gainLin;
      }
    }
    return true;
  }
}

if (typeof registerProcessor === 'function') {
  registerProcessor('excat-sidechain-duck', ExcatSidechainDuckProcessor);
}
