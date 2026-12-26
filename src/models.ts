import { z } from "zod";
const schema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string(),
    family: z.string(),
    developer: z.string(),
    country: z.string().nullable(),
    release: z.iso.date().nullable(),
    description: z.string(),
    languages: z.array(z.string()),
    use: z.string(),
    paramsM: z.number().positive(),
    quant: z.string(),
    mb: z.number().positive(),
    memoryMB: z.number().nullable(),
    context: z.number().positive(),
    features: z.array(z.string()),
    license: z.string(),
    url: z.url().startsWith("https://"),
    revision: z.string(),
    verified: z.boolean(),
    settings: z.array(z.string()),
  })
  .and(
    z.discriminatedUnion("engine", [
      z.object({ engine: z.literal("CPU"), format: z.literal("GGUF") }),
      z.object({ engine: z.literal("GPU"), format: z.literal("MLC") }),
    ]),
  );
export type Model = z.infer<typeof schema>;
export const catalog = z
  .array(schema)
  .min(1)
  .refine((a) => new Set(a.map((m) => m.id)).size === a.length);
const common = {
  release: null,
  use: "対話",
  features: [],
  license: "Apache-2.0",
  verified: false,
  settings: ["temperature", "top_p", "max_tokens", "system"],
};
const revision = "09816acd5d99df7be770d85ea30822623dab342c";
export const models = catalog.parse([
  {
    ...common,
    verified: true,
    id: "smol",
    family: "SmolLM2",
    name: "SmolLM2-135M-Instruct",
    developer: "Hugging Face",
    country: null,
    languages: ["en"],
    description: "英語で短い質問を試す軽量モデル",
    paramsM: 135,
    quant: "Q4_K_M",
    mb: 105.46,
    memoryMB: null,
    context: 2048,
    engine: "CPU",
    format: "GGUF",
    revision,
    url:
      "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/" +
      revision +
      "/SmolLM2-135M-Instruct-Q4_K_M.gguf",
  },
  {
    ...common,
    verified: true,
    id: "qwen",
    family: "Qwen2.5",
    name: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
    developer: "Alibaba",
    country: "CN",
    languages: ["ja", "en", "zh"],
    description: "日本語を含む多言語での対話向け",
    paramsM: 500,
    quant: "q4f32_1",
    mb: 290,
    memoryMB: 1060.2,
    context: 4096,
    engine: "GPU",
    format: "MLC",
    revision: "main",
    url: "https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
  },
]);
export async function diagnose() {
  const n = navigator as Navigator & { deviceMemory?: number };
  const adapter = await n.gpu?.requestAdapter().catch(() => null);
  const disk = await n.storage?.estimate().catch(() => undefined);
  return {
    WebGPU: !!n.gpu,
    GPU: !!adapter,
    vendor: adapter?.info?.vendor,
    features: adapter ? [...adapter.features] : undefined,
    maxBuffer: adapter?.limits.maxBufferSize,
    CPU: typeof WebAssembly !== "undefined" && !!n.storage?.getDirectory,
    cores: n.hardwareConcurrency,
    GB: n.deviceMemory,
    usage: disk?.usage,
    quota: disk?.quota,
  };
}
export type Device = Awaited<ReturnType<typeof diagnose>>;
export function reason(m: Model, d?: Device, saved = false) {
  if (!d) return "判定不能";
  if (
    !d[m.engine] ||
    m.features.some((f) => !d.features?.includes(f as GPUFeatureName))
  )
    return "非対応：必要なブラウザ機能がありません";
  if (
    !saved &&
    d.quota != null &&
    d.usage != null &&
    d.quota - d.usage < m.mb * 1e6
  )
    return "容量不足：保存データを削除してください";
  if (m.engine === "CPU")
    return "おすすめ：GPU不要でダウンロードが小さいモデルです";
  if (d.GB && d.GB <= 2) return "負荷が高い可能性：端末のメモリが少なめです";
  return "実行できる見込み：WebGPUを利用できます。GPUの空きメモリは不明です";
}
