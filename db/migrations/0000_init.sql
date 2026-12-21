CREATE TYPE "public"."animal" AS ENUM('cat', 'bear', 'bunny', 'penguin', 'dog', 'hamster');--> statement-breakpoint
CREATE TYPE "public"."category" AS ENUM('red_meat', 'mince', 'poultry', 'fish', 'seafood', 'other');--> statement-breakpoint
CREATE TYPE "public"."fridge_type" AS ENUM('personal', 'shared');--> statement-breakpoint
CREATE TYPE "public"."storage" AS ENUM('chilled', 'frozen');--> statement-breakpoint
CREATE TABLE "fridge_members" (
	"fridge_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"animal" "animal" NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fridge_members_fridge_user_pk" PRIMARY KEY("fridge_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "fridges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text DEFAULT '我的冰箱' NOT NULL,
	"type" "fridge_type" NOT NULL,
	"invite_code" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fridges_invite_code_unique" UNIQUE("invite_code"),
	CONSTRAINT "fridges_invite_code_only_shared" CHECK (("fridges"."type" = 'shared') = ("fridges"."invite_code" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fridge_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"receipt_text" text,
	"category" "category" DEFAULT 'other' NOT NULL,
	"quantity" numeric DEFAULT 1 NOT NULL,
	"unit" text,
	"storage" "storage" DEFAULT 'chilled' NOT NULL,
	"purchase_date" date DEFAULT CURRENT_DATE NOT NULL,
	"expiry_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_quantity_positive" CHECK ("items"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"password_hash" text,
	"google_id" text,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_google_id_unique" UNIQUE("google_id"),
	CONSTRAINT "users_has_login_method" CHECK ("users"."password_hash" IS NOT NULL OR "users"."google_id" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "fridge_members" ADD CONSTRAINT "fridge_members_fridge_id_fridges_id_fk" FOREIGN KEY ("fridge_id") REFERENCES "public"."fridges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fridge_members" ADD CONSTRAINT "fridge_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fridges" ADD CONSTRAINT "fridges_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_fridge_id_fridges_id_fk" FOREIGN KEY ("fridge_id") REFERENCES "public"."fridges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_unique" ON "users" USING btree (lower("email"));