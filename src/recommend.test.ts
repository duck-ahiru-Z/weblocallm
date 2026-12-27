import { test, expect } from "vitest";
import { models, type Device } from "./models";
import { assess, recommend } from "./recommend";
const device: Device = {
  CPU: true,
  WebGPU: true,
  GPU: true,
  cores: 8,
  GB: 8,
  vendor: undefined,
  features: [],
  maxBuffer: undefined,
  usage: 0,
  quota: 2e9,
};
const ctx = { device, saved: {}, checks: {} };
const gpu = models.find((m) => m.id === "qwen")!;
test("目的別に日本語調整、容量、両者のバランスを選ぶ", () => {
  expect(recommend(models, ctx, "日本語")?.model.id).toBe("lfm-jp");
  expect(recommend(models, ctx, "軽さ")?.model.id).toBe("smol");
  expect(recommend(models, ctx, "バランス")?.model.id).toBe("qwen");
});
test("GPUがなく論理コアが少ない場合は小型CPU版を推薦", () => {
  expect(
    recommend(
      models,
      { ...ctx, device: { ...device, GPU: false, cores: 2 } },
      "日本語",
    )?.model.id,
  ).toBe("qwen-cpu");
});
test("VRAMは手入力時のみ比較する", () => {
  expect(assess(gpu, device).grade).toBe("likely");
  expect(assess(gpu, { ...device, vramMB: 512 }).grade).toBe("heavy");
  expect(
    recommend(
      models,
      { ...ctx, device: { ...device, vramMB: 512 } },
      "バランス",
    )?.model.id,
  ).toBe("qwen-cpu");
});
test("保存容量不明または不足なら未取得モデルを推薦しない", () => {
  for (const quota of [undefined, 1]) {
    const d = { ...device, quota };
    expect(
      recommend(models, { ...ctx, device: d }, "バランス"),
    ).toBeUndefined();
    expect(
      recommend(
        models,
        { ...ctx, device: d, saved: { qwen: true } },
        "バランス",
      )?.model.id,
    ).toBe("qwen");
  }
});
test("保存済みの中でも成功した候補を優先し失敗したら除外", () => {
  const saved = { qwen: true, "qwen-cpu": true };
  for (const state of ["success", "failure"] as const) {
    const checks = { "qwen-cpu": { state, message: "結果" } };
    expect(
      recommend(models, { device, saved, checks }, "バランス")?.model.id,
    ).toBe(state === "success" ? "qwen-cpu" : "qwen");
  }
});
test("実測済みでも現在利用できないGPUは選ばない", () => {
  expect(
    recommend(
      [gpu],
      {
        device: { ...device, GPU: false },
        saved: { qwen: true },
        checks: { qwen: { state: "success", message: "成功" } },
      },
      "日本語",
    ),
  ).toBeUndefined();
});
