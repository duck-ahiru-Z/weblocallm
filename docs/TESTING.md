# 検証方法
pnpm check → pnpm lint → pnpm test → pnpm build → pnpm e2e。Windows はインストール済み Chrome、それ以外は pnpm exec playwright install chromium が必要。CI はモデルを取得しない。Vitest は定義と判定ロジック、Playwright は静的出力に対する画面・通信テスト。

実推論は PowerShell で以下を実行する。テストごとに一時ブラウザへモデルを取得するため通信量に注意。

```powershell
$env:REAL='cpu'
pnpm e2e
$env:REAL='gpu'
pnpm e2e
$env:REAL='flows'
pnpm e2e flows.spec.ts
Remove-Item Env:REAL
```

実推論は非空の回答を確認し、文言は固定しない。メモリは Worker の終了と GPU 使用量の推移を複数回観察する。端末差、容量不足、通信断、キャッシュ破損、シークレット後の IndexedDB、画像付き Markdown の通信を追加で検証する。

#4 の追加2形式の取得・日本語での生成・順次比較・一括削除は PowerShell で $env:REAL="catalog" を設定し pnpm e2e catalog.spec.ts を実行する。約1.23 GBを取得する。終了後に Remove-Item Env:REAL で元に戻す。
