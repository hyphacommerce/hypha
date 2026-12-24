# crates/hypha-merchandising

Notes for this folder. Rules for the whole repo are in the root `CLAUDE.md`.

- `hypha-merchandising` (design note 0014): how products are presented. Attaching media writes the product and its asset usages (`hypha-media`'s `StageAssetUsages`) in one batch; the usage → asset reference is a storage rule (`RepoError::Reference`), so an asset in use can't be deleted. Assets record `asset.updated` (the `fields` staff set: `alt`, `title`) and `asset.deleted`. Product responses are built from its `ProductView` (the product plus its media's assets).
