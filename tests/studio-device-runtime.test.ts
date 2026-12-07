import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyDeviceCapabilities } from '@/lib/studio/ai/device-runtime';

test('iPhone iOS routes AI Pro to lightweight 42MB WASM q8 with memory warning', () => {
  const res = classifyDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15',
    maxTouchPoints: 5,
    deviceMemoryGb: null,
    webGpuAdapterAvailable: true,
  });
  assert.equal(res.isMobile, true);
  assert.equal(res.isLowMemory, true);
  assert.equal(res.hasRealWebGpu, false);
  assert.equal(res.preferredDevice, 'wasm');
  assert.equal(res.preferredDtype, 'q8');
  assert.ok(res.memoryWarning && res.memoryWarning.includes('42 MB'));
});

test('iPadOS Safari reporting Macintosh + touchPoints > 1 stays on safe WASM q8', () => {
  const res = classifyDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    maxTouchPoints: 5,
    deviceMemoryGb: 8,
    webGpuAdapterAvailable: true,
  });
  assert.equal(res.isMobile, true);
  assert.equal(res.hasRealWebGpu, false);
  assert.equal(res.preferredDevice, 'wasm');
  assert.equal(res.preferredDtype, 'q8');
  assert.ok(res.memoryWarning);
});

test('Android mid-range 4GB routes to WASM q8 cleanly without downloading 84MB fp16', () => {
  const res = classifyDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 6a) Chrome/130.0.0.0 Mobile Safari/537.36',
    maxTouchPoints: 5,
    deviceMemoryGb: 4,
    webGpuAdapterAvailable: true,
  });
  assert.equal(res.isMobile, true);
  assert.equal(res.isLowMemory, true);
  assert.equal(res.preferredDevice, 'wasm');
  assert.equal(res.preferredDtype, 'q8');
});

test('Linux/Windows desktop without real WebGPU adapter routes cleanly to WASM q8 without warning', () => {
  const res = classifyDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    maxTouchPoints: 0,
    deviceMemoryGb: 16,
    webGpuAdapterAvailable: false,
  });
  assert.equal(res.isMobile, false);
  assert.equal(res.isLowMemory, false);
  assert.equal(res.hasRealWebGpu, false);
  assert.equal(res.preferredDevice, 'wasm');
  assert.equal(res.preferredDtype, 'q8');
  assert.equal(res.memoryWarning, null);
});

test('Desktop Mac/Windows with verified WebGPU adapter and >4GB RAM selects fast WebGPU fp16', () => {
  const res = classifyDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0',
    maxTouchPoints: 0,
    deviceMemoryGb: 8,
    webGpuAdapterAvailable: true,
  });
  assert.equal(res.hasRealWebGpu, true);
  assert.equal(res.preferredDevice, 'webgpu');
  assert.equal(res.preferredDtype, 'fp16');
  assert.equal(res.memoryWarning, null);
});
