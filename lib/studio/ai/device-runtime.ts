export interface StudioDeviceProfile {
  isMobile: boolean;
  isLowMemory: boolean;
  hasRealWebGpu: boolean;
  preferredDevice: 'webgpu' | 'wasm';
  preferredDtype: 'fp16' | 'q8';
  memoryWarning: string | null;
}

export interface DeviceCapabilityInput {
  userAgent: string;
  maxTouchPoints: number;
  deviceMemoryGb: number | null;
  webGpuAdapterAvailable: boolean;
}

export function classifyDeviceCapabilities(input: DeviceCapabilityInput): StudioDeviceProfile {
  const ua = input.userAgent;
  const isIphoneOrIpod = /iphone|ipod/i.test(ua);
  const isIpad = /ipad/i.test(ua) || (input.maxTouchPoints > 1 && /macintosh/i.test(ua));
  const isAndroid = /android/i.test(ua);
  const isMobile = isIphoneOrIpod || isIpad || isAndroid || /mobile/i.test(ua);
  const isLowMemory = isIphoneOrIpod || (input.deviceMemoryGb !== null && input.deviceMemoryGb <= 4);

  // Mobile browsers & <=4GB RAM devices use compact 42MB WASM q8 instead of 84MB WebGPU fp16.
  const hasRealWebGpu = !isMobile && !isLowMemory && input.webGpuAdapterAvailable;
  const preferredDevice = hasRealWebGpu ? 'webgpu' : 'wasm';
  const preferredDtype = hasRealWebGpu ? 'fp16' : 'q8';

  const memoryWarning =
    isMobile || isLowMemory
      ? 'Mode AI Pro di HP/tablet memakai mesin ringan (WASM 42 MB). Untuk logo atau latar polos, mode Klasik paling cepat & anti-lag.'
      : null;

  return {
    isMobile,
    isLowMemory,
    hasRealWebGpu,
    preferredDevice,
    preferredDtype,
    memoryWarning,
  };
}

let cachedProfilePromise: Promise<StudioDeviceProfile> | null = null;

export function getSyncDeviceNotice(): string | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return classifyDeviceCapabilities({
    userAgent: nav.userAgent || '',
    maxTouchPoints: nav.maxTouchPoints || 0,
    deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    webGpuAdapterAvailable: false,
  }).memoryWarning;
}

async function probeWebGpuAdapter(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return false;
  const gpu = (navigator as { gpu?: { requestAdapter?: () => Promise<unknown | null> } }).gpu;
  if (!gpu || typeof gpu.requestAdapter !== 'function') return false;
  try {
    const adapter = await Promise.race([
      gpu.requestAdapter(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    return Boolean(adapter);
  } catch {
    return false;
  }
}

export function detectStudioDeviceProfile(): Promise<StudioDeviceProfile> {
  if (cachedProfilePromise) return cachedProfilePromise;
  cachedProfilePromise = (async () => {
    if (typeof navigator === 'undefined') {
      return classifyDeviceCapabilities({
        userAgent: '',
        maxTouchPoints: 0,
        deviceMemoryGb: null,
        webGpuAdapterAvailable: false,
      });
    }
    const nav = navigator as Navigator & { deviceMemory?: number };
    const base = classifyDeviceCapabilities({
      userAgent: nav.userAgent || '',
      maxTouchPoints: nav.maxTouchPoints || 0,
      deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
      webGpuAdapterAvailable: false,
    });
    if (base.isMobile || base.isLowMemory) return base;
    const adapterOk = await probeWebGpuAdapter();
    return classifyDeviceCapabilities({
      userAgent: nav.userAgent || '',
      maxTouchPoints: nav.maxTouchPoints || 0,
      deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
      webGpuAdapterAvailable: adapterOk,
    });
  })();
  return cachedProfilePromise;
}
