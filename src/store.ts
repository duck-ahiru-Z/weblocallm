import type { Check } from "./recommend";
import { create } from "zustand";
import Dexie, { type Table } from "dexie";
import {
  models,
  diagnose,
  compatible,
  shortage,
  type Device,
  type Model,
} from "./models";
import { engine, defaults, type Engine, type Message } from "./engine";
type Result = {
  id: string;
  text: string;
  load?: number;
  ttft?: number;
  total?: number;
  tokens?: number;
  tps?: number;
};
type Session = {
  id: string;
  title: string;
  date: number;
  kind: string;
  messages: Message[];
  results: Result[];
};
const fresh = (): Session => ({
  id: "",
  title: "",
  date: 0,
  kind: "chat",
  messages: [],
  results: [],
});
const db = new Dexie("local-dialogues") as Dexie & {
  sessions: Table<Session, string>;
};
db.version(1).stores({ sessions: "id,date" });
export const useApp = create(() => ({
  session: fresh(),
  history: [] as Session[],
  saved: {} as Record<string, boolean | undefined>,
  device: undefined as Device | undefined,
  privateMode: false,
  busy: false,
  status: "",
  selected: models[0],
  settings: defaults,
  vramMB: undefined as number | undefined,
  checks: {} as Record<string, Check | undefined>,
  favorites: [] as string[],
}));
export const set = useApp.setState;
const get = useApp.getState;
let active: Engine | undefined,
  stopped = false;
export function stop() {
  stopped = true;
  active?.stop();
  set({ status: "停止処理中" });
}
export function reset(privateMode = get().privateMode) {
  set({ session: fresh(), privateMode, status: "" });
}
async function history() {
  set({ history: await db.sessions.orderBy("date").reverse().toArray() });
}
export async function refresh() {
  set({
    device: await diagnose(),
    favorites: (localStorage.getItem("favorites") || "")
      .split(",")
      .filter(Boolean),
  });
  for (const m of models) {
    let saved;
    try {
      saved = await (await engine(m)).cached();
    } catch {
      saved = undefined;
    }
    set({ saved: { ...get().saved, [m.id]: saved } });
    if (!saved) invalidate(m);
  }
  await history().catch(() => set({ status: "履歴を利用できません" }));
}
export async function editHistory(s?: Session, title?: string) {
  try {
    if (!s) await db.sessions.clear();
    else if (title) await db.sessions.update(s.id, { title });
    else await db.sessions.delete(s.id);
    if (!s || get().session.id === s.id) {
      if (title) set({ session: { ...get().session, title } });
      else reset();
    }
    await history();
  } catch {
    set({ status: "履歴の更新に失敗しました" });
  }
}
async function run(work: () => Promise<void>) {
  if (get().busy) return;
  stopped = false;
  set({ busy: true, status: "準備中" });
  try {
    await work();
    set({ status: stopped ? "停止しました" : "完了" });
  } catch (e) {
    set({
      status: stopped
        ? "停止しました"
        : "エラー：空き容量・通信・対応環境を確認して再試行してください。" +
          String(e).slice(0, 180),
    });
  } finally {
    active = undefined;
    set({ busy: false });
  }
}
const progress = (status: string) => set({ status });
function invalidate(m: Model) {
  set({
    checks: { ...get().checks, [m.id]: undefined },
  });
}
export function rescan() {
  return run(refresh);
}
export function probe(m: Model) {
  return run(async () => {
    invalidate(m);
    const record = (state: Check["state"], message: string) =>
      set({ checks: { ...get().checks, [m.id]: { state, message } } });
    let stage = "保存確認";
    record("running", "確認中");
    try {
      const device = await diagnose();
      set({ device });
      if (!compatible(m, device)) throw Error("必要なブラウザ機能がありません");
      const runtime = await engine(m);
      active = runtime;
      try {
        if (!(await runtime.cached()))
          throw Error("保存データがありません。再取得してください");
        if (stopped) return;
        stage = "読み込み";
        progress(m.name + " 読み込み中");
        const start = performance.now();
        await runtime.load(progress);
        if (stopped) return;
        stage = "生成";
        progress(m.name + " 動作確認中");
        let text = "";
        await runtime.stream(
          [{ role: "user", content: "Say hello." }],
          { ...defaults, max_tokens: 12 },
          (t) => {
            text += t;
          },
        );
        if (stopped) return;
        if (!text.trim()) throw Error("空の回答");
        record(
          "success",
          "実行成功 · 読込と生成 " +
            ((performance.now() - start) / 1000).toFixed(1) +
            " 秒",
        );
        stage = "解放";
      } finally {
        await runtime.release();
      }
    } catch (error) {
      record("failure", stage + "に失敗 · " + String(error).slice(0, 120));
      throw error;
    } finally {
      if (stopped) record("stopped", "確認を中断しました");
      await refresh();
    }
  });
}
export function manage(list: Model[], remove = false) {
  return run(async () => {
    try {
      for (const m of list) {
        if (stopped) break;
        invalidate(m);
        active = await engine(m);
        try {
          if (remove) await active.remove();
          else {
            const device = await diagnose();
            if (!compatible(m, device)) throw Error("非対応");
            if (shortage(m, device)) throw Error("保存容量不足");
            if (stopped) return;
            await active.acquire(progress);
            if (!(await active.cached())) throw Error("保存未確認");
          }
        } finally {
          await active.release();
        }
      }
    } finally {
      await refresh();
    }
  });
}
export const benchmark =
  "Explain in English how rain forms, in five sentences.";
