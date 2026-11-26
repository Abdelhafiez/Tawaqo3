/**
 * BullMQ queues and the jobs each one runs (CLAUDE.md section 6).
 * Processors are added task by task (T09–T31); this file is the single list of names.
 */
export const QUEUES = {
  ingestion: "ingestion",
  prediction: "prediction",
  settlement: "settlement",
  refits: "refits",
} as const;

export const JOBS = {
  ingestion: ["sync-leagues", "sync-fixtures", "sync-results", "sync-team-stats", "sync-injuries-lineups", "sync-odds"],
  prediction: ["predict-fixture"],
  settlement: ["settle-predictions"],
  refits: ["refit-model", "refit-calibration"],
} as const;
