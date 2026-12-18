import type { EventBus } from '../core/EventBus';
import type {
  CameraEasingType,
  CameraFirstPersonState,
  CameraMotionType,
  CameraPreset,
  FirstPersonCameraConfig,
  ShotData,
  ShotType,
  Vector3Tuple,
} from './SceneTypes';

export interface ShotCompletionResult {
  shotId: string;
  sceneId: string;
  interrupted: boolean;
}

export interface CameraSnapshot {
  position: Vector3Tuple;
  lookAt: Vector3Tuple;
  fov: number;
  aspect: number;
}

interface ActiveShotTransition {
  shot: ShotData;
  startPosition: Vector3Tuple;
  endPosition: Vector3Tuple;
  startTarget: Vector3Tuple;
  endTarget: Vector3Tuple;
  startFov: number;
  endFov: number;
  durationSec: number;
  elapsedSec: number;
  easing: CameraEasingType;
  resolve: (result: ShotCompletionResult) => void;
  promise: Promise<ShotCompletionResult>;
  fallbackTimer: ReturnType<typeof setTimeout> | null;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function vecClone(v: Vector3Tuple): Vector3Tuple {
  return { x: v.x, y: v.y, z: v.z };
}

function vecLerp(a: Vector3Tuple, b: Vector3Tuple, t: number): Vector3Tuple {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const factor = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * factor;
}

function normalizeVec(v: Vector3Tuple): Vector3Tuple {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function crossVec(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dotVec(a: Vector3Tuple, b: Vector3Tuple): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function evaluateEasing(type: CameraEasingType, t: number): number {
  const x = Math.max(0, Math.min(1, t));
  switch (type) {
    case 'linear':
      return x;
    case 'easeInCubic':
      return x * x * x;
    case 'easeOutCubic':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOutQuad':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'easeInOutCubic':
    default:
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
}

/**
 * 纯 TypeScript 电影化镜头管理器（零 Three.js 依赖）：
 * 1. 支持 8 类电影景别与 15 类镜头动作，完整保留异步过渡、完成事件与跳过保护。
 * 2. 支持第一人称主观相机状态（第六章《陆默》与 SCENE_TEST_04）与纯 TS 3D->2D 透视投影。
 */
export class CameraManager {
  private eventBus: EventBus | null;
  private shots = new Map<string, ShotData>();
  private currentShot: ShotData | null = null;

  private aspect: number;
  private position: Vector3Tuple = { x: 0, y: 2.2, z: 6.4 };
  private currentLookAt: Vector3Tuple = { x: 0, y: 0.9, z: 0 };
  private fov = 46;

  private desiredPosition: Vector3Tuple = { x: 0, y: 2.2, z: 6.4 };
  private desiredTarget: Vector3Tuple = { x: 0, y: 0.9, z: 0 };
  private desiredFov = 46;
  private elapsedInShot = 0;

  private activeTransition: ActiveShotTransition | null = null;
  private externalLoopActive = false;
  private onActivityWake: (() => void) | null = null;

  private firstPersonState: CameraFirstPersonState = {
    active: false,
    eyePosition: { x: 0, y: 1.68, z: 0 },
    yawDeg: 0,
    pitchDeg: 0,
    maxYawDeg: 170,
    maxPitchDeg: 65,
    allowLookControl: true,
  };

  constructor(aspect = 16 / 9, eventBus?: EventBus) {
    this.aspect = aspect > 0 ? aspect : 16 / 9;
    this.eventBus = eventBus ?? null;
  }

  public setEventBus(eventBus: EventBus): void {
    this.eventBus = eventBus;
  }

  public setExternalLoopActive(active: boolean): void {
    this.externalLoopActive = active;
  }

  public setActivityWakeHandler(handler: (() => void) | null): void {
    this.onActivityWake = handler;
  }

  public needsFrameUpdate(): boolean {
    if (this.activeTransition || this.firstPersonState.active) {
      return true;
    }
    if (this.currentShot) {
      const motion = this.currentShot.movement?.type ?? this.currentShot.cameraMotion;
      if (motion === 'orbit_slow' || motion === 'handheld_subtle') {
        return true;
      }
    }
    const eps = 0.002;
    return (
      Math.abs(this.position.x - this.desiredPosition.x) > eps ||
      Math.abs(this.position.y - this.desiredPosition.y) > eps ||
      Math.abs(this.position.z - this.desiredPosition.z) > eps ||
      Math.abs(this.currentLookAt.x - this.desiredTarget.x) > eps ||
      Math.abs(this.currentLookAt.y - this.desiredTarget.y) > eps ||
      Math.abs(this.currentLookAt.z - this.desiredTarget.z) > eps ||
      Math.abs(this.fov - this.desiredFov) > 0.05
    );
  }

  public getCameraState(): CameraSnapshot {
    return {
      position: vecClone(this.position),
      lookAt: vecClone(this.currentLookAt),
      fov: this.fov,
      aspect: this.aspect,
    };
  }

  public registerShots(shots: ShotData[]): void {
    for (const shot of shots) {
      this.shots.set(shot.shotId, shot);
    }
  }

  public getShot(shotId: string): ShotData | undefined {
    return this.shots.get(shotId);
  }

  public getShotsByScene(sceneId: string): ShotData[] {
    return Array.from(this.shots.values()).filter((s) => s.sceneId === sceneId);
  }

  public getCurrentShot(): ShotData | null {
    return this.currentShot;
  }

  public isAnimating(): boolean {
    return this.activeTransition !== null;
  }

  public getFirstPersonState(): CameraFirstPersonState {
    return {
      ...this.firstPersonState,
      eyePosition: { ...this.firstPersonState.eyePosition },
    };
  }

  public applyPreset(preset: CameraPreset, immediate = false): void {
    this.cancelAnimation(false);
    this.firstPersonState.active = false;

    this.desiredPosition = vecClone(preset.position);
    this.desiredTarget = vecClone(preset.target);
    this.desiredFov = preset.fov;

    if (immediate) {
      this.position = vecClone(this.desiredPosition);
      this.currentLookAt = vecClone(this.desiredTarget);
      this.fov = this.desiredFov;
    } else {
      this.onActivityWake?.();
    }
  }

  public applyShot(shotId: string, immediate = false): ShotData | null {
    const shot = this.shots.get(shotId);
    if (!shot) return null;
    void this.playShot(shotId, { immediate });
    return shot;
  }

  public playShot(
    shotId: string,
    options?: { immediate?: boolean; instantCut?: boolean },
  ): Promise<ShotCompletionResult> {
    const shot = this.shots.get(shotId);
    if (!shot) {
      return Promise.resolve({ shotId, sceneId: '', interrupted: true });
    }

    if (this.activeTransition && this.activeTransition.shot.shotId === shotId && !options?.immediate) {
      return this.activeTransition.promise;
    }

    if (this.activeTransition) {
      this.cancelAnimation(false);
    }

    const isPov = shot.shotType === 'pointOfView' || shot.shotType === 'pov';
    const targetTuple = shot.lookAtTarget ?? shot.cameraTarget;
    const endFov = shot.fieldOfView ?? shot.fov ?? this.getDefaultFovForShotType(shot.shotType);
    const instant = Boolean(options?.immediate || options?.instantCut || shot.instantCut || shot.duration <= 0);

    const startPos = shot.startPosition ? vecClone(shot.startPosition) : vecClone(this.position);
    const startTarget = shot.startTarget ? vecClone(shot.startTarget) : vecClone(this.currentLookAt);
    const endPos = isPov && shot.firstPerson ? vecClone(shot.firstPerson.eyePosition) : vecClone(shot.cameraPosition);
    let endTarget = vecClone(targetTuple);

    if (isPov) {
      const fpConfig: FirstPersonCameraConfig = shot.firstPerson ?? {
        eyePosition: vecClone(endPos),
        yawDeg: this.computeYawFromVector(endPos, endTarget),
        pitchDeg: this.computePitchFromVector(endPos, endTarget),
        maxYawDeg: 170,
        maxPitchDeg: 65,
        allowLookControl: true,
      };
      this.firstPersonState = {
        active: true,
        eyePosition: { ...fpConfig.eyePosition },
        yawDeg: fpConfig.yawDeg,
        pitchDeg: fpConfig.pitchDeg,
        maxYawDeg: fpConfig.maxYawDeg ?? 170,
        maxPitchDeg: fpConfig.maxPitchDeg ?? 65,
        allowLookControl: fpConfig.allowLookControl !== false,
      };
      endTarget = this.computeFirstPersonLookTarget(this.firstPersonState);
    } else {
      this.firstPersonState.active = false;
    }

    this.currentShot = shot;
    this.elapsedInShot = 0;
    this.desiredPosition = vecClone(endPos);
    this.desiredTarget = vecClone(endTarget);
    this.desiredFov = endFov;

    this.eventBus?.emit('SHOT_STARTED', { shotId: shot.shotId, sceneId: shot.sceneId });

    if (instant) {
      this.position = vecClone(endPos);
      this.currentLookAt = vecClone(endTarget);
      this.fov = endFov;
      this.eventBus?.emit('SHOT_COMPLETED', {
        shotId: shot.shotId,
        sceneId: shot.sceneId,
        interrupted: false,
      });
      return Promise.resolve({ shotId: shot.shotId, sceneId: shot.sceneId, interrupted: false });
    }

    const durationSec = Math.max(0.25, Math.min(shot.duration, 12));
    const easing: CameraEasingType = shot.easing ?? 'easeInOutCubic';

    let resolver!: (result: ShotCompletionResult) => void;
    const promise = new Promise<ShotCompletionResult>((resolve) => {
      resolver = resolve;
    });

    const transition: ActiveShotTransition = {
      shot,
      startPosition: startPos,
      endPosition: endPos,
      startTarget,
      endTarget,
      startFov: this.fov,
      endFov,
      durationSec,
      elapsedSec: 0,
      easing,
      resolve: resolver,
      promise,
      fallbackTimer: null,
    };

    if (!this.externalLoopActive) {
      const waitMs = Math.min(Math.round(durationSec * 1000), 650);
      transition.fallbackTimer = globalThis.setTimeout(() => {
        if (this.activeTransition === transition) {
          this.completeActiveTransition(false);
        }
      }, waitMs);
    }

    this.activeTransition = transition;
    this.onActivityWake?.();
    return promise;
  }

  public skipCurrentShot(): void {
    if (!this.activeTransition) return;
    this.completeActiveTransition(true);
  }

  public cancelAnimation(snapToEnd = false): void {
    if (!this.activeTransition) return;
    const active = this.activeTransition;
    this.activeTransition = null;
    if (active.fallbackTimer !== null) {
      globalThis.clearTimeout(active.fallbackTimer);
      active.fallbackTimer = null;
    }
    if (snapToEnd) {
      this.position = vecClone(active.endPosition);
      this.currentLookAt = vecClone(active.endTarget);
      this.fov = active.endFov;
    }
    this.eventBus?.emit('SHOT_COMPLETED', {
      shotId: active.shot.shotId,
      sceneId: active.shot.sceneId,
      interrupted: true,
    });
    active.resolve({ shotId: active.shot.shotId, sceneId: active.shot.sceneId, interrupted: true });
  }

  public setFirstPersonMode(config: FirstPersonCameraConfig, immediate = false): void {
    this.cancelAnimation(false);
    this.firstPersonState = {
      active: true,
      eyePosition: { ...config.eyePosition },
      yawDeg: config.yawDeg,
      pitchDeg: config.pitchDeg,
      maxYawDeg: config.maxYawDeg ?? 170,
      maxPitchDeg: config.maxPitchDeg ?? 65,
      allowLookControl: config.allowLookControl !== false,
    };

    const lookTarget = this.computeFirstPersonLookTarget(this.firstPersonState);
    this.desiredPosition = vecClone(config.eyePosition);
    this.desiredTarget = vecClone(lookTarget);
    this.desiredFov = 58;

    if (immediate) {
      this.position = vecClone(this.desiredPosition);
      this.currentLookAt = vecClone(this.desiredTarget);
      this.fov = this.desiredFov;
    }
    this.onActivityWake?.();
  }

  public exitFirstPersonMode(): void {
    this.firstPersonState.active = false;
  }

  public setFirstPersonOrientation(yawDeg: number, pitchDeg: number): CameraFirstPersonState {
    if (!this.firstPersonState.active) {
      return this.getFirstPersonState();
    }
    const maxYaw = this.firstPersonState.maxYawDeg;
    const maxPitch = this.firstPersonState.maxPitchDeg;
    this.firstPersonState.yawDeg = Math.max(-maxYaw, Math.min(maxYaw, yawDeg));
    this.firstPersonState.pitchDeg = Math.max(-maxPitch, Math.min(maxPitch, pitchDeg));

    const lookTarget = this.computeFirstPersonLookTarget(this.firstPersonState);
    this.desiredTarget = lookTarget;
    if (!this.externalLoopActive) {
      this.currentLookAt = vecClone(lookTarget);
    } else {
      this.onActivityWake?.();
    }
    return this.getFirstPersonState();
  }

  public adjustFirstPersonLook(deltaYawDeg: number, deltaPitchDeg: number): CameraFirstPersonState {
    if (!this.firstPersonState.active || !this.firstPersonState.allowLookControl) {
      return this.getFirstPersonState();
    }
    return this.setFirstPersonOrientation(
      this.firstPersonState.yawDeg + deltaYawDeg,
      this.firstPersonState.pitchDeg + deltaPitchDeg,
    );
  }

  public setFirstPersonPosition(position: Vector3Tuple, immediate = false): CameraFirstPersonState {
    if (!this.firstPersonState.active) {
      return this.getFirstPersonState();
    }
    this.firstPersonState.eyePosition = { ...position };
    this.desiredPosition = vecClone(position);
    const lookTarget = this.computeFirstPersonLookTarget(this.firstPersonState);
    this.desiredTarget = lookTarget;
    if (immediate || !this.externalLoopActive) {
      this.position = vecClone(this.desiredPosition);
      this.currentLookAt = vecClone(this.desiredTarget);
    } else {
      this.onActivityWake?.();
    }
    return this.getFirstPersonState();
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.aspect = width / height;
  }

  /**
   * 将世界坐标投影到归一化设备坐标 NDC [-1, 1]（用于无 WebGL 下的空间热点精确投影）。
   */
  public projectWorldToNdc(worldPos: Vector3Tuple): { x: number; y: number; z: number } {
    const forward = normalizeVec({
      x: this.currentLookAt.x - this.position.x,
      y: this.currentLookAt.y - this.position.y,
      z: this.currentLookAt.z - this.position.z,
    });
    const worldUp: Vector3Tuple = { x: 0, y: 1, z: 0 };
    const right = normalizeVec(crossVec(forward, worldUp));
    const camUp = crossVec(right, forward);

    const rel: Vector3Tuple = {
      x: worldPos.x - this.position.x,
      y: worldPos.y - this.position.y,
      z: worldPos.z - this.position.z,
    };

    const vx = dotVec(rel, right);
    const vy = dotVec(rel, camUp);
    const depth = dotVec(rel, forward);

    if (depth <= 0.1) {
      return { x: 0, y: 0, z: 2 };
    }

    const f = 1 / Math.tan((this.fov * 0.5) * DEG_TO_RAD);
    const ndcX = (vx * f) / (this.aspect * depth);
    const ndcY = (vy * f) / depth;
    return { x: ndcX, y: ndcY, z: depth > 260 ? 1.1 : 0.5 };
  }

  public update(deltaSeconds: number, reducedMotion: boolean): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    this.elapsedInShot += dt;

    if (this.activeTransition) {
      const tr = this.activeTransition;
      tr.elapsedSec += dt;
      const rawT = Math.min(1, tr.elapsedSec / tr.durationSec);
      const easedT = evaluateEasing(tr.easing, rawT);

      const basePos = vecLerp(tr.startPosition, tr.endPosition, easedT);
      const baseTarget = vecLerp(tr.startTarget, tr.endTarget, easedT);

      if (!reducedMotion) {
        this.applyShotMotion(basePos, baseTarget, tr.shot, rawT, tr.elapsedSec);
      }

      this.position = basePos;
      this.currentLookAt = baseTarget;
      this.fov = tr.startFov + (tr.endFov - tr.startFov) * easedT;

      if (rawT >= 1) {
        this.completeActiveTransition(false);
      }
      return;
    }

    const basePos = vecClone(this.desiredPosition);
    const baseTarget = vecClone(this.desiredTarget);

    if (!reducedMotion && this.currentShot && !this.firstPersonState.active) {
      this.applyContinuousAmbientMotion(basePos, baseTarget, this.currentShot, this.elapsedInShot);
    }

    const damping = reducedMotion ? 16 : this.firstPersonState.active ? 9.5 : 4.5;
    this.position.x = dampValue(this.position.x, basePos.x, damping, dt);
    this.position.y = dampValue(this.position.y, basePos.y, damping, dt);
    this.position.z = dampValue(this.position.z, basePos.z, damping, dt);

    this.currentLookAt.x = dampValue(this.currentLookAt.x, baseTarget.x, damping, dt);
    this.currentLookAt.y = dampValue(this.currentLookAt.y, baseTarget.y, damping, dt);
    this.currentLookAt.z = dampValue(this.currentLookAt.z, baseTarget.z, damping, dt);

    if (Math.abs(this.fov - this.desiredFov) > 0.05) {
      this.fov = dampValue(this.fov, this.desiredFov, damping, dt);
    }
  }

  public dispose(): void {
    this.cancelAnimation(false);
  }

  private completeActiveTransition(interrupted: boolean): void {
    const active = this.activeTransition;
    if (!active) return;
    this.activeTransition = null;
    if (active.fallbackTimer !== null) {
      globalThis.clearTimeout(active.fallbackTimer);
      active.fallbackTimer = null;
    }

    const motionPos = vecClone(active.endPosition);
    const motionTarget = vecClone(active.endTarget);
    if (!this.firstPersonState.active) {
      this.applyShotMotion(motionPos, motionTarget, active.shot, 1, active.durationSec);
    }
    this.desiredPosition = vecClone(motionPos);
    this.desiredTarget = vecClone(motionTarget);
    this.position = motionPos;
    this.currentLookAt = motionTarget;
    this.fov = active.endFov;

    this.eventBus?.emit('SHOT_COMPLETED', {
      shotId: active.shot.shotId,
      sceneId: active.shot.sceneId,
      interrupted,
    });
    active.resolve({ shotId: active.shot.shotId, sceneId: active.shot.sceneId, interrupted });

    if (!interrupted && active.shot.nextShotId && this.shots.has(active.shot.nextShotId)) {
      void this.playShot(active.shot.nextShotId);
    }
  }

  private applyShotMotion(
    pos: Vector3Tuple,
    target: Vector3Tuple,
    shot: ShotData,
    progress01: number,
    elapsedSec: number,
  ): void {
    const motion: CameraMotionType = shot.movement?.type ?? shot.cameraMotion;
    const amp = shot.movement?.amplitude ?? 1;

    switch (motion) {
      case 'push_in': {
        const k = Math.min(0.32 * amp, 0.45) * progress01;
        pos.x += (target.x - pos.x) * k;
        pos.y += (target.y - pos.y) * k;
        pos.z += (target.z - pos.z) * k;
        break;
      }
      case 'pull_out': {
        const k = 0.28 * amp * progress01;
        pos.x += (pos.x - target.x) * k;
        pos.y += (pos.y - target.y) * k;
        pos.z += (pos.z - target.z) * k;
        break;
      }
      case 'pan_left':
      case 'truck_left':
      case 'pan_right':
      case 'truck_right': {
        const dir = normalizeVec({
          x: target.x - pos.x,
          y: target.y - pos.y,
          z: target.z - pos.z,
        });
        const right = normalizeVec(crossVec(dir, { x: 0, y: 1, z: 0 }));
        const sign = motion === 'pan_left' || motion === 'truck_left' ? -1 : 1;
        const offset = sign * 0.85 * amp * progress01;
        pos.x += right.x * offset;
        pos.y += right.y * offset;
        pos.z += right.z * offset;
        if (motion === 'truck_left' || motion === 'truck_right') {
          target.x += right.x * offset;
          target.y += right.y * offset;
          target.z += right.z * offset;
        }
        break;
      }
      case 'pedestal_up':
      case 'ascend': {
        const dy = 0.75 * amp * progress01;
        pos.y += dy;
        target.y += dy * 0.45;
        break;
      }
      case 'pedestal_down': {
        const dy = -0.65 * amp * progress01;
        pos.y += dy;
        target.y += dy * 0.45;
        break;
      }
      case 'orbit':
      case 'orbit_slow': {
        const sweep = (motion === 'orbit' ? 0.65 : 0.24) * amp * progress01;
        const radius = Math.hypot(pos.x - target.x, pos.z - target.z);
        const baseAngle = Math.atan2(pos.x - target.x, pos.z - target.z);
        pos.x = target.x + Math.sin(baseAngle + sweep) * radius;
        pos.z = target.z + Math.cos(baseAngle + sweep) * radius;
        break;
      }
      case 'smooth_turn': {
        if (shot.focusTarget) {
          target.x += (shot.focusTarget.x - target.x) * progress01;
          target.y += (shot.focusTarget.y - target.y) * progress01;
          target.z += (shot.focusTarget.z - target.z) * progress01;
        } else {
          target.x += Math.sin(progress01 * Math.PI * 0.5) * 1.15 * amp;
        }
        break;
      }
      case 'focus_shift': {
        if (shot.focusTarget) {
          target.x += (shot.focusTarget.x - target.x) * progress01;
          target.y += (shot.focusTarget.y - target.y) * progress01;
          target.z += (shot.focusTarget.z - target.z) * progress01;
        }
        break;
      }
      case 'handheld_subtle': {
        pos.x += Math.sin(elapsedSec * 0.9) * 0.035;
        pos.y += Math.cos(elapsedSec * 1.15) * 0.025;
        break;
      }
      case 'static':
      default:
        break;
    }
  }

  private applyContinuousAmbientMotion(
    pos: Vector3Tuple,
    target: Vector3Tuple,
    shot: ShotData,
    elapsedSec: number,
  ): void {
    const motion = shot.movement?.type ?? shot.cameraMotion;
    if (motion === 'orbit_slow') {
      const angle = Math.sin(elapsedSec * 0.22) * 0.1;
      const radius = Math.hypot(pos.x - target.x, pos.z - target.z);
      const baseAngle = Math.atan2(pos.x - target.x, pos.z - target.z);
      pos.x = target.x + Math.sin(baseAngle + angle) * radius;
      pos.z = target.z + Math.cos(baseAngle + angle) * radius;
    } else if (motion === 'handheld_subtle') {
      pos.x += Math.sin(elapsedSec * 0.9) * 0.035;
      pos.y += Math.cos(elapsedSec * 1.15) * 0.025;
    }
  }

  private computeFirstPersonLookTarget(state: CameraFirstPersonState): Vector3Tuple {
    const yaw = state.yawDeg * DEG_TO_RAD;
    const pitch = state.pitchDeg * DEG_TO_RAD;
    const cosPitch = Math.cos(pitch);
    return {
      x: state.eyePosition.x + Math.sin(yaw) * cosPitch * 4,
      y: state.eyePosition.y + Math.sin(pitch) * 4,
      z: state.eyePosition.z - Math.cos(yaw) * cosPitch * 4,
    };
  }

  private computeYawFromVector(from: Vector3Tuple, to: Vector3Tuple): number {
    return Math.atan2(to.x - from.x, -(to.z - from.z)) * RAD_TO_DEG;
  }

  private computePitchFromVector(from: Vector3Tuple, to: Vector3Tuple): number {
    const dy = to.y - from.y;
    const horiz = Math.max(0.0001, Math.hypot(to.x - from.x, to.z - from.z));
    return Math.atan2(dy, horiz) * RAD_TO_DEG;
  }

  private getDefaultFovForShotType(shotType: ShotType): number {
    switch (shotType) {
      case 'establishing':
        return 56;
      case 'wide':
        return 52;
      case 'medium':
        return 45;
      case 'overShoulder':
        return 42;
      case 'close':
      case 'closeUp':
        return 38;
      case 'closeup':
      case 'extremeCloseUp':
        return 30;
      case 'detail':
        return 34;
      case 'pointOfView':
      case 'pov':
        return 58;
    }
  }
}
