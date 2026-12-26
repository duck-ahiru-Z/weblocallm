import { diagnose, type Model } from "./models";
export type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};
export const defaults = {
  temperature: 0.7,
  top_p: 0.95,
  max_tokens: 128,
  system: "",
};
export type Settings = typeof defaults;
type Progress = (s: string) => void;
export interface Engine {
  supported(): Promise<boolean>;
  cached(): Promise<boolean>;
  remove(): Promise<void>;
  acquire(p: Progress): Promise<void>;
  load(p: Progress): Promise<void>;
  stream(
    messages: Message[],
    s: Settings,
    emit: Progress,
  ): Promise<number | undefined>;
  stop(): void;
  release(): Promise<void>;
}
export async function engine(m: Model): Promise<Engine> {
  const supported = async () => (await diagnose())[m.engine];
  const abort = new AbortController();
  if (m.engine === "CPU") {
    const { Wllama, ModelManager } = await import("@wllama/wllama");
    const manager = new ModelManager();
    const find = async () =>
      (await manager.getModels()).find((x) => x.url === m.url);
    let cpu: InstanceType<typeof Wllama> | undefined;
    return {
      supported,
      cached: async () => (await find())?.validate() === "valid",
      async remove() {
        await (await find())?.remove();
      },
      async acquire(p) {
        await manager.downloadModel(m.url, {
          signal: abort.signal,
          progressCallback: ({ loaded, total }) =>
            p(Math.round((100 * loaded) / total) + "%"),
        });
      },
      async load() {
        const model = await find();
        if (model?.validate() !== "valid")
          throw Error("モデルを取得してください");
        cpu = new Wllama({ default: location.origin + "/wllama.wasm" });
        await cpu.loadModel(model, {
          n_ctx: m.context,
          n_threads: 1,
          n_gpu_layers: 0,
        });
      },
      async stream(messages, { temperature, top_p, max_tokens }, emit) {
        if (!cpu) throw Error("未読込");
        let tokens: number | undefined;
        await cpu.createChatCompletion({
          messages,
          temperature,
          top_p,
          max_tokens,
          abortSignal: abort.signal,
          stream: true,
          onData(chunk) {
            const t = chunk.choices[0]?.delta.content;
            if (t) emit(t);
            if (chunk.timings) tokens = chunk.timings.predicted_n;
            if (chunk.usage) tokens = chunk.usage.completion_tokens;
          },
        });
        return tokens;
      },
      stop() {
        abort.abort();
      },
      async release() {
        await cpu?.exit();
        cpu = undefined;
      },
    };
  }
  const lib = await import("@mlc-ai/web-llm");
  let worker: Worker | undefined,
    gpu: InstanceType<typeof lib.WebWorkerMLCEngine> | undefined;
  async function load(p: Progress) {
    worker = new Worker(new URL("./gpu.worker.ts", import.meta.url));
    gpu = new lib.WebWorkerMLCEngine(worker, {
      initProgressCallback: (r) => p(r.text),
    });
    await Promise.race([
      gpu.reload(m.name),
      new Promise<never>((_, reject) => {
        abort.signal.onabort = () => reject(Error("中断"));
        worker?.addEventListener(
          "error",
          () => reject(Error("GPU Worker エラー")),
          { once: true },
        );
      }),
    ]);
  }
  return {
    supported,
    cached: () => lib.hasModelInCache(m.name),
    remove: () => lib.deleteModelAllInfoInCache(m.name),
    acquire: load,
    load,
    async stream(messages, { temperature, top_p, max_tokens }, emit) {
      if (!gpu) throw Error("未読込");
      let tokens: number | undefined;
      const chunks = await gpu.chat.completions.create({
        messages,
        temperature,
        top_p,
        max_tokens,
        stream: true,
        stream_options: { include_usage: true },
      });
      for await (const chunk of chunks) {
        const t = chunk.choices[0]?.delta.content;
        if (t) emit(t);
        if (chunk.usage) tokens = chunk.usage.completion_tokens;
      }
      return tokens;
    },
    stop() {
      abort.abort();
      gpu?.interruptGenerate();
    },
    async release() {
      worker?.terminate();
      gpu = undefined;
    },
  };
}
