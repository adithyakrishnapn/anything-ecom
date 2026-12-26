import { sql } from "drizzle-orm";
import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    customerId: text("customer_id").notNull().default(""),
    name: text("name").notNull(),
    email: text("email").notNull().unique("users_email_key"),
    passwordHash: text("password_hash").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_users_email").on(table.email)]
);

export const stores = pgTable(
  "stores",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    customerId: text("customer_id").notNull().default(""),
    storeSlug: text("store_slug").notNull().unique("stores_store_slug_key"),
    storeName: text("store_name").notNull(),
    projectId: text("project_id").notNull().default(""),
    storeRef: text("store_ref").notNull().default(""),
    dbName: text("db_name").notNull().default(""),
    serviceUrl: text("service_url").notNull().default("http://localhost"),
    customDomain: text("custom_domain").notNull().default(""),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_stores_user_id").on(table.userId),
    index("idx_stores_slug").on(table.storeSlug),
    index("idx_stores_ref").on(table.storeRef),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type StoreRow = typeof stores.$inferSelect;
export type NewStoreRow = typeof stores.$inferInsert;
