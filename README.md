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
| スタイル | CSS Modules + CSS変数（`src/styles/tokens.css`）。配色は明るい背景に濃紺の文字・青の差し色。色を変えるときは `tokens.css` の値だけを変える |
| Firebase | Firestore（公開ページは Firestore Lite）、Storage、Authentication、Hosting、App Check |
| テスト | Vitest、`@firebase/rules-unit-testing`（Security Rules）、Playwright（画面）、axe（アクセシビリティ） |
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
npm run e2e            … Emulator とダミーデータで、画面を通しで試す（公開ページ・お問い合わせ・管理画面）
npm run build          … 本番用にビルド（dist/ に出力）
npm run dev:mock       … Firebase なしで、ダミーデータだけで画面を見る（見た目の確認用）
```

GitHub に push すると、上のチェックがすべて GitHub Actions で動きます（`.github/workflows/ci.yml`）。
`npm run e2e` を手元で動かすときは、先に `npx playwright install chromium` でブラウザを入れてください。

画面を通しで試すテスト（`e2e/`）では、次のことを確かめています。

- 公開ページがエラーなく表示され、未公開・未解放のデータが通信にも出ないこと（PC とスマートフォンの幅）
- 公開ページに WCAG 2.1 の A・AA の問題がないこと（文字と背景のコントラストを含む。管理画面はコントラストだけ）
- お問い合わせを送ると問い合わせ番号が出て、内容と画像が保存されること。ロボット対策と60秒の再送信の防止
- 管理画面：ログイン、お知らせの公開と予約、MODパックの登録（ダウンロードボタンの行き先が変わる）、階の「今すぐ解放」、HOME の下書きの公開、問い合わせの対応

GitHub Actions で動かしたときのスクリーンショットは、`e2e-screenshots` ブランチに置かれます（毎回上書き。ダミーデータの画面だけです）。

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
| 手動で実行 | `seed.yml` | 本番の Firestore に初期データを入れる（MOD のリポジトリから作る。まだないものだけ。指定した項目だけの書き換えもできる） |

公開には、リポジトリの Secrets に `FIREBASE_SERVICE_ACCOUNT`（デプロイ用の鍵）が必要です。登録されるまでは、プレビューと公開は何もせずに終わります。

`seed.yml` の入力：

| 入力 | 内容 |
| --- | --- |
| `only` | 入れる範囲。`jobs/` のように `/` で終わると、その下すべて。`jobs/archer` のように終わらなければ、そのデータだけ。空ならすべて |
| `fields` | すでにあるデータは、挙げた項目だけ書き換える（例：`ultimate,status,publishAt`）。ほかの項目は管理画面で直した内容のまま。今と同じ値の項目は書き換えない。どのデータのどの項目を書き換えるかが表示される（値は表示しない） |
| `overwrite` | すでにあるデータも、まるごと置き換える（管理画面で直した内容が消える。`fields` とは一緒に使えない） |
| `dry_run` | 試しに実行する（書き込みはしない）。最初は必ずこれで確かめる |

初期データの日時は `{ "$date": "2027-01-02T18:00:00+09:00" }`（その日時）か `{ "$day": 10 }`（入れる先の「日程設定」の10日目・階層の解放時刻）で書けます。

ボスの初期データ：

- HP は、ゲームのボスの部屋と同じ計算で入れる（敵の基準のHP × 人数の補正 × サーバーの設定 `enemyHpMultiplier`・`bossHpMultiplier` の初期値）。人数の補正は、階の `hp_min_players` より少ない人数でも、その人数ぶん。「HP の補足」には、何人までこの値か・1人増えるごとにいくつ増えるかを書く。サーバーでこの設定を変えたら、`fields=hp,hpNote` で入れ直す
- 特殊スキルには、技の一覧にない合図を入れる。ただし、もう使われていない「みんなで受ける一撃」（レイドのボスだけが使う）と、よろめいた・無防備になった などの状態の合図は入れない

## 奥義の公開

奥義（各職業の上位職で覚える大技）は、公開日時になるまでサイトに出しません。

- スキルの公開状態に「公開を予約」（`status: 'scheduled'` と公開日時 `publishAt`）があります。Security Rules が、公開日時を過ぎるまで読ませないので、通信上も見えません。公開日時を過ぎると、デプロイや操作なしで職業のページに出ます（「奥義」と表示）。
- 管理画面のトップの「奥義の公開」で、すべての職業の奥義をまとめて「N日目に予約」「日時を指定して予約」「今すぐ公開」「下書きに戻す」にできます。初期データでは、10日目（日程設定の1日目から数えた10日目の、階層の解放時刻）に予約します。
- 同じ画面で、奥義より先に公開される文章（職業の説明・ほかのスキル）に奥義の名前が入っていないかを調べ、入っていれば「奥義」に置き換えられます。初期データでも、公開する文章の奥義の名前は「奥義」にしてあります。

## アップデートのしかた（amemaru の jar だけを入れ替える）

ふだんのアップデートでは、MODパックを作り直さず、MOD本体の amemaru（jar）だけを新しくします。遊ぶ人は、はじめかたのページの「amemaru をダウンロード（jar）」から jar をダウンロードし、CurseForge のプロファイルを右クリック →「フォルダを開く」→「mods」の中の古い amemaru と入れ替えます。

新しい版を出すときの手順：

1. MOD のリポジトリで jar を作る（ファイル名は `amemaru-1.20.1-<mod_version>.jar`）
2. GitHub の Releases で新しいリリースを作り、jar を添付して公開する（jar は約140MBで、Firebase には置かない）
3. Releases のページで jar のファイル名を右クリックし、「リンクのアドレスをコピー」する
4. 管理画面の「MOD本体（amemaru）」→「新しく作る」で、バージョン・コピーしたURL・ファイルサイズ・公開日・更新内容を入れ、「最新版にする」をオン、公開状態を「公開」にして保存する（ほかの版は自動で最新版ではなくなる）。URL は GitHub の Releases の jar への直接のリンクだけ受け付ける
5. サーバーの mods の jar も同じ版に入れ替えて、サーバーを起動し直す（版が違うと接続できない）
6. お知らせ（カテゴリー：アップデート）で知らせる

- jar の名前の数字（`mod_version`）が前と同じままのときは、バージョンに「0.3.0（12月24日）」のように日付を足すと、遊ぶ人が見分けられます。
- 手順の文章と画像は、管理画面の「はじめかた」の「アップデートの手順」で直せます。画像は `public/images/start/update-1.webp`〜`update-4.webp`（CurseForge と エクスプローラーの画面。アカウント名・個人のフォルダ名・広告を写さないように切り取り、押す場所を赤い枠で囲んだもの）。2026年12月24日の CurseForge（日本語の表示）で確かめた。
- MODパック（ZIP）は、はじめて遊ぶ人が CurseForge に取り込むためのもの。amemaru 以外の MOD を変えたときだけ作り直します。MODパックより新しい amemaru が登録されていると、はじめかたのダウンロード欄に「取り込んだあと amemaru を入れ替えてください」と自動で出ます。

## トレーラー動画

HOME のいちばん上に、YouTube のトレーラー動画を出せます。

- 管理画面の「HOME」の「トレーラー動画（YouTube の URL）」に、動画の URL（`https://www.youtube.com/watch?v=…` や `https://youtu.be/…`）を入れて「公開する」を押します。「限定公開」の動画でも使えます。空にすると HOME から消えます。
- はじめはサムネイルと再生ボタンだけを出し、押したときに YouTube のプレイヤー（youtube-nocookie.com）を読み込みます。ページが重くならず、押すまで YouTube の cookie も置かれません。
- HOME は1日目から誰でも見るページなので、動画にネタバレ（禁止語や、後の階・ボスの姿）が入っていないかを、載せる前に確かめます。

