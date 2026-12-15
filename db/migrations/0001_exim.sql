CREATE TABLE "compliance_requirements" (
	"id" serial PRIMARY KEY NOT NULL,
	"hs_prefix" text NOT NULL,
	"country_iso3" text,
	"doc_name" text NOT NULL,
	"authority" text NOT NULL,
	"link" text,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "countries" (
	"iso3" text PRIMARY KEY NOT NULL,
	"iso2" text,
	"name" text NOT NULL,
	"region" text,
	"comtrade_code" integer NOT NULL,
	"is_group" boolean DEFAULT false NOT NULL,
	CONSTRAINT "countries_comtrade_code_unique" UNIQUE("comtrade_code")
);
--> statement-breakpoint
CREATE TABLE "watchlists" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"hs_code" text NOT NULL,
	"country_iso3" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fx_rates" (
	"date" date NOT NULL,
	"base" text NOT NULL,
	"quote" text NOT NULL,
	"rate" double precision NOT NULL,
	CONSTRAINT "fx_rates_date_base_quote_pk" PRIMARY KEY("date","base","quote")
);
--> statement-breakpoint
CREATE TABLE "hs_codes" (
	"code" text PRIMARY KEY NOT NULL,
	"level" integer NOT NULL,
	"parent_code" text,
	"description" text NOT NULL,
	"name" text,
	"keywords" text[] DEFAULT '{}' NOT NULL,
	"agmarknet_commodity" text,
	"tracked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingestion_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"rows_upserted" integer DEFAULT 0 NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "tariffs" (
	"id" serial PRIMARY KEY NOT NULL,
	"importer_iso3" text NOT NULL,
	"exporter_iso3" text NOT NULL,
	"hs6" text NOT NULL,
	"rate_pct" double precision NOT NULL,
	"tariff_type" text NOT NULL,
	"year" integer NOT NULL,
	"source" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trade_fetch_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"task_key" text NOT NULL,
	"params" jsonb NOT NULL,
	"priority" integer DEFAULT 100 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"rows" integer,
	"last_error" text,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trade_flows" (
	"id" serial PRIMARY KEY NOT NULL,
	"reporter_iso3" text NOT NULL,
	"partner_iso3" text NOT NULL,
	"hs_code" text NOT NULL,
	"flow" text NOT NULL,
	"freq" text NOT NULL,
	"period" text NOT NULL,
	"value_usd" double precision NOT NULL,
	"qty" double precision,
	"qty_unit" text,
	"net_weight_kg" double precision,
	"source" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "watchlists_user_hs_country_uq" ON "watchlists" USING btree ("user_id","hs_code","country_iso3");--> statement-breakpoint
CREATE INDEX "hs_codes_parent_idx" ON "hs_codes" USING btree ("parent_code");--> statement-breakpoint
CREATE UNIQUE INDEX "tariffs_natural_key_uq" ON "tariffs" USING btree ("importer_iso3","exporter_iso3","hs6","tariff_type","year","source");--> statement-breakpoint
CREATE UNIQUE INDEX "trade_fetch_queue_key_uq" ON "trade_fetch_queue" USING btree ("source","task_key");--> statement-breakpoint
CREATE INDEX "trade_fetch_queue_pick_idx" ON "trade_fetch_queue" USING btree ("status","priority","next_attempt_at");--> statement-breakpoint
CREATE UNIQUE INDEX "trade_flows_natural_key_uq" ON "trade_flows" USING btree ("reporter_iso3","partner_iso3","hs_code","flow","freq","period","source");--> statement-breakpoint
CREATE INDEX "trade_flows_hs_flow_idx" ON "trade_flows" USING btree ("hs_code","flow","freq","period");--> statement-breakpoint
CREATE INDEX "trade_flows_partner_idx" ON "trade_flows" USING btree ("partner_iso3","hs_code");