CREATE TABLE "character" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"season_id" uuid NOT NULL,
	"name" text NOT NULL,
	"status" text DEFAULT 'alive' NOT NULL,
	"city_id" uuid NOT NULL,
	"rank" integer DEFAULT 0 NOT NULL,
	"exp" bigint DEFAULT 0 NOT NULL,
	"stat_points" integer DEFAULT 5 NOT NULL,
	"cpu" integer DEFAULT 1 NOT NULL,
	"antivirus" integer DEFAULT 2 NOT NULL,
	"encryption" integer DEFAULT 1 NOT NULL,
	"technical" integer DEFAULT 2 NOT NULL,
	"social_engineering" integer DEFAULT 1 NOT NULL,
	"forensics" integer DEFAULT 1 NOT NULL,
	"cryptography" integer DEFAULT 1 NOT NULL,
	"firewall" integer DEFAULT 100 NOT NULL,
	"max_firewall" integer DEFAULT 100 NOT NULL,
	"battery" integer DEFAULT 100 NOT NULL,
	"battery_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"bitcoins" bigint DEFAULT 1000 NOT NULL,
	"equipped_weapon" text DEFAULT 'CPU' NOT NULL,
	"shield_until" timestamp with time zone DEFAULT now() NOT NULL,
	"grace_until" timestamp with time zone,
	"honour" integer DEFAULT 100 NOT NULL,
	"honour_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"bodyguards" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"bodyguards_bought" integer DEFAULT 0 NOT NULL,
	"stat_reset_price" integer DEFAULT 0 NOT NULL,
	"stat_history" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"kills" integer DEFAULT 0 NOT NULL,
	"attacks_initiated" integer DEFAULT 0 NOT NULL,
	"attacks_received" integer DEFAULT 0 NOT NULL,
	"crimes_initiated" integer DEFAULT 0 NOT NULL,
	"petty_initiated" integer DEFAULT 0 NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_action_at" timestamp with time zone,
	"xp_boost_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"died_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "city" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"travel_price" integer NOT NULL,
	CONSTRAINT "city_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "crime" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"crime_type" text NOT NULL,
	"difficulty" integer NOT NULL,
	"max_firewall" integer NOT NULL,
	CONSTRAINT "crime_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "crime_cooldown" (
	"character_id" uuid NOT NULL,
	"crime_id" uuid NOT NULL,
	"available_at" timestamp with time zone NOT NULL,
	CONSTRAINT "crime_cooldown_character_id_crime_id_pk" PRIMARY KEY("character_id","crime_id")
);
--> statement-breakpoint
CREATE TABLE "event" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"season_id" uuid NOT NULL,
	"character_id" uuid,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "funeral" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"name" text NOT NULL,
	"killed_by_character_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "funeral_character_id_unique" UNIQUE("character_id")
);
--> statement-breakpoint
CREATE TABLE "message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_character_id" uuid NOT NULL,
	"to_character_id" uuid NOT NULL,
	"body" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"character_id" uuid NOT NULL,
	"genre" text NOT NULL,
	"text" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "season" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "signup_fingerprint" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"ip" text NOT NULL,
	"user_agent" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "character" ADD CONSTRAINT "character_season_id_season_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."season"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character" ADD CONSTRAINT "character_city_id_city_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."city"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crime_cooldown" ADD CONSTRAINT "crime_cooldown_character_id_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crime_cooldown" ADD CONSTRAINT "crime_cooldown_crime_id_crime_id_fk" FOREIGN KEY ("crime_id") REFERENCES "public"."crime"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_season_id_season_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."season"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_character_id_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funeral" ADD CONSTRAINT "funeral_character_id_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funeral" ADD CONSTRAINT "funeral_season_id_season_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."season"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funeral" ADD CONSTRAINT "funeral_killed_by_character_id_character_id_fk" FOREIGN KEY ("killed_by_character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_from_character_id_character_id_fk" FOREIGN KEY ("from_character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_to_character_id_character_id_fk" FOREIGN KEY ("to_character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_character_id_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "character_season_name" ON "character" USING btree ("season_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "character_one_alive_per_user" ON "character" USING btree ("user_id","season_id") WHERE "character"."status" = 'alive';--> statement-breakpoint
CREATE INDEX "character_season_city" ON "character" USING btree ("season_id","city_id");--> statement-breakpoint
CREATE INDEX "character_season_bitcoins" ON "character" USING btree ("season_id","bitcoins" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "event_char_id" ON "event" USING btree ("character_id","id");--> statement-breakpoint
CREATE INDEX "message_to_created" ON "message" USING btree ("to_character_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "notification_char_created" ON "notification" USING btree ("character_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "season_one_active" ON "season" USING btree ("status") WHERE "season"."status" = 'active';--> statement-breakpoint
CREATE INDEX "signup_fingerprint_ip" ON "signup_fingerprint" USING btree ("ip");