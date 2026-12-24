# crates/hypha-channels

Notes for this folder. Rules for the whole repo are in the root `CLAUDE.md`.

- `hypha-channels` (design note 0020): sales channels (`chan_…`, kind `online_store` / `agentic` / `custom`), *where* products are sold, apart from markets (*to whom, at what price*). Publications are set-based channel ↔ product membership (`publish` / `channels_of`, staged with `StagePublications` and their events). A publishable key belongs to one channel and `Ctx::channel()` carries it, so storefront commands never take a channel from input; staff and secret keys have none and see everything.
