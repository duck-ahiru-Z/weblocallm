"use client";
import { useState } from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import { routes } from "./routes";
import {
  models,
  reason,
  compatible,
  shortage,
  available,
  type Model,
} from "./models";
import { defaults } from "./engine";
import {
  useApp,
  manage,
  probe,
  rescan,
  ask,
  set,
  reset,
  editHistory,
  download,
  benchmark,
  star,
} from "./store";
function Details({ data }: { data: object }) {
  return (
    <dl>
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v == null ? "不明" : String(v) || "なし"}</dd>
        </div>
      ))}
    </dl>
  );
}
function ModelCard({ m }: { m: Model }) {
  const { device, saved, busy, passed, checks } = useApp();
  const supported = compatible(m, device);
  return (
    <article data-saved={saved[m.id]}>
      <small>
        {m.engine} · {m.format} · 約 {m.mb} MB ·{" "}
        {m.languages.includes("ja") ? "日本語対応" : "英語向け"} · {m.license}
      </small>
      <h3>
        <Link href={"/models/" + m.id}>{m.name}</Link>
      </h3>
      {m.description}
      <p>事前判定 · {reason(m, device, saved[m.id])}</p>
      {saved[m.id] && (
        <p>
          この端末 ·{" "}
          {checks[m.id] ?? (passed.includes(m.id) ? "生成成功" : "未確認")}
        </p>
      )}
      {saved[m.id] ? (
        <>
          保存済み{" "}
          <button disabled={busy || !supported} onClick={() => probe(m)}>
            動作確認
          </button>
          {supported && (
            <Link href="/chat" onClick={() => set({ selected: m })}>
              使う
            </Link>
          )}{" "}
          <button
            disabled={busy}
            onClick={() =>
              confirm("モデルを削除しますか？") && manage([m], true)
            }
          >
            削除
          </button>
        </>
      ) : (
        <>
          {saved[m.id] === undefined ? "保存状態不明 " : "未取得 "}
          <button
            disabled={busy || !supported || !!shortage(m, device)}
            onClick={() => manage([m])}
          >
            取得
          </button>
        </>
      )}
    </article>
  );
}
function size(bytes?: number) {
  if (bytes == null) return "不明";
  return bytes >= 1e9
    ? (bytes / 1e9).toFixed(2) + " GB"
    : (bytes / 1e6).toFixed(1) + " MB";
}
function Catalog({ id, storage }: { id?: string; storage: boolean }) {
  const { saved, device, busy } = useApp();
  const [q, query] = useState(""),
    [filter, choose] = useState("すべて");
  const fav = useApp((s) => s.favorites);
  const list = models
    .filter(
      (m) =>
        (!id || m.id === id) &&
        JSON.stringify(m).toLowerCase().includes(q.toLowerCase()) &&
        ({
          日本語重視: m.languages.includes("ja"),
          国産: m.country === "JP",
          取得済み: saved[m.id],
          お気に入り: fav.includes(m.id),
          対応端末: compatible(m, device),
          CPU: m.engine === "CPU",
          GPU: m.engine === "GPU",
        }[filter] ??
          ["すべて", "軽さ重視", "パラメータ順", "新着順"].includes(filter)),
    )
    .sort((a, b) =>
      storage
        ? Number(!!saved[b.id]) - Number(!!saved[a.id])
        : filter === "軽さ重視"
          ? a.mb - b.mb
          : filter === "パラメータ順"
            ? a.paramsM - b.paramsM
            : filter === "新着順"
              ? (b.release || "").localeCompare(a.release || "")
              : 0,
    );
  return (
    <>
      {storage ? (
        <>
          <h2>空き容量 約 {size(available(device))}</h2>
          {device?.quota != null &&
            device.quota > 0 &&
            device.usage != null && (
              <progress
                aria-label="ストレージ使用量"
                value={device.usage}
                max={device.quota}
              />
            )}
          <p>
            使用中 {size(device?.usage)} / 上限 {size(device?.quota)}
          </p>
          <p>
            このサイトがブラウザで使える容量の概算です。端末全体の空き容量やGPUメモリとは異なります。
          </p>
          <p>
            CPU {device ? (device.CPU ? "対応" : "非対応") : "確認中"} · WebGPU{" "}
            {device
              ? device.GPU
                ? device.vendor || "対応"
                : "利用不可"
              : "確認中"}
          </p>
          <button disabled={busy} onClick={rescan}>
            保存状態を再確認
          </button>
          <button
            disabled={busy || !models.some((m) => saved[m.id])}
            onClick={() =>
              confirm("全モデルを削除しますか？") && manage(models, true)
            }
          >
            全モデル削除
          </button>
          <h2>
            保存済み {models.filter((m) => saved[m.id]).length} /{" "}
            {models.length} 件
          </h2>
          <p>
            「動作確認」は短いテスト質問で実際に生成します。会話履歴には残りません。結果はページの再読み込みまで表示されます。
          </p>
        </>
      ) : (
        !id && (
          <>
            <input
              placeholder="名前・開発元・用途"
              aria-label="モデル検索"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <select
              aria-label="絞り込み"
              onChange={(e) => choose(e.target.value)}
            >
              {"すべて 軽さ重視 パラメータ順 新着順 日本語重視 国産 CPU GPU 取得済み 対応端末 お気に入り"
                .split(" ")
                .map((x) => (
                  <option key={x}>{x}</option>
                ))}
            </select>
          </>
        )
      )}
      {!id && (
        <p>
          {new Set(list.map((m) => m.base)).size}種類 · 配布形式を含めて
          {list.length}件
        </p>
      )}
      {!list.length && <p>該当するモデルはありません</p>}
      {list.map((m) => (
        <section key={m.id}>
          <ModelCard m={m} />
          {!storage && (
            <button
              aria-pressed={fav.includes(m.id)}
              onClick={() =>
                star(
                  fav.includes(m.id)
                    ? fav.filter((x) => x !== m.id)
                    : [...fav, m.id],
                )
              }
            >
              お気に入り{fav.includes(m.id) ? "解除" : "追加"}
            </button>
          )}
          {id && <Details data={m} />}
        </section>
      ))}
    </>
  );
}
function Answer({ text }: { text: string }) {
  return (
    <div className="answer">
      <Markdown skipHtml disallowedElements={["img", "a"]} unwrapDisallowed>
        {text}
      </Markdown>
      <button onClick={() => navigator.clipboard.writeText(text)}>
        コピー
      </button>
    </div>
  );
}
function Settings() {
  const { settings: s, busy } = useApp();
  return (
    <details>
      <summary>生成設定</summary>
      <fieldset disabled={busy}>
        {(["temperature", "top_p", "max_tokens"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              type="number"
              min={k === "max_tokens" ? 1 : 0.01}
              max={k === "max_tokens" ? 512 : 1}
              step={k === "max_tokens" ? 1 : 0.01}
              value={s[k]}
              onChange={(e) =>
                set({
                  settings: {
                    ...s,
                    [k]: Math.max(
                      +e.target.min,
                      Math.min(+e.target.max, +e.target.value),
                    ),
                  },
                })
              }
            />
          </label>
        ))}
        <label>
          System Prompt
          <textarea
            value={s.system}
            onChange={(e) =>
              set({ settings: { ...s, system: e.target.value } })
            }
          />
        </label>
        <button onClick={() => set({ settings: defaults })}>初期化</button>
      </fieldset>
    </details>
  );
}
function Work({ page }: { page: string }) {
  const {
    session: s,
    history,
    selected: m,
    busy,
    saved,
    privateMode,
  } = useApp();
  const [q, query] = useState(""),
    [input, type] = useState(""),
    [index, edit] = useState<number>();
  const chat = page === "chat",
    bench = page === "benchmark",
    current = s.kind === page;
  const device = useApp((state) => state.device);
  const [pair, choosePair] = useState<Model[]>(() => models.slice(0, 2));
  const list = chat ? [m] : bench ? models.filter((x) => saved[x.id]) : pair;
  const ready =
    list.length > 0 && list.every((x) => saved[x.id] && compatible(x, device));
  return (
    <>
      {chat ? (
        <>
          <select
            aria-label="モデル"
            disabled={busy}
            value={m.id}
            onChange={(e) =>
              set({ selected: models.find((x) => x.id === e.target.value)! })
            }
          >
            {models.map((x) => (
              <option value={x.id} key={x.id}>
                {x.engine} · {x.name}
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            onClick={() => {
              reset();
              type("");
              edit(undefined);
            }}
          >
            新規チャット
          </button>
          <ModelCard m={m} />
        </>
      ) : bench ? (
        <p>順次実行 · {list.map((x) => x.name).join(" → ")}</p>
      ) : (
        <fieldset disabled={busy}>
          <legend>順次比較</legend>
          {pair.map((model, i) => (
            <label key={i}>
              {i === 0 ? "左のモデル" : "右のモデル"}
              <select
                value={model.id}
                onChange={(e) => {
                  const chosen = models.find((x) => x.id === e.target.value)!;
                  const next = [...pair];
                  if (chosen === pair[1 - i]) next[1 - i] = model;
                  next[i] = chosen;
                  choosePair(next);
                }}
              >
                {models.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.engine} · {x.name} ·{" "}
                    {saved[x.id] ? "保存済み" : x.mb + " MB"}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      )}
      {!ready && (
        <p>
          <Link href="/models">モデル一覧</Link>から
          {page === "compare" ? "両方の" : ""}モデルを取得してください。
        </p>
      )}
      {current &&
        s.messages.map((x, i) =>
          x.role === "user" ? (
            <article key={i}>
              {x.content}{" "}
              {chat && (
                <button
                  disabled={busy}
                  onClick={() => {
                    type(x.content);
                    edit(i);
                  }}
                >
                  編集
                </button>
              )}
            </article>
          ) : (
            <Answer key={i} text={x.content} />
          ),
        )}
      {current && (
        <div className="results">
          {s.results.map((r) => (
            <section key={r.id}>
              <strong>
                {models.find((x) => x.id === r.id)?.engine} ·{" "}
                {models.find((x) => x.id === r.id)?.base ?? r.id}
              </strong>
              {(!chat || s.messages.at(-1)?.role === "user") && r.text && (
                <Answer text={r.text} />
              )}
              <p>
                読込 {r.load?.toFixed() ?? "—"} · TTFT{" "}
                {r.ttft?.toFixed() ?? "—"} · 生成 {r.total?.toFixed() ?? "—"} ms
              </p>
              {r.tokens ?? "—"} tokens · {r.tps?.toFixed(1) ?? "—"} TPS{" "}
              {r.tps && (
                <>
                  <meter min="0" max="50" value={r.tps} />
                  {r.tps >= 10 ? "快適" : r.tps >= 4 ? "標準" : "ゆっくり"}
                </>
              )}
            </section>
          ))}
        </div>
      )}
      {current && s.id && (
        <>
          <button onClick={() => download(s, false)}>Markdown</button>
          <button onClick={() => download(s, true)}>JSON</button>
          {chat && (
            <button
              disabled={busy || !ready}
              onClick={() => {
                const i = s.messages.findLastIndex((x) => x.role === "user");
                ask(s.messages[i].content, list, page, i);
              }}
            >
              再生成
            </button>
          )}
        </>
      )}
      <Settings />
      {bench ? (
        <p>{benchmark}</p>
      ) : (
        <>
          <button onClick={() => type("What is the capital of France?")}>
            質問例
          </button>
          <textarea
            aria-label="質問"
            placeholder="質問を入力"
            value={input}
            onChange={(e) => type(e.target.value)}
          />
        </>
      )}
      <button
        className="primary"
        disabled={busy || !ready || (!bench && !input.trim())}
        onClick={() => {
          ask(bench ? benchmark : input, list, page, index);
          type("");
          edit(undefined);
        }}
      >
        {bench ? "測定開始" : index != null ? "ここから再送信" : "送信"}
      </button>
      {!privateMode && (
        <>
          <h2>履歴</h2>
          <input
            aria-label="履歴検索"
            placeholder="履歴検索"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          {history
            .filter((x) => x.kind === page && JSON.stringify(x).includes(q))
            .map((x) => (
              <div key={x.id}>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (page === "compare") {
                      const restored = x.results.flatMap((r) =>
                        models.filter((t) => t.id === r.id),
                      );
                      if (restored.length === 2) choosePair(restored);
                    }
                    set({
                      session: x,
                      selected:
                        models.find((t) => t.id === x.results[0].id) || m,
                    });
                    edit(undefined);
                    type("");
                  }}
                >
                  {x.title} · {new Date(x.date).toLocaleString()}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    const t = prompt("名称", x.title);
                    if (t) editHistory(x, t);
                  }}
                >
                  名称変更
                </button>
                <button
                  disabled={busy}
                  onClick={() => confirm("削除しますか？") && editHistory(x)}
                >
                  削除
                </button>
              </div>
            ))}
        </>
      )}
    </>
  );
}
export default function Screen({ page, id }: { page: string; id?: string }) {
  const { device, busy, privateMode } = useApp();
  return (
    <main>
      <h1>{id ? "モデル詳細" : routes[page]}</h1>
      {!page ? (
        <>
          <h2>この端末で AI と話す</h2>
          <p>
            モデルを選んで取得すると、ブラウザ内で回答を生成できます。質問は外部へ送信しません。
          </p>
          <Link href="/device">端末を診断する →</Link>
          {models.map((m) => (
            <ModelCard key={m.id} m={m} />
          ))}
        </>
      ) : page === "device" ? (
        <>
          <Details data={device || {}} />
          {models.map((m) => (
            <ModelCard key={m.id} m={m} />
          ))}
        </>
      ) : page === "storage" || page === "models" ? (
        <Catalog storage={page === "storage"} id={id} />
      ) : page === "settings" ? (
        <>
          <label>
            テーマ
            <select
              defaultValue=""
              onChange={(e) => {
                localStorage.theme = document.documentElement.dataset.theme =
                  e.target.value;
              }}
            >
              <option disabled value="">
                選択
              </option>
              <option value="auto">端末に合わせる</option>
              <option value="light">ライト</option>
              <option value="dark">ダーク</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              disabled={busy}
              checked={privateMode}
              onChange={() => reset(!privateMode)}
            />
            シークレット（このページを再読み込みするまで履歴を保存しません）
          </label>
          <button
            disabled={busy}
            onClick={() => confirm("全履歴を削除しますか？") && editHistory()}
          >
            全履歴削除
          </button>
          <Settings />
        </>
      ) : (
        <Work page={page} />
      )}
    </main>
  );
}
