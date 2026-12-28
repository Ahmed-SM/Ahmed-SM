# live

The pictures on the profile that change after it is built:

- `moon/`: tonight's moon over the first plate, drawn each dusk for Abu Dhabi.
- `ledger/`: the ledger of approvals under the closing sheet, and its lines in `ledger/ledger.jsonl`.

This branch is one commit, replaced by the `live` workflow each time it runs. It holds pictures, not history, so do
not build on it. The code that draws them is on the default branch, in `src/live/`.
