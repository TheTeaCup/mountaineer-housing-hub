import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
  imageExtension,
  imageType,
  imageUpload,
} from "../middleware/image-upload.js";
import { deleteImages, uploadImage } from "../storage/images.js";
import { validateHousingSubmission } from "./housing-submission.js";
import { attachReviewPhotos } from "./review-photos.js";
import {
  TERMS_VERSION,
  PRIVACY_VERSION,
  validateSubmissionTerms,
  recordSubmissionTerms,
} from "./submission-terms.js";

import { getPropertyAnalytics } from "./property-analytics.js";

const MAX_REVIEW_PHOTOS = 5;

export interface CatalogDatabase {
  query: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
  execute: (
    sql: string,
    params?: unknown[],
  ) => Promise<{ affectedRows: number; insertId?: number }>;
}
export interface AccountDependencies extends CatalogDatabase {
  transaction: <T>(work: (db: CatalogDatabase) => Promise<T>) => Promise<T>;
  frontendOrigin: string;
  backendOrigin: string;
  getUser: (headers: Record<string, unknown>) => Promise<string | undefined>;
  query: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
  execute: (
    sql: string,
    params?: unknown[],
  ) => Promise<{ affectedRows: number; insertId?: number }>;
  ensureProfile: (userId: string) => Promise<string>;
  generateUsername?: () => Promise<string>;
}

export function createAccountRouter(deps: AccountDependencies) {
  const router = Router();
  router.use(async (req, res, next) => {
    if (req.method !== "GET" && req.headers.origin !== deps.frontendOrigin) {
      res.status(403).json({ message: "Request origin is not allowed." });
      return;
    }
    const userId = await deps.getUser(req.headers);
    if (!userId) {
      res.status(401).json({ message: "Please sign in." });
      return;
    }
    const users = await deps.query<{ role: string }>(
      "SELECT role FROM users WHERE id = ?",
      [userId],
    );
    res.locals.userId = userId;
    res.locals.role = users[0]?.role ?? "user";
    next();
  });

  router.get("/", async (_req, res) => {
    const username = await deps.ensureProfile(res.locals.userId);
    const users = await deps.query<{
      role: string;
      avatar_variant: string;
      avatar_palette: string;
      avatar_seed: string | null;
      onboarding_completed_at: string | null;
    }>(
      "SELECT u.role, p.avatar_variant, p.avatar_palette, p.avatar_seed, p.onboarding_completed_at FROM users u JOIN user_profiles p ON p.user_id = u.id WHERE u.id = ?",
      [res.locals.userId],
    );
    res.json({
      username,
      role: users[0]?.role ?? "user",
      avatar_variant: users[0]?.avatar_variant ?? "beam",
      avatar_palette: users[0]?.avatar_palette ?? "gold",
      avatar_seed: users[0]?.avatar_seed ?? null,
      onboarding_completed_at: users[0]?.onboarding_completed_at ?? null,
    });
  });
  router.post("/onboarding/complete", async (_req, res) => {
    await deps.ensureProfile(res.locals.userId);
    await deps.execute(
      "UPDATE user_profiles SET onboarding_completed_at = COALESCE(onboarding_completed_at, CURRENT_TIMESTAMP(3)) WHERE user_id = ?",
      [res.locals.userId],
    );
    res.json({ completed: true });
  });
  router.patch("/", async (req, res) => {
    const { avatar_variant, avatar_palette } = req.body ?? {};
    if (req.body?.username !== undefined) {
      res.status(400).json({
        message: "Usernames are generated. Use Generate new username instead.",
      });
      return;
    }
    if (
      !["beam", "marble", "bauhaus", "ring"].includes(avatar_variant) ||
      !["gold", "forest", "ocean"].includes(avatar_palette)
    ) {
      res.status(400).json({
        message: "Choose an available avatar style and color palette.",
      });
      return;
    }
    await deps.ensureProfile(res.locals.userId);
    await deps.execute(
      "UPDATE user_profiles SET avatar_variant = ?, avatar_palette = ? WHERE user_id = ?",
      [avatar_variant, avatar_palette, res.locals.userId],
    );
    res.json({ updated: true });
  });
  router.get("/submission-terms", async (_req, res) => {
    const acceptances = await deps.query<{ accepted: number | string }>(
      "SELECT EXISTS(SELECT 1 FROM user_legal_acceptances WHERE user_id = ? AND terms_version = ? AND privacy_version = ?) AS accepted",
      [res.locals.userId, TERMS_VERSION, PRIVACY_VERSION],
    );
    res.setHeader("Cache-Control", "no-store");
    res.json({
      terms_version: TERMS_VERSION,
      privacy_version: PRIVACY_VERSION,
      accepted: Number(acceptances[0]?.accepted ?? 0) === 1,
    });
  });
  router.post("/username/regenerate", async (_req, res) => {
    if (!deps.generateUsername) {
      res
        .status(503)
        .json({ message: "Username generation is temporarily unavailable." });
      return;
    }
    await deps.ensureProfile(res.locals.userId);
    for (let attempt = 0; attempt < 5; attempt++) {
      const username = await deps.generateUsername();
      try {
        const result = await deps.execute(
          "UPDATE user_profiles SET username = ?, username_changed_at = CURRENT_TIMESTAMP(3) WHERE user_id = ? AND (username_changed_at IS NULL OR username_changed_at < CURRENT_TIMESTAMP(3) - INTERVAL 1 MINUTE)",
          [username, res.locals.userId],
        );
        if (!result.affectedRows) {
          res.status(429).json({
            message:
              "Please wait one minute before generating another username.",
          });
          return;
        }
        res.json({ username });
        return;
      } catch (error) {
        if ((error as { code?: string }).code === "ER_DUP_ENTRY") continue;
        throw error;
      }
    }
    res.status(503).json({
      message: "Could not generate a unique username. Please try again.",
    });
  });
  router.post("/avatar/regenerate", async (_req, res) => {
    await deps.ensureProfile(res.locals.userId);
    await deps.execute(
      "UPDATE user_profiles SET avatar_seed = ? WHERE user_id = ?",
      [randomUUID(), res.locals.userId],
    );
    res.json({ updated: true });
  });
  router.get("/favorites", async (_req, res) => {
    res.json(
      await deps.query(
        "SELECT p.slug, p.name, p.status, f.created_at FROM favorites f JOIN properties p ON p.id = f.property_id WHERE f.user_id = ? ORDER BY f.created_at DESC",
        [res.locals.userId],
      ),
    );
  });
  router.get("/properties", async (_req, res) => {
    res.json(
      await deps.query(
        "SELECT p.slug, p.name, p.agency_id, a.name AS agency_name FROM properties p LEFT JOIN agencies a ON a.id = p.agency_id WHERE p.status = 'published' ORDER BY p.name LIMIT 500",
      ),
    );
  });
  router.get("/analytics", async (req, res) => {
    const days = req.query.days ?? "30";
    if (days !== "7" && days !== "30" && days !== "90") {
      res.status(400).json({ message: "Select a 7, 30, or 90 day range." });
      return;
    }
    res.set("Cache-Control", "private, no-store");
    res.json(await getPropertyAnalytics(deps, res.locals.userId, Number(days)));
  });

  router.get("/managed-properties", async (_req, res) => {
    if (res.locals.role !== "property_manager") {
      res.json([]);
      return;
    }
    res.json(
      await deps.query(
        "SELECT p.id, p.name, p.slug, p.status FROM properties p WHERE EXISTS (SELECT 1 FROM property_editors pe WHERE pe.property_id = p.id AND pe.user_id = ?) OR EXISTS (SELECT 1 FROM agency_editors ae WHERE ae.agency_id = p.agency_id AND ae.user_id = ?) ORDER BY p.name, p.id",
        [res.locals.userId, res.locals.userId],
      ),
    );
  });
  router.get("/managed-agencies", async (_req, res) => {
    if (res.locals.role !== "property_manager") {
      res.json([]);
      return;
    }
    res.json(
      await deps.query(
        "SELECT a.id, a.name, a.slug FROM agencies a JOIN agency_editors ae ON ae.agency_id = a.id WHERE ae.user_id = ? ORDER BY a.name, a.id",
        [res.locals.userId],
      ),
    );
  });
  router.get("/submissions", async (req, res) => {
    const page = Math.max(
      1,
      Math.min(100000, Math.floor(Number(req.query.page) || 1)),
    );
    const limit = Math.max(
      1,
      Math.min(25, Math.floor(Number(req.query.limit) || 10)),
    );
    const [submissions, counts] = await Promise.all([
      deps.query(
        "SELECT id, name, address, submission_kind, status, created_at FROM apartment_submissions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
        [res.locals.userId, limit, (page - 1) * limit],
      ),
      deps.query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM apartment_submissions WHERE user_id = ?",
        [res.locals.userId],
      ),
    ]);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      submissions,
      total: Number(counts[0]?.total ?? 0),
      page,
      limit,
    });
  });
  router.get("/agencies", async (_req, res) => {
    res.json(
      await deps.query(
        "SELECT id, name, website_url AS website, phone FROM agencies ORDER BY name LIMIT 500",
      ),
    );
  });
  router.put("/favorites/:slug", async (req, res) => {
    const rows = await deps.query<{ id: number }>(
      "SELECT id FROM properties WHERE slug = ? AND status = 'published'",
      [req.params.slug],
    );
    if (!rows[0]) {
      res
        .status(404)
        .json({ message: "This apartment is not yet available to save." });
      return;
    }
    await deps.execute(
      "INSERT INTO favorites (user_id, property_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)",
      [res.locals.userId, rows[0].id],
    );
    res.json({ saved: true });
  });
  router.delete("/favorites/:slug", async (req, res) => {
    await deps.execute(
      "DELETE f FROM favorites f JOIN properties p ON p.id = f.property_id WHERE f.user_id = ? AND p.slug = ?",
      [res.locals.userId, req.params.slug],
    );
    res.json({ saved: false });
  });
  router.get("/reviews", async (_req, res) => {
    const reviews = await deps.query<{ id: number } & Record<string, unknown>>(
      "SELECT r.id, r.rating, r.body, r.status, r.updated_at, p.slug, p.name FROM reviews r JOIN properties p ON p.id = r.property_id WHERE r.user_id = ? ORDER BY r.updated_at DESC",
      [res.locals.userId],
    );
    res.json(await attachReviewPhotos(deps, reviews, deps.backendOrigin));
  });
  router.post(
    "/reviews",
    (req, res, next) => {
      if (res.locals.role === "property_manager") {
        res.status(403).json({
          message: "Property manager accounts cannot submit apartment reviews.",
        });
        return;
      }
      next();
    },
    imageUpload("photos", MAX_REVIEW_PHOTOS),
    async (req, res) => {
      try {
        validateSubmissionTerms(req.body ?? {});
      } catch (error) {
        res.status(400).json({ message: (error as Error).message });
        return;
      }
      const { slug, rating, body, pros, cons, recommendation } = req.body ?? {};
      const numericRating = Number(rating);
      const normalizedRecommendation = recommendation || null;
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (
        typeof slug !== "string" ||
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5 ||
        typeof body !== "string" ||
        !body.trim() ||
        body.length > 10000 ||
        (pros !== undefined &&
          (typeof pros !== "string" || pros.length > 2000)) ||
        (cons !== undefined &&
          (typeof cons !== "string" || cons.length > 2000)) ||
        !["yes", "maybe", "no", null].includes(normalizedRecommendation)
      ) {
        res
          .status(400)
          .json({ message: "Enter a valid apartment, rating, and review." });
        return;
      }
      const photoTypes = files.map((file) => imageType(file.buffer));
      if (photoTypes.some((type) => type === null)) {
        res.status(400).json({
          message: "Photos must be JPEG, PNG, or WebP images.",
        });
        return;
      }
      const properties = await deps.query<{ id: number }>(
        "SELECT id FROM properties WHERE slug = ? AND status = 'published'",
        [slug],
      );
      if (!properties[0]) {
        res
          .status(404)
          .json({ message: "Apartment is not available for reviews." });
        return;
      }
      let reviewId: number | undefined;
      const uploadedKeys: string[] = [];
      try {
        await recordSubmissionTerms(deps, res.locals.userId);
        const result = await deps.execute(
          "INSERT INTO reviews (property_id, user_id, rating, body, pros, cons, recommendation) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [
            properties[0].id,
            res.locals.userId,
            numericRating,
            body.trim(),
            pros || null,
            cons || null,
            normalizedRecommendation,
          ],
        );
        reviewId = result.insertId;
        if (!reviewId) throw new Error("Review was created without an ID.");

        for (let index = 0; index < files.length; index++) {
          const contentType = photoTypes[index]!;
          const key = `review-photos/${reviewId}/${randomUUID()}.${imageExtension(contentType)}`;
          await uploadImage(key, files[index].buffer, contentType);
          uploadedKeys.push(key);
          await deps.execute(
            "INSERT INTO review_photos (review_id, image_url, sort_order) VALUES (?, ?, ?)",
            [reviewId, key, index],
          );
        }
        res.status(201).json({ status: "pending" });
      } catch (error) {
        if (uploadedKeys.length) await deleteImages(uploadedKeys);
        if (reviewId) {
          await deps.execute("DELETE FROM reviews WHERE id = ?", [reviewId]);
        }
        if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
          res.status(409).json({
            message:
              "You already reviewed this apartment. Edit it in My Account.",
          });
          return;
        }
        throw error;
      }
    },
  );
  router.post("/apartments", async (req, res) => {
    let submission;
    try {
      validateSubmissionTerms(req.body ?? {});
      submission = validateHousingSubmission(req.body ?? {});
    } catch (error) {
      res.status(400).json({ message: (error as Error).message });
      return;
    }
    if (submission.agency_id) {
      const agencies = await deps.query<{ id: number }>(
        "SELECT id FROM agencies WHERE id = ?",
        [submission.agency_id],
      );
      if (!agencies[0]) {
        res
          .status(400)
          .json({ message: "The selected rental agency no longer exists." });
        return;
      }
    }
    await recordSubmissionTerms(deps, res.locals.userId);
    await deps.execute(
      "INSERT INTO apartment_submissions (user_id, submission_kind, name, address, website, information, property_type, agency_id, proposed_agency_name, proposed_agency_website) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        res.locals.userId,
        submission.submission_kind,
        submission.name,
        submission.address,
        submission.website,
        submission.information,
        submission.property_type,
        submission.agency_id,
        submission.proposed_agency_name,
        submission.proposed_agency_website,
      ],
    );
    res.status(201).json({ status: "pending" });
  });
  router.post("/property-corrections", async (req, res) => {
    const propertyId = Number(req.body?.property_id);
    const field = req.body?.reported_field;
    const details = req.body?.details;
    const validFields = [
      "address",
      "contact",
      "rent",
      "floor_plan",
      "description",
      "amenities",
      "other",
    ];
    if (!Number.isSafeInteger(propertyId) || propertyId < 1) {
      res.status(400).json({ message: "Choose a valid property listing." });
      return;
    }
    if (!validFields.includes(field)) {
      res.status(400).json({ message: "Choose the information to update." });
      return;
    }
    if (
      typeof details !== "string" ||
      !details.trim() ||
      details.length > 3000
    ) {
      res.status(400).json({
        message: "Describe the correction in 1 to 3,000 characters.",
      });
      return;
    }
    const properties = await deps.query<{ id: number }>(
      "SELECT id FROM properties WHERE id = ? AND status = 'published'",
      [propertyId],
    );
    if (!properties[0]) {
      res.status(404).json({ message: "This property listing was not found." });
      return;
    }
    await deps.execute(
      "INSERT INTO property_correction_reports (property_id, user_id, reported_field, details) VALUES (?, ?, ?, ?)",
      [propertyId, res.locals.userId, field, details.trim()],
    );
    res.status(201).json({ status: "pending" });
  });
  router.patch("/reviews/:id", async (req, res) => {
    if (res.locals.role === "property_manager") {
      res.status(403).json({
        message: "Property manager accounts cannot submit apartment reviews.",
      });
      return;
    }
    const { rating, body } = req.body ?? {};
    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 10000
    ) {
      res.status(400).json({
        message:
          "Choose a rating from 1 to 5 and write a review of up to 10,000 characters.",
      });
      return;
    }
    const result = await deps.execute(
      "UPDATE reviews SET rating = ?, body = ?, status = 'pending', updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND user_id = ?",
      [rating, body.trim(), req.params.id, res.locals.userId],
    );
    if (!result.affectedRows) {
      res.status(404).json({ message: "Review not found." });
      return;
    }
    res.json({ status: "pending" });
  });
  router.delete("/reviews/:id", async (req, res) => {
    const photos = await deps.query<{ image_url: string }>(
      "SELECT rp.image_url FROM review_photos rp JOIN reviews r ON r.id = rp.review_id WHERE r.id = ? AND r.user_id = ?",
      [req.params.id, res.locals.userId],
    );
    const result = await deps.execute(
      "DELETE FROM reviews WHERE id = ? AND user_id = ?",
      [req.params.id, res.locals.userId],
    );
    if (!result.affectedRows) {
      res.status(404).json({ message: "Review not found." });
      return;
    }
    await deleteImages(photos.map((photo) => photo.image_url));
    res.json({ deleted: true });
  });
  router.delete("/", async (req, res) => {
    if (req.body?.confirmation !== "DELETE") {
      res.status(400).json({ message: "Type DELETE to confirm." });
      return;
    }
    const photos = await deps.query<{ image_url: string }>(
      "SELECT rp.image_url FROM review_photos rp JOIN reviews r ON r.id = rp.review_id WHERE r.user_id = ?",
      [res.locals.userId],
    );
    await deps.execute("DELETE FROM users WHERE id = ?", [res.locals.userId]);
    await deleteImages(photos.map((photo) => photo.image_url));
    res.json({ deleted: true });
  });
  return router;
}
