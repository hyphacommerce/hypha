# crates/hypha-order-actions

Notes for this folder. Rules for the whole repo are in the root `CLAUDE.md`.

- `hypha-fulfillment` and `hypha-order-actions` (design note 0018): a `Fulfillment` (`ful_…`) is what left one location for an order, with tracking; the order counts each line's `fulfilled_quantity` and derives `fulfillment_status`. `hypha-order-actions` is the workflow that writes the fulfilment, the order and the inventory items in one batch (`fulfill`, `cancel_fulfillment`, `cancel_order`, retried on a lost race like checkout) and derives what's left to ship by location (`order_view`). Buyer emails go out through `hypha-mail`'s `Mailer` on the order and fulfilment events, when their `notify_customer` (the routes' `notify`) says so. Every store has a location: the host creates "Default" on first start.
