import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// 1. profiles — Platform users mapped to Firebase Auth UIDs
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    phone: text('phone'),
    role: text('role').notNull().default('customer'), // customer | staff | org_admin | super_admin
    isSuspended: boolean('is_suspended').notNull().default(false),
    accessibilityNeeds: text('accessibility_needs'),
    browserNotificationsEnabled: boolean('browser_notifications_enabled').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_profiles_role').on(table.role)]
);

// 2. organizations — Multi-tenant service providers (hospitals, banks, colleges, government, other)
export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    category: text('category').notNull(), // hospital | bank | college | government | other
    description: text('description'),
    logoUrl: text('logo_url'),
    address: text('address'),
    phone: text('phone'),
    email: text('email'),
    operatingHours: jsonb('operating_hours').$type<Record<string, { open: string; close: string; closed?: boolean }>>(),
    approvalStatus: text('approval_status').notNull().default('pending'), // pending | approved | rejected | suspended
    guestJoinEnabled: boolean('guest_join_enabled').notNull().default(true),
    priorityCategories: jsonb('priority_categories').$type<Array<{ key: string; label: string; level: number; enabled: boolean }>>(),
    notifyThresholds: jsonb('notify_thresholds').$type<number[]>().default([5, 2]),
    missedTokenPolicy: text('missed_token_policy').notNull().default('skip_after_recall'), // skip_after_recall | mark_missed_immediate
    createdBy: uuid('created_by').references(() => profiles.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_organizations_category').on(table.category),
    index('idx_organizations_approval').on(table.approvalStatus),
  ]
);

// 3. organization_members — Multi-tenant role bindings for org admins and staff
export const organizationMembers = pgTable(
  'organization_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // org_admin | staff
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_org_members_org_profile').on(table.organizationId, table.profileId),
    index('idx_org_members_profile').on(table.profileId),
  ]
);

// 4. branches — Physical locations belonging to an organization
export const branches = pgTable(
  'branches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    code: text('code').notNull(),
    address: text('address').notNull(),
    city: text('city').notNull(),
    phone: text('phone'),
    operatingHours: jsonb('operating_hours').$type<{ open: string; close: string }>(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_branches_org').on(table.organizationId)]
);

// 5. departments — Functional units within a branch
export const departments = pgTable(
  'departments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    code: text('code').notNull(),
    description: text('description'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_departments_org').on(table.organizationId),
    index('idx_departments_branch').on(table.branchId),
  ]
);

// 6. services — Bookable services with token prefix, duration & daily capacity
export const services = pgTable(
  'services',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    prefix: text('prefix').notNull(), // e.g., H, B, C, G, OP, LN
    description: text('description'),
    avgDurationMinutes: integer('avg_duration_minutes').notNull().default(5),
    dailyLimit: integer('daily_limit').notNull().default(120),
    isActive: boolean('is_active').notNull().default(true),
    allowGuestJoin: boolean('allow_guest_join').notNull().default(true),
    emergencyPriorityEnabled: boolean('emergency_priority_enabled').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_services_org').on(table.organizationId),
    index('idx_services_dept').on(table.departmentId),
  ]
);

// 7. counters — Physical service desks / windows in a department
export const counters = pgTable(
  'counters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    counterNumber: text('counter_number').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    currentStaffId: uuid('current_staff_id').references(() => profiles.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_counters_org').on(table.organizationId),
    index('idx_counters_dept').on(table.departmentId),
  ]
);

// 8. staff_assignments — Maps staff operators to branches, departments, and counters
export const staffAssignments = pgTable(
  'staff_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'cascade' }),
    counterId: uuid('counter_id').references(() => counters.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_staff_assignments_profile').on(table.profileId),
    index('idx_staff_assignments_org').on(table.organizationId),
  ]
);

// 9. queues — Daily operational queue per service with atomic sequence counter
export const queues = pgTable(
  'queues',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    operatingDate: text('operating_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('open'), // open | paused | closed
    openTime: text('open_time').notNull().default('00:00'),
    closeTime: text('close_time').notNull().default('23:59'),
    dailyLimit: integer('daily_limit').notNull().default(120),
    lastSequenceNumber: integer('last_sequence_number').notNull().default(0),
    currentTokenId: uuid('current_token_id'),
    avgServiceSeconds: integer('avg_service_seconds').notNull().default(300),
    notifyAheadThresholds: jsonb('notify_ahead_thresholds').$type<number[]>().default([5, 2]),
    qrJoinCode: text('qr_join_code').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_queues_service_date').on(table.serviceId, table.operatingDate),
    index('idx_queues_org').on(table.organizationId),
    index('idx_queues_branch').on(table.branchId),
    index('idx_queues_status').on(table.status),
  ]
);

