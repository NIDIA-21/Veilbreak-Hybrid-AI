// src/services/ai/inferenceMonitor.ts
// Tracks inference mode (on-device vs cloud) and reports hybrid AI status.
// Reports ONLY verified states — never fabricates AI activity.

export type InferenceMode = 'on-device' | 'cloud' | 'hybrid' | 'unconfigured' | 'error';
export type RuntimeInferenceSourceLabel = 'ON-DEVICE' | 'CLOUD FALLBACK' | 'CLOUD';

export interface InferenceStatus {
  mode: InferenceMode;
  onDeviceReady: boolean;
  cloudReady: boolean;
  lastInferenceSource: RuntimeInferenceSourceLabel | null;
  isCompanionLoading: boolean;
  deviceDownloadProgress: number | null;
  lastActivity: number | null;
  lastError: string | null;
  activityLabel: string;
}

class InferenceMonitor {
  private status: InferenceStatus = {
    mode: 'unconfigured',
    onDeviceReady: false,
    cloudReady: false,
    lastInferenceSource: null,
    isCompanionLoading: false,
    deviceDownloadProgress: null,
    lastActivity: null,
    lastError: null,
    activityLabel: 'Firebase not configured — add .env.local credentials',
  };

  private listeners: Array<(status: InferenceStatus) => void> = [];

  getStatus(): InferenceStatus {
    return { ...this.status };
  }

  subscribe(callback: (status: InferenceStatus) => void): () => void {
    this.listeners.push(callback);
    callback(this.getStatus());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
    };
  }

  reportUnconfigured(missingVars: string[]): void {
    this.status.mode = 'unconfigured';
    this.status.onDeviceReady = false;
    this.status.cloudReady = false;
    this.status.lastInferenceSource = null;
    this.status.isCompanionLoading = false;
    this.status.deviceDownloadProgress = null;
    this.status.lastError = null;
    this.status.activityLabel =
      missingVars.length > 0
        ? `Missing env vars: ${missingVars.slice(0, 2).join(', ')}${missingVars.length > 2 ? '…' : ''}`
        : 'Firebase not configured';
    this.notify();
  }

  reportError(message: string): void {
    this.status.mode = 'error';
    this.status.isCompanionLoading = false;
    this.status.deviceDownloadProgress = null;
    this.status.lastError = message;
    this.status.activityLabel = `Error: ${message}`;
    this.notify();
  }

  /** Reports that the companion is initializing/downloading or generating. */
  reportCompanionLoading(label: string): void {
    this.status.isCompanionLoading = true;
    this.status.lastError = null;
    this.status.activityLabel = label;
    this.notify();
  }

  /** Reports on-device model download progress (0..1). */
  reportDeviceDownloadProgress(progress: number): void {
    const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
    this.status.isCompanionLoading = true;
    this.status.deviceDownloadProgress = pct;
    this.status.activityLabel = `Downloading on-device model (${pct}%)`;
    this.notify();
  }

  /** Called by GameMasterService when cloud model initializes. */
  reportCloudReady(): void {
    this.status.cloudReady = true;
    this.status.lastError = null;
    this.updateMode();
  }

  /** Records a verified inference event and its actual runtime source. */
  recordActivity(
    label: string,
    mode: 'on-device' | 'cloud',
    isCloudFallback = false
  ): void {
    this.status.isCompanionLoading = false;
    this.status.deviceDownloadProgress = null;
    this.status.lastActivity = Date.now();
    this.status.lastError = null;

    if (mode === 'on-device') {
      this.status.onDeviceReady = true;
      this.status.lastInferenceSource = 'ON-DEVICE';
      this.status.activityLabel = `ON-DEVICE: ${label}`;
    } else {
      this.status.cloudReady = true;
      this.status.lastInferenceSource = isCloudFallback ? 'CLOUD FALLBACK' : 'CLOUD';
      this.status.activityLabel = `${this.status.lastInferenceSource}: ${label}`;
    }
    this.updateMode();
  }

  private updateMode(): void {
    if (this.status.onDeviceReady && this.status.cloudReady) {
      this.status.mode = 'hybrid';
      this.status.activityLabel = 'Hybrid AI initialized (ready)';
    } else if (this.status.onDeviceReady) {
      this.status.mode = 'on-device';
      this.status.activityLabel = 'On-Device AI initialized (ready)';
    } else if (this.status.cloudReady) {
      this.status.mode = 'cloud';
      this.status.activityLabel = 'Cloud AI initialized (ready)';
    }
    this.notify();
  }

  private notify(): void {
    const s = this.getStatus();
    this.listeners.forEach((l) => l(s));
  }
}

export const inferenceMonitor = new InferenceMonitor();
