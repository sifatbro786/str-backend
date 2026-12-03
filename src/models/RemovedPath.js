import mongoose from "mongoose";

/**
 * A public URL that used to answer 200 and no longer does, with the path that
 * replaces it.
 *
 * ── WHY THIS COLLECTION EXISTS ───────────────────────────────────────────
 * Deleting a case study in the dashboard, or editing its title (which
 * re-derives the slug), used to turn the old URL into a bare 404. Google keeps
 * a URL in the index and keeps counting its backlinks long after it is gone, so
 * every such edit left a broken indexed page that the SEO team found weeks
 * later in Search Console and had to hand to a developer for a redirect.
 *
 * Writing the old path down at the moment it dies removes the human step. The
 * public detail page consults this collection only when the slug is not found,
 * so a live page is never affected by a stale row here.
 *
 * Rows are written by utils/rememberRemovedSlug.js, never by a request body —
 * there is no create/update/delete route. `to` is therefore always an internal
 * path this codebase produced, which is what lets the frontend redirect to it
 * without treating it as untrusted input.
 */
const removedPathSchema = new mongoose.Schema(
  {
    // "/projects/old-slug". Unique: one destination per dead URL, and it makes
    // the upsert in rememberRemovedSlug atomic instead of check-then-insert.
    from: { type: String, required: true, unique: true, trim: true, maxlength: 300 },
    // "/projects" after a delete, "/projects/new-slug" after a rename.
    to: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

export default mongoose.model("RemovedPath", removedPathSchema);
