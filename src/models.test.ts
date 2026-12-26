import { test, expect } from "vitest";
import { catalog, models, reason, type Device } from "./models";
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
  expect(reason(models[0], d, true)).toContain("おすすめ");
});
test("診断前は断定しない", () => expect(reason(models[0])).toBe("判定不能"));