// 10. tokens — Digital queue tokens with non-guessable QR verification reference
export const tokens = pgTable(
  'tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    queueId: uuid('queue_id')
      .notNull()
      .references(() => queues.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').references(() => profiles.id, { onDelete: 'set null' }),
    guestName: text('guest_name'),
    guestPhone: text('guest_phone'),
    tokenNumber: text('token_number').notNull(),
    sequenceNumber: integer('sequence_number').notNull(),
    verificationCode: text('verification_code').notNull().unique(),
    status: text('status').notNull().default('waiting'), // waiting | notified | called | serving | completed | cancelled | missed | skipped | transferred
    priorityLevel: integer('priority_level').notNull().default(0), // 0 = standard, 1 = accessibility/senior, 2 = org-configured priority
    priorityCategory: text('priority_category').notNull().default('standard'),
    counterId: uuid('counter_id').references(() => counters.id, { onDelete: 'set null' }),
    servedByStaffId: uuid('served_by_staff_id').references(() => profiles.id, { onDelete: 'set null' }),
    transferredFromQueueId: uuid('transferred_from_queue_id'),
    notes: text('notes'),
    calledAt: timestamp('called_at'),
    servingStartedAt: timestamp('serving_started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_tokens_queue_seq').on(table.queueId, table.sequenceNumber),
    uniqueIndex('uq_tokens_queue_number').on(table.queueId, table.tokenNumber),
    index('idx_tokens_customer').on(table.customerId),
    index('idx_tokens_queue_status').on(table.queueId, table.status),
    index('idx_tokens_org_created').on(table.organizationId, table.createdAt),
  ]
);

// 11. queue_events — Immutable operational ledger of token & queue state transitions
export const queueEvents = pgTable(
  'queue_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    queueId: uuid('queue_id')
      .notNull()
      .references(() => queues.id, { onDelete: 'cascade' }),
    tokenId: uuid('token_id').references(() => tokens.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    eventType: text('event_type').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_queue_events_queue').on(table.queueId),
    index('idx_queue_events_token').on(table.tokenId),
  ]
);

// 12. notifications — Real-time in-app and browser-push notification log
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    tokenId: uuid('token_id').references(() => tokens.id, { onDelete: 'cascade' }),
    queueId: uuid('queue_id').references(() => queues.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // token_generated | approaching_5 | approaching_2 | called | missed | cancelled | completed
    title: text('title').notNull(),
    message: text('message').notNull(),
    channel: text('channel').notNull().default('in_app'), // in_app | browser | email_ready | sms_ready
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_notifications_profile_read').on(table.profileId, table.isRead),
    index('idx_notifications_created').on(table.createdAt),
  ]
);

// 13. feedback — Customer service ratings and platform complaints
export const feedback = pgTable(
  'feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    tokenId: uuid('token_id').references(() => tokens.id, { onDelete: 'set null' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    category: text('category').notNull().default('service'), // service | wait_time | staff | complaint
    comment: text('comment'),
    status: text('status').notNull().default('open'), // open | reviewed | resolved
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_feedback_org').on(table.organizationId),
    index('idx_feedback_status').on(table.status),
  ]
);

// 14. audit_logs — Platform-wide security and compliance audit trail
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email'),
    actorRole: text('actor_role'),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_audit_logs_org').on(table.organizationId),
    index('idx_audit_logs_created').on(table.createdAt),
  ]
);

// Drizzle Relations
export const organizationsRelations = relations(organizations, ({ many }) => ({
  branches: many(branches),
  departments: many(departments),
  services: many(services),
  counters: many(counters),
  queues: many(queues),
  members: many(organizationMembers),
}));

export const branchesRelations = relations(branches, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [branches.organizationId],
    references: [organizations.id],
  }),
  departments: many(departments),
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  branch: one(branches, {
    fields: [departments.branchId],
    references: [branches.id],
  }),
  services: many(services),
  counters: many(counters),
}));

export const queuesRelations = relations(queues, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [queues.organizationId],
    references: [organizations.id],
  }),
  branch: one(branches, {
    fields: [queues.branchId],
    references: [branches.id],
  }),
  department: one(departments, {
    fields: [queues.departmentId],
    references: [departments.id],
  }),
  service: one(services, {
    fields: [queues.serviceId],
    references: [services.id],
  }),
  tokens: many(tokens),
}));

export const tokensRelations = relations(tokens, ({ one }) => ({
  queue: one(queues, {
    fields: [tokens.queueId],
    references: [queues.id],
  }),
  customer: one(profiles, {
    fields: [tokens.customerId],
    references: [profiles.id],
  }),
  counter: one(counters, {
    fields: [tokens.counterId],
    references: [counters.id],
  }),
}));
