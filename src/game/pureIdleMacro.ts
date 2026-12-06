import {
  getEffectiveSimulationMultiplier,
  createConstructionAutomationMacroRuntime,
  getConstructionAutomationMacroCenters,
  getConstructionAutomationMacroStatuses,
  getConstructionAutomationMacroGuardHits,
  refreshDysonGenerationSnapshot,
  refreshTimeWarpPowerSnapshotInPlace,
  setPaused,
  settleCompletedResearchBoundaries,
  type ConstructionAutomationMacroRuntime,
} from "./engine";
import { MATRIX_ITEM_IDS } from "./content";
import { finishIdleRun, settleIdleRun } from "./idleSettlement";
import {
  advanceConstructionAutomationMacroWithReceiptInPlace,
  advancePureIdleConstructionDomainInPlace,
  advanceExactSimulationWindow,
  advanceExactSimulationWindowWithConstructionReceipt,
  advancePureIdleRocketMacroLedgerInPlace,
  applyPureIdlePowerTailFuelDebitInPlace,
  applyPureIdleAffineContract,
  applyPureIdleLightweightContractInPlace,
  canReplayBoundedPowerWindow,
  capturePureIdleCombinedConservationCheckpoint,
  creditPureIdleConstructionQuantumReplay,
  createPureIdleAffineCalibration,
  createPureIdleLightweightCalibration,
  createPureIdleLightweightCalibrationAsync,
  issuePureIdleConstructionRuntimePowerCertificate,
  validatePureIdleCombinedSettlementConservation,
  type PureIdleAffineContract,
  type PureIdleAffineCalibration,
  type PureIdleCombinedConservationCheckpoint,
  type PureIdleConstructionPowerCertificate,
  type PureIdlePowerTailCertificate,
  type PureIdleRocketMacroLedger,
} from "./offlineApproximation";
import {
  advanceResearchMacroInPlace,
  captureResearchMacroStatus,
  type ResearchMacroLedger,
  type ResearchMacroStatus,
} from "./researchMacro";
import {
  advancePureIdleReplicationInPlace,
  getPureIdleReplicationReadiness,
  pureIdleReplicationRatePerSecond,
  PURE_IDLE_REPLICATION_ALGORITHM_VERSION,
  type PureIdleReplicationContract,
} from "./pureIdleReplication";
import { isPureIdleReplicationUnlocked } from "./endgame";
import type { GameState, IdleSettlementState, ItemId } from "./types";

export const PURE_IDLE_MACRO_ALGORITHM_VERSION = "pure-idle-macro-v13-storage-dispatch";
export const PURE_IDLE_MACRO_BUCKET_WALL_SECONDS = 30;
export const PURE_IDLE_MACRO_VALIDATION_WALL_SECONDS = 10 * 60;
export const PURE_IDLE_MACRO_CALIBRATION_SECONDS = 30;
/**
 * Complex saves use the same 30 simulated seconds as the historical macro
 * path, but retain only a lightweight material sample instead of four generic
 * full-state affine snapshots.
 */
export const PURE_IDLE_MACRO_CONSERVATIVE_PREFIX_SECONDS = 30;
// The default must cover the three-window lightweight calibration. Device
// classification can raise it further for constrained/low-memory hardware.
export const PURE_IDLE_MACRO_OPERATION_DEADLINE_MS = 90_000;
export const PURE_IDLE_MACRO_LIGHTWEIGHT_ENTITY_THRESHOLD = 3_000;
export const PURE_IDLE_MACRO_LIGHTWEIGHT_BELT_THRESHOLD = 6_000;
const PURE_IDLE_POWER_BOUNDARY_RECALIBRATION_LIMIT = 4;
const MAX_STORAGE_REPLAY_SIMULATION_SECONDS =
  PURE_IDLE_POWER_BOUNDARY_RECALIBRATION_LIMIT * PURE_IDLE_MACRO_CALIBRATION_SECONDS;

export type PureIdleMacroMode = "stable" | "extreme" | "replication";
export type PureIdleMacroPhase =
  | "preparing-power"
  | "calibrating"
  | "running"
  | "conservative"
  | "research-boundary"
  | "validating"
  | "finalizing"
  | "recovering"
  | "failed";

export interface PureIdleTerminalSnapshot {
  dysonGenerationKw: number;
  whiteMatrixProduced: number;
  rocketsLaunched: number;
  sailsAbsorbed: number;
  structurePoints: number;
  shellSails: number;
  sailsInOrbit: number;
  activityDelivered: Record<string, number>;
}

export interface PureIdleRateSnapshot {
  dysonGenerationKw: number;
  whiteMatrixProduced: number;
  rocketsLaunched: number;
  sailsAbsorbed: number;
  structurePoints: number;
  shellSails: number;
  sailsInOrbit: number;
  activityDelivered: Record<string, number>;
}

export interface PureIdleLineStatus {
  id: string;
  label: string;
  itemId?: ItemId;
  calibrationRatePerMinute: number;
  sustainableRatePerMinute: number;
  efficiency: number | null;
  reason: string;
}

export interface PureIdleMacroSummary {
  construction?: PureIdleConstructionSummary;
  phase: PureIdleMacroPhase;
  mode: PureIdleMacroMode;
  algorithmVersion: string;
  settledWallSeconds: number;
  settledSimulationSeconds: number;
  requestedMultiplier: number;
  powerLimitedMultiplier: number;
  actualMultiplier: number;
  calibrationWindowsCompleted: number;
  contractVersion: number;
  validationCount: number;
  validationFailures: number;
  lastValidationDurationMs: number;
  lastValidationDeviation: number;
  lastValidationReason?: string;
  nextValidationAtWallSeconds: number | null;
  boundaryCorrections: number;
  baseline: PureIdleTerminalSnapshot;
  current: PureIdleTerminalSnapshot;
  ratePerSimulationSecond: PureIdleRateSnapshot;
  whiteMatrixPerSettledMinute?: number;
  terminalLines: PureIdleLineStatus[];
  minimumEfficiency: number | null;
  limitingReason: string;
  research: ResearchMacroStatus;
  baselineResearch: ResearchMacroStatus;
  degradedReason?: string;
  computationDurationMs: number;
  conservativeOnly: boolean;
}

export interface PureIdleConstructionSummary {
  state: "disabled" | "missing-center" | "complete" | "working" | "progress" | "materials" | "power" | "quantum" | "compute";
  centerCount: number;
  completedLastBucket: number;
  totalCrafted: number;
  waitingMaterials: number;
  waitingPower: number;
  waitingQuantum: number;
  computeLimited: boolean;
}

export interface PureIdleMacroSession {
  constructionSummary?: PureIdleConstructionSummary;
  constructionRuntime?: ConstructionAutomationMacroRuntime;
  mode: PureIdleMacroMode;
  phase: PureIdleMacroPhase;
  candidate: GameState;
  contract: PureIdleAffineContract;
  researchLedger: ResearchMacroLedger;
  researchRemainder: bigint;
  researchInflowRemainders: ResearchMacroApplicationRemainders;
  rocketLedger?: PureIdleRocketMacroLedger;
  /** Per-system fractional launch carries keep bucket segmentation deterministic. */
  rocketLaunchRemaindersBySystem: Record<string, number>;
  /** Compact source checkpoint for the final combined material gate. */
  conservationCheckpoint?: PureIdleCombinedConservationCheckpoint;
  /** Player-authorized positive-output snapshot; present only in replication mode. */
  replicationContract?: PureIdleReplicationContract;
  /** Integer fractional carries make segmented replication deterministic. */
  replicationRemainders: Record<string, bigint>;
  /** Runtime-only direct white-matrix research upload for overlay reporting. */
  replicationWhiteMatrixUploaded?: bigint;
  baseline: PureIdleTerminalSnapshot;
  baselineResearch: ResearchMacroStatus;
  calibrationRate: PureIdleRateSnapshot;
  /** Latest measured rate used for interpolation and efficiency display. */
  currentRate: PureIdleRateSnapshot;
  lastWhiteMatrixSettlement?: { perWallSecond: number; perSimulationSecond: number };
  settledWallSeconds: number;
  settledSimulationSeconds: number;
  contractVersion: number;
  validationCount: number;
  validationFailures: number;
  lastValidationDurationMs: number;
  lastValidationDeviation: number;
  lastValidationReason?: string;
  nextValidationAtWallSeconds: number | null;
  boundaryCorrections: number;
  calibrationWindowsCompleted: number;
  actualMultiplier: number;
  degradedReason?: string;
  computationDurationMs: number;
  conservativeOnly: boolean;
  /** Fractional carry for repeated affine integer counter buckets. */
  conservativeIntegerRemainders: Record<string, number>;
  /** Exact carry for repeated affine decimal inventory buckets. */
  conservativeDecimalRemainders: Record<string, bigint>;
  /** Remaining productive tail before the sampled input/output boundary. */
  conservativeRemainingSimulationSeconds: number | null;
  /** Exact-proven finite fuel bank or closed replenishment proof for all macro domains. */
  powerTail: PureIdlePowerTailCertificate;
  /** Renewable headroom authority bound to the current ordinary contract. */
  constructionPowerCertificate?: PureIdleConstructionPowerCertificate;
  /** Remaining finite power horizon; null means closed/renewable supply. */
  powerRemainingSimulationSeconds: number | null;
  /** Bounded exact re-probes after a local exhaustible power source leaves dispatch. */
  powerBoundaryRecalibrations: number;
  storageReplaySimulationSeconds?: number;
  /** Per-item productive horizons for the lightweight sampled contract. */
  conservativeRemainingSimulationSecondsByItem: Record<string, number>;
  /**
   * Construction is intentionally isolated from the ordinary calibration
   * contract. This counter preserves its requested duration for boundary
   * accounting, but the current P0 policy freezes every unmetered domain-only
   * construction tail; receipt-aware exact windows still advance normally.
   */
  pendingConstructionSimulationSeconds: number;
  /**
   * Exact one-shot prefix produced by calibration. It is consumed when the
   * wall clock crosses the calibration boundary and then released.
   */
  calibrationCheckpoint?: {
    baseWallSeconds: number;
    baseSimulationSeconds: number;
    wallSeconds: number;
    simulationSeconds: number;
    candidate: GameState;
  };
}

export interface PureIdleMacroOperationOptions {
  onCalibrationProgress?: (completedSeconds: number, totalSeconds: number) => void;
  deadlineAtMs?: number;
  shouldCancel?: () => boolean;
  forceConservativeReason?: string;
  /** Worker-only: the supplied state is already an isolated structured clone. */
  consumeCalibrationState?: boolean;
}

/**
 * Small recovery-record fields required to turn a macro candidate into the
 * exact state that should be persisted when a normal stop completes. These
 * fields travel to the Worker; the UI must not apply them after the envelope
 * has already been serialized.
 */
export interface PureIdleMacroFinalStateOptions {
  startedPaused: boolean;
  baselineIdleSettlement: IdleSettlementState;
  baselineTotalProduced: Partial<Record<ItemId, number>>;
}

export function applyPureIdleMacroFinalState(
  candidate: GameState,
  targetWallSeconds: number,
  options: PureIdleMacroFinalStateOptions,
): GameState {
  const idleSettlement = finishIdleRun(settleIdleRun(
    options.baselineIdleSettlement,
    targetWallSeconds,
    options.baselineTotalProduced,
    candidate.totalProduced,
  ));
  const researchSettled = settleCompletedResearchBoundaries(candidate);
  return setPaused({ ...researchSettled, idleSettlement }, options.startedPaused);
}

export class PureIdleMacroDeadlineError extends Error {
  constructor() {
    super("纯挂机计算达到现实时间上限");
    this.name = "PureIdleMacroDeadlineError";
  }
}

function macroNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function throwIfMacroInterrupted(options: PureIdleMacroOperationOptions): void {
  if (options.shouldCancel?.()) throw new DOMException("纯挂机计算已取消", "AbortError");
  if (options.deadlineAtMs !== undefined && macroNow() >= options.deadlineAtMs) {
    throw new PureIdleMacroDeadlineError();
  }
}

type ResearchMacroApplicationRemainders = Parameters<typeof advanceResearchMacroInPlace>[4];

function finite(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function nonNegative(value: unknown): number {
  return Math.max(0, finite(value));
}

export function capturePureIdleTerminalSnapshot(state: GameState): PureIdleTerminalSnapshot {
  const activityDelivered: Record<string, number> = {};
  for (const [itemId, amount] of Object.entries(state.endgame.constructionActivity.personalDelivered)) {
    activityDelivered[itemId] = Math.max(0, Math.floor(finite(amount)));
  }
  return {
    dysonGenerationKw: nonNegative(state.dysonSphere.generationKw) + nonNegative(state.dysonSwarm.generationKw),
    whiteMatrixProduced: Math.max(0, Math.floor(finite(state.totalProduced.universe_matrix))),
    rocketsLaunched: Math.max(0, Math.floor(finite(state.dysonSphere.totalRocketsLaunched))),
    sailsAbsorbed: Math.max(0, Math.floor(finite(state.dysonSphere.totalSailsAbsorbed))),
    structurePoints: Math.max(0, Math.floor(finite(state.dysonSphere.structurePoints))),
    shellSails: Math.max(0, Math.floor(finite(state.dysonSphere.shellSails))),
    sailsInOrbit: Math.max(0, Math.floor(finite(state.dysonSwarm.sailsInOrbit))),
    activityDelivered,
  };
}

function replicationTerminalSnapshot(session: PureIdleMacroSession): PureIdleTerminalSnapshot {
  const snapshot = capturePureIdleTerminalSnapshot(session.candidate);
  if (session.mode !== "replication") return snapshot;
  const uploaded = Number(session.replicationWhiteMatrixUploaded ?? 0n);
  snapshot.whiteMatrixProduced = !Number.isFinite(uploaded) ||
    session.baseline.whiteMatrixProduced + uploaded >= Number.MAX_VALUE
    ? Number.MAX_VALUE
    : Math.max(session.baseline.whiteMatrixProduced, Math.floor(session.baseline.whiteMatrixProduced + uploaded));
  return snapshot;
}

function replicationRate(value: bigint, simulationSeconds: number): number {
  if (simulationSeconds <= 1e-9 || value <= 0n) return 0;
  const bounded = value > BigInt(Number.MAX_SAFE_INTEGER) ? BigInt(Number.MAX_SAFE_INTEGER) : value;
  return Number(bounded) / simulationSeconds;
}

function rateBetween(
  start: PureIdleTerminalSnapshot,
  end: PureIdleTerminalSnapshot,
  seconds: number,
): PureIdleRateSnapshot {
  const divisor = Math.max(1e-9, seconds);
  const activityDelivered: Record<string, number> = {};
  const activityIds = new Set([...Object.keys(start.activityDelivered), ...Object.keys(end.activityDelivered)]);
  for (const itemId of activityIds) {
    activityDelivered[itemId] = (finite(end.activityDelivered[itemId]) - finite(start.activityDelivered[itemId])) / divisor;
  }
  return {
    dysonGenerationKw: (end.dysonGenerationKw - start.dysonGenerationKw) / divisor,
    whiteMatrixProduced: (end.whiteMatrixProduced - start.whiteMatrixProduced) / divisor,
    rocketsLaunched: (end.rocketsLaunched - start.rocketsLaunched) / divisor,
    sailsAbsorbed: (end.sailsAbsorbed - start.sailsAbsorbed) / divisor,
    structurePoints: (end.structurePoints - start.structurePoints) / divisor,
    shellSails: (end.shellSails - start.shellSails) / divisor,
    sailsInOrbit: (end.sailsInOrbit - start.sailsInOrbit) / divisor,
    activityDelivered,
  };
}

function cloneRate(rate: PureIdleRateSnapshot): PureIdleRateSnapshot {
  return { ...rate, activityDelivered: { ...rate.activityDelivered } };
}

function relativeDifference(left: number, right: number): number {
  const scale = Math.max(1, Math.abs(left), Math.abs(right));
  return Math.abs(left - right) / scale;
}

function maximumRateDeviation(left: PureIdleRateSnapshot, right: PureIdleRateSnapshot): number {
  let maximum = Math.max(
    relativeDifference(left.dysonGenerationKw, right.dysonGenerationKw),
    relativeDifference(left.whiteMatrixProduced, right.whiteMatrixProduced),
    relativeDifference(left.rocketsLaunched, right.rocketsLaunched),
    relativeDifference(left.sailsAbsorbed, right.sailsAbsorbed),
    relativeDifference(left.structurePoints, right.structurePoints),
    relativeDifference(left.shellSails, right.shellSails),
    relativeDifference(left.sailsInOrbit, right.sailsInOrbit),
  );
  const ids = new Set([...Object.keys(left.activityDelivered), ...Object.keys(right.activityDelivered)]);
  for (const id of ids) maximum = Math.max(maximum, relativeDifference(finite(left.activityDelivered[id]), finite(right.activityDelivered[id])));
  return maximum;
}

function line(
  id: string,
  label: string,
  rate: number,
  currentRate: number,
  boundaryCorrections: number,
  itemId?: ItemId,
  supported = true,
  unsupportedReason = "该终局事件尚未纳入可证明宏观账本",
): PureIdleLineStatus {
  const calibrationRatePerMinute = Math.max(0, rate * 60);
  const sustainableRatePerMinute = Math.max(0, currentRate * 60);
  const efficiency = !supported || calibrationRatePerMinute <= 1e-9
    ? null
    : Math.max(0, Math.min(1, sustainableRatePerMinute / calibrationRatePerMinute));
  return {
    id,
    label,
    ...(itemId ? { itemId } : {}),
    calibrationRatePerMinute,
    sustainableRatePerMinute,
    efficiency,
    reason: !supported
      ? unsupportedReason
      : efficiency === null
        ? "启动校准期间未运行"
      : boundaryCorrections > 0
        ? "库存或容量边界已执行安全修正"
        : efficiency >= 0.9
          ? "供给稳定"
          : "影子校准检测到产线速率下降",
  };
}

function terminalLines(session: PureIdleMacroSession): PureIdleLineStatus[] {
  const currentRate = session.currentRate;
  if (session.mode === "replication") {
    return [
      line("white-matrix", "白矩阵科研上传", session.calibrationRate.whiteMatrixProduced, currentRate.whiteMatrixProduced,
        0, "universe_matrix", session.calibrationRate.whiteMatrixProduced > 1e-9,
        "统计窗口没有白矩阵科研上传"),
      line("dyson-rockets", "小型运载火箭", session.calibrationRate.rocketsLaunched, currentRate.rocketsLaunched,
        0, "small_carrier_rocket", session.calibrationRate.rocketsLaunched > 1e-9,
        "统计窗口没有火箭发射"),
      line("solar-sails", "太阳帆吸收", session.calibrationRate.sailsAbsorbed, currentRate.sailsAbsorbed,
        0, "solar_sail", session.calibrationRate.sailsAbsorbed > 1e-9,
        "统计窗口没有太阳帆吸收"),
      line("dyson-structure", "戴森结构点", session.calibrationRate.structurePoints, currentRate.structurePoints,
        0, undefined, session.calibrationRate.structurePoints > 1e-9,
        "统计窗口没有戴森结构增长"),
    ].map((entry) => ({
      ...entry,
      reason: entry.efficiency === null
        ? entry.reason
        : entry.efficiency <= 1e-9
          ? entry.id === "white-matrix"
            ? "当前没有可接收白矩阵的科研目标，本段未结算且未入库"
            : entry.id === "solar-sails"
              ? "当前没有可接收太阳帆的戴森壳，本段未结算且未入库"
              : "当前没有可接收火箭的戴森计划，本段未结算且未入库"
        : "按已锁定统计产率直接结算到终端，不生成库存物品",
    }));
  }
  const whiteMatrixRate = session.lastWhiteMatrixSettlement?.perSimulationSecond ?? currentRate.whiteMatrixProduced;
  const extrapolatesWhiteMatrix = session.contract.deltas.some((delta) =>
    delta.path[0] === "totalProduced" && delta.path[1] === "universe_matrix") ||
    whiteMatrixRate > 1e-9;
  return [
    line("white-matrix", "白矩阵", session.calibrationRate.whiteMatrixProduced, whiteMatrixRate,
      session.boundaryCorrections, "universe_matrix", extrapolatesWhiteMatrix,
      "白矩阵没有形成可持续供需证书"),
    line("dyson-rockets", "小型运载火箭", session.calibrationRate.rocketsLaunched, currentRate.rocketsLaunched,
      session.boundaryCorrections, "small_carrier_rocket", Boolean(session.rocketLedger),
      "火箭制造与多星系发射没有形成闭合事件账本"),
    line("solar-sails", "太阳帆吸收", session.calibrationRate.sailsAbsorbed, currentRate.sailsAbsorbed,
      session.boundaryCorrections, "solar_sail", false, "太阳帆吸收暂未纳入可证明宏观账本，不计入最低效率"),
    line("dyson-structure", "戴森结构点", session.calibrationRate.structurePoints, currentRate.structurePoints,
      session.boundaryCorrections, undefined, Boolean(session.rocketLedger),
      "戴森结构没有形成闭合火箭事件账本"),
  ];
}

function pureIdleContractProductionRate(contract: PureIdleAffineContract, itemId: ItemId): number {
  const delta = contract.deltas.find((entry) =>
    entry.path[0] === "totalProduced" && entry.path[1] === itemId && entry.kind === "number");
  return delta && contract.calibrationSeconds > 0
    ? Math.max(0, Number(delta.delta) / contract.calibrationSeconds)
    : 0;
}

const PURE_IDLE_RELAXED_TERMINAL_ITEM_IDS = new Set<string>([
  ...MATRIX_ITEM_IDS,
  "small_carrier_rocket",
]);

function pureIdleContractItemId(path: readonly (string | number)[]): string | null {
  if (path[0] === "totalProduced" && typeof path[1] === "string") return path[1];
  if (path[0] === "entities" && (path[2] === "inputs" || path[2] === "outputs") &&
    typeof path[3] === "string") return path[3];
  if (path[0] === "tray" && typeof path[1] === "string") return path[1];
  if (path[0] === "planetTrays" && typeof path[2] === "string") return path[2];
  if (path[0] === "quantumLogisticsNetwork" && path[1] === "inventory" &&
    typeof path[2] === "string") return path[2];
  return null;
}

/**
 * Pure idle is an explicit terminal-output mode. Once the three exact windows
 * have proven a closed positive flow for matrix research or rockets, an
 * unrelated ordinary-material/cache boundary must not zero that terminal
 * domain. Startup still requires the requested multiplier to be powered and
 * the three exact windows to issue closed terminal/construction certificates;
 * a later finite-fuel/storage horizon estimate no longer globally zeros those
 * independently certified domains. Ordinary materials remain bounded by the
 * existing global and per-item horizons. This plan only changes cumulative
 * terminal credit; inventories are still never replenished by the compact
 * contract.
 */
export function createConservativePureIdleCreditSecondsByItem(
  contract: PureIdleAffineContract,
  remainingSimulationSecondsByItem: Readonly<Record<string, number>>,
  requestedSimulationSeconds: number,
  globallyCreditedSimulationSeconds: number,
): Record<string, number> {
  const requested = Math.max(0, requestedSimulationSeconds);
  const globallyCredited = Math.max(0, Math.min(requested, globallyCreditedSimulationSeconds));
  const itemIds = new Set<string>(Object.keys(remainingSimulationSecondsByItem));
  for (const delta of contract.deltas) {
    const itemId = pureIdleContractItemId(delta.path);
    if (itemId) itemIds.add(itemId);
  }
  return Object.fromEntries([...itemIds].sort().map((itemId) => {
    const remaining = remainingSimulationSecondsByItem[itemId];
    const bounded = remaining === undefined
      ? globallyCredited
      : Math.min(globallyCredited, Math.max(0, remaining));
    const steadyFactor = contract.steadyStateFactorsByItem?.[itemId] ?? 0;
    const terminalCertified = PURE_IDLE_RELAXED_TERMINAL_ITEM_IDS.has(itemId) &&
      steadyFactor > 1e-9 && pureIdleContractProductionRate(contract, itemId as ItemId) > 1e-9;
    return [itemId, terminalCertified ? requested : bounded];
  }));
}

function hasFullConservativeItemCredit(
  creditedSecondsByItem: Readonly<Record<string, number>> | undefined,
  itemId: string,
  requestedSimulationSeconds: number,
): boolean {
  return (creditedSecondsByItem?.[itemId] ?? 0) + 1e-9 >= requestedSimulationSeconds;
}

export function summarizePureIdleMacroSession(session: PureIdleMacroSession): PureIdleMacroSummary {
  if (!session.constructionSummary) updateConstructionSummary(session, 0);
  const lines = terminalLines(session);
  const running = lines.filter((entry): entry is PureIdleLineStatus & { efficiency: number } => entry.efficiency !== null);
  const minimum = running.length > 0 ? Math.min(...running.map((entry) => entry.efficiency)) : null;
  const limiting = session.mode === "replication"
    ? minimum !== null && minimum <= 1e-9
      ? lines.find((entry) => entry.efficiency === minimum)?.reason ?? "当前没有可接收的科研或戴森终端目标"
      : `按最近 ${Math.floor(session.replicationContract?.windowSeconds ?? 0)} 个模拟秒直结白矩阵科研、火箭和壳面帆；不消耗原料，也不生成任何库存物品`
    : minimum === null
    ? "终局产线尚未在校准窗口运行"
    : lines.find((entry) => entry.efficiency === minimum)?.reason ?? "供给稳定";
  return {
    ...(session.constructionSummary ? { construction: session.constructionSummary } : {}),
    phase: session.phase,
    mode: session.mode,
    algorithmVersion: session.mode === "replication"
      ? PURE_IDLE_REPLICATION_ALGORITHM_VERSION
      : PURE_IDLE_MACRO_ALGORITHM_VERSION,
    settledWallSeconds: session.settledWallSeconds,
    settledSimulationSeconds: session.settledSimulationSeconds,
    requestedMultiplier: session.candidate.timeWarp.requestedMultiplier,
    powerLimitedMultiplier: session.actualMultiplier,
    actualMultiplier: session.actualMultiplier,
    calibrationWindowsCompleted: session.calibrationWindowsCompleted,
    contractVersion: session.contractVersion,
    validationCount: session.validationCount,
    validationFailures: session.validationFailures,
    lastValidationDurationMs: session.lastValidationDurationMs,
    lastValidationDeviation: session.lastValidationDeviation,
    ...(session.lastValidationReason ? { lastValidationReason: session.lastValidationReason } : {}),
    nextValidationAtWallSeconds: session.nextValidationAtWallSeconds,
    boundaryCorrections: session.boundaryCorrections,
    baseline: session.baseline,
    current: replicationTerminalSnapshot(session),
    ratePerSimulationSecond: session.currentRate,
    ...(session.lastWhiteMatrixSettlement ? { whiteMatrixPerSettledMinute: session.lastWhiteMatrixSettlement.perWallSecond * 60 } : {}),
    terminalLines: lines,
    minimumEfficiency: minimum,
    limitingReason: limiting,
    research: captureResearchMacroStatus(session.candidate),
    baselineResearch: session.baselineResearch,
    ...(session.degradedReason ? { degradedReason: session.degradedReason } : {}),
    computationDurationMs: session.computationDurationMs,
    conservativeOnly: session.conservativeOnly,
  };
}

function updateConstructionSummary(session: PureIdleMacroSession, completedLastBucket: number): void {
  const state = session.candidate;
  const runtime = session.constructionRuntime ??= createConstructionAutomationMacroRuntime();
  const hasWork = Object.keys(state.constructionAutomation.jobs).length > 0 ||
    Object.entries(state.constructionAutomation.targetStock).some(([id, target]) =>
      (target ?? 0) > ((state.construction as Record<string, number>)[id] ??
        (state.portableFleet as Record<string, number>)[id] ?? 0));
  const computeLimited = state.constructionAutomation.enabled && hasWork &&
    getConstructionAutomationMacroGuardHits(state, runtime) > 0;
  if (state.constructionAutomation.enabled && hasWork && (computeLimited || completedLastBucket > 0)) {
    // The scheduler has already established this result. A status refresh
    // must not rebuild a recursive plan just to describe the completed bucket.
    session.constructionSummary = { state: computeLimited ? "compute" : "progress",
      centerCount: getConstructionAutomationMacroCenters(state, runtime).length,
      completedLastBucket, totalCrafted: state.constructionAutomation.totalCrafted,
      waitingMaterials: 0, waitingPower: 0, waitingQuantum: 0, computeLimited };
    return;
  }
  const statuses = state.constructionAutomation.enabled && hasWork ? getConstructionAutomationMacroStatuses(state, runtime) : [];
  let waitingMaterials = 0;
  let waitingPower = 0;
  let waitingQuantum = 0;
  let complete = 0;
  for (const { status } of statuses) {
    if (status.blockerReason === "raw-shortage") {
      if (state.constructionAutomation.quantumSourceEnabled && status.missingItemId &&
        Number(state.quantumLogisticsNetwork.inventory[status.missingItemId] ?? 0) > 0) waitingQuantum += 1;
      else waitingMaterials += 1;
    } else if (!session.constructionPowerCertificate || status.blockerReason === "no-power") waitingPower += 1;
    else if (status.stage === "目标库存已满足") complete += 1;
  }
  const phase: PureIdleConstructionSummary["state"] = !state.constructionAutomation.enabled ? "disabled"
    : hasWork && statuses.length === 0 ? "missing-center"
    : statuses.length === 0 || complete === statuses.length ? "complete"
    : computeLimited ? "compute"
    : waitingPower === statuses.length ? "power"
    : waitingQuantum > 0 && waitingPower + waitingMaterials + waitingQuantum === statuses.length ? "quantum"
    : waitingMaterials > 0 && waitingPower + waitingMaterials + waitingQuantum === statuses.length ? "materials" : "working";
  session.constructionSummary = { state: phase, centerCount: statuses.length, completedLastBucket,
    totalCrafted: state.constructionAutomation.totalCrafted, waitingMaterials, waitingPower, waitingQuantum, computeLimited };
}

function calibrate(state: GameState): {
  contract: PureIdleAffineContract;
  researchLedger: ResearchMacroLedger;
  rate: PureIdleRateSnapshot;
  calibratedState: GameState;
  calibrationWallSeconds: number;
  rocketLedger?: PureIdleRocketMacroLedger;
  powerTailCertified: boolean;
  powerTailRejectionReason?: string;
  powerTail: PureIdlePowerTailCertificate;
  constructionPowerCertificate: PureIdleConstructionPowerCertificate;
} {
  const multiplier = Math.max(1, getEffectiveSimulationMultiplier(state));
  const result = createPureIdleAffineCalibration(state, PURE_IDLE_MACRO_CALIBRATION_SECONDS / multiplier);
  if (!result) throw new Error("30 秒校准没有形成可用的守恒合同");
  refreshDysonGenerationSnapshot(result.calibratedState);
  return {
    contract: result.contract,
    researchLedger: result.researchLedger,
    rate: rateBetween(
      capturePureIdleTerminalSnapshot(state),
      capturePureIdleTerminalSnapshot(result.calibratedState),
      PURE_IDLE_MACRO_CALIBRATION_SECONDS,
    ),
    calibratedState: result.calibratedState,
    calibrationWallSeconds: result.calibrationWallSeconds,
    powerTailCertified: result.powerTailCertified,
    powerTail: result.powerTail,
    constructionPowerCertificate: result.constructionPowerCertificate,
    ...(result.powerTailRejectionReason
      ? { powerTailRejectionReason: result.powerTailRejectionReason }
      : {}),
    ...(result.rocketLedger ? { rocketLedger: result.rocketLedger } : {}),
  };
}

function recalibrateAfterPowerBoundary(
  session: PureIdleMacroSession,
  targetWallSeconds: number,
): "productive" | "frozen" | null {
  if (session.powerBoundaryRecalibrations >= PURE_IDLE_POWER_BOUNDARY_RECALIBRATION_LIMIT) return null;
  // The supply/request rules are evaluated at session start and the resulting
  // actual multiplier is locked with the production snapshot. Re-evaluating it
  // after copied Dyson growth would make identical wall time depend on how the
  // caller happened to split advance requests.
  const multiplier = session.actualMultiplier;
  const calibrationWallSeconds = PURE_IDLE_MACRO_CALIBRATION_SECONDS / multiplier;
  if (session.settledWallSeconds + calibrationWallSeconds > targetWallSeconds + 1e-9) return null;
  const terminalBefore = capturePureIdleTerminalSnapshot(session.candidate);

  if (session.conservativeOnly) {
    const recalibrated = createPureIdleLightweightCalibration(
      session.candidate,
      calibrationWallSeconds,
      { isolateConstructionAutomation: true },
    );
    if (!recalibrated) throw new Error("供电边界后的 30 秒轻量校准没有形成可用样本");
    session.candidate = recalibrated.calibratedState;
    session.contract = recalibrated.contract;
    session.constructionPowerCertificate = recalibrated.constructionPowerCertificate;
    session.researchLedger = recalibrated.researchLedger;
    if (recalibrated.rocketLedger) session.rocketLedger = recalibrated.rocketLedger;
    else delete session.rocketLedger;
    session.powerTail = recalibrated.powerTail;
    session.powerRemainingSimulationSeconds = recalibrated.powerTailCertified
      ? recalibrated.powerTail.maximumSimulationSeconds
      : 0;
    const productiveTail = recalibrated.powerTailCertified &&
      recalibrated.contract.deltas.length > 0 && recalibrated.contract.maximumSimulationSeconds !== 0;
    session.conservativeRemainingSimulationSeconds = productiveTail
      ? recalibrated.contract.maximumSimulationSeconds ?? null
      : 0;
    session.conservativeRemainingSimulationSecondsByItem = productiveTail
      ? { ...(recalibrated.contract.maximumSimulationSecondsByItem ?? {}) }
      : {};
  } else {
    const recalibrated = calibrate(session.candidate);
    session.candidate = recalibrated.calibratedState;
    session.contract = recalibrated.contract;
    session.constructionPowerCertificate = recalibrated.constructionPowerCertificate;
    session.researchLedger = recalibrated.researchLedger;
    if (recalibrated.rocketLedger) session.rocketLedger = recalibrated.rocketLedger;
    else delete session.rocketLedger;
    session.powerTail = recalibrated.powerTail;
    session.powerRemainingSimulationSeconds = recalibrated.powerTailCertified
      ? recalibrated.powerTail.maximumSimulationSeconds
      : 0;
  }

  session.researchRemainder = 0n;
  session.researchInflowRemainders = {};
  session.rocketLaunchRemaindersBySystem = {};
  session.conservativeIntegerRemainders = {};
  session.conservativeDecimalRemainders = {};
  session.currentRate = rateBetween(
    terminalBefore,
    capturePureIdleTerminalSnapshot(session.candidate),
    PURE_IDLE_MACRO_CALIBRATION_SECONDS,
  );
  session.settledWallSeconds += calibrationWallSeconds;
  session.settledSimulationSeconds += PURE_IDLE_MACRO_CALIBRATION_SECONDS;
  if (session.powerRemainingSimulationSeconds !== 0) {
    // Both recalibration variants consumed a real thirty-second candidate with
    // construction isolated. Carry that exact interval into the next
    // receipt-aware construction bucket instead of silently losing it.
    session.pendingConstructionSimulationSeconds += PURE_IDLE_MACRO_CALIBRATION_SECONDS;
    creditPureIdleConstructionQuantumReplay(
      session.conservationCheckpoint!,
      PURE_IDLE_MACRO_CALIBRATION_SECONDS,
    );
  }
  session.contractVersion += 1;
  session.calibrationWindowsCompleted += 3;
  session.powerBoundaryRecalibrations += 1;
  session.calibrationCheckpoint = undefined;
  refreshDysonGenerationSnapshot(session.candidate);
  refreshTimeWarpPowerSnapshotInPlace(session.candidate);
  session.actualMultiplier = Math.max(1, getEffectiveSimulationMultiplier(session.candidate));
  const conservationFailure = validatePureIdleCombinedSettlementConservation(
    session.conservationCheckpoint!,
    session.candidate,
  );
  if (conservationFailure) throw new Error(`供电边界重校准最终物资守恒失败：${conservationFailure}`);
  const productive = session.powerRemainingSimulationSeconds !== 0 &&
    (session.contract.deltas.length > 0 || Boolean(session.rocketLedger));
  session.lastValidationReason = productive
    ? `局部燃料或储能在第 ${session.powerBoundaryRecalibrations} 个边界耗尽；已用新的 30 秒精确样本重建剩余电网合同`
    : "局部燃料或储能耗尽后的精确样本没有形成可持续尾段；剩余时间只推进时钟";
  return productive ? "productive" : "frozen";
}

/** Consumes an isolated Worker-owned state. The main-thread source is never mutated. */
export function createConservativePureIdleMacroSession(
  state: GameState,
  mode: PureIdleMacroMode,
  reason: string,
  options: Pick<PureIdleMacroOperationOptions, "consumeCalibrationState"> = {},
): PureIdleMacroSession {
  const initialization = conservativeSessionInitialization(state, mode, reason, options);
  initialization.next();
  let calibrated: PureIdleAffineCalibration | null;
  try {
    calibrated = createPureIdleLightweightCalibration(state,
      PURE_IDLE_MACRO_CONSERVATIVE_PREFIX_SECONDS / Math.max(1, getEffectiveSimulationMultiplier(state)),
      { isolateConstructionAutomation: true, consumeState: options.consumeCalibrationState === true });
  } catch (error) {
    return initialization.throw(error).value as PureIdleMacroSession;
  }
  return initialization.next(calibrated).value as PureIdleMacroSession;
}

function* conservativeSessionInitialization(
  state: GameState,
  mode: PureIdleMacroMode,
  reason: string,
  options: Pick<PureIdleMacroOperationOptions, "consumeCalibrationState">,
): Generator<void, PureIdleMacroSession, PureIdleAffineCalibration | null> {
  if (!state.timeWarp.enabled || state.paused) throw new Error("纯挂机保守会话要求已启用且未暂停的时间扭曲状态");
  if (state.speedrun?.enabled) throw new Error("速通工厂必须继续使用独立的精确时间规则");
  refreshTimeWarpPowerSnapshotInPlace(state);
  const conservationCheckpoint = capturePureIdleCombinedConservationCheckpoint(state);
  const baseline = capturePureIdleTerminalSnapshot(state);
  const baselineResearch = captureResearchMacroStatus(state);
  const actualMultiplier = Math.max(1, getEffectiveSimulationMultiplier(state));
  const emptyRate: PureIdleRateSnapshot = {
    dysonGenerationKw: 0,
    whiteMatrixProduced: 0,
    rocketsLaunched: 0,
    sailsAbsorbed: 0,
    structurePoints: 0,
    shellSails: 0,
    sailsInOrbit: 0,
    activityDelivered: {},
  };
  let contract: PureIdleAffineContract = {
    deltas: [],
    calibrationSeconds: PURE_IDLE_MACRO_CONSERVATIVE_PREFIX_SECONDS,
    calibrationWallSeconds: PURE_IDLE_MACRO_CONSERVATIVE_PREFIX_SECONDS / actualMultiplier,
  };
  let candidate = state;
  let measuredRate = cloneRate(emptyRate);
  let currentRate = cloneRate(emptyRate);
  const prefixSeconds = PURE_IDLE_MACRO_CONSERVATIVE_PREFIX_SECONDS;
  let researchLedger: ResearchMacroLedger = {
    unitsPerWindow: 0n,
    windowSeconds: prefixSeconds,
    observedUnits: 0n,
    inflowPerWindow: {},
  };
  let rocketLedger: PureIdleRocketMacroLedger | undefined;
  let rocketLedgerRejectionReason: string | undefined;
  let powerTailCertified = false;
  let powerTailRejectionReason: string | undefined;
  let powerTail: PureIdlePowerTailCertificate = {
    productiveMultiplier: actualMultiplier,
    fuelDebits: [],
    maximumSimulationSeconds: 0,
    storageDispatchDetected: false,
    rejectionReason: "30 秒供电校准尚未完成",
  };
  let constructionPowerCertificate: PureIdleConstructionPowerCertificate | undefined;
  let calibrationCheckpoint: PureIdleMacroSession["calibrationCheckpoint"];
  let prefixFailure: string | undefined;
  try {
    const calibrated = yield;
    if (!calibrated) throw new Error("30 秒轻量校准没有形成可用样本");
    contract = calibrated.contract;
    researchLedger = calibrated.researchLedger;
    rocketLedger = calibrated.rocketLedger;
    rocketLedgerRejectionReason = calibrated.rocketLedgerRejectionReason;
    powerTailCertified = calibrated.powerTailCertified;
    powerTailRejectionReason = calibrated.powerTailRejectionReason;
    powerTail = calibrated.powerTail;
    constructionPowerCertificate = calibrated.constructionPowerCertificate;
    refreshDysonGenerationSnapshot(calibrated.calibratedState);
    measuredRate = rateBetween(
      baseline,
      capturePureIdleTerminalSnapshot(calibrated.calibratedState),
      prefixSeconds,
    );
    currentRate = {
      ...emptyRate,
      whiteMatrixProduced: pureIdleContractProductionRate(contract, "universe_matrix"),
      rocketsLaunched: rocketLedger ? rocketLedger.launchedPerWindow / rocketLedger.calibrationSeconds : 0,
      structurePoints: rocketLedger ? rocketLedger.launchedPerWindow / rocketLedger.calibrationSeconds : 0,
    };
    if (options.consumeCalibrationState) {
      // The Worker request itself is already a structured clone of the
      // durable checkpoint. Keep only its calibrated form and account for the
      // exact prefix as elapsed wall time; the Worker waits for this boundary
      // before publishing the ready response.
      candidate = calibrated.calibratedState;
    } else {
      calibrationCheckpoint = {
        baseWallSeconds: 0,
        baseSimulationSeconds: 0,
        wallSeconds: prefixSeconds / actualMultiplier,
        simulationSeconds: prefixSeconds,
        candidate: calibrated.calibratedState,
      };
    }
  } catch (error) {
    if (options.consumeCalibrationState) throw error;
    // A failed calibration must not turn a recoverable fallback into a failed
    // settlement. Keep time-only behavior and expose the reason instead of
    // fabricating a rate from an incomplete sample.
    prefixFailure = error instanceof Error ? error.message : "30 秒轻量校准失败";
    candidate = state;
  }
  const productiveTail = !prefixFailure && powerTailCertified &&
    contract.deltas.length > 0 && contract.maximumSimulationSeconds !== 0;
  const steadyStateItemCount = Object.keys(contract.steadyStateFactorsByItem ?? {}).length;
  const terminalTailDescription = rocketLedger
    ? `火箭按 ${Object.keys(rocketLedger.launchesBySystemPerWindow).length} 个恒星系的稳定事件账本推进；太阳帆、出口和合同尾段冻结`
    : `${rocketLedgerRejectionReason ?? "火箭样本未形成闭合事件账本"}；戴森发射、太阳帆、出口和合同尾段冻结`;
  const degradedReason = prefixFailure
    ? `${reason}；30 秒轻量校准未完成：${prefixFailure}`
    : !powerTailCertified
      ? `${reason}；${powerTailRejectionReason ?? "燃料或储能供电没有形成闭合证书"}；普通生产、科研、火箭和建筑制造尾段全部冻结`
    : productiveTail
      ? steadyStateItemCount > 0
        ? `${reason}；已用 3 个 10 秒精确窗口为 ${steadyStateItemCount} 类物料建立闭合稳态供需证书；可持续产线不再受物流缓存波动误停，未获证明的缓存产线仍按真实边界停止；建筑制造按同电网逐秒采样的最低供电比例运行，有限燃料与储能时长由主供电证书共同限制；未获联合物料/电力授权的中心尾段冻结；${terminalTailDescription}`
        : `${reason}；已用 3 个 10 秒精确窗口建立轻量外推；普通生产与科研按物料边界推进；建筑制造按同电网逐秒采样的最低供电比例运行，有限燃料与储能时长由主供电证书共同限制；未获联合物料/电力授权的中心尾段冻结；${terminalTailDescription}`
      : `${reason}；已精确结算 ${prefixSeconds} 秒，但样本没有形成可持续普通生产合同，尾段仅推进时间`;
  return {
    mode,
    phase: "conservative",
    candidate,
    contract,
    researchLedger,
    researchRemainder: 0n,
    researchInflowRemainders: {},
    ...(rocketLedger ? { rocketLedger } : {}),
    rocketLaunchRemaindersBySystem: {},
    conservationCheckpoint,
    replicationRemainders: {},
    baseline,
    baselineResearch,
    calibrationRate: cloneRate(measuredRate),
    currentRate,
    settledWallSeconds: options.consumeCalibrationState && !prefixFailure
      ? prefixSeconds / actualMultiplier
      : 0,
    settledSimulationSeconds: options.consumeCalibrationState && !prefixFailure
      ? prefixSeconds
      : 0,
    contractVersion: productiveTail ? 1 : 0,
    validationCount: 0,
    validationFailures: prefixFailure ? 1 : 0,
    lastValidationDurationMs: 0,
    lastValidationDeviation: 1,
    lastValidationReason: `已切换保守宏观：${degradedReason}`,
    nextValidationAtWallSeconds: null,
    boundaryCorrections: 0,
    calibrationWindowsCompleted: prefixFailure ? 0 : 3,
    actualMultiplier,
    degradedReason,
    computationDurationMs: 0,
    conservativeOnly: true,
    conservativeIntegerRemainders: {},
    conservativeDecimalRemainders: {},
    conservativeRemainingSimulationSeconds: productiveTail
      ? contract.maximumSimulationSeconds ?? null
      : 0,
    powerTail,
    ...(constructionPowerCertificate ? { constructionPowerCertificate } : {}),
    powerRemainingSimulationSeconds: powerTailCertified
      ? powerTail.maximumSimulationSeconds
      : 0,
    powerBoundaryRecalibrations: 0,
    conservativeRemainingSimulationSecondsByItem: productiveTail
      ? { ...(contract.maximumSimulationSecondsByItem ?? {}) }
      : {},
    pendingConstructionSimulationSeconds: options.consumeCalibrationState && !prefixFailure
      ? powerTailCertified ? prefixSeconds : 0
      : 0,
    ...(calibrationCheckpoint ? { calibrationCheckpoint } : {}),
  };
}

/**
 * Build the opt-in snapshot session without running exact calibration or
 * scanning the entity/belt graph. All source data already exists in the
 * rolling production history maintained during ordinary play.
 */
export function createReplicationPureIdleMacroSession(state: GameState): PureIdleMacroSession {
  if (!state.timeWarp.enabled || state.paused) throw new Error("产率复制挂机要求已启用且未暂停的时间扭曲状态");
  if (state.speedrun?.enabled) throw new Error("速通工厂不能使用产率复制挂机");
  if (!isPureIdleReplicationUnlocked(state)) throw new Error("产率复制挂机需要五项无限科技总等级大于 200");
  const readiness = getPureIdleReplicationReadiness(state.productionHistory);
  if (!readiness.ok) throw new Error(readiness.reason);
  // FactoryGame evaluates the authoritative power allocation before it writes
  // the durable checkpoint. Rebuilding the simulation lookup here traversed a
  // 70+ MiB endgame factory a second time and left the overlay at “读取中” for
  // minutes. The checkpoint's effective multiplier is the locked session
  // multiplier, so this mode never needs another factory-wide power scan.
  const actualMultiplier = Math.max(1, getEffectiveSimulationMultiplier(state));
  const contract = readiness.contract;
  const total = (record: object): bigint =>
    (Object.values(record) as Array<bigint | undefined>)
      .reduce<bigint>((sum, value) => sum + (value ?? 0n), 0n);
  const rate: PureIdleRateSnapshot = {
    dysonGenerationKw: 0,
    whiteMatrixProduced: pureIdleReplicationRatePerSecond(contract, contract.researchByItem.universe_matrix),
    rocketsLaunched: pureIdleReplicationRatePerSecond(contract, total(contract.rocketsBySystem)),
    sailsAbsorbed: pureIdleReplicationRatePerSecond(contract, total(contract.sailsBySystem)),
    structurePoints: pureIdleReplicationRatePerSecond(contract, total(contract.rocketsBySystem)),
    shellSails: pureIdleReplicationRatePerSecond(contract, total(contract.sailsBySystem)),
    sailsInOrbit: 0,
    activityDelivered: {},
  };
  const baseline = capturePureIdleTerminalSnapshot(state);
  const baselineResearch = captureResearchMacroStatus(state);
  const currentRate = cloneRate(rate);
  if (baselineResearch.kind === "none") currentRate.whiteMatrixProduced = 0;
  const macroContract: PureIdleAffineContract = {
    deltas: [],
    calibrationSeconds: contract.windowSeconds,
    calibrationWallSeconds: 0,
  };
  const constructionPowerCertificate = issuePureIdleConstructionRuntimePowerCertificate(
    state,
    macroContract,
  );
  return {
    mode: "replication",
    phase: "running",
    candidate: state,
    contract: macroContract,
    researchLedger: {
      unitsPerWindow: 0n,
      windowSeconds: contract.windowSeconds,
      observedUnits: 0n,
      inflowPerWindow: {},
    },
    researchRemainder: 0n,
    researchInflowRemainders: {},
    rocketLaunchRemaindersBySystem: {},
    replicationContract: contract,
    replicationRemainders: {},
    replicationWhiteMatrixUploaded: 0n,
    baseline,
    baselineResearch,
    calibrationRate: cloneRate(rate),
    currentRate,
    settledWallSeconds: 0,
    settledSimulationSeconds: 0,
    contractVersion: 1,
    validationCount: 0,
    validationFailures: 0,
    lastValidationDurationMs: 0,
    lastValidationDeviation: 0,
    lastValidationReason: `已直接锁定最近 ${Math.floor(contract.windowSeconds)} 个模拟秒的正向统计产率；未执行额外校准`,
    nextValidationAtWallSeconds: null,
    boundaryCorrections: 0,
    calibrationWindowsCompleted: 0,
    actualMultiplier,
    computationDurationMs: 0,
    conservativeOnly: false,
    conservativeIntegerRemainders: {},
    conservativeDecimalRemainders: {},
    conservativeRemainingSimulationSeconds: null,
    powerTail: {
      productiveMultiplier: actualMultiplier,
      fuelDebits: [],
      maximumSimulationSeconds: null,
      storageDispatchDetected: false,
    },
    ...(constructionPowerCertificate ? { constructionPowerCertificate } : {}),
    powerRemainingSimulationSeconds: null,
    powerBoundaryRecalibrations: 0,
    conservativeRemainingSimulationSecondsByItem: {},
    pendingConstructionSimulationSeconds: 0,
  };
}

export function createPureIdleMacroSession(
  state: GameState,
  mode: PureIdleMacroMode,
  options: PureIdleMacroOperationOptions = {},
): PureIdleMacroSession {
  if (!state.timeWarp.enabled || state.paused) throw new Error("纯挂机校准要求已启用且未暂停的时间扭曲状态");
  if (state.speedrun?.enabled) throw new Error("速通工厂必须继续使用独立的精确时间规则");
  if (state.timeWarp.pendingSimulationSeconds > 1e-6 || state.timeWarp.pendingWallSeconds > 1e-6) {
    throw new Error("纯挂机检查点仍包含未提交模拟预算");
  }
  throwIfMacroInterrupted(options);
  if (mode === "replication") return createReplicationPureIdleMacroSession(state);
  if (options.forceConservativeReason) {
    return createConservativePureIdleMacroSession(state, mode, options.forceConservativeReason, options);
  }
  if (state.entities.length >= PURE_IDLE_MACRO_LIGHTWEIGHT_ENTITY_THRESHOLD ||
    state.belts.length >= PURE_IDLE_MACRO_LIGHTWEIGHT_BELT_THRESHOLD) {
    return createConservativePureIdleMacroSession(
      state,
      mode,
      `终局规模 ${state.entities.length.toLocaleString("zh-CN")} 实体 / ${state.belts.length.toLocaleString("zh-CN")} 线路，自动使用单影子轻量校准`,
      options,
    );
  }
  refreshTimeWarpPowerSnapshotInPlace(state);
  const conservationCheckpoint = capturePureIdleCombinedConservationCheckpoint(state);
  const baseline = capturePureIdleTerminalSnapshot(state);
  const baselineResearch = captureResearchMacroStatus(state);
  const calibrated = calibrate(state);
  throwIfMacroInterrupted(options);
  return {
    mode,
    phase: "running",
    candidate: state,
    contract: calibrated.contract,
    researchLedger: calibrated.researchLedger,
    researchRemainder: 0n,
    researchInflowRemainders: {},
    ...(calibrated.rocketLedger ? { rocketLedger: calibrated.rocketLedger } : {}),
    rocketLaunchRemaindersBySystem: {},
    conservationCheckpoint,
    replicationRemainders: {},
    baseline,
    baselineResearch,
    calibrationRate: cloneRate(calibrated.rate),
    currentRate: cloneRate(calibrated.rate),
    settledWallSeconds: 0,
    settledSimulationSeconds: 0,
    contractVersion: 1,
    validationCount: 0,
    validationFailures: 0,
    lastValidationDurationMs: 0,
    lastValidationDeviation: 0,
    nextValidationAtWallSeconds: mode === "stable" ? PURE_IDLE_MACRO_VALIDATION_WALL_SECONDS : null,
    boundaryCorrections: 0,
    calibrationWindowsCompleted: 3,
    actualMultiplier: Math.max(1, getEffectiveSimulationMultiplier(state)),
    computationDurationMs: 0,
    conservativeOnly: false,
    conservativeIntegerRemainders: {},
    conservativeDecimalRemainders: {},
    conservativeRemainingSimulationSeconds: null,
    powerTail: calibrated.powerTail,
    constructionPowerCertificate: calibrated.constructionPowerCertificate,
    powerRemainingSimulationSeconds: calibrated.powerTail.maximumSimulationSeconds,
    powerBoundaryRecalibrations: 0,
    conservativeRemainingSimulationSecondsByItem: {},
    pendingConstructionSimulationSeconds: 0,
    calibrationCheckpoint: {
      baseWallSeconds: 0,
      baseSimulationSeconds: 0,
      wallSeconds: calibrated.calibrationWallSeconds,
      simulationSeconds: PURE_IDLE_MACRO_CALIBRATION_SECONDS,
      candidate: calibrated.calibratedState,
    },
  };
}

/** Same physical calibration as the synchronous path, with cancellation and
 * progress between authoritative steps instead of a long blocked Worker. */
export async function createPureIdleMacroSessionAsync(
  state: GameState,
  mode: PureIdleMacroMode,
  options: PureIdleMacroOperationOptions = {},
): Promise<PureIdleMacroSession> {
  throwIfMacroInterrupted(options);
  if (state.timeWarp.pendingSimulationSeconds > 1e-6 || state.timeWarp.pendingWallSeconds > 1e-6) {
    throw new Error("纯挂机检查点仍包含未提交模拟预算");
  }
  if (mode === "replication" || (!options.forceConservativeReason &&
    state.entities.length < PURE_IDLE_MACRO_LIGHTWEIGHT_ENTITY_THRESHOLD &&
    state.belts.length < PURE_IDLE_MACRO_LIGHTWEIGHT_BELT_THRESHOLD)) return createPureIdleMacroSession(state, mode, options);
  const reason = options.forceConservativeReason ??
    `终局规模 ${state.entities.length.toLocaleString("zh-CN")} 实体 / ${state.belts.length.toLocaleString("zh-CN")} 线路，自动使用单影子轻量校准`;
  const initialization = conservativeSessionInitialization(state, mode, reason, options);
  initialization.next();
  let calibrated: PureIdleAffineCalibration | null;
  try {
    calibrated = await createPureIdleLightweightCalibrationAsync(state,
      PURE_IDLE_MACRO_CONSERVATIVE_PREFIX_SECONDS / Math.max(1, getEffectiveSimulationMultiplier(state)),
      { shouldCancel: options.shouldCancel, deadlineAtMs: options.deadlineAtMs, yieldAfterMs: 8,
        onProgress: options.onCalibrationProgress },
      { isolateConstructionAutomation: true, consumeState: options.consumeCalibrationState === true });
  } catch (error) {
    throwIfMacroInterrupted(options);
    return initialization.throw(error).value as PureIdleMacroSession;
  }
  throwIfMacroInterrupted(options);
  return initialization.next(calibrated).value as PureIdleMacroSession;
}

function runShadowValidation(session: PureIdleMacroSession, options: PureIdleMacroOperationOptions): void {
  const startedAt = performance.now();
  session.phase = "validating";
  try {
    throwIfMacroInterrupted(options);
    refreshTimeWarpPowerSnapshotInPlace(session.candidate);
    session.actualMultiplier = Math.max(1, getEffectiveSimulationMultiplier(session.candidate));
    const next = calibrate(session.candidate);
    throwIfMacroInterrupted(options);
    const deviation = maximumRateDeviation(session.currentRate, next.rate);
    session.currentRate = next.rate;
    session.researchLedger = next.researchLedger;
    if (next.rocketLedger) session.rocketLedger = next.rocketLedger;
    else delete session.rocketLedger;
    session.rocketLaunchRemaindersBySystem = {};
    session.powerTail = next.powerTail;
    session.powerRemainingSimulationSeconds = next.powerTail.maximumSimulationSeconds;
    session.researchRemainder = 0n;
    session.researchInflowRemainders = {};
    session.lastValidationDeviation = deviation;
    session.validationCount += 1;
    session.calibrationCheckpoint = {
      baseWallSeconds: session.settledWallSeconds,
      baseSimulationSeconds: session.settledSimulationSeconds,
      wallSeconds: next.calibrationWallSeconds,
      simulationSeconds: PURE_IDLE_MACRO_CALIBRATION_SECONDS,
      candidate: next.calibratedState,
    };
    if (deviation >= 0.15) {
      session.contract = next.contract;
      session.constructionPowerCertificate = next.constructionPowerCertificate;
      session.contractVersion += 1;
      session.lastValidationReason = deviation >= 0.3
        ? "产线变化超过 30%，未来宏观合同已替换"
        : "产线变化超过 15%，未来宏观合同已校正";
    } else {
      // Even a low-drift validation advances to a new exact checkpoint. Keep
      // the ordinary material contract and its joint power proof from the
      // same 30-second sample; mixing either half across checkpoints would
      // leave construction permanently frozen or bind it to stale headroom.
      session.contract = next.contract;
      session.constructionPowerCertificate = next.constructionPowerCertificate;
      session.contractVersion += 1;
      session.lastValidationReason = "产线偏差低于 15%，合同与施工电力证书已同步刷新";
    }
    // Fractional carries belong to the exact affine rates that created them.
    // A refreshed contract must start a new remainder epoch; otherwise a
    // sub-item carry from the previous sample can leak into the first bucket
    // of the replacement contract.
    session.conservativeIntegerRemainders = {};
    session.conservativeDecimalRemainders = {};
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "PureIdleMacroDeadlineError")) {
      throw error;
    }
    session.validationFailures += 1;
    session.lastValidationReason = error instanceof Error ? error.message : "影子校验失败，继续使用上一份合同";
  } finally {
    session.lastValidationDurationMs = Math.max(0, performance.now() - startedAt);
    session.computationDurationMs = session.lastValidationDurationMs;
    session.phase = session.degradedReason ? "conservative" : "running";
  }
}

