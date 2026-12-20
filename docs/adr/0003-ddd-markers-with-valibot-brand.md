# DDD のマーカー型を Valibot の `v.brand()` 積層で表す

`@pantry/domain` に `ValueObject` / `Entity` / `Aggregate` を導入し、値オブジェクト・集約ルートを型で自己文書化する。マーカーの実体は Valibot の `v.brand()` を 1 本の pipe に積んだものにし、スキーマを正本としたまま型レベルの目印を重ねる。`type-fest` の `Tagged` / `Tag` を使う案と実装・型テスト・宣言出力で比較したうえで、こちらを採った。

**Status:** accepted

## Considered Options

- **Valibot 標準 `v.brand()` の積層**（採用）— `v.pipe(schema, v.brand("ValueObject"), v.brand(name))` で `input & Brand<"ValueObject"> & Brand<name>` を作る。`Brand<TName>` は `[BrandSymbol]` 1 つを `TName` で mapped した形なので、交差しても同じキー配下でマージされ両方の名前が残る（実測で確認）。キャスト 0。
- **`type-fest` の `Tagged` / `Tag`** — 型の表示は `Tagged<number, "ValueObject", "TagId">` と読みやすいが、Valibot は出力型を pipe から導出するため、`Tagged` を出力に持つスキーマを正規の API で組み立てられない。1 箇所の `as unknown as` が必要になり、その抑制が `no-unsafe-type-assertion` の恒久的な解除になる。却下。
- **マーカーを付けない（現状維持）** — 値オブジェクトはスキーマで守られているが、`Bookmark` / `Tag` が集約ルートであることが型に出ない。却下。

## Consequences

- `ddd.ts` が `ValueObject` / `Entity<Id>` / `Aggregate<AggregateId>` と `valueObjectSchema` / `entitySchema` / `aggregateSchema` を持つ。`Aggregate` は `Entity` を継承しない（排他のマーカー）。リポジトリの port を `A extends Aggregate` で制約すれば、子エンティティを誤って単体で保存できない。
- `<name>Schema` は必ずヘルパーを通す。`v.brand()` を直接書かない。これで「スキーマはあるがマーカーが無い」状態を作れない。
- `v.brand()` の積層合成に依存しているため、`tag.test.ts` が積層結果を型レベルで固定する。Valibot が `Brand` の形を変えたら型検査が落ちる。
- `entitySchema` / `aggregateSchema` の戻り値には `MarkedSchema<...>` / `ObjectSchemaOf<...>` の明示注釈が要る。無いと Valibot の内部型名が名付けられず `TS4023` で宣言出力が落ちる。**これは望ましい失敗**で、壊れた `.d.ts` を配らずにビルドが止まる。
- 空の `ValueObject` interface のため `no-empty-interface` / `no-empty-object-type` を `ddd.ts` の 1 行だけ解除する。
- 集約の ID フィールドは `aggregateId`。DB の列名は `id` のままなので、永続化からの復元は境界で `aggregateId` へ写す。リードモデル（`bookmark-list-query` / `tag-query`）はマーカーを持たず、`id` のまま扱う。`package-boundary.test.ts` がこの分離を検査する。
- 集約は `userId` を持たない。所有者の確認はリポジトリの port が `userId` で絞り込む責務であり、集約の不変条件ではない。`deletedAt` も同じ理由で持たない（論理削除は永続化の関心事）。
