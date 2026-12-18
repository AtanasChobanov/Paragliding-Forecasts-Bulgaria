import { z } from "zod";

import { dashboardConditionsSchema } from "./dashboard-forecasts.js";
import { confidenceLevelSchema } from "./data-status.js";
import { forecastDateSchema } from "./forecast.js";
import { siteIdSchema, siteSlugSchema } from "./sites.js";

const idSchema = z.int().positive();
const idParameterSchema = z
  .string()
  .regex(/^[1-9]\d*$/u)
  .transform(Number)
  .pipe(idSchema);
const utcTimestampSchema = z.iso.datetime({ precision: 0 });
const textSchema = z.string().trim().min(1);
const probabilitySchema = z.number().min(0).max(1);

export const alertIdParamsSchema = z.strictObject({ id: idParameterSchema });
const cursorPartsSchema = z.tuple([utcTimestampSchema, idParameterSchema]);
export const alertCursorSchema = z
  .string()
  .max(37)
  .refine(
    (cursor) => cursorPartsSchema.safeParse(cursor.split("~")).success,
    "Expected an alert timestamp and ID cursor.",
  );
const decodedAlertCursorSchema = alertCursorSchema.transform((cursor) => ({
  createdAtUtc: cursor.slice(0, 20),
  id: Number(cursor.slice(21)),
}));

export const alertPageQuerySchema = z.strictObject({
  limit: idParameterSchema.pipe(z.int().max(50)).prefault("20"),
  cursor: decodedAlertCursorSchema.optional(),
});

const notificationSchema = z.strictObject({
  id: idSchema,
  channel: z.literal("daily_watchlist"),
  acknowledged: z.boolean(),
  createdAtUtc: utcTimestampSchema,
});

export const alertEvaluationSchema = z
  .strictObject({
    id: idSchema,
    notification: notificationSchema.nullable(),
    active: z.boolean(),
    eventType: z.enum(["activated", "withdrawn", "reactivated", "probability_changed"]),
    thresholdKm: z.literal([100, 200]),
    policyVersion: textSchema,
    createdAtUtc: utcTimestampSchema,
    site: z.strictObject({ id: siteIdSchema, slug: siteSlugSchema, name: textSchema }),
    targetDate: forecastDateSchema,
    issueDate: forecastDateSchema,
    lineage: z.strictObject({
      predictionId: idSchema,
      publicationId: idSchema,
      weatherRunKey: z.uuidv4(),
      source: z.literal("NOAA GFS"),
      cycleAtUtc: utcTimestampSchema,
      publishedAtUtc: utcTimestampSchema,
      horizonDays: z.literal([1, 2, 3]),
      xcModelId: textSchema,
    }),
    probability: probabilitySchema,
    previousProbability: probabilitySchema.nullable(),
    dataStatus: z.enum(["baseline", "mock"]),
    confidence: z.strictObject({ level: confidenceLevelSchema, note: textSchema.nullable() }),
  })
  .refine(
    (evaluation) =>
      (evaluation.eventType === "probability_changed") ===
      (evaluation.previousProbability !== null),
    {
      path: ["previousProbability"],
      message: "A probability change requires the last notified probability.",
    },
  );

export const alertEvaluationDetailSchema = alertEvaluationSchema.safeExtend({
  forecastConditions: dashboardConditionsSchema,
});

const pageFields = {
  items: z.array(alertEvaluationSchema).max(50),
  nextCursor: alertCursorSchema.nullable(),
};
const unavailableFields = {
  status: z.literal("unavailable"),
  items: z.tuple([]),
  nextCursor: z.null(),
};

export const alertHistorySchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("available"), ...pageFields }),
  z.strictObject(unavailableFields),
]);

export const unreadAlertsSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("available"),
    ...pageFields,
    unreadCount: z.int().nonnegative(),
  }),
  z.strictObject({ ...unavailableFields, unreadCount: z.literal(0) }),
]);

export const alertAcknowledgmentBodySchema = z.strictObject({ acknowledged: z.literal(true) });
export const alertAcknowledgmentSchema = alertAcknowledgmentBodySchema.extend({ id: idSchema });

export type AlertPageQuery = z.infer<typeof alertPageQuerySchema>;
export type AlertEvaluationDetail = z.infer<typeof alertEvaluationDetailSchema>;
export type AlertEvaluation = z.infer<typeof alertEvaluationSchema>;
export type AlertHistory = z.infer<typeof alertHistorySchema>;
export type UnreadAlerts = z.infer<typeof unreadAlertsSchema>;
export type AlertAcknowledgment = z.infer<typeof alertAcknowledgmentSchema>;
