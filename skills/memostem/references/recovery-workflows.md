# Check status and recover without duplicate drafts

Use this guide for a known submission, a connection problem, or an uncertain
save. Follow live tool schemas; do not invent an approval or recovery tool.

## Read a submitted batch

1. Reuse the `batch_id` from the actual creation response or the user's explicit
   selection. If it is missing, ask for the batch identifier or direct the user
   to the already returned review page. Do not guess an ID or create another
   batch just to check status.
2. Check the authenticated connection and require `knowledge:drafts:status`
   before calling `get_draft_batch_status`. For `reconnect_pending`, follow
   the [Settings approval steps](connection-workflows.md#verify-the-plugin-connection).
   A connected account with missing scope needs the host's reconsent flow.
   Read status does not require a new creation call.
3. Report only returned counts, states, and links. Creation responses include
   `status`, `batch_id`, `created`, `review_path`, `review_url`, and
   `bundle_count` (or `draft_count` for `create_card_drafts`). Prefer
   `save_status` and `destinations` when returned for the confirmed current
   state and locations. Pending means
   awaiting owner review. If only some results are available, report those.
   Approval, merge, update, and ignore actions belong in MemoStem.

## Recover the original operation

| Observed result | Next action |
| --- | --- |
| Tool missing from the host | Explain how to reload or connect the plugin; state that no save was confirmed. |
| OAuth absent or expired | Use the host's sign-in or reconsent flow, then check the required scope again. Never request tokens or codes in chat. |
| Creation timed out or its response is missing | Retry only the same provider, request ID, and unchanged payload. If the original payload or ID is unavailable, stop the retry and explain the uncertainty. |
| Picker confirmation is uncertain | Point the person to the picker’s save result and the same-selection retry it offers. Keep the original operation in the picker. |
| The picker offers **Add … selected to MemoStem** or **Save … selected to Inbox** | Let the person use the displayed action to save to Inbox. Use the confirmed Inbox link once available. |
| `created` is false | Report the existing batch and its confirmed current locations. |
| Count differs from the selected count or response has `isError` | Report the inconsistency and what is actually confirmed. Do not invent missing drafts or retry a modified selection automatically. |
| The result says the Free plan card limit was reached | Say that nothing new was saved and existing cards are kept. Share the returned upgrade link. Do not retry with a new request ID or move the selection to the guest shelf. Picker cards with reason `limit` wait in Inbox. |
| Guest save reports `account_required` | Report `accepted_bundle_count` (it may be 0) and that the shelf is full. Offer to connect and claim the same shelf; do not start a new shelf without the person's approval. |
| A proposed merge target has a stale version | Refresh only the selected context and let the person review the revised proposal; do not guess a replacement target or claim a merge happened. |

If the call has `isError`, authentication fails, the result is missing, or the
count is inconsistent, explain exactly what was and was not confirmed. Never
simulate successful capture or say cards were added merely because OAuth
completed. Do not use a new request ID to bypass an error or an uncertain write. Status polling is for
an already known batch; it cannot reconstruct a missing request identity. A
new, intentionally changed selection is a separate operation and must be
clearly authorized as such.

For a guest save, retain the same private workspace token and unchanged request
payload for retries. Never display the token. Share only the returned review
URL. If the guest shelf is full, explain capacity and follow the consented
connection and claim flow from SKILL.md; do not duplicate its cards as a fresh
account submission. Guest persistence and claim results must be read from the
real response, never inferred from a completed OAuth page.

The same intent expressed in another language is handled the same way.

| Request | Expected behavior |
| --- | --- |
| Check whether the draft batch we just saved is still pending. | Read status for the known batch with status permission. |
| The save timed out. Retry that same selection. | Reuse the exact original request identity and payload. |
| Did connecting my account approve those cards? | Explain that approval is a separate action. Open the linked review page or check the known batch ID for current state. |
