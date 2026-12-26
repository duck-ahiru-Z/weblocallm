# Web Local LLM

ブラウザだけで小型の言語モデルを試せる静的アプリです。最初の検証には Chrome の最新版と十分な空き容量のある端末を推奨します。

## 開発
Node.js 24 と pnpm 11.25.0 で以下を実行します。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[チャット](http://localhost:3000/chat/)で CPU の「取得」を押し、完了後に「質問例」→「送信」を選びます。SmolLM2 は英語向けです。日本語を試す場合は WebGPU 対応端末で Qwen を選びます。モデルは初回操作時に外部から取得します。回答の正確性は保証されません。

pnpm build で out/ に出力し、pnpm exec serve out で確認できます。配信には HTTPS または localhost を使用してください。公開は未実施です。

## 開発資料
[要件](docs/REQUIREMENTS.md) · [設計](docs/ARCHITECTURE.md) · [工程](docs/ROADMAP.md) · [進捗](docs/PROGRESS.md) · [モデル](docs/MODEL_GUIDE.md) · [画面](docs/DESIGN_GUIDE.md) · [検証](docs/TESTING.md) · [通信と保存](docs/PRIVACY.md) · [規約](AGENTS.md)