function advanceClosedRocketDomainInPlace(
  session: PureIdleMacroSession,
  simulationSeconds: number,
): { launched: number; failure?: string } {
  const ledger = session.rocketLedger;
  if (!ledger || simulationSeconds <= 1e-9) return { launched: 0 };
  const result = advancePureIdleRocketMacroLedgerInPlace(
    session.candidate,
    ledger,
    simulationSeconds,
    session.rocketLaunchRemaindersBySystem,
  );
  if (result.failure) return { launched: 0, failure: result.failure };
  session.rocketLaunchRemaindersBySystem = result.remaindersBySystem;
  return { launched: result.launched };
}

function advanceReplicationSession(
  session: PureIdleMacroSession,
  targetWallSeconds: number,
  options: PureIdleMacroOperationOptions,
): PureIdleMacroSummary {
  const contract = session.replicationContract;
  if (!contract) throw new Error("产率复制会话缺少已锁定统计快照");
  if (!Number.isFinite(targetWallSeconds) || targetWallSeconds < session.settledWallSeconds) {
    throw new Error("产率复制目标墙钟时间无效或发生倒退");
  }
  throwIfMacroInterrupted(options);
  if (targetWallSeconds <= session.settledWallSeconds + 1e-9) return summarizePureIdleMacroSession(session);
  const startedAt = macroNow();
  const multiplier = session.actualMultiplier;
  const wallSeconds = targetWallSeconds - session.settledWallSeconds;
  const simulationSeconds = wallSeconds * multiplier;
  let constructionCompleted = 0;
  if (session.constructionPowerCertificate && session.candidate.constructionAutomation.enabled) {
    // Replication intentionally fabricates terminal output, so its broad
    // terminal ledger cannot share a conservation baseline with construction.
    // Settle and validate the construction-only domain first; it still burns
    // real recursive inputs and uses only the power factor captured at start.
    const construction = advancePureIdleConstructionDomainInPlace(
      session.candidate,
      simulationSeconds,
      {
        runtime: session.constructionRuntime ??= createConstructionAutomationMacroRuntime(),
        powerCertificate: session.constructionPowerCertificate,
        contract: session.contract,
        quantumTimelineStartSeconds: session.candidate.elapsedSeconds,
      },
    );
    constructionCompleted = construction.completed;
  }
  const application = advancePureIdleReplicationInPlace(
    session.candidate,
    contract,
    simulationSeconds,
    session.replicationRemainders,
  );
  session.replicationWhiteMatrixUploaded = (session.replicationWhiteMatrixUploaded ?? 0n) +
    application.settledWhiteMatrixResearch;
  session.currentRate = {
    ...session.currentRate,
    whiteMatrixProduced: replicationRate(application.settledWhiteMatrixResearch, simulationSeconds),
    rocketsLaunched: simulationSeconds > 1e-9 ? application.launchedRockets / simulationSeconds : 0,
    structurePoints: simulationSeconds > 1e-9 ? application.launchedRockets / simulationSeconds : 0,
    sailsAbsorbed: simulationSeconds > 1e-9 ? application.absorbedSails / simulationSeconds : 0,
    shellSails: simulationSeconds > 1e-9 ? application.absorbedSails / simulationSeconds : 0,
  };
  throwIfMacroInterrupted(options);
  session.candidate.elapsedSeconds += simulationSeconds;
  // Do not let the first ordinary post-idle sample pretend it covered the
  // whole replicated interval. A future snapshot requires fresh normal-play
  // telemetry instead of recursively sampling copied output.
  session.candidate.historyRecordedAt = session.candidate.elapsedSeconds;
  session.settledWallSeconds = targetWallSeconds;
  session.settledSimulationSeconds += simulationSeconds;
  session.actualMultiplier = multiplier;
  session.phase = "running";
  updateConstructionSummary(session, constructionCompleted);
  session.lastValidationReason = `统计产率终端直结：白矩阵科研 ${application.settledWhiteMatrixResearch.toString()}，火箭 ${application.launchedRockets.toLocaleString("zh-CN")}，壳面帆 ${application.absorbedSails.toLocaleString("zh-CN")}；虚空物品零写入${constructionCompleted > 0 ? `；建筑制造递归完成 ${constructionCompleted.toLocaleString("zh-CN")} 件（消耗真实物资）` : ""}`;
  session.computationDurationMs = Math.max(0, macroNow() - startedAt);
  return summarizePureIdleMacroSession(session);
}

