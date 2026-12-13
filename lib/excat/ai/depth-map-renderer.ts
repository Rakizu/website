// SPDX-License-Identifier: MIT

import { computeDepthParallaxUv, computeThinLensCoC } from '../core/noise-and-curves';

export interface ObjectWipeState {
  readonly lastFrameIndex: number;
  readonly accumulated: Uint8Array;
}

/** Z-Depth estimator, Thin-Lens CoC DoF, 3D Parallax & Temporal-Guarded Object Wipe engine. */
export class DepthAndObjectWipeEngine {
  private wipeStates = new Map<string, ObjectWipeState>();

  /** Generates normalized 0..1 proxy depth map (high contrast / foreground near = 1, far horizon = 0.2). */
  estimateProxyDepthMap(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
    const out = new Float32Array(w * h);
    if (w <= 0 || h <= 0 || rgba.length < w * h * 4) return out;
    for (let y = 0; y < h; y += 1) {
      const groundBias = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const luma = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
        let edge = 0;
        if (x + 1 < w) {
          const j = i + 4;
          const l2 = (0.2126 * rgba[j] + 0.7152 * rgba[j + 1] + 0.114 * rgba[j + 2]) / 255;
          edge = Math.abs(luma - l2);
        }
        out[y * w + x] = Math.max(0.05, Math.min(1, 0.2 + groundBias * 0.45 + Math.min(0.35, edge * 1.8)));
      }
    }
    return out;
  }

  /** Applies Thin-Lens Circle of Confusion blur + virtual camera 3D Parallax shift onto RGBA pixels. */
  applyDepthDofAndParallax(
    rgba: Uint8ClampedArray,
    depth: Float32Array,
    w: number,
    h: number,
    focusZ = 0.7,
    apertureK = 1.5,
    camVx = 0,
    camVy = 0
  ): void {
    if (w <= 0 || h <= 0 || depth.length < w * h) return;
    const copy = new Uint8ClampedArray(rgba);
    for (let y = 0; y < h; y += 1) {
      const v = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x += 1) {
        const u = x / Math.max(1, w - 1);
        const z = depth[y * w + x];
        const shifted = Math.abs(camVx) > 1e-4 || Math.abs(camVy) > 1e-4
          ? computeDepthParallaxUv(u, v, z, focusZ, camVx, camVy)
          : { u, v };
        const coc = computeThinLensCoC(z, focusZ, apertureK);
        const rad = Math.min(3, Math.round(coc * 1.4));
        const sx0 = Math.round(shifted.u * (w - 1));
        const sy0 = Math.round(shifted.v * (h - 1));
        const p = (y * w + x) * 4;
        if (rad === 0) {
          const q = (sy0 * w + sx0) * 4;
          rgba[p] = copy[q]; rgba[p + 1] = copy[q + 1]; rgba[p + 2] = copy[q + 2];
          continue;
        }
        let r = 0, g = 0, b = 0, cnt = 0;
        for (let oy = -rad; oy <= rad; oy += 1) {
          for (let ox = -rad; ox <= rad; ox += 1) {
            const qx = Math.max(0, Math.min(w - 1, sx0 + ox));
            const qy = Math.max(0, Math.min(h - 1, sy0 + oy));
            const q = (qy * w + qx) * 4;
            r += copy[q]; g += copy[q + 1]; b += copy[q + 2]; cnt += 1;
          }
        }
        rgba[p] = Math.round(r / cnt); rgba[p + 1] = Math.round(g / cnt); rgba[p + 2] = Math.round(b / cnt);
      }
    }
  }

  /** Object Wipe Transition: W_t(u) = max(W_{t-1}(u), M_t(u)), resetting cleanly on non-sequential seek. */
  accumulateObjectWipeMask(key: string, frameIndex: number, curMask: Uint8Array, w: number, h: number): {
    readonly wipeMask: Uint8Array;
    readonly didReset: boolean;
  } {
    const prev = this.wipeStates.get(key);
    const sequential = prev !== undefined && frameIndex === prev.lastFrameIndex + 1 && prev.accumulated.length === curMask.length;
    const out = new Uint8Array(curMask.length);
    if (!sequential) {
      out.set(curMask);
    } else {
      for (let i = 0; i < curMask.length; i += 1) out[i] = Math.max(prev.accumulated[i], curMask[i]);
    }
    if (w > 0 && h > 0) this.wipeStates.set(key, { lastFrameIndex: frameIndex, accumulated: out });
    return { wipeMask: out, didReset: !sequential };
  }

  resetAll(): void {
    this.wipeStates.clear();
  }
}
