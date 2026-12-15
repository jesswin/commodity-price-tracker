ALTER TABLE "countries" ADD COLUMN "iso_numeric" text;--> statement-breakpoint
ALTER TABLE "tariffs" ADD COLUMN "min_rate_pct" double precision;--> statement-breakpoint
ALTER TABLE "tariffs" ADD COLUMN "max_rate_pct" double precision;--> statement-breakpoint
ALTER TABLE "tariffs" ADD COLUMN "lines" integer;--> statement-breakpoint
ALTER TABLE "tariffs" ADD COLUMN "na_lines" integer;--> statement-breakpoint
ALTER TABLE "tariffs" ADD COLUMN "fetched_at" timestamp with time zone DEFAULT now() NOT NULL;