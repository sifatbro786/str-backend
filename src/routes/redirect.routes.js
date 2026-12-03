import { Router } from "express";
import * as ctrl from "../controllers/redirect.controller.js";

const router = Router();

// Public, read-only. Rows are written by the models, never through the API.
router.get("/", ctrl.lookupRedirect);

export default router;
