# 設計
静的 App Router → 仮画面 → Zustand の操作 → 型付き推論アダプターと Dexie。モデル定義は Zod で検査。CPU は wllama 内部 Worker、GPU は WebLLM Worker に委譲する。端末判定と推薦は分離し、VRAM は推測しない。
初期版は CSS 変数でテーマを切り替え、正式デザイン受領後に表示層を交換する。Tailwind と next-intl は正式デザイン・翻訳時に再評価。計測は無効。
導入パッケージの配布情報では Next、React、Zustand、wllama、react-markdown、Zod は MIT、Dexie と WebLLM は Apache-2.0。WASM と型定義の対応を保つため同じパッケージからビルド時にコピーする。
