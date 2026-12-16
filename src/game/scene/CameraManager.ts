import * as THREE from 'three';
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

const _basePos = new THREE.Vector3();
const _baseTarget = new THREE.Vector3();
const _motionPos = new THREE.Vector3();
const _motionTarget = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

export interface ShotCompletionResult {
  shotId: string;
  sceneId: string;
  interrupted: boolean;
}

interface ActiveShotTransition {
  shot: ShotData;
  startPosition: THREE.Vector3;
  endPosition: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startFov: number;
  endFov: number;
  durationSec: number;
  elapsedSec: number;
  easing: CameraEasingType;
  resolve: (result: ShotCompletionResult) => void;
  promise: Promise<ShotCompletionResult>;
  fallbackTimer: ReturnType<typeof setTimeout> | null;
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
 * 电影化镜头管理器（第04阶段）：
 * 1. 支持 8 类电影景别与 15 类镜头动作（静止、推进、后退、横移、纵移、环绕、平滑转向、焦点切换等）。
 * 2. 支持起止位置/目标/FOV 缓动过渡、显式瞬切、防重复触发、完成事件/Promise 回调与跳过安全终止。
 * 3. 原生支持第一人称主观相机模式（对应第六章《陆默》第一人称观察视角与 SCENE_TEST_04）。
 * 4. 渲染循环零临时对象分配。
 */
export class CameraManager {
  private eventBus: EventBus | null;
  private camera: THREE.PerspectiveCamera;
  private shots = new Map<string, ShotData>();
  private currentShot: ShotData | null = null;

  private desiredPosition = new THREE.Vector3(0, 2.2, 6.4);
  private desiredTarget = new THREE.Vector3(0, 0.9, 0);
  private currentLookAt = new THREE.Vector3(0, 0.9, 0);
  private desiredFov = 46;
  private elapsedInShot = 0;

  private activeTransition: ActiveShotTransition | null = null;
  private externalLoopActive = false;

