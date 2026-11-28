<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Architecture Decisions

- **NGO catalog and live data split**: Static directory metadata for the 20 Subang Jaya NGOs lives in `src/data/subang-ngos.ts` with local bundled imagery, while mutable shift bookings, live wishlists, pledges, and NGO organization registrations live in Lovable Cloud tables — keeps map and directory instant on first paint while persisting real volunteer and donation state.
- **Role-gated NGO portal and dashboard**: Roles live in `public.user_roles` (checked via `has_role` security-definer function) and NGO registration runs through `registerNgoPortalAccount` server function — prevents client-side privilege escalation while enforcing NGO-only access to the report dashboard.
- **Claude via Lovable AI Gateway**: All Claude Sonnet 5.5 calls (`parseWhatsAppNeedsWithClaude`, `draftImpactReportWithClaude`) execute inside `createServerFn` handlers with `@lovable.dev/ai-gateway` and require verified `'ngo'` role — keeps gateway credentials server-only and restricts AI operations to registered NGOs.
