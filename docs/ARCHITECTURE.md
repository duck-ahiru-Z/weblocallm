# 設計
静的 App Router → 仮画面 → Zustand の操作 → 型付き推論アダプターと Dexie。モデル定義は Zod で検査。CPU は wllama 内部 Worker、GPU は WebLLM Worker に委譲する。端末判定と推薦は分離し、VRAM は推測しない。
初期版は CSS 変数でテーマを切り替え、正式デザイン受領後に表示層を交換する。Tailwind と next-intl は正式デザイン・翻訳時に再評価。計測は無効。
導入パッケージの配布情報では Next、React、Zustand、wllama、react-markdown、Zod は MIT、Dexie と WebLLM は Apache-2.0。WASM と型定義の対応を保つため同じパッケージからビルド時にコピーする。

## 技術選定の参照先
- [Next.js 静的出力](https://nextjs.org/docs/app/guides/static-exports) を採用。サーバーなしで全モデル詳細を事前生成できる。
- [WebLLM](https://webllm.mlc.ai/docs/user/advanced_usage.html) は Worker とキャッシュ管理 API を利用できる。対応するコンパイル済みモデルだけを登録する。
- [wllama](https://github.com/ngxson/wllama) は GGUF と OPFS に対応。分離ヘッダーを必要としない単一スレッドを初期構成にした。

## 推薦ルール（#7）
src/recommend.ts で事前判定と候補の順位を別々に決める。非対応、保存容量不足、容量不明の未取得モデル、高負荷の可能性、直近の実行失敗は推薦から外す。保存済みなら取得用の空き容量を要求しない。取得可能な端末情報だけで性能を保証しない。

- 概算メインメモリが2 GB以下の場合、GPU版と300 MB超のCPU版に注意を出す。CPU論理コア数が2以下で10億パラメータ以上のCPUモデルも注意対象。これは同時作業の余裕に関する暫定基準で、推論速度の測定値ではない。
- 手動入力された専用VRAMがカタログ推定値を下回る場合も注意対象。メインメモリやバッファ上限から空きVRAMを推定しない。
- バランスは日本語対応を優先。日本語は日本語対応の中で japaneseTuned のモデルを優先。軽さはファイル容量の昇順。同順位ならこの端末で生成成功、取得済み、容量が小さい順。生成品質や速度の比較ではない。
- 動作確認と通常の会話・比較・測定の結果はセッション内だけで反映。シークレットでの会話結果は反映しない。手動入力したVRAMはブラウザの永続領域には書かない。
