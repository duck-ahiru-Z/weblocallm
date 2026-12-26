# モデル追加

src/models.ts の models 配列へ追加し、catalog.parse で検証する。ID は英小文字、数字、ハイフンで一意にする。量子化違いは別 ID で管理し、種類数はベースモデルごとに数える。verified は実機で取得・生成した後にだけ true にする。不明な日付・メモリ・地域は null。対応言語は代表例。context はアプリの実行枠で、最大仕様とは限らない。

- CPU は単一の GGUF ファイル。Hugging Face のファイル一覧からリビジョン、容量、ライセンスを確認。SmolLM2 の配布ファイルは 105,454,432 バイト。
- GPU は WebLLM の prebuiltAppConfig.model_list にある model_id を name にする。Qwen の約290 MB は配布リポジトリのファイル合計の概算。別途ランタイム通信あり。memoryMB は WebLLM の vram_required_MB。配布先はライブラリ側で決まる。
- 現在は両モデル共通の生成設定のみ。新しい形式や設定を追加するときはアダプターと画面の対応も確認。モデル本体は Git に入れない。

[CPU 配布元](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF) / [GPU 配布元](https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f32_1-MLC)
