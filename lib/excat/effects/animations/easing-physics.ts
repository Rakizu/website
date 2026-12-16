// SPDX-License-Identifier: MIT

/** Robert Penner 4-parabola gravitational bounce easeOutBounce(u) in [0, 1]. */
export function easeOutBouncePenner(uRaw: number): number {
  const u = Math.max(0, Math.min(1, Number.isFinite(uRaw) ? uRaw : 0));
  const n1 = 7.5625;
  const d1 = 2.75;
  if (u < 1 / d1) return n1 * u * u;
  if (u < 2 / d1) {
    const t = u - 1.5 / d1;
    return n1 * t * t + 0.75;
  }
  if (u < 2.5 / d1) {
    const t = u - 2.25 / d1;
    return n1 * t * t + 0.9375;
  }
  const t = u - 2.625 / d1;
  return n1 * t * t + 0.984375;
}

/** Underdamped Hooke spring S(u) with natural overshoot (>1) settling smoothly at 1. */
export function evalSpringDamped(uRaw: number, zeta = 0.38, omegaN = 14): number {
  const u = Math.max(0, Math.min(1, Number.isFinite(uRaw) ? uRaw : 0));
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const z = Math.max(0.08, Math.min(0.95, zeta));
  const wd = omegaN * Math.sqrt(1 - z * z);
  const raw = 1 - Math.exp(-z * omegaN * u) * (Math.cos(wd * u) + ((z * omegaN) / wd) * Math.sin(wd * u));
  const endVal = 1 - Math.exp(-z * omegaN) * (Math.cos(wd) + ((z * omegaN) / wd) * Math.sin(wd));
  return raw / Math.max(1e-4, endVal);
}

/** Exponentially damped pendulum swing theta(u) in degrees for entrance settle. */
export function evalDampedPendulum(uRaw: number, ampDeg: number, decay = 4.2, cycles = 1.5): number {
  const u = Math.max(0, Math.min(1, Number.isFinite(uRaw) ? uRaw : 0));
  if (u >= 1) return 0;
  return ampDeg * Math.exp(-decay * u) * Math.cos(2 * Math.PI * cycles * u) * (1 - u);
}

/** Coupled top-pivot pendulum arc: rotation theta + arc translation (L*sin, L*(1-cos)). */
export function evalPivotPendulumArc(
  tSec: number,
  ampDeg: number,
  omega = 2.6,
  armLen = 0.16
): { readonly rotationDelta: number; readonly dx: number; readonly dy: number } {
  const radMax = (ampDeg * Math.PI) / 180;
  const th = radMax * Math.sin(tSec * omega);
  return {
    rotationDelta: (th * 180) / Math.PI,
    dx: armLen * Math.sin(th),
    dy: armLen * (1 - Math.cos(th)),
  };
}

/** Physiological double-systole "lub-dub" heartbeat impulse per cardiac cycle. */
export function evalHeartbeatLubDub(tSec: number, freqHz = 1.25, amp = 0.11): number {
  const phase = ((tSec * freqHz) % 1 + 1) % 1;
  const lub = Math.exp(-((phase - 0.14) * (phase - 0.14)) / (2 * 0.038 * 0.038));
  const dub = 0.65 * Math.exp(-((phase - 0.30) * (phase - 0.30)) / (2 * 0.048 * 0.048));
  return 1 + amp * (lub + dub);
}

/** Single exponential attack-decay club beat pulse (1 - tau)^4. */
export function evalClubPulseBeat(tSec: number, freqHz = 2.0, amp = 0.09): number {
  const tau = ((tSec * freqHz) % 1 + 1) % 1;
  const decay = 1 - tau;
  return 1 + amp * decay * decay * decay * decay;
}

/** Volume-preserving squash & stretch wobble accompanied by micro tilt. */
export function evalSquashWobble(tSec: number, amp = 0.06): {
  readonly scaleMul: number;
  readonly rotationDelta: number;
  readonly dy: number;
} {
  const s = Math.sin(tSec * 5.2);
  return {
    scaleMul: 1 + s * amp,
    rotationDelta: Math.cos(tSec * 2.6) * (amp * 65),
    dy: -Math.abs(s) * amp * 0.25,
  };
}
