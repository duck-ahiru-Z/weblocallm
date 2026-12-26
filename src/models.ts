import { z } from "zod";
const schema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string(),
    base: z.string().min(1),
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
function gguf(repo: string, revision: string, file: string, bytes: number) {
  return {
    ...common,
    engine: "CPU",
    format: "GGUF",
    memoryMB: null,
    context: 2048,
    quant: "Q4_K_M",
    revision,
    mb: Math.ceil(bytes / 10000) / 100,
    url: "https://huggingface.co/" + repo + "/resolve/" + revision + "/" + file,
  };
}
export const models = catalog.parse([
  {
    ...common,
    verified: true,
    id: "smol",
    base: "SmolLM2-135M-Instruct",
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
    base: "Qwen2.5-0.5B-Instruct",
    family: "Qwen2.5",
    name: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
    developer: "Alibaba",
    country: "CN",
    languages: ["ja", "en", "zh"],
    description: "日本語を含む多言語での対話向け",
    paramsM: 490,
    quant: "q4f32_1",
    mb: 290,
    memoryMB: 1060.2,
    context: 4096,
    engine: "GPU",
    format: "MLC",
    revision: "main",
    url: "https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f32_1-MLC",
  },
  {
    ...gguf(
      "LiquidAI/LFM2.5-1.2B-JP-202606-GGUF",
      "448ba3f7d408c2f5c32cec8038612f7c1ed9f054",
      "LFM2.5-1.2B-JP-202606-Q4_K_M.gguf",
      730894624,
    ),
    id: "lfm-jp",
    verified: true,
    base: "LFM2.5-1.2B-JP-202606",
    name: "LFM2.5-1.2B-JP-202606",
    family: "LFM2.5",
    developer: "Liquid AI",
    country: "US",
    languages: ["ja", "en"],
    description:
      "日本語向けに調整されたモデルです。軽さを優先する場合はQwenのCPU版をお試しください",
    paramsM: 1200,
    license: "LFM 1.0",
  },
  {
    ...gguf(
      "Qwen/Qwen2.5-0.5B-Instruct-GGUF",
      "9217f5db79a29953eb74d5343926648285ec7e67",
      "qwen2.5-0.5b-instruct-q4_k_m.gguf",
      491400032,
    ),
    id: "qwen-cpu",
    verified: true,
    base: "Qwen2.5-0.5B-Instruct",
    name: "Qwen2.5-0.5B-Instruct",
    family: "Qwen2.5",
    developer: "Alibaba",
    country: "CN",
    languages: ["ja", "en", "zh"],
    description:
      "日本語対応のQwenをCPUで利用できます。GPU版とは別の取得が必要です",
    paramsM: 490,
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
export function available(d?: Device) {
  return d?.quota == null || d.usage == null
    ? undefined
    : Math.max(0, d.quota - d.usage);
}
export function compatible(m: Model, d?: Device) {
  return (
    !!d?.[m.engine] &&
    m.features.every((f) => d.features?.includes(f as GPUFeatureName))
  );
}
export function shortage(m: Model, d?: Device) {
  const free = available(d);
  return free == null ? undefined : Math.max(0, Math.ceil(m.mb - free / 1e6));
}
export function reason(m: Model, d?: Device, saved = false) {
  if (!d) return "判定不能";
  if (!compatible(m, d)) return "非対応：必要なブラウザ機能がありません";
  const missing = shortage(m, d);
  if (!saved && missing)
    return "容量不足：約" + missing + " MB以上の空きを追加してください";
  if (m.engine === "CPU") {
    if (d.GB && d.GB <= 2 && m.mb > 300)
      return "負荷が高い可能性：より小さなモデルをお試しください";
    return m.mb <= 250
      ? "おすすめ：GPU不要でダウンロードが小さいモデルです"
      : "実行できる見込み：GPU不要です。空きメモリは不明です";
  }
  if (d.GB && d.GB <= 2) return "負荷が高い可能性：端末のメモリが少なめです";
  return "実行できる見込み：WebGPUを利用できます。GPUの空きメモリは不明です";
}