## お問い合わせのしくみ

| もの | 置き場所 | 読める人 |
| --- | --- | --- |
| 問い合わせの内容 | Firestore の `inquiries/{問い合わせ番号}` | 管理者だけ |
| 添付画像 | Storage の `inquiries/{問い合わせ番号}/1.png` など | 管理者だけ |

- 問い合わせ番号は `AML-YYYYMMDD-XXXXXX`（日付は日本時間、XXXXXX は紛らわしい 0・O・1・I・L を除いたランダムな6文字）。Cloud Functions を使わないので、連番ではありません。
- だれでも「作成」だけできます。必須の項目・文字数・型・カテゴリー・対応状況の初期値（`new`）は、Security Rules で確かめます（`src/data/inquiry.ts` と同じ条件）。文字数は Security Rules と同じ数え方（絵文字は2文字）です。
- 添付画像は、問い合わせを送ってから30分以内に、その問い合わせに書いたファイル名でだけ置けます（画像だけ、1枚5MBまで、3枚まで）。5MB を超える画像は、ブラウザで縮小してから送ります。
- スパム対策：ロボットだけが入力する見えない欄、送信後60秒の再送信の防止、App Check（reCAPTCHA Enterprise。Storage で有効にする）。
- 管理画面の「問い合わせ」で、一覧（種類・対応状況で絞り込み）、詳細、添付画像、対応状況（未対応・対応中・対応済み・対応不要）、管理者用メモを扱えます。
- Storage のルールが Firestore を読む（`firestore.get`）ので、Storage のサービスアカウントに「Firebase Rules Firestore Service Agent」のロールが必要です（Firebase 準備ガイドの「あとでお願いすること」）。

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
e2e/                     画面を通しで試すテスト（Playwright）
seed/dummy/              Emulator・画面確認用のダミーデータ（本文に【ダミー】）
seed/production/         本番用の初期データのうち、ネタバレのない文章の下書き
scripts/                 禁止語のチェック・初期データの投入などの道具
firestore.rules          Firestore のセキュリティルール
storage.rules            Storage のセキュリティルール
firebase.json            Hosting・Emulator の設定
```

## 権利について

このリポジトリには、ライセンスを付けていません。中のコード・絵・文章の権利は、すべて作者にあります。
