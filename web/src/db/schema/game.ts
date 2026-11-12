import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export type StatKey =
  | "Firewall"
  | "CPU"
  | "AntiVirus"
  | "Encryption"
  | "Technical"
  | "Forensics"
  | "Social Engineering"
  | "Cryptography"
  | "exp";

const id = () => uuid("id").primaryKey().defaultRandom();
const ts = (name: string) => timestamp(name, { withTimezone: true });
const money = (name: string) => bigint(name, { mode: "number" });

export const season = pgTable(
  "season",
  {
    id: id(),
    name: text("name").notNull(),
    startsAt: ts("starts_at").notNull(),
    endsAt: ts("ends_at").notNull(),
    status: text("status", { enum: ["active", "ended"] }).notNull(),
  },
  (t) => [
    uniqueIndex("season_one_active")
      .on(t.status)
      .where(sql`${t.status} = 'active'`),
  ],
);

export const city = pgTable("city", {
  id: id(),
  name: text("name").notNull().unique(),
  travelPrice: integer("travel_price").notNull(),
});

export const crime = pgTable("crime", {
  id: id(),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  crimeType: text("crime_type", {
    enum: ["Technical", "Social Engineering", "Forensics", "Cryptography"],
  }).notNull(),
  difficulty: integer("difficulty").notNull(),
  maxFirewall: integer("max_firewall").notNull(),
});

export const character = pgTable(
  "character",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => season.id),
    name: text("name").notNull(),
    status: text("status", { enum: ["alive", "dead"] })
      .notNull()
      .default("alive"),
    cityId: uuid("city_id")
      .notNull()
      .references(() => city.id),

    rank: integer("rank").notNull().default(0),
    exp: money("exp").notNull().default(0),
    statPoints: integer("stat_points").notNull().default(5),

    cpu: integer("cpu").notNull().default(1),
    antivirus: integer("antivirus").notNull().default(2),
    encryption: integer("encryption").notNull().default(1),

    technical: integer("technical").notNull().default(2),
    socialEngineering: integer("social_engineering").notNull().default(1),
    forensics: integer("forensics").notNull().default(1),
    cryptography: integer("cryptography").notNull().default(1),

    firewall: integer("firewall").notNull().default(100),
    maxFirewall: integer("max_firewall").notNull().default(100),

    battery: integer("battery").notNull().default(100),
    batteryUpdatedAt: ts("battery_updated_at").notNull().defaultNow(),
    bitcoins: money("bitcoins").notNull().default(1000),
    equippedWeapon: text("equipped_weapon", {
      enum: ["CPU", "AntiVirus", "Encryption"],
    })
      .notNull()
      .default("CPU"),

    shieldUntil: ts("shield_until").notNull().defaultNow(),
    graceUntil: ts("grace_until"),
    honour: integer("honour").notNull().default(100),
    honourUpdatedAt: ts("honour_updated_at").notNull().defaultNow(),

    bodyguards: integer("bodyguards")
      .array()
      .notNull()
      .default(sql`'{}'::integer[]`),
    bodyguardsBought: integer("bodyguards_bought").notNull().default(0),
    statResetPrice: integer("stat_reset_price").notNull().default(0),

    statHistory: jsonb("stat_history")
      .$type<Partial<Record<StatKey, number>>>()
      .notNull()
      .default(sql`'{}'::jsonb`),

    kills: integer("kills").notNull().default(0),
    attacksInitiated: integer("attacks_initiated").notNull().default(0),
    attacksReceived: integer("attacks_received").notNull().default(0),
    crimesInitiated: integer("crimes_initiated").notNull().default(0),
    pettyInitiated: integer("petty_initiated").notNull().default(0),

    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    lastActionAt: ts("last_action_at"),

    xpBoostUntil: ts("xp_boost_until"),
    createdAt: ts("created_at").notNull().defaultNow(),
    diedAt: ts("died_at"),
  },
  (t) => [
    uniqueIndex("character_season_name").on(t.seasonId, sql`lower(${t.name})`),
    uniqueIndex("character_one_alive_per_user")
      .on(t.userId, t.seasonId)
      .where(sql`${t.status} = 'alive'`),
    index("character_season_city").on(t.seasonId, t.cityId),
    index("character_season_bitcoins").on(t.seasonId, t.bitcoins.desc()),
  ],
);

export const crimeCooldown = pgTable(
  "crime_cooldown",
  {
    characterId: uuid("character_id")
      .notNull()
      .references(() => character.id),
    crimeId: uuid("crime_id")
      .notNull()
      .references(() => crime.id),
    availableAt: ts("available_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.characterId, t.crimeId] })],
);

export const message = pgTable(
  "message",
  {
    id: id(),
    fromCharacterId: uuid("from_character_id")
      .notNull()
      .references(() => character.id),
    toCharacterId: uuid("to_character_id")
      .notNull()
      .references(() => character.id),
    body: text("body").notNull(),
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("message_to_created").on(t.toCharacterId, t.createdAt.desc())],
);

export const notification = pgTable(
  "notification",
  {
    id: id(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => character.id),
    genre: text("genre", { enum: ["General", "Logs"] }).notNull(),
    text: text("text").notNull(),
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("notification_char_created").on(t.characterId, t.createdAt.desc()),
  ],
);

export const event = pgTable(
  "event",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => season.id),
    // null means broadcast
    characterId: uuid("character_id").references(() => character.id),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("event_char_id").on(t.characterId, t.id)],
);

export const funeral = pgTable("funeral", {
  id: id(),
  characterId: uuid("character_id")
    .notNull()
    .unique()
    .references(() => character.id),
  seasonId: uuid("season_id")
    .notNull()
    .references(() => season.id),
  name: text("name").notNull(),
  killedByCharacterId: uuid("killed_by_character_id").references(
    () => character.id,
  ),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const signupFingerprint = pgTable(
  "signup_fingerprint",
  {
    id: id(),
    userId: text("user_id").notNull(),
    ip: text("ip").notNull(),
    userAgent: text("user_agent").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("signup_fingerprint_ip").on(t.ip)],
);
