// This contract is only for the developer entry. Do not import it from game logic.
export const SANDBOX_KEY = "darkness.debug.v1" as const;
export type ToolCommand =
  | { kind: "invincible" | "paused"; enabled: boolean }
  | { kind: "rate"; value: 0.25 | 0.5 | 1 | 2 | 4 }
  | { kind: "wave"; number: number }
  | { kind: "gold"; amount: number }
  | { kind: "grant"; category: "gear" | "upgrade"; id: string }
  | { kind: "element"; id: string; tier: 1 | 2 | 3 | 4; form?: string; traits: readonly string[];
      attack: number; intervalMs: number; critPercent: number; critDamagePercent: number }
  | { kind: "board"; cells: readonly string[] }
  | { kind: "draw"; fixture: string }
  | { kind: "seed"; value: number }
  | { kind: "export" };

export type Sample = Readonly<{
  tick: number;
  wave: number;
  fps: number;
  frameMs: number;
  enemyCount: number;
  damagePerSecond: number;
  damageBySkill: Readonly<Record<string, number>>;
}>;

export function assertSandbox(key: string): asserts key is typeof SANDBOX_KEY {
  if (key !== SANDBOX_KEY) throw new Error("调试命令仅允许在隔离测试库中执行");
}

export interface DeveloperPort {
  readonly namespace: typeof SANDBOX_KEY;
  execute(command: ToolCommand): Promise<void>;
  sample(): Sample;
}
