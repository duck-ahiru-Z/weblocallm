import { reason } from "./recommend";
import { test, expect } from "vitest";
import {
  catalog,
  models,
  available,
  shortage,
  compatible,
  type Device,
} from "./models";
const d: Device = {
  CPU: true,
  GPU: false,
  WebGPU: false,
  features: undefined,
  vendor: undefined,
  maxBuffer: undefined,
  GB: undefined,
  cores: 4,
  usage: 10,
  quota: 100,
};
test("重複IDを拒否", () =>
  expect(catalog.safeParse([...models, models[0]]).success).toBe(false));
test("形式違いを拒否", () =>
  expect(catalog.safeParse([{ ...models[0], format: "MLC" }]).success).toBe(
    false,
  ));
test("非対応を容量より優先", () =>
  expect(reason(models[1], d)).toContain("非対応"));
test("保存済みなら取得用の空き容量は不要", () => {
  expect(reason(models[0], d)).toContain("容量不足");
  expect(reason(models[0], d, true)).toContain("実行できる見込み");
});
test("診断前は断定しない", () => expect(reason(models[0])).toBe("判定不能"));
test("容量不明と空きなしを区別する", () => {
  expect(available({ ...d, usage: undefined })).toBeUndefined();
  expect(available({ ...d, quota: 0 })).toBe(0);
  expect(shortage(models[0], { ...d, quota: undefined })).toBeUndefined();
  expect(shortage(models[0], { ...d, quota: 100000010 })).toBe(6);
});
test("GPUがあっても必要な機能がなければ非対応", () => {
  expect(
    compatible(
      { ...models[1], features: ["shader-f16"] },
      { ...d, GPU: true, features: [] },
    ),
  ).toBe(false);
});

test("同じモデルのCPU版とGPU版を区別して数える", () => {
  const qwen = models.filter((m) => m.base === "Qwen2.5-0.5B-Instruct");
  expect(new Set(qwen.map((m) => m.engine))).toEqual(new Set(["CPU", "GPU"]));
});
test("CPU配布先は固定リビジョンの単一ファイル", () => {
  for (const m of models.filter((m) => m.engine === "CPU")) {
    expect(m.revision).toMatch(/^[0-9a-f]{40}$/);
    expect(m.url).toContain("/resolve/" + m.revision + "/");
    expect(m.url).toMatch(/\.gguf$/);
  }
});
test("少メモリ端末では大きな日本語モデルに注意を表示", () => {
  const jp = models.find((m) => m.id === "lfm-jp")!;
  expect(reason(jp, { ...d, GB: 2 }, true)).toContain("負荷が高い");
});