export function advancePureIdleMacroSession(
  session: PureIdleMacroSession,
  targetWallSeconds: number,
  options: PureIdleMacroOperationOptions = {},
): PureIdleMacroSummary {
  const startWall = session.settledWallSeconds;
  const startSimulation = session.settledSimulationSeconds;
  const startProduced = replicationTerminalSnapshot(session).whiteMatrixProduced;
  advancePureIdleMacroInterval(session, targetWallSeconds, options);
  const wallSeconds = session.settledWallSeconds - startWall;
  if (wallSeconds > 1e-9) {
    const produced = Math.max(0, replicationTerminalSnapshot(session).whiteMatrixProduced - startProduced);
    const simulationSeconds = session.settledSimulationSeconds - startSimulation;
    session.lastWhiteMatrixSettlement = {
      perWallSecond: produced / wallSeconds,
      perSimulationSecond: simulationSeconds > 1e-9 ? produced / simulationSeconds : 0,
    };
  }
  return summarizePureIdleMacroSession(session);
}

function advancePureIdleMacroInterval(
  session: PureIdleMacroSession,
  targetWallSeconds: number,
  options: PureIdleMacroOperationOptions,
): void {
  throwIfMacroInterrupted(options);
  if (session.mode === "replication") {
    advanceReplicationSession(session, targetWallSeconds, options);
    return;
  }
  if (session.phase === "failed") {
    throw new Error(session.degradedReason ?? "纯挂机候选已被最终物资守恒门禁拒绝");
  }
  if (!Number.isFinite(targetWallSeconds) || targetWallSeconds < session.settledWallSeconds) {
    throw new Error("纯挂机目标墙钟时间无效或发生倒退");
  }
  if (session.settledWallSeconds + 1e-9 < targetWallSeconds ||
    session.pendingConstructionSimulationSeconds > 1e-9) {
    const operationStartedAt = macroNow();
    // Live orchestration calls this at each 30-second boundary. A tab that
    // slept or reloaded can arrive with days of debt; applying one equivalent
    // affine window keeps recovery cost independent of wall-clock duration.
    let exactSimulationSeconds = 0;
    let isolatedConstructionPrefixSeconds = session.pendingConstructionSimulationSeconds;
    let macroWallSeconds = targetWallSeconds - session.settledWallSeconds;
    const checkpoint = session.calibrationCheckpoint;
    if (checkpoint && checkpoint.baseWallSeconds <= session.settledWallSeconds + 1e-9) {
      const checkpointEndWallSeconds = checkpoint.baseWallSeconds + checkpoint.wallSeconds;
      const checkpointEndSimulationSeconds = checkpoint.baseSimulationSeconds + checkpoint.simulationSeconds;
      if (session.settledWallSeconds < checkpointEndWallSeconds - 1e-9) {
        if (targetWallSeconds < checkpointEndWallSeconds - 1e-9) {
          const exactWallSeconds = targetWallSeconds - session.settledWallSeconds;
          exactSimulationSeconds = exactWallSeconds * checkpoint.simulationSeconds / checkpoint.wallSeconds;
          session.candidate = advanceExactSimulationWindow(
            session.candidate,
            exactSimulationSeconds,
            exactWallSeconds,
            { isolateConstructionAutomation: true },
          );
          if (session.powerRemainingSimulationSeconds !== 0) {
            isolatedConstructionPrefixSeconds += exactSimulationSeconds;
            if (checkpoint.baseWallSeconds > 1e-9 || checkpoint.baseSimulationSeconds > 1e-9) {
              creditPureIdleConstructionQuantumReplay(session.conservationCheckpoint!, exactSimulationSeconds);
            }
          }
          macroWallSeconds = 0;
        } else {
          exactSimulationSeconds = Math.max(
            0,
            checkpointEndSimulationSeconds - session.settledSimulationSeconds,
          );
          if (session.settledWallSeconds > checkpoint.baseWallSeconds + 1e-9) {
            const exactWallSeconds = checkpointEndWallSeconds - session.settledWallSeconds;
            session.candidate = advanceExactSimulationWindow(
              session.candidate,
              exactSimulationSeconds,
              exactWallSeconds,
              { isolateConstructionAutomation: true },
            );
            if (session.powerRemainingSimulationSeconds !== 0) {
              isolatedConstructionPrefixSeconds += exactSimulationSeconds;
              if (checkpoint.baseWallSeconds > 1e-9 || checkpoint.baseSimulationSeconds > 1e-9) {
                creditPureIdleConstructionQuantumReplay(session.conservationCheckpoint!, exactSimulationSeconds);
              }
            }
          } else {
            session.candidate = checkpoint.candidate;
            isolatedConstructionPrefixSeconds = session.powerRemainingSimulationSeconds === 0
              ? 0
              : exactSimulationSeconds;
            if (isolatedConstructionPrefixSeconds > 1e-9 &&
              (checkpoint.baseWallSeconds > 1e-9 || checkpoint.baseSimulationSeconds > 1e-9)) {
              creditPureIdleConstructionQuantumReplay(
                session.conservationCheckpoint!,
                isolatedConstructionPrefixSeconds,
              );
            }
          }
          macroWallSeconds = Math.max(0, targetWallSeconds - checkpointEndWallSeconds);
          session.calibrationCheckpoint = undefined;
        }
      } else {
        session.calibrationCheckpoint = undefined;
      }
    }
    throwIfMacroInterrupted(options);
    refreshTimeWarpPowerSnapshotInPlace(session.candidate);
    const multiplier = Math.max(1, getEffectiveSimulationMultiplier(session.candidate));
    session.actualMultiplier = multiplier;
    const macroSimulationSeconds = macroWallSeconds * multiplier;
    const powerCreditedMacroSimulationSeconds = session.powerRemainingSimulationSeconds === null
      ? macroSimulationSeconds
      : Math.min(macroSimulationSeconds, Math.max(0, session.powerRemainingSimulationSeconds));
    const conservativeMacroSimulationSeconds = session.conservativeOnly
      ? session.conservativeRemainingSimulationSeconds === null
        ? powerCreditedMacroSimulationSeconds
        : Math.min(powerCreditedMacroSimulationSeconds, Math.max(0, session.conservativeRemainingSimulationSeconds))
      : powerCreditedMacroSimulationSeconds;
    const conservativeSimulationSecondsByItem = session.conservativeOnly
      ? createConservativePureIdleCreditSecondsByItem(
        session.contract,
        session.conservativeRemainingSimulationSecondsByItem,
        macroSimulationSeconds,
        conservativeMacroSimulationSeconds,
      )
      : undefined;
    const researchInputItemIds = Object.entries(session.researchLedger.inflowPerWindow)
      .filter(([, amount]) => (amount ?? 0n) > 0n)
      .map(([itemId]) => itemId);
    const conservativeResearchSimulationSeconds = session.conservativeOnly
      ? researchInputItemIds.length > 0
        ? researchInputItemIds.reduce((seconds, itemId) => {
          const itemSeconds = conservativeSimulationSecondsByItem?.[itemId] ??
            conservativeMacroSimulationSeconds;
          return Math.min(seconds, itemSeconds);
        }, macroSimulationSeconds)
        : conservativeMacroSimulationSeconds
      : powerCreditedMacroSimulationSeconds;
    const conservativeApplicationSimulationSeconds = session.conservativeOnly
      ? Math.max(0, ...Object.values(conservativeSimulationSecondsByItem ?? {}))
      : 0;
    const applied = macroWallSeconds <= 1e-9
      ? { ok: true as const, boundaryCorrections: 0 }
      : session.conservativeOnly
        ? session.contract.deltas.length > 0 && conservativeApplicationSimulationSeconds > 1e-9
          ? applyPureIdleLightweightContractInPlace(
            session.candidate,
            session.contract,
            conservativeApplicationSimulationSeconds,
            multiplier > 0 ? conservativeApplicationSimulationSeconds / multiplier : 0,
            {
              skipUnsafeIntegerPaths: true,
              integerRemainders: session.conservativeIntegerRemainders,
              decimalRemainders: session.conservativeDecimalRemainders,
              simulationSecondsByItem: conservativeSimulationSecondsByItem,
            },
          )
          : { ok: true as const, boundaryCorrections: 0 }
        : applyPureIdleAffineContract(
          session.candidate,
          session.contract,
          powerCreditedMacroSimulationSeconds,
          multiplier > 0 ? powerCreditedMacroSimulationSeconds / multiplier : 0,
          {
            constructionCheckpoint: session.conservationCheckpoint!,
            constructionPowerCertificate: session.constructionPowerCertificate,
            integerRemainders: session.conservativeIntegerRemainders,
            decimalRemainders: session.conservativeDecimalRemainders,
          },
        );
    // A certified fuel bank already pays for its bounded tail. A real storage
    // dispatch has no affine debit ledger. For a small factory, carry it across
    // the boundary with the exact engine and let a fresh sample certify later
    // production. One budget covers the entire session, including short calls.
    const storageBoundary = session.powerTail.storageDispatchDetected;
    const storageReplayUsed = session.storageReplaySimulationSeconds ?? 0;
    const storageReplayRemaining = storageBoundary && storageReplayUsed < MAX_STORAGE_REPLAY_SIMULATION_SECONDS &&
      canReplayBoundedPowerWindow(session.candidate, MAX_STORAGE_REPLAY_SIMULATION_SECONDS)
      ? MAX_STORAGE_REPLAY_SIMULATION_SECONDS - storageReplayUsed
      : 0;
    const canRebuildPowerTail = storageBoundary ? storageReplayRemaining > 1e-9 : !session.conservativeOnly;
    const powerBoundaryReached = canRebuildPowerTail && applied.ok &&
      powerCreditedMacroSimulationSeconds + 1e-9 < macroSimulationSeconds &&
      session.powerBoundaryRecalibrations < PURE_IDLE_POWER_BOUNDARY_RECALIBRATION_LIMIT;
    const committedMacroSimulationSeconds = powerBoundaryReached
      ? powerCreditedMacroSimulationSeconds
      : macroSimulationSeconds;
    const deferredPowerBoundaryWallSeconds = powerBoundaryReached && multiplier > 0
      ? (macroSimulationSeconds - powerCreditedMacroSimulationSeconds) / multiplier
      : 0;
    throwIfMacroInterrupted(options);
    if (applied.ok &&
      !(applied.exactSimulationSeconds && applied.exactSimulationSeconds > 0)) {
      const fuelDebitFailure = applyPureIdlePowerTailFuelDebitInPlace(
        session.candidate,
        session.powerTail,
        powerCreditedMacroSimulationSeconds,
      );
      if (fuelDebitFailure) {
        session.phase = "failed";
        session.validationFailures += 1;
        session.degradedReason = `供电燃料宏观扣账失败：${fuelDebitFailure}`;
        session.lastValidationReason = session.degradedReason;
        throw new Error(session.degradedReason);
      }
    }
    if (!applied.ok) {
      // The last complete candidate remains intact because affine application
      // is transactional. Freeze uncertain factory and research subsystems,
      // advance time only, and keep the session recoverable.
      session.phase = "conservative";
      session.degradedReason = applied.failure ?? "宏观守恒桶未通过安全校验";
      session.lastValidationReason = `已切换保守宏观：${session.degradedReason}`;
      if (!session.conservativeOnly) session.validationFailures += 1;
      else {
        session.conservativeRemainingSimulationSeconds = 0;
        for (const itemId of Object.keys(session.conservativeRemainingSimulationSecondsByItem)) {
          session.conservativeRemainingSimulationSecondsByItem[itemId] = 0;
        }
      }
      session.candidate.elapsedSeconds += macroSimulationSeconds;
    } else {
      session.phase = session.conservativeOnly ? "conservative" : "running";
      if (!session.conservativeOnly) session.degradedReason = undefined;
      session.boundaryCorrections += applied.boundaryCorrections;
      // The compact conservative contract intentionally excludes elapsed time
      // (and all transient caches). Advance the high-multiplier clock exactly
      // once after its cumulative counters have been applied.
      if (session.conservativeOnly) {
        session.candidate.elapsedSeconds += committedMacroSimulationSeconds;
        if (session.conservativeRemainingSimulationSeconds !== null) {
          session.conservativeRemainingSimulationSeconds = Math.max(
            0,
            session.conservativeRemainingSimulationSeconds - conservativeMacroSimulationSeconds,
          );
        }
        let exhaustedItems = 0;
        for (const [itemId, beforeRemaining] of Object.entries(
          session.conservativeRemainingSimulationSecondsByItem,
        )) {
          const creditedSeconds = conservativeSimulationSecondsByItem?.[itemId] ?? 0;
          const afterRemaining = Math.max(0, beforeRemaining - creditedSeconds);
          session.conservativeRemainingSimulationSecondsByItem[itemId] = afterRemaining;
          if (beforeRemaining > 1e-9 && afterRemaining <= 1e-9) exhaustedItems += 1;
        }
        const powerBoundaryReachedConservative = powerCreditedMacroSimulationSeconds + 1e-9 < macroSimulationSeconds;
        const ordinaryBoundaryReached = conservativeMacroSimulationSeconds + 1e-9 <
          powerCreditedMacroSimulationSeconds;
        const globalBoundaryReached = powerBoundaryReachedConservative || ordinaryBoundaryReached;
        const whiteMatrixCredited = hasFullConservativeItemCredit(
          conservativeSimulationSecondsByItem,
          "universe_matrix",
          macroSimulationSeconds,
        );
        const rocketCredited = hasFullConservativeItemCredit(
          conservativeSimulationSecondsByItem,
          "small_carrier_rocket",
          macroSimulationSeconds,
        );
        if (globalBoundaryReached || !whiteMatrixCredited || !rocketCredited) {
          session.currentRate = {
            ...session.currentRate,
            dysonGenerationKw: globalBoundaryReached ? 0 : session.currentRate.dysonGenerationKw,
            whiteMatrixProduced: whiteMatrixCredited ? session.currentRate.whiteMatrixProduced : 0,
            rocketsLaunched: rocketCredited ? session.currentRate.rocketsLaunched : 0,
            sailsAbsorbed: globalBoundaryReached ? 0 : session.currentRate.sailsAbsorbed,
            structurePoints: rocketCredited ? session.currentRate.structurePoints : 0,
            shellSails: globalBoundaryReached ? 0 : session.currentRate.shellSails,
            sailsInOrbit: globalBoundaryReached ? 0 : session.currentRate.sailsInOrbit,
            activityDelivered: globalBoundaryReached ? {} : session.currentRate.activityDelivered,
          };
        }
        if (powerBoundaryReachedConservative) {
          session.lastValidationReason = "有限供电尾段估算已耗尽；启动三窗口已签发独立证书的白矩阵、科研、火箭与建筑制造继续，其他未证明领域冻结";
        } else if (ordinaryBoundaryReached && (whiteMatrixCredited || rocketCredited)) {
          session.lastValidationReason = "普通材料或缓存边界已耗尽；获闭合证书的白矩阵、科研、火箭与有电力授权的建筑制造继续";
        } else if (ordinaryBoundaryReached) {
          session.lastValidationReason = "30 秒样本的全局安全边界已耗尽；未获独立闭合证书的尾段只推进时间";
        } else if (exhaustedItems > 0) {
          session.lastValidationReason = `30 秒样本中 ${exhaustedItems} 类净消耗物料已到边界；相关物料停止外推，其他产线继续`;
        }
        const rocketSimulationSeconds = Math.min(
          macroSimulationSeconds,
          Math.max(0, conservativeSimulationSecondsByItem?.small_carrier_rocket ?? conservativeMacroSimulationSeconds),
        );
        const rocketDomain = advanceClosedRocketDomainInPlace(session, rocketSimulationSeconds);
        if (rocketDomain.failure) {
          session.rocketLedger = undefined;
          session.boundaryCorrections += 1;
          session.lastValidationReason = `${rocketDomain.failure}；普通生产与科研合同继续生效`;
        } else if (rocketDomain.launched > 0) {
          const rate = rocketDomain.launched / Math.max(1e-9, rocketSimulationSeconds);
          session.currentRate = {
            ...session.currentRate,
            rocketsLaunched: rate,
            structurePoints: rate,
          };
        } else if (session.rocketLedger && rocketSimulationSeconds <= 1e-9) {
          session.currentRate = {
            ...session.currentRate,
            rocketsLaunched: 0,
            structurePoints: 0,
          };
        }
      } else if (!powerBoundaryReached &&
        powerCreditedMacroSimulationSeconds + 1e-9 < macroSimulationSeconds) {
        // Affine settlement and bounded construction replay advance only the
        // physically powered prefix. The rest of the requested
        // high-multiplier clock remains time-only.
        session.candidate.elapsedSeconds += macroSimulationSeconds - powerCreditedMacroSimulationSeconds;
      }
      if (session.powerRemainingSimulationSeconds !== null) {
        session.powerRemainingSimulationSeconds = Math.max(
          0,
          session.powerRemainingSimulationSeconds - powerCreditedMacroSimulationSeconds,
        );
      }
      if (!session.conservativeOnly && !powerBoundaryReached &&
        powerCreditedMacroSimulationSeconds + 1e-9 < macroSimulationSeconds) {
        session.currentRate = {
          dysonGenerationKw: 0,
          whiteMatrixProduced: 0,
          rocketsLaunched: 0,
          sailsAbsorbed: 0,
          structurePoints: 0,
          shellSails: 0,
          sailsInOrbit: 0,
          activityDelivered: {},
        };
        session.lastValidationReason = "供电燃料或储能安全时长已耗尽；剩余尾段只推进时间";
      }
    }
    const macroResearchSeconds = session.conservativeOnly
      ? applied.ok ? conservativeResearchSimulationSeconds : 0
      : applied.ok
        ? Math.max(0, powerCreditedMacroSimulationSeconds - (applied.exactSimulationSeconds ?? 0))
        : 0;
    const research = macroResearchSeconds > 1e-9
      ? advanceResearchMacroInPlace(
        session.candidate,
        session.researchLedger,
        macroResearchSeconds,
        session.researchRemainder,
        session.researchInflowRemainders,
      )
      : { remainder: session.researchRemainder, inflowRemainders: session.researchInflowRemainders,
        completedFiniteTechIds: [], completedInfiniteLevels: [] };
    session.researchRemainder = research.remainder;
    session.researchInflowRemainders = research.inflowRemainders;
    // Research boundaries may change construction speed or capacity, but do
    // not change a center's certified electrical demand. The receipt ledger
    // still consumes real inputs, while the allocation revalidates center
    // count, grid, stack, priority, difficulty and controller every bucket.
    throwIfMacroInterrupted(options);
    const productiveConstructionSeconds = session.conservativeOnly
      ? macroSimulationSeconds
      : Math.max(0, powerCreditedMacroSimulationSeconds - (applied.exactSimulationSeconds ?? 0));
    const constructionSeconds = isolatedConstructionPrefixSeconds + (applied.ok
      ? productiveConstructionSeconds
      : 0);
    const construction = advanceConstructionAutomationMacroWithReceiptInPlace(
      session.candidate,
      constructionSeconds,
      session.conservationCheckpoint!,
      {
        runtime: session.constructionRuntime ??= createConstructionAutomationMacroRuntime(),
        powerCertificate: session.constructionPowerCertificate,
        contract: session.contract,
      },
    );
    session.pendingConstructionSimulationSeconds = 0;
    if (construction.completed > 0) {
      const productionGuard = session.conservativeOnly
        ? Object.keys(session.contract.steadyStateFactorsByItem ?? {}).length > 0
          ? "普通产线继续按闭合稳态证书结算"
          : "普通产线仍受轻量物料边界保护"
        : "普通产线继续按已验证宏观合同结算";
      session.lastValidationReason = `建筑制造巨构按真实库存递归完成 ${construction.completed.toLocaleString("zh-CN")} 件；${productionGuard}`;
    }
    updateConstructionSummary(session, construction.completed);
    throwIfMacroInterrupted(options);
    if (research.completedFiniteTechIds.length > 0 || research.completedInfiniteLevels.length > 0) {
      session.lastValidationReason = `科研边界完成：有限科技 ${research.completedFiniteTechIds.length} 项，无限科技 ${research.completedInfiniteLevels.length} 级`;
    }
    const combinedConservationFailure = validatePureIdleCombinedSettlementConservation(
      session.conservationCheckpoint!,
      session.candidate,
    );
    if (combinedConservationFailure) {
      // The Worker remains an isolated speculative authority until it emits a
      // finalized envelope. Reject the entire candidate here; the main thread
      // retains its last acknowledged checkpoint and must rebuild the Worker.
      session.phase = "failed";
      session.validationFailures += 1;
      session.degradedReason = `最终物资守恒门禁拒绝候选：${combinedConservationFailure}`;
      session.lastValidationReason = session.degradedReason;
      throw new Error(session.degradedReason);
    }
    session.settledWallSeconds = powerBoundaryReached
      ? targetWallSeconds - deferredPowerBoundaryWallSeconds
      : targetWallSeconds;
    session.settledSimulationSeconds += exactSimulationSeconds + committedMacroSimulationSeconds;
    if (powerBoundaryReached && session.settledWallSeconds + 1e-9 < targetWallSeconds) {
      const recalibration = !storageBoundary || storageReplayRemaining >= PURE_IDLE_MACRO_CALIBRATION_SECONDS
        ? recalibrateAfterPowerBoundary(session, targetWallSeconds)
        : null;
      if (storageBoundary && recalibration !== null) {
        session.storageReplaySimulationSeconds = storageReplayUsed + PURE_IDLE_MACRO_CALIBRATION_SECONDS;
      }
      const continueStorageReplay = storageBoundary && recalibration === "frozen" &&
        session.powerTail.storageDispatchDetected;
      if ((recalibration === "productive" || continueStorageReplay) &&
        session.settledWallSeconds + 1e-9 < targetWallSeconds) {
        return advancePureIdleMacroInterval(session, targetWallSeconds, options);
      }
      const remainingWallSeconds = Math.max(0, targetWallSeconds - session.settledWallSeconds);
      if (remainingWallSeconds > 1e-9) {
        refreshTimeWarpPowerSnapshotInPlace(session.candidate);
        const fallbackMultiplier = Math.max(1, getEffectiveSimulationMultiplier(session.candidate));
        const timeOnlySimulationSeconds = remainingWallSeconds * fallbackMultiplier;
        if (recalibration === null && session.powerBoundaryRecalibrations <
          PURE_IDLE_POWER_BOUNDARY_RECALIBRATION_LIMIT) {
          const replaySimulationSeconds = storageBoundary
            ? Math.min(timeOnlySimulationSeconds, storageReplayRemaining)
            : timeOnlySimulationSeconds;
          const terminalBeforeExact = capturePureIdleTerminalSnapshot(session.candidate);
          session.candidate = advanceExactSimulationWindowWithConstructionReceipt(
            session.candidate,
            replaySimulationSeconds,
            replaySimulationSeconds / fallbackMultiplier,
            session.conservationCheckpoint!,
          );
          const unprovenSeconds = timeOnlySimulationSeconds - replaySimulationSeconds;
          session.candidate.elapsedSeconds += unprovenSeconds;
          if (storageBoundary) session.storageReplaySimulationSeconds = storageReplayUsed + replaySimulationSeconds;
          session.currentRate = rateBetween(
            terminalBeforeExact,
            capturePureIdleTerminalSnapshot(session.candidate),
            Math.max(1e-9, timeOnlySimulationSeconds),
          );
          session.lastValidationReason = unprovenSeconds > 1e-9
            ? "储能的有界精确结算额度已用完；未证明的尾段只推进时钟"
            : "剩余墙钟不足以建立新的 30 秒宏观证书；已通过真实引擎精确推进到请求边界";
        } else {
          session.candidate.elapsedSeconds += timeOnlySimulationSeconds;
          session.currentRate = {
            dysonGenerationKw: 0,
            whiteMatrixProduced: 0,
            rocketsLaunched: 0,
            sailsAbsorbed: 0,
            structurePoints: 0,
            shellSails: 0,
            sailsInOrbit: 0,
            activityDelivered: {},
          };
          if (recalibration === null) {
            session.lastValidationReason =
              `供电边界重校准已达到 ${PURE_IDLE_POWER_BOUNDARY_RECALIBRATION_LIMIT} 次上限；剩余时间只推进时钟`;
          }
        }
        session.settledWallSeconds = targetWallSeconds;
        session.settledSimulationSeconds += timeOnlySimulationSeconds;
        session.actualMultiplier = fallbackMultiplier;
      }
    } else if (applied.exactSimulationSeconds && !session.conservativeOnly) {
      // A finite-resource or transport boundary changed the sustainable tail.
      // Recalibrate once from the exact committed state so future calls do not
      // repeatedly replay an already-crossed boundary.
      try {
        const recalibrated = calibrate(session.candidate);
        session.contract = recalibrated.contract;
        session.constructionPowerCertificate = recalibrated.constructionPowerCertificate;
        session.researchLedger = recalibrated.researchLedger;
        if (recalibrated.rocketLedger) session.rocketLedger = recalibrated.rocketLedger;
        else delete session.rocketLedger;
        session.rocketLaunchRemaindersBySystem = {};
        session.powerTail = recalibrated.powerTail;
        session.powerRemainingSimulationSeconds = recalibrated.powerTail.maximumSimulationSeconds;
        session.researchRemainder = 0n;
        session.researchInflowRemainders = {};
        session.conservativeIntegerRemainders = {};
        session.conservativeDecimalRemainders = {};
        session.currentRate = recalibrated.rate;
        session.contractVersion += 1;
        session.calibrationWindowsCompleted += 3;
        session.calibrationCheckpoint = {
          baseWallSeconds: session.settledWallSeconds,
          baseSimulationSeconds: session.settledSimulationSeconds,
          wallSeconds: recalibrated.calibrationWallSeconds,
          simulationSeconds: PURE_IDLE_MACRO_CALIBRATION_SECONDS,
          candidate: recalibrated.calibratedState,
        };
        session.lastValidationReason = "有限资源或物流边界已由普通模拟跨越，后续宏观合同已重建";
      } catch (error) {
        session.lastValidationReason = error instanceof Error
          ? `边界后重校准失败：${error.message}`
          : "边界后重校准失败，下一结算段将继续使用精确保护";
      }
    }
    const postBoundaryConservationFailure = validatePureIdleCombinedSettlementConservation(
      session.conservationCheckpoint!,
      session.candidate,
    );
    if (postBoundaryConservationFailure) {
      session.phase = "failed";
      session.validationFailures += 1;
      session.degradedReason = `供电边界处理后的最终物资守恒门禁失败：${postBoundaryConservationFailure}`;
      session.lastValidationReason = session.degradedReason;
      throw new Error(session.degradedReason);
    }
    refreshDysonGenerationSnapshot(session.candidate);
    refreshTimeWarpPowerSnapshotInPlace(session.candidate);
    session.actualMultiplier = Math.max(1, getEffectiveSimulationMultiplier(session.candidate));
    session.computationDurationMs = Math.max(0,
      macroNow() - operationStartedAt);
    if (!session.conservativeOnly && session.mode === "stable" && session.nextValidationAtWallSeconds !== null &&
      session.settledWallSeconds + 1e-9 >= session.nextValidationAtWallSeconds) {
      const crossedValidations = Math.floor(
        (session.settledWallSeconds - session.nextValidationAtWallSeconds) /
        PURE_IDLE_MACRO_VALIDATION_WALL_SECONDS,
      ) + 1;
      runShadowValidation(session, options);
      if (crossedValidations > 1) {
        session.lastValidationReason = `${session.lastValidationReason ?? "影子校验已完成"}；休眠期间 ${crossedValidations - 1} 次历史校验已合并`;
      }
      session.nextValidationAtWallSeconds += crossedValidations * PURE_IDLE_MACRO_VALIDATION_WALL_SECONDS;
    }
  }
}

