# Web Local LLM

ブラウザだけで小型の言語モデルを試せる静的アプリです。最初の検証には Chrome の最新版と十分な空き容量のある端末を推奨します。

## 開発
Node.js 24 と pnpm 11.25.0 で以下を実行します。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[チャット](http://localhost:3000/chat/)で CPU の「取得」を押し、完了後に「質問例」→「送信」を選びます。SmolLM2 は英語向けです。日本語を試す場合、GPUなしなら CPU の Qwen2.5（約492 MB）か LFM2.5-JP（約731 MB）、WebGPU 対応なら GPU の Qwen2.5（約290 MB）を選べます。比較する場合は2件を取得し、天秤比較で左右のモデルを指定してください。モデルは初回操作時に外部から取得します。回答の正確性は保証されません。

pnpm build で out/ に出力し、pnpm exec serve out で確認できます。配信には HTTPS または localhost を使用してください。公開は未実施です。

## 開発資料
[要件](docs/REQUIREMENTS.md) · [設計](docs/ARCHITECTURE.md) · [工程](docs/ROADMAP.md) · [進捗](docs/PROGRESS.md) · [モデル](docs/MODEL_GUIDE.md) · [画面](docs/DESIGN_GUIDE.md) · [検証](docs/TESTING.md) · [通信と保存](docs/PRIVACY.md) · [規約](AGENTS.md)

## 動作確認
「ストレージ管理」で保存状態を再確認できます。使用量と空きはこのサイトに対するブラウザの概算で、実際のディスク空きやVRAMを表しません。取得済みのカードで「動作確認」を押すと、短い固定質問で生成し、成功時に読込と生成の合計秒数を表示します。正答率を測る機能ではありません。検証結果は再読み込みで消えます。
