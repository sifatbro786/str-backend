import RemovedPath from "../models/RemovedPath.js";

/**
 * Mongoose plugin: when a document's public URL stops resolving, record where
 * it should go instead. Two events do that:
 *
 *   delete   /projects/old        →  /projects          (the index; nothing
 *                                                        better is knowable)
 *   rename   /projects/old        →  /projects/new      (a title edit re-derives
 *                                                        the slug — see the
 *                                                        findOneAndUpdate hook
 *                                                        on the model)
 *
 * Usage:  schema.plugin(rememberRemovedSlug, { base: "/projects" })
 *
 * ── CHAINS ARE FLATTENED ON WRITE ────────────────────────────────────────
 * A → B and then B deleted would otherwise leave A → B → /projects, two hops
 * for every crawler. Any row that pointed at the path that just died is
 * repointed at its replacement, so each dead URL is always exactly one hop
 * from a live page.
 *
 * ── WHAT THIS DOES NOT COVER ─────────────────────────────────────────────
 * Only the Mongoose query paths the API uses: findOneAndUpdate and
 * findOneAndDelete (findByIdAndDelete). A raw `collection.deleteOne()` or a
 * `deleteMany()` from a script bypasses them and leaves no row.
 *
 * ⚑ Failures here are swallowed after logging. The slug change has already
 * been committed by the time a post-hook runs, and turning a successful admin
 * save into a 500 because a convenience row could not be written would tell the
 * editor their change failed when it did not.
 */
export default function rememberRemovedSlug(schema, { base }) {
  const pathOf = (slug) => `${base}/${slug}`;

  const record = async (from, to) => {
    // Rows already pointing at `from` follow it to its replacement.
    await RemovedPath.updateMany({ to: from }, { $set: { to } });
    await RemovedPath.updateOne({ from }, { $set: { to } }, { upsert: true });
  };

  const safely = (label, fn) =>
    async function (...args) {
      try {
        await fn.apply(this, args);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[rememberRemovedSlug] ${label} failed: ${err.message}`);
      }
    };

  // The update has not run yet, so this is the only moment the old slug can be
  // read. Stashed on the query, which the post-hook receives as `this`.
  schema.pre(
    "findOneAndUpdate",
    safely("pre-update", async function () {
      const before = await this.model.findOne(this.getQuery()).select("slug").lean();
      this._slugBefore = before?.slug ?? null;
    })
  );

  schema.post(
    "findOneAndUpdate",
    safely("post-update", async function (doc) {
      const before = this._slugBefore;
      if (!before || !doc) return;
      // Read the slug back rather than trusting `doc`: with `new: false` the
      // callback receives the pre-update document and would never differ.
      const now = await this.model.findById(doc._id).select("slug").lean();
      if (!now?.slug || now.slug === before) return;
      await record(pathOf(before), pathOf(now.slug));
    })
  );

  schema.post(
    "findOneAndDelete",
    safely("post-delete", async function (doc) {
      if (!doc?.slug) return;
      await record(pathOf(doc.slug), base);
    })
  );
}