export function ask(
  prompt: string,
  list: Model[],
  kind: string,
  index?: number,
) {
  if (!prompt.trim()) return;
  return run(async () => {
    const { settings, privateMode } = get();
    const old =
      kind === "chat" && get().session.kind === kind ? get().session : fresh();
    const messages: Message[] = [
      ...old.messages.slice(0, index),
      { role: "user", content: prompt },
    ];
    const session = {
      id: old.id || crypto.randomUUID(),
      date: Date.now(),
      title: old.title || prompt.slice(0, 40),
      kind,
      messages,
      results: list.map<Result>((m) => ({ id: m.id, text: "" })),
    };
    const publish = () =>
      set({
        session: {
          ...session,
          results: session.results.map((r) => ({ ...r })),
        },
      });
    publish();
    for (const [i, m] of list.entries()) {
      if (stopped) break;
      const r = session.results[i];
      progress(m.name + " 読込中");
      active = await engine(m);
      try {
        if (!(await active.cached()))
          throw Error("先にモデルを取得してください");
        if (stopped) break;
        const start = performance.now();
        await active.load(progress);
        r.load = performance.now() - start;
        if (stopped) break;
        progress("生成中");
        const input = messages.slice(-7);
        if (settings.system)
          input.unshift({ role: "system", content: settings.system });
        const gen = performance.now();
        r.tokens = await active.stream(input, settings, (t) => {
          r.ttft ??= performance.now() - gen;
          r.text += t;
          publish();
        });
        r.total = performance.now() - gen;
        if (r.tokens) r.tps = (r.tokens * 1000) / r.total;
        if (!stopped && !r.text.trim()) throw Error("空の回答");
        if (!stopped && !privateMode)
          set({
            checks: {
              ...get().checks,
              [m.id]: { state: "success", message: "生成成功" },
            },
          });
      } catch (error) {
        if (!stopped && !privateMode)
          set({
            checks: {
              ...get().checks,
              [m.id]: {
                state: "failure",
                message:
                  "前回の実行に失敗しました。動作確認で再試行してください。",
              },
            },
          });
        throw error;
      } finally {
        await active.release();
        publish();
      }
    }
    if (kind === "chat" && session.results[0].text)
      session.messages = [
        ...messages,
        { role: "assistant", content: session.results[0].text },
      ];
    publish();
    if (!privateMode && !stopped) {
      await db.sessions.put(session);
      await history();
    }
  });
}
export function download(s: Session, json: boolean) {
  const a = document.createElement("a");
  const body = json
    ? JSON.stringify(s, null, 2)
    : [
        "# " + s.title,
        ...s.messages.map((m) => "## " + m.role + "\n" + m.content),
        ...s.results.map(
          (r) =>
            "## " +
            r.id +
            "\n" +
            (s.kind === "chat" ? "" : r.text) +
            "\n" +
            (r.tps?.toFixed(2) ?? "—") +
            " TPS",
        ),
      ].join("\n\n");
  a.href = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
  a.download = "local." + (json ? "json" : "md");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function star(favorites: string[]) {
  localStorage.setItem("favorites", favorites.join(","));
  set({ favorites });
}
