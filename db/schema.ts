import { integer, sqliteTable, text, uniqueIndex, index, primaryKey } from 'drizzle-orm/sqlite-core';
export const assets = sqliteTable('assets', {
 id: text('id').primaryKey(), ownerId:text('owner_id').notNull(), objectKey:text('object_key').notNull(), name:text('name').notNull(), kind:text('kind').notNull(), contentType:text('content_type').notNull(), size:integer('size').notNull(), status:text('status').notNull().default('uploading'), uploadId:text('upload_id'), parts:text('parts').notNull().default('{}'), integrity:text('integrity').notNull().default('{}'), createdAt:integer('created_at').notNull()
},t=>[uniqueIndex('idx_assets_object_key').on(t.objectKey),index('idx_assets_owner_status').on(t.ownerId,t.status),index('idx_assets_status_kind_created').on(t.status,t.kind,t.createdAt)]);
export const titles = sqliteTable('titles', {
 id:text('id').primaryKey(), title:text('title').notNull(), type:text('type').notNull(), year:integer('year').notNull(), duration:text('duration').notNull(), description:text('description').notNull(), genres:text('genres').notNull(), language:text('language').notNull(), status:text('status').notNull().default('draft'), posterAsset:text('poster_asset').references(()=>assets.id), posterUrl:text('poster_url'), videoAsset:text('video_asset').references(()=>assets.id), videoUrl:text('video_url'), subtitleAsset:text('subtitle_asset').references(()=>assets.id), subtitleLanguage:text('subtitle_language').notNull().default('en'), creator:text('creator').notNull().default(''), ageRating:text('age_rating').notNull().default('unrated'),rightsNotes:text('rights_notes').notNull().default(''),createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull()
},t=>[index('idx_titles_status_updated').on(t.status,t.updatedAt)]);
export const episodes = sqliteTable('episodes', {
 id:text('id').primaryKey(), titleId:text('title_id').notNull().references(()=>titles.id,{onDelete:'cascade'}), season:integer('season').notNull(), number:integer('number').notNull(), title:text('title').notNull(), duration:text('duration').notNull(), description:text('description').notNull().default(''), videoAsset:text('video_asset').references(()=>assets.id), videoUrl:text('video_url'), subtitleAsset:text('subtitle_asset').references(()=>assets.id), subtitleLanguage:text('subtitle_language').notNull().default('en')
},t=>[uniqueIndex('idx_episodes_title_season_number').on(t.titleId,t.season,t.number)]);
export const settings = sqliteTable('settings',{ key:text('key').primaryKey(), value:text('value').notNull() });
export const libraryItems = sqliteTable('library_items',{ userId:text('user_id').notNull(), titleId:text('title_id').notNull(), createdAt:integer('created_at').notNull() },t=>[primaryKey({columns:[t.userId,t.titleId]})]);
export const progress = sqliteTable('watch_progress',{ userId:text('user_id').notNull(), titleId:text('title_id').notNull(), episodeId:text('episode_id').notNull().default(''), position:integer('position').notNull(), duration:integer('duration').notNull(), updatedAt:integer('updated_at').notNull() },t=>[primaryKey({columns:[t.userId,t.titleId,t.episodeId]}),index('idx_progress_user_updated').on(t.userId,t.updatedAt)]);
export const profiles = sqliteTable('profiles',{
 userId:text('user_id').primaryKey(),displayName:text('display_name').notNull(),avatarColor:text('avatar_color').notNull().default('emerald'),avatarStyle:text('avatar_style').notNull().default('initials'),preferences:text('preferences').notNull().default('{}'),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull()
});
export const members = sqliteTable('members',{
 userId:text('user_id').primaryKey(),email:text('email').notNull(),name:text('name').notNull(),role:text('role').notNull().default('member'),status:text('status').notNull().default('active'),joinedAt:integer('joined_at').notNull(),lastSeenAt:integer('last_seen_at').notNull()
},t=>[index('idx_members_email').on(t.email),index('idx_members_seen').on(t.lastSeenAt)]);
export const auditEvents = sqliteTable('audit_events',{
 id:text('id').primaryKey(),actorId:text('actor_id').notNull(),actorEmail:text('actor_email').notNull(),action:text('action').notNull(),targetId:text('target_id').notNull().default(''),details:text('details').notNull().default('{}'),createdAt:integer('created_at').notNull()
},t=>[index('idx_audit_events_created').on(t.createdAt)]);
export const supportTickets = sqliteTable('support_tickets',{
 id:text('id').primaryKey(),userId:text('user_id').notNull(),category:text('category').notNull(),subject:text('subject').notNull(),message:text('message').notNull(),titleId:text('title_id'),episodeId:text('episode_id'),status:text('status').notNull().default('open'),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull()
},t=>[index('idx_support_tickets_user_created').on(t.userId,t.createdAt),index('idx_support_tickets_status_updated').on(t.status,t.updatedAt)]);
export const supportMessages = sqliteTable('support_messages',{
 id:text('id').primaryKey(),ticketId:text('ticket_id').notNull().references(()=>supportTickets.id,{onDelete:'cascade'}),userId:text('user_id').notNull(),message:text('message').notNull(),staff:integer('staff').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[index('idx_support_messages_ticket_created').on(t.ticketId,t.createdAt)]);
export const catalogRecoveries = sqliteTable('catalog_recoveries',{
 id:text('id').primaryKey(),ownerId:text('owner_id').notNull(),filename:text('filename').notNull(),payload:text('payload').notNull(),createdAt:integer('created_at').notNull(),expiresAt:integer('expires_at').notNull(),appliedAt:integer('applied_at').notNull().default(0),applyToken:text('apply_token').notNull().default(''),result:text('result').notNull().default('{}')
},t=>[index('idx_catalog_recoveries_owner_expires').on(t.ownerId,t.expiresAt)]);
export const catalogBackups = sqliteTable('catalog_backups',{
 id:text('id').primaryKey(),ownerId:text('owner_id').notNull(),objectKey:text('object_key').notNull(),filename:text('filename').notNull(),status:text('status').notNull().default('creating'),size:integer('size').notNull().default(0),sha256:text('sha256').notNull().default(''),titleCount:integer('title_count').notNull().default(0),episodeCount:integer('episode_count').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[uniqueIndex('idx_catalog_backups_object_key').on(t.objectKey),index('idx_catalog_backups_owner_created').on(t.ownerId,t.createdAt)]);
// Financial records intentionally have no profile FK: deleting a viewing profile
// must not silently erase payment reconciliation or duplicate-event protection.
export const billingOrders = sqliteTable('billing_orders',{
 id:text('id').primaryKey(),userId:text('user_id').notNull(),requestId:text('request_id').notNull(),provider:text('provider').notNull(),environment:text('environment').notNull(),providerReference:text('provider_reference'),amountMinor:integer('amount_minor').notNull(),currency:text('currency').notNull(),periodMonths:integer('period_months').notNull().default(12),status:text('status').notNull().default('pending'),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),paidAt:integer('paid_at').notNull().default(0),periodStart:integer('period_start').notNull().default(0),periodEnd:integer('period_end').notNull().default(0)
},t=>[uniqueIndex('idx_billing_order_request').on(t.userId,t.requestId),uniqueIndex('idx_billing_provider_reference').on(t.provider,t.environment,t.providerReference),index('idx_billing_order_user_created').on(t.userId,t.environment,t.createdAt),index('idx_billing_order_user_period').on(t.userId,t.environment,t.status,t.periodEnd)]);
export const billingEvents = sqliteTable('billing_events',{
 id:text('id').primaryKey(),provider:text('provider').notNull(),environment:text('environment').notNull(),eventId:text('event_id').notNull(),orderId:text('order_id').notNull().references(()=>billingOrders.id),kind:text('kind').notNull(),fingerprint:text('fingerprint').notNull(),applied:integer('applied').notNull().default(0),receivedAt:integer('received_at').notNull()
},t=>[uniqueIndex('idx_billing_event_provider').on(t.provider,t.environment,t.eventId),index('idx_billing_event_order').on(t.orderId,t.receivedAt)]);