/** Worker path: finish deterministic settlement before transferable serialization. */
export function finalizePureIdleMacroCandidate(
  session: PureIdleMacroSession,
  targetWallSeconds: number,
  options: PureIdleMacroOperationOptions = {},
): { state: GameState; summary: PureIdleMacroSummary } {
  throwIfMacroInterrupted(options);
  advancePureIdleMacroSession(session, targetWallSeconds, options);
  if (session.mode !== "replication") {
    const combinedConservationFailure = validatePureIdleCombinedSettlementConservation(
      session.conservationCheckpoint!,
      session.candidate,
    );
    if (combinedConservationFailure) {
      session.phase = "failed";
      session.validationFailures += 1;
      session.degradedReason = `最终物资守恒门禁拒绝候选：${combinedConservationFailure}`;
      session.lastValidationReason = session.degradedReason;
      throw new Error(session.degradedReason);
    }
  }
  session.phase = "finalizing";
  session.candidate.timeWarp = {
    ...session.candidate.timeWarp,
    enabled: false,
    pendingSimulationSeconds: 0,
    pendingWallSeconds: 0,
    effectiveMultiplier: session.candidate.settings.simulationSpeed,
    requiredPowerKw: 0,
    allocatedPowerKw: 0,
  };
  throwIfMacroInterrupted(options);
  const summary = summarizePureIdleMacroSession(session);
  return { state: session.candidate, summary };
}
