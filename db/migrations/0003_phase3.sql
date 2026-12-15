CREATE TABLE "alert_subscribers" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_mail_at" timestamp with time zone,
	"mails_today" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "alert_subscribers_email_unique" UNIQUE("email"),
	CONSTRAINT "alert_subscribers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
DROP INDEX "watchlists_user_hs_country_uq";--> statement-breakpoint
ALTER TABLE "compliance_requirements" ADD COLUMN "sort_order" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "compliance_requirements" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "watchlists" ADD COLUMN "confirm_token" text;--> statement-breakpoint
ALTER TABLE "watchlists" ADD COLUMN "confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "watchlists" ADD COLUMN "last_period" text;--> statement-breakpoint
ALTER TABLE "watchlists" ADD COLUMN "last_tariff_sig" text;--> statement-breakpoint
ALTER TABLE "watchlists" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "compliance_requirements" ADD CONSTRAINT "compliance_requirements_uq" UNIQUE NULLS NOT DISTINCT("hs_prefix","country_iso3","doc_name");--> statement-breakpoint
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_confirm_token_unique" UNIQUE("confirm_token");--> statement-breakpoint
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_user_hs_country_uq" UNIQUE NULLS NOT DISTINCT("user_id","hs_code","country_iso3");