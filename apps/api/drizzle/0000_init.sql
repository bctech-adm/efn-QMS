CREATE TYPE "public"."call_mode" AS ENUM('sequential', 'by_pax', 'batch');--> statement-breakpoint
CREATE TYPE "public"."media_type" AS ENUM('image', 'video');--> statement-breakpoint
CREATE TYPE "public"."ticket_action" AS ENUM('created', 'called', 'recalled', 'done', 'missed', 'reentered', 'cancelled', 'printed', 'reprinted');--> statement-breakpoint
CREATE TYPE "public"."ticket_status" AS ENUM('waiting', 'called', 'done', 'missed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."ticket_type" AS ENUM('dine_in', 'take_away');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('staff', 'admin');--> statement-breakpoint
CREATE TABLE "app_user" (
	"id" serial PRIMARY KEY NOT NULL,
	"store_id" integer NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "display_slide" (
	"id" serial PRIMARY KEY NOT NULL,
	"store_id" integer NOT NULL,
	"media_type" "media_type" NOT NULL,
	"url" text NOT NULL,
	"duration_sec" integer DEFAULT 10 NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "store" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"timezone" text DEFAULT 'Asia/Jakarta' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "store_setting" (
	"store_id" integer PRIMARY KEY NOT NULL,
	"grace_period_sec" integer DEFAULT 300 NOT NULL,
	"reentry_offset" integer DEFAULT 3 NOT NULL,
	"default_call_mode" "call_mode" DEFAULT 'sequential' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticket" (
	"id" serial PRIMARY KEY NOT NULL,
	"store_id" integer NOT NULL,
	"business_date" date NOT NULL,
	"seq" integer NOT NULL,
	"number" text NOT NULL,
	"type" "ticket_type" NOT NULL,
	"customer_name" text NOT NULL,
	"customer_phone" text NOT NULL,
	"pax" integer,
	"status" "ticket_status" DEFAULT 'waiting' NOT NULL,
	"sort_key" numeric NOT NULL,
	"reentered" boolean DEFAULT false NOT NULL,
	"public_token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"print_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"called_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "ticket_public_token_unique" UNIQUE("public_token"),
	CONSTRAINT "ticket_store_date_seq" UNIQUE("store_id","business_date","seq"),
	CONSTRAINT "ticket_pax_by_type" CHECK (("ticket"."type" = 'dine_in' AND "ticket"."pax" > 0) OR ("ticket"."type" = 'take_away' AND "ticket"."pax" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "ticket_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"ticket_id" integer NOT NULL,
	"action" "ticket_action" NOT NULL,
	"actor_user_id" integer,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "display_slide" ADD CONSTRAINT "display_slide_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_setting" ADD CONSTRAINT "store_setting_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_event" ADD CONSTRAINT "ticket_event_ticket_id_ticket_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."ticket"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_event" ADD CONSTRAINT "ticket_event_actor_user_id_app_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ticket_queue_idx" ON "ticket" USING btree ("store_id","business_date","status","sort_key");--> statement-breakpoint
CREATE INDEX "ticket_event_ticket_idx" ON "ticket_event" USING btree ("ticket_id");