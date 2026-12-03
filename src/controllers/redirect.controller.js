import RemovedPath from "../models/RemovedPath.js";
import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";

/**
 * GET /api/v1/redirects?from=/projects/old-slug
 *
 * Where a URL that no longer resolves should go. 404 when nothing was ever
 * recorded for it, which is the answer the frontend needs to tell "deleted"
 * from "never existed" — only the first deserves a redirect.
 *
 * `from` is type-checked because Express parses `?from[$ne]=x` into an object,
 * and an object handed to findOne is a query operator, not a string.
 */
export const lookupRedirect = asyncHandler(async (req, res) => {
  const { from } = req.query;
  if (typeof from !== "string" || !from.startsWith("/") || from.length > 300) {
    throw ApiError.badRequest("`from` must be a path starting with /");
  }

  const row = await RemovedPath.findOne({ from }).select("to -_id").lean();
  if (!row) throw ApiError.notFound("No redirect recorded for that path");

  res.json({ success: true, data: row });
});
