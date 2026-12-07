import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv-mono";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import {
  accountTableRelations,
  activityTableRelations,
  apikeyTableRelations,
  assetTableRelations,
  columnTableRelations,
  commentTableRelations,
  customFieldDefinitionTableRelations,
  customFieldValueTableRelations,
  externalLinkTableRelations,
  githubIntegrationTableRelations,
  integrationTableRelations,
  invitationTableRelations,
  labelTableRelations,
  notificationTableRelations,
  projectTableRelations,
  sessionTableRelations,
  taskRelationTableRelations,
  taskReminderSentTableRelations,
  taskTableRelations,
  teamMemberTableRelations,
  teamTableRelations,
  timeEntryTableRelations,
  userNotificationPreferenceTableRelations,
  userNotificationWorkspaceProjectTableRelations,
  userNotificationWorkspaceRuleTableRelations,
  userTableRelations,
  verificationTableRelations,
  workflowRuleTableRelations,
  workspaceRoleTableRelations,
  workspaceTableRelations,
  workspaceUserTableRelations,
} from "./relations";
import { resolveDatabaseConfig } from "./resolve-database-url";
import {
  dataMigrationTable,
  storageCleanupTable,
  accountTable,
  activityTable,
  adminAuditLogTable,
  instanceRoleTable,
  instanceSettingsTable,
  instanceWebhookTable,
  instanceWebhookDeliveryTable,
  apikeyTable,
  assetTable,
  billingEventTable,
  billingReminderSentTable,
  calendarFeedTable,
  columnTable,
  commentTable,
  customFieldDefinitionTable,
  customFieldValueTable,
  deviceCodeTable,
  externalLinkTable,
  githubImportTable,
  tangledIntegrationStateTable,
  tangledTaskOwnershipTable,
  githubIntegrationTable,
  importRunTable,
  integrationTable,
  invitationTable,
  jobLeaseTable,
  labelDeletionTable,
  labelTable,
  mcpOauthStateTable,
  notificationTable,
  pluginStorageTable,
  projectTable,
  sessionTable,
  taskRelationTable,
  taskReminderSentTable,
  taskTable,
  teamMemberTable,
  teamTable,
  timeEntryTable,
  trialGrantTable,
  userAvatarTable,
  userNotificationPreferenceTable,
  userNotificationWorkspaceProjectTable,
  userNotificationWorkspaceRuleTable,
  userTable,
  verificationTable,
  workflowRuleTable,
  workspaceBillingTable,
  workspacePluginTable,
  workspaceRoleTable,
  workspaceMemberAccessTable,
  workspaceMemberProjectTable,
  workspaceTable,
  workspaceUserTable,
} from "./schema";

config();

export const schema = {
  dataMigrationTable,
  storageCleanupTable,
  accountTable,
  adminAuditLogTable,
  instanceRoleTable,
  instanceSettingsTable,
  instanceWebhookTable,
  instanceWebhookDeliveryTable,
  assetTable,
  activityTable,
  apikeyTable,
  billingReminderSentTable,
  billingEventTable,
  calendarFeedTable,
  workspaceBillingTable,
  columnTable,
  commentTable,
  deviceCodeTable,
  externalLinkTable,
  githubIntegrationTable,
  githubImportTable,
  tangledIntegrationStateTable,
  tangledTaskOwnershipTable,
  importRunTable,
  integrationTable,
  invitationTable,
  jobLeaseTable,
  labelDeletionTable,
  labelTable,
  mcpOauthStateTable,
  notificationTable,
  pluginStorageTable,
  projectTable,
  sessionTable,
  taskRelationTable,
  taskReminderSentTable,
  taskTable,
  teamMemberTable,
  teamTable,
  timeEntryTable,
  trialGrantTable,
  userTable,
  userAvatarTable,
  userNotificationPreferenceTable,
  userNotificationWorkspaceProjectTable,
  userNotificationWorkspaceRuleTable,
  verificationTable,
  workflowRuleTable,
  workspacePluginTable,
  workspaceRoleTable,
  workspaceMemberAccessTable,
  workspaceMemberProjectTable,
  workspaceTable,
  workspaceUserTable,
  accountTableRelations,
  assetTableRelations,
  activityTableRelations,
  apikeyTableRelations,
  columnTableRelations,
  commentTableRelations,
  externalLinkTableRelations,
  githubIntegrationTableRelations,
  integrationTableRelations,
  invitationTableRelations,
  labelTableRelations,
  notificationTableRelations,
  projectTableRelations,
  sessionTableRelations,
  taskRelationTableRelations,
  taskReminderSentTableRelations,
  taskTableRelations,
  teamMemberTableRelations,
  teamTableRelations,
  timeEntryTableRelations,
  userTableRelations,
  userNotificationPreferenceTableRelations,
  userNotificationWorkspaceProjectTableRelations,
  userNotificationWorkspaceRuleTableRelations,
  verificationTableRelations,
  workflowRuleTableRelations,
  workspaceRoleTableRelations,
  workspaceTableRelations,
  workspaceUserTableRelations,
  customFieldDefinitionTable,
  customFieldValueTable,
  customFieldDefinitionTableRelations,
  customFieldValueTableRelations,
};

type DatabaseInstance = ReturnType<typeof drizzle<typeof schema>>;

let pool: Pool | undefined;
let dbInstance: DatabaseInstance | undefined;

/**
 * Local mode: when PGLITE_DIR is set, Kaneo stores everything in that folder
 * using PGlite (Postgres compiled to WASM, running in-process). No database
 * server, no cloud. Unset it to use a normal Postgres via DATABASE_URL.
 */
export function isPgliteMode(): boolean {
  return Boolean(process.env.PGLITE_DIR);
}

let pglite: PGlite | undefined;

export function getPgliteClient(): PGlite {
  if (!pglite) {
    const dir = path.resolve(findRepoRoot(), process.env.PGLITE_DIR as string);
    fs.mkdirSync(dir, { recursive: true });
    pglite = new PGlite(dir);
  }
  return pglite;
}

/** Relative PGLITE_DIR values are resolved from the repo root (where bun.lock lives). */
export function findRepoRoot(): string {
  let dir = process.cwd();
  while (!fs.existsSync(path.join(dir, "bun.lock"))) {
    const parent = path.dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
  return dir;
}

/** Max concurrent DB connections. PGlite is a single in-process connection. */
export function getDatabasePoolMax(): number {
  if (isPgliteMode()) return 1;
  return getDatabasePool().options.max ?? 10;
}

export function getDatabasePool(): Pool {
  if (!pool) {
    const config = resolveDatabaseConfig();
    pool = new Pool({
      connectionString: config.connectionString,
      // Fail fast when Railway's internal network is slow rather than hanging
      // indefinitely and blocking every API request.
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: config.poolMax,
    });
  }

  return pool;
}

export function getDatabase(): DatabaseInstance {
  if (!dbInstance) {
    dbInstance = isPgliteMode()
      ? (drizzlePglite(getPgliteClient(), {
          schema,
        }) as unknown as DatabaseInstance)
      : drizzle(getDatabasePool(), {
          schema,
        });
  }

  return dbInstance;
}

const db = new Proxy({} as DatabaseInstance, {
  get(_target, property, receiver) {
    const value = Reflect.get(getDatabase(), property, receiver);

    if (typeof value === "function") {
      return value.bind(getDatabase());
    }

    return value;
  },
});

export default db;
