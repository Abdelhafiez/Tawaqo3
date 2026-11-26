CREATE TYPE "public"."absence_importance" AS ENUM('regular', 'rotation');--> statement-breakpoint
CREATE TYPE "public"."absence_position" AS ENUM('goalkeeper', 'defender', 'midfielder', 'forward');--> statement-breakpoint
CREATE TYPE "public"."absence_reason" AS ENUM('injured', 'suspended', 'doubtful');--> statement-breakpoint
CREATE TYPE "public"."confidence" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."fixture_status" AS ENUM('scheduled', 'live', 'finished', 'postponed');--> statement-breakpoint
CREATE TYPE "public"."margin" AS ENUM('away_2plus', 'away_1', 'draw', 'home_1', 'home_2plus');--> statement-breakpoint
CREATE TYPE "public"."outcome" AS ENUM('home', 'draw', 'away');--> statement-breakpoint
CREATE TYPE "public"."prediction_cutoff" AS ENUM('T-24h', 'T-1h', 'manual');--> statement-breakpoint
CREATE TABLE "absences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"player_name" text NOT NULL,
	"position" "absence_position" NOT NULL,
	"reason" "absence_reason" NOT NULL,
	"importance" "absence_importance" NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eval_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"variant" text NOT NULL,
	"seasons" text[] NOT NULL,
	"metrics_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "explanations" (
	"prediction_id" uuid PRIMARY KEY NOT NULL,
	"summary_en" text NOT NULL,
	"summary_ar" text,
	"why_en" text NOT NULL,
	"why_ar" text,
	"factors_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"llm_model" text
);
--> statement-breakpoint
CREATE TABLE "fixtures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" integer NOT NULL,
	"league_id" uuid NOT NULL,
	"season" text NOT NULL,
	"matchweek" integer NOT NULL,
	"home_team_id" uuid NOT NULL,
	"away_team_id" uuid NOT NULL,
	"kickoff_at" timestamp with time zone NOT NULL,
	"status" "fixture_status" DEFAULT 'scheduled' NOT NULL,
	"home_goals" integer,
	"away_goals" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fixtures_provider_id_unique" UNIQUE("provider_id"),
	CONSTRAINT "fixtures_distinct_teams" CHECK ("fixtures"."home_team_id" <> "fixtures"."away_team_id")
);
--> statement-breakpoint
CREATE TABLE "leagues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" integer NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"season" text NOT NULL,
	CONSTRAINT "leagues_provider_id_unique" UNIQUE("provider_id"),
	CONSTRAINT "leagues_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "model_params" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"league_id" uuid NOT NULL,
	"model" text NOT NULL,
	"version" integer NOT NULL,
	"params_json" jsonb NOT NULL,
	"trained_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odds_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"bookmaker" text NOT NULL,
	"taken_at" timestamp with time zone NOT NULL,
	"home" real NOT NULL,
	"draw" real NOT NULL,
	"away" real NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prediction_outcomes" (
	"prediction_id" uuid PRIMARY KEY NOT NULL,
	"actual_result" "outcome" NOT NULL,
	"actual_btts" boolean NOT NULL,
	"actual_over_2_5" boolean NOT NULL,
	"result_hit" boolean NOT NULL,
	"log_loss" real NOT NULL,
	"brier" real NOT NULL,
	"settled_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "predictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"cutoff" "prediction_cutoff" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"p_home" real NOT NULL,
	"p_draw" real NOT NULL,
	"p_away" real NOT NULL,
	"p_btts" real NOT NULL,
	"p_over25" real NOT NULL,
	"confidence" "confidence" NOT NULL,
	"margin" "margin",
	"upset_risk" "confidence",
	"p_model_fav" real,
	"p_context_fav" real,
	"scorelines_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"model_json" jsonb,
	"jev_json" jsonb,
	"jev_model" text,
	"blend_w" real,
	"is_fallback" boolean DEFAULT false NOT NULL,
	CONSTRAINT "predictions_1x2_sum" CHECK (abs("predictions"."p_home" + "predictions"."p_draw" + "predictions"."p_away" - 1) < 0.02),
	CONSTRAINT "predictions_ranges" CHECK ("predictions"."p_home" between 0 and 1 and "predictions"."p_draw" between 0 and 1 and "predictions"."p_away" between 0 and 1 and "predictions"."p_btts" between 0 and 1 and "predictions"."p_over25" between 0 and 1)
);
--> statement-breakpoint
CREATE TABLE "raw_payloads" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"endpoint" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"body_jsonb" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "team_stats_snapshots" (
	"team_id" uuid NOT NULL,
	"as_of" timestamp with time zone NOT NULL,
	"form_json" jsonb NOT NULL,
	"elo" real,
	"attack" real,
	"defence" real,
	CONSTRAINT "team_stats_snapshots_team_id_as_of_pk" PRIMARY KEY("team_id","as_of")
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" integer NOT NULL,
	"league_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_ar" text,
	"short_name" text NOT NULL,
	"logo_url" text,
	CONSTRAINT "teams_provider_id_unique" UNIQUE("provider_id"),
	CONSTRAINT "teams_short_name_len" CHECK (char_length("teams"."short_name") between 2 and 4)
);
--> statement-breakpoint
ALTER TABLE "absences" ADD CONSTRAINT "absences_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absences" ADD CONSTRAINT "absences_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "explanations" ADD CONSTRAINT "explanations_prediction_id_predictions_id_fk" FOREIGN KEY ("prediction_id") REFERENCES "public"."predictions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_team_id_teams_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_team_id_teams_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_params" ADD CONSTRAINT "model_params_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odds_snapshots" ADD CONSTRAINT "odds_snapshots_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prediction_outcomes" ADD CONSTRAINT "prediction_outcomes_prediction_id_predictions_id_fk" FOREIGN KEY ("prediction_id") REFERENCES "public"."predictions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_stats_snapshots" ADD CONSTRAINT "team_stats_snapshots_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "absences_fixture_idx" ON "absences" USING btree ("fixture_id","captured_at");--> statement-breakpoint
CREATE INDEX "fixtures_league_kickoff_idx" ON "fixtures" USING btree ("league_id","kickoff_at");--> statement-breakpoint
CREATE INDEX "fixtures_home_team_idx" ON "fixtures" USING btree ("home_team_id","kickoff_at");--> statement-breakpoint
CREATE INDEX "fixtures_away_team_idx" ON "fixtures" USING btree ("away_team_id","kickoff_at");--> statement-breakpoint
CREATE UNIQUE INDEX "model_params_version_idx" ON "model_params" USING btree ("league_id","model","version");--> statement-breakpoint
CREATE INDEX "odds_fixture_idx" ON "odds_snapshots" USING btree ("fixture_id","taken_at");--> statement-breakpoint
CREATE UNIQUE INDEX "predictions_fixture_version_idx" ON "predictions" USING btree ("fixture_id","version");--> statement-breakpoint
CREATE INDEX "raw_payloads_source_idx" ON "raw_payloads" USING btree ("source","endpoint","fetched_at");