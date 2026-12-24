# crates/hypha-categories

Notes for this folder. Rules for the whole repo are in the root `CLAUDE.md`.

- `hypha-categories` (design note 0022): product categories (`pcat_…`), a plain tree by parent pointer. Its rules (no cycles, the `max_depth` setting, dense sibling positions) span categories, so commands check them on a `CategoryTree` built from `list_all` and stage the category with its renumbered siblings in one batch. Membership is set-based like publications, with events. Handles and descriptions are core's `Handle` and `Description`, shared with products. `hypha-merchandising` sets a category's image with its asset usage.
