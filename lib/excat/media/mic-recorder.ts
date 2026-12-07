// SPDX-License-Identifier: MIT

import { encodeStereoWav16 } from '../export/export-apart';

export interface MicRecordingSession {
  readonly stop: () => Promise<File | null>;
  readonly getInputLevel: () => number;
}

export async function startMicVoiceoverRecording(): Promise<MicRecordingSession> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone recording is unavailable in this browser');
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.start(100);

  const getInputLevel = (): number => {
    const arr = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(arr);
    let pk = 0;
    for (let i = 0; i < arr.length; i += 1) {
      const v = Math.abs(arr[i] - 128) / 128;
      if (v > pk) pk = v;
    }
    return Math.min(1, pk * 1.8);
  };

  const stop = async (): Promise<File | null> => {
    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      if (recorder.state !== 'inactive') recorder.stop();
      else resolve();
    });
    for (const track of stream.getTracks()) track.stop();

    try {
      const rawBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const buf = await ctx.decodeAudioData(await rawBlob.arrayBuffer());
      const left = new Float32Array(buf.getChannelData(0));
      const right = buf.numberOfChannels > 1 ? new Float32Array(buf.getChannelData(1)) : left;
      const wav = encodeStereoWav16(left, right, buf.sampleRate);
      const copy = new Uint8Array(wav.byteLength);
      copy.set(wav);
      return new File([copy], `voiceover-${Date.now()}.wav`, { type: 'audio/wav' });
    } catch {
      return null;
    } finally {
      await ctx.close().catch(() => undefined);
    }
  };

  return { stop, getInputLevel };
}
