import { compatible, shortage, type Device, type Model } from "./models";

export type Check = {
  state: "running" | "success" | "failure" | "stopped";
  message: string;
};
export const priorities = ["バランス", "日本語", "軽さ"] as const;
export type Priority = (typeof priorities)[number];
type Grade = "unknown" | "unsupported" | "space" | "heavy" | "likely";
type Assessment = { grade: Grade; message: string };

export function assess(m: Model, d?: Device, saved = false): Assessment {
  if (!d) return { grade: "unknown", message: "判定不能" };
  if (!compatible(m, d)) {
    const why =
      m.engine === "CPU"
        ? "WebAssemblyまたはブラウザ内のファイル保存機能が使えません。"
        : !d.WebGPU
          ? "このブラウザではWebGPUが使えません。"
          : !d.GPU
            ? "GPUに接続できません。ブラウザのハードウェアアクセラレーションを確認してください。"
            : "GPUの必要機能が不足しています。";
    return { grade: "unsupported", message: "非対応：" + why };
  }
  const missing = shortage(m, d);
  if (!saved && missing)
    return {
      grade: "space",
      message: "容量不足：約" + missing + " MB以上の空きを追加してください。",
    };
  if (!saved && missing === undefined)
    return {
      grade: "unknown",
      message: "判定不能：保存できる空き容量が不明です。",
    };
  const cpu = m.engine === "CPU";
  if (!cpu && d.vramMB != null && m.memoryMB != null && d.vramMB < m.memoryMB)
    return {
      grade: "heavy",
      message:
        "負荷が高い可能性：入力したVRAMが推定必要量を下回ります。CPU版も検討してください。",
    };
  if (d.GB && d.GB <= 2 && (!cpu || m.mb > 300))
    return {
      grade: "heavy",
      message:
        "負荷が高い可能性：メインメモリが少なめです。より小さいCPUモデルをお試しください。",
    };
  if (cpu && d.cores && d.cores <= 2 && m.paramsM >= 1000)
    return {
      grade: "heavy",
      message:
        "負荷が高い可能性：論理コアが少なく、他の作業と同時に使うと応答が遅くなることがあります。",
    };
  return {
    grade: "likely",
    message:
      "実行できる見込み：" +
      (cpu
        ? "GPUは不要です。WebAssemblyとファイル保存機能が使えます。"
        : "WebGPUに接続できました。空きVRAMは不明です。"),
  };
}
export function reason(m: Model, d?: Device, saved = false) {
  return assess(m, d, saved).message;
}

type Context = {
  device?: Device;
  saved: Record<string, boolean | undefined>;
  checks: Record<string, Check | undefined>;
};
export function recommend(
  models: Model[],
  { device, saved, checks }: Context,
  priority: Priority,
) {
  const candidates = models.flatMap((m) => {
    const stored = saved[m.id] === true;
    const check = stored ? checks[m.id]?.state : undefined;
    const grade = assess(m, device, stored).grade;
    const japanese = m.languages.includes("ja");
    if (
      grade !== "likely" ||
      check === "failure" ||
      (!japanese && priority === "日本語")
    )
      return [];
    const verified = check === "success";
    // 目的が同じなら検証済み、保存済み、小容量の順で選ぶ。
    const preference =
      priority === "軽さ"
        ? -m.mb
        : priority === "日本語"
          ? Number(!!m.japaneseTuned)
          : Number(japanese);
    const why =
      priority === "軽さ"
        ? "候補の中でダウンロード容量が最も小さいモデルです。"
        : priority === "日本語" && preference
          ? "日本語向けに調整されています。"
          : japanese
            ? "日本語に対応しています。"
            : "この端末で使える見込みのある軽量モデルです。";
    return [
      {
        model: m,
        preference,
        verified,
        stored,
        why:
          why +
          (verified
            ? "この端末で生成に成功しました。"
            : stored
              ? "取得済みです。動作確認を試せます。"
              : priority !== "軽さ" &&
                  japanese &&
                  !(priority === "日本語" && preference)
                ? "同じ条件で容量の小さい候補です。"
                : ""),
      },
    ];
  });
  return candidates.sort(
    (a, b) =>
      b.preference - a.preference ||
      Number(b.verified) - Number(a.verified) ||
      Number(b.stored) - Number(a.stored) ||
      a.model.mb - b.model.mb,
  )[0];
}