  // 第一人称主观相机状态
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
    this.eventBus = eventBus ?? null;
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.1, 260);
    this.camera.position.copy(this.desiredPosition);
    this.camera.lookAt(this.currentLookAt);
  }

  public setEventBus(eventBus: EventBus): void {
    this.eventBus = eventBus;
  }

  public setExternalLoopActive(active: boolean): void {
    this.externalLoopActive = active;
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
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

    this.desiredPosition.set(preset.position.x, preset.position.y, preset.position.z);
    this.desiredTarget.set(preset.target.x, preset.target.y, preset.target.z);
    this.desiredFov = preset.fov;

    if (immediate) {
      this.camera.position.copy(this.desiredPosition);
      this.currentLookAt.copy(this.desiredTarget);
      this.camera.fov = this.desiredFov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.currentLookAt);
    }
  }

  /**
   * 兼容第01–03阶段的同步调用入口，内部委托至 playShot。
   */
  public applyShot(shotId: string, immediate = false): ShotData | null {
    const shot = this.shots.get(shotId);
    if (!shot) return null;
    void this.playShot(shotId, { immediate });
    return shot;
  }

  /**
   * 电影化异步镜头演出：
   * - 同一个进行中的镜头重复请求时返回原 Promise，防止重复触发。
   * - 支持平滑缓动过渡、显式 instantCut 瞬切、完成后派发 SHOT_COMPLETED 与可选链式 nextShotId。
   */
  public playShot(
    shotId: string,
    options?: { immediate?: boolean; instantCut?: boolean },
  ): Promise<ShotCompletionResult> {
    const shot = this.shots.get(shotId);
    if (!shot) {
      return Promise.resolve({ shotId, sceneId: '', interrupted: true });
    }

    // 防止镜头切换期间重复触发同一个正在播放的镜头
    if (this.activeTransition && this.activeTransition.shot.shotId === shotId && !options?.immediate) {
      return this.activeTransition.promise;
    }

    // 中断旧镜头动画并释放旧计时器
    if (this.activeTransition) {
      this.cancelAnimation(false);
    }

    const isPov = shot.shotType === 'pointOfView' || shot.shotType === 'pov';
    const targetTuple = shot.lookAtTarget ?? shot.cameraTarget;
    const endFov = shot.fieldOfView ?? shot.fov ?? this.getDefaultFovForShotType(shot.shotType);
    const instant = Boolean(options?.immediate || options?.instantCut || shot.instantCut || shot.duration <= 0);

    const startPos = shot.startPosition
      ? new THREE.Vector3(shot.startPosition.x, shot.startPosition.y, shot.startPosition.z)
      : this.camera.position.clone();
    const startTarget = shot.startTarget
      ? new THREE.Vector3(shot.startTarget.x, shot.startTarget.y, shot.startTarget.z)
      : this.currentLookAt.clone();
    const endPos = isPov && shot.firstPerson
      ? new THREE.Vector3(
          shot.firstPerson.eyePosition.x,
          shot.firstPerson.eyePosition.y,
          shot.firstPerson.eyePosition.z,
        )
      : new THREE.Vector3(shot.cameraPosition.x, shot.cameraPosition.y, shot.cameraPosition.z);

    let endTarget = new THREE.Vector3(targetTuple.x, targetTuple.y, targetTuple.z);

    if (isPov) {
      const fpConfig: FirstPersonCameraConfig = shot.firstPerson ?? {
        eyePosition: { x: endPos.x, y: endPos.y, z: endPos.z },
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
    this.desiredPosition.copy(endPos);
    this.desiredTarget.copy(endTarget);
    this.desiredFov = endFov;

    this.eventBus?.emit('SHOT_STARTED', { shotId: shot.shotId, sceneId: shot.sceneId });

    if (instant) {
      this.camera.position.copy(endPos);
      this.currentLookAt.copy(endTarget);
      this.camera.fov = endFov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.currentLookAt);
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
      startFov: this.camera.fov,
      endFov,
      durationSec,
      elapsedSec: 0,
      easing,
      resolve: resolver,
      promise,
      fallbackTimer: null,
    };

    // 无 WebGL 渲染循环（如降级 2D 模式或无头测试）时使用安全超时驱动完成，确保剧情等待永不死锁
    if (!this.externalLoopActive) {
      const waitMs = Math.min(Math.round(durationSec * 1000), 650);
      transition.fallbackTimer = globalThis.setTimeout(() => {
        if (this.activeTransition === transition) {
          this.completeActiveTransition(false);
        }
      }, waitMs);
    }

    this.activeTransition = transition;
    return promise;
  }

  /**
   * 玩家跳过演出时安全结束当前镜头动作：立即落位、清空计时器并解析等待 Promise。
   */
  public skipCurrentShot(): void {
    if (!this.activeTransition) return;
    this.completeActiveTransition(true);
  }

  /**
   * 取消正在进行的镜头过渡（场景卸载或切换新镜头时调用）。
   */
  public cancelAnimation(snapToEnd = false): void {
    if (!this.activeTransition) return;
    const active = this.activeTransition;
    this.activeTransition = null;
    if (active.fallbackTimer !== null) {
      globalThis.clearTimeout(active.fallbackTimer);
      active.fallbackTimer = null;
    }
    if (snapToEnd) {
      this.camera.position.copy(active.endPosition);
      this.currentLookAt.copy(active.endTarget);
      this.camera.fov = active.endFov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.currentLookAt);
    }
    this.eventBus?.emit('SHOT_COMPLETED', {
      shotId: active.shot.shotId,
      sceneId: active.shot.sceneId,
      interrupted: true,
    });
    active.resolve({ shotId: active.shot.shotId, sceneId: active.shot.sceneId, interrupted: true });
  }

  /**
   * 显式进入第一人称主观观察模式（第六章《陆默》与 SCENE_TEST_04）。
   */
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
    this.desiredPosition.set(config.eyePosition.x, config.eyePosition.y, config.eyePosition.z);
    this.desiredTarget.copy(lookTarget);
    this.desiredFov = 58;

    if (immediate) {
      this.camera.position.copy(this.desiredPosition);
      this.currentLookAt.copy(this.desiredTarget);
      this.camera.fov = this.desiredFov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.currentLookAt);
    }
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
    this.desiredTarget.copy(lookTarget);
    if (!this.externalLoopActive) {
      this.currentLookAt.copy(lookTarget);
      this.camera.lookAt(this.currentLookAt);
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
    this.desiredPosition.set(position.x, position.y, position.z);
    const lookTarget = this.computeFirstPersonLookTarget(this.firstPersonState);
    this.desiredTarget.copy(lookTarget);
    if (immediate || !this.externalLoopActive) {
      this.camera.position.copy(this.desiredPosition);
      this.currentLookAt.copy(this.desiredTarget);
      this.camera.lookAt(this.currentLookAt);
    }
    return this.getFirstPersonState();
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public update(deltaSeconds: number, reducedMotion: boolean): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    this.elapsedInShot += dt;

    // 1. 若存在进行中的缓动镜头过渡，则精确按时间与缓动曲线插值
    if (this.activeTransition) {
      const tr = this.activeTransition;
      tr.elapsedSec += dt;
      const rawT = Math.min(1, tr.elapsedSec / tr.durationSec);
      const easedT = evaluateEasing(tr.easing, rawT);

      _basePos.lerpVectors(tr.startPosition, tr.endPosition, easedT);
      _baseTarget.lerpVectors(tr.startTarget, tr.endTarget, easedT);

      // 叠加镜头动作（推进/后退/横移/纵移/环绕/转向/焦点切换）
      if (!reducedMotion) {
        this.applyShotMotion(_basePos, _baseTarget, tr.shot, rawT, tr.elapsedSec);
      }

      this.camera.position.copy(_basePos);
      this.currentLookAt.copy(_baseTarget);

      const nextFov = THREE.MathUtils.lerp(tr.startFov, tr.endFov, easedT);
      if (Math.abs(this.camera.fov - nextFov) > 0.02) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.currentLookAt);

      if (rawT >= 1) {
        this.completeActiveTransition(false);
      }
      return;
    }

    // 2. 过渡结束后的常规平滑跟踪与持续微动作（或第一人称视线平滑跟踪）
    _basePos.copy(this.desiredPosition);
    _baseTarget.copy(this.desiredTarget);

    if (!reducedMotion && this.currentShot && !this.firstPersonState.active) {
      this.applyContinuousAmbientMotion(_basePos, _baseTarget, this.currentShot, this.elapsedInShot);
    }

    const damping = reducedMotion ? 16 : this.firstPersonState.active ? 9.5 : 4.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _basePos.x, damping, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _basePos.y, damping, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _basePos.z, damping, dt);

    this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _baseTarget.x, damping, dt);
    this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _baseTarget.y, damping, dt);
    this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _baseTarget.z, damping, dt);

    if (Math.abs(this.camera.fov - this.desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.desiredFov, damping, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.currentLookAt);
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

    // 计算最终动作落点并锁定相机
    _motionPos.copy(active.endPosition);
    _motionTarget.copy(active.endTarget);
    if (!this.firstPersonState.active) {
      this.applyShotMotion(_motionPos, _motionTarget, active.shot, 1, active.durationSec);
    }
    this.desiredPosition.copy(_motionPos);
    this.desiredTarget.copy(_motionTarget);
    this.camera.position.copy(_motionPos);
    this.currentLookAt.copy(_motionTarget);
    this.camera.fov = active.endFov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.currentLookAt);

    this.eventBus?.emit('SHOT_COMPLETED', {
      shotId: active.shot.shotId,
      sceneId: active.shot.sceneId,
      interrupted,
    });
    active.resolve({ shotId: active.shot.shotId, sceneId: active.shot.sceneId, interrupted });

    // 未被打断且配置了链式下一镜头时自动衔接
    if (!interrupted && active.shot.nextShotId && this.shots.has(active.shot.nextShotId)) {
      void this.playShot(active.shot.nextShotId);
    }
  }

  private applyShotMotion(
    pos: THREE.Vector3,
    target: THREE.Vector3,
    shot: ShotData,
    progress01: number,
    elapsedSec: number,
  ): void {
    const motion: CameraMotionType = shot.movement?.type ?? shot.cameraMotion;
    const amp = shot.movement?.amplitude ?? 1;

    switch (motion) {
      case 'push_in': {
        pos.lerp(target, Math.min(0.32 * amp, 0.45) * progress01);
        break;
      }
      case 'pull_out': {
        _dirVec.subVectors(pos, target);
        pos.addScaledVector(_dirVec, 0.28 * amp * progress01);
        break;
      }
      case 'pan_left':
      case 'truck_left': {
        _dirVec.subVectors(target, pos).normalize();
        _rightVec.crossVectors(_dirVec, _upVec).normalize();
        const offset = -0.85 * amp * progress01;
        pos.addScaledVector(_rightVec, offset);
        if (motion === 'truck_left') target.addScaledVector(_rightVec, offset);
        break;
      }
      case 'pan_right':
      case 'truck_right': {
        _dirVec.subVectors(target, pos).normalize();
        _rightVec.crossVectors(_dirVec, _upVec).normalize();
        const offset = 0.85 * amp * progress01;
        pos.addScaledVector(_rightVec, offset);
        if (motion === 'truck_right') target.addScaledVector(_rightVec, offset);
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
          _motionTarget.set(shot.focusTarget.x, shot.focusTarget.y, shot.focusTarget.z);
          target.lerp(_motionTarget, progress01);
        } else {
          target.x += Math.sin(progress01 * Math.PI * 0.5) * 1.15 * amp;
        }
        break;
      }
      case 'focus_shift': {
        if (shot.focusTarget) {
          _motionTarget.set(shot.focusTarget.x, shot.focusTarget.y, shot.focusTarget.z);
          target.lerp(_motionTarget, progress01);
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
    pos: THREE.Vector3,
    target: THREE.Vector3,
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

  private computeFirstPersonLookTarget(state: CameraFirstPersonState): THREE.Vector3 {
    const yaw = THREE.MathUtils.degToRad(state.yawDeg);
    const pitch = THREE.MathUtils.degToRad(state.pitchDeg);
    const cosPitch = Math.cos(pitch);
    const dirX = Math.sin(yaw) * cosPitch;
    const dirY = Math.sin(pitch);
    const dirZ = -Math.cos(yaw) * cosPitch;
    return new THREE.Vector3(
      state.eyePosition.x + dirX * 4,
      state.eyePosition.y + dirY * 4,
      state.eyePosition.z + dirZ * 4,
    );
  }

  private computeYawFromVector(from: THREE.Vector3, to: THREE.Vector3): number {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    return THREE.MathUtils.radToDeg(Math.atan2(dx, -dz));
  }

  private computePitchFromVector(from: THREE.Vector3, to: THREE.Vector3): number {
    const dy = to.y - from.y;
    const horiz = Math.max(0.0001, Math.hypot(to.x - from.x, to.z - from.z));
    return THREE.MathUtils.radToDeg(Math.atan2(dy, horiz));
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
