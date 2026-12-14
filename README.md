# AMEMARU: LOST CONNECTION 公式サイト

Minecraft MMORPG「AMEMARU: LOST CONNECTION」の公式ポータルサイトです。

- 作り方：フェーズごとにブランチで作り、プルリクエストで確認してから `main` に入れます。
- `main` に入った内容は、GitHub Actions が Firebase に公開します（「公開のしくみ」）。
- Firebase の準備のしかたは、別の「Firebase 準備ガイド」にまとめています。

> この README は作りながら書き足しています。運用の手順（階層の解放、MODパックの更新、予算アラートなど）は、フェーズ4・5で追記します。

## 使っているもの

| もの | 版・内容 |
| --- | --- |
| Node.js | 22.22 以上 |
| 画面 | React 19 + TypeScript + Vite、React Router |
| スタイル | CSS Modules + CSS変数（`src/styles/tokens.css`） |
| Firebase | Firestore（公開ページは Firestore Lite）、Storage、Authentication、Hosting、App Check |
| テスト | Vitest、`@firebase/rules-unit-testing`（Security Rules） |
| Java | 21（Firebase Emulator を動かすときだけ） |

## 手元で動かす

```
npm ci                 … 必要なパッケージを入れる
npm run emulators      … Firebase Emulator を起動する（別の画面で動かしたままにする）
npm run dev:emu        … Emulator につないでサイトを起動する（http://localhost:5173）
```

本番の Firebase につないで動かすときは `npm run dev` です（`.env.production` が必要）。

## 確認のコマンド

```
npm run typecheck      … 型チェック
npm run lint           … 書き方のチェック
npm run check:words    … ネタバレの禁止語のチェック
npm test               … 単体テスト
npm run emulators:test … Emulator の中で Security Rules のテスト
npm run build          … 本番用にビルド（dist/ に出力）
```

GitHub に push すると、上のチェックがすべて GitHub Actions で動きます（`.github/workflows/ci.yml`）。

## 設定値

| ファイル | 内容 |
| --- | --- |
| `.env.emulator` | Emulator 用の設定（本物のプロジェクトにはつながらない） |
| `.env.production` | 本番の Firebase の設定値（公開してよい値。Firebase の準備のあとに追加） |

## 公開のしくみ

| きっかけ | 動くもの | 内容 |
| --- | --- | --- |
| どのブランチでも push | `ci.yml` | 型チェック・ビルド・禁止語チェック・ルールのテスト |
| プルリクエスト | `preview.yml` | 確認用のプレビューURL（7日間有効）を作り、プルリクエストに書き込む |
| `main` に入る | `deploy.yml` | 本番に公開（Hosting・Firestore のルールとインデックス・Storage のルール） |

公開には、リポジトリの Secrets に `FIREBASE_SERVICE_ACCOUNT`（デプロイ用の鍵）が必要です。登録されるまでは、プレビューと公開は何もせずに終わります。

## ネタバレの禁止語のチェック

物語の決まりで、指定の日までサイトに出してはいけない言葉があります（例：「リンク・コア」は4日目まで）。
`npm run check:words` が、画面の文言（`src/`）と公開するデータに禁止語がないかを調べます。言葉の一覧は `scripts/check-banned-words.mjs` にあります。
階層・ボス・ギミックのデータは、解放日時になるまで Security Rules で読めないので、対象外です。

## フォルダの構成

```
src/
├─ main.tsx              入り口
├─ router.tsx            URL とページの対応
├─ components/layout/    ヘッダー・フッター・共通の枠
├─ components/ui/        準備中・読み込み中・エラーなどの部品
├─ pages/                公開ページ
├─ admin/                管理画面（公開ページとは別のファイルとして読み込む）
├─ lib/                  Firebase への接続・日付など
└─ styles/               デザイントークンと共通のスタイル
tests/rules/             Security Rules のテスト
scripts/                 禁止語のチェックなどの道具
firestore.rules          Firestore のセキュリティルール
storage.rules            Storage のセキュリティルール
firebase.json            Hosting・Emulator の設定
```

## 権利について

このリポジトリには、ライセンスを付けていません。中のコード・絵・文章の権利は、すべて作者にあります。
