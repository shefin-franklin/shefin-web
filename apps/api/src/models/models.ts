import mongoose, { Schema, model } from 'mongoose'
const required = { type: String, required: true }
export const User = model(
  'User',
  new Schema(
    {
      email: { ...required, unique: true },
      name: required,
      username: String,
      githubId: { type: String, unique: true, sparse: true },
      followedCategories: [String],
      password: required,
      authVersion: { type: Number, default: 0 },
      verified: { type: Boolean, default: false },
      role: { type: String, default: 'user' },
      suspended: { type: Boolean, default: false },
      temporaryUntil: Date,
      totp: String,
      pendingTotp: String,
      pendingTotpUntil: Date,
      recovery: [String],
      pendingEmail: String,
      lastStep: Number,
      newsletter: Boolean,
      avatar: String,
    },
    { timestamps: true },
  ),
)
export const Session = model(
  'Session',
  new Schema(
    {
      digest: { ...required, unique: true },
      user: { type: Schema.Types.ObjectId, required: true, index: true },
      expires: { type: Date, required: true, expires: 0 },
      idle: Date,
      agent: String,
      authVersion: { type: Number, default: 0 },
      mfa: Boolean,
      reauth: Date,
    },
    { timestamps: true },
  ),
)
const codes = new Schema({
  email: required,
  purpose: required,
  digest: required,
  expires: { type: Date, expires: 0 },
  attempts: Number,
  lastSent: Date,
})
codes.index({ email: 1, purpose: 1 }, { unique: true })
export const Code = model('Code', codes)
const content = new Schema(
  {
    kind: required,
    title: required,
    slug: required,
    aliases: [String],
    summary: String,
    body: String,
    bodyFormat: String,
    status: required,
    publishAt: Date,
    tags: [String],
    category: String,
    series: String,
    author: String,
    featured: Boolean,
    cover: String,
    alt: String,
    order: Number,
    fields: { type: Map, of: String },
    commentsEnabled: Boolean,
    views: { type: Number, default: 0 },
    owner: Schema.Types.ObjectId,
  },
  { timestamps: true, optimisticConcurrency: true },
)
content.index({ kind: 1, aliases: 1 }, { unique: true })
content.index({ kind: 1, status: 1, publishAt: -1 })
content.index(
  { title: 'text', summary: 'text', body: 'text' },
  { weights: { title: 8, summary: 3, body: 1 } },
)
export const Content = model('Content', content)
export const Revision = model(
  'Revision',
  new Schema(
    { entry: { type: Schema.Types.ObjectId, index: true }, snapshot: Schema.Types.Mixed },
    { timestamps: true },
  ),
)
export const Comment = model(
  'Comment',
  new Schema(
    {
      entry: { type: Schema.Types.ObjectId, index: true },
      user: Schema.Types.ObjectId,
      name: String,
      body: String,
      parent: Schema.Types.ObjectId,
      depth: Number,
      status: { type: String, default: 'pending' },
    },
    { timestamps: true },
  ),
)
const interaction = new Schema(
  { entry: Schema.Types.ObjectId, user: Schema.Types.ObjectId, kind: String },
  { timestamps: true },
)
interaction.index({ user: 1, entry: 1, kind: 1 }, { unique: true })
export const Interaction = model('Interaction', interaction)
export const Inbox = model(
  'Inquiry',
  new Schema(
    {
      name: String,
      email: String,
      subject: String,
      message: String,
      category: String,
      status: { type: String, default: 'unread' },
      notes: String,
    },
    { timestamps: true },
  ).index({ createdAt: -1, _id: -1 }),
)
export const Subscriber = model(
  'Subscriber',
  new Schema(
    {
      email: { ...required, unique: true },
      active: Boolean,
      verify: String,
      expires: Date,
      unsubscribe: String,
    },
    { timestamps: true },
  ),
)
export const Media = model(
  'Media',
  new Schema(
    {
      publicId: required,
      deleting: Boolean,
      url: required,
      bytes: Number,
      folder: String,
      title: String,
      alt: String,
    },
    { timestamps: true },
  ),
)
export const Audit = model(
  'Audit',
  new Schema({
    user: Schema.Types.ObjectId,
    action: String,
    target: String,
    createdAt: { type: Date, default: Date.now, expires: '180d' },
  }),
)
export const Application = model(
  'Application',
  new Schema(
    {
      name: required,
      slug: { ...required, unique: true },
      origin: { ...required, unique: true },
      enabled: { type: Boolean, default: true },
      description: String,
      icon: String,
      namespace: String,
      requiresAuth: { type: Boolean, default: true },
      features: [String],
      requiredPermissions: [String],
      maintenance: { type: Boolean, default: false },
      visible: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
)
export const Quota = model(
  'Quota',
  new Schema({ _id: String, count: Number, expires: { type: Date, expires: 0 } }),
)
export const MailLog = model(
  'MailLog',
  new Schema({
    kind: String,
    status: String,
    providerStatus: Number,
    createdAt: { type: Date, default: Date.now, expires: '30d' },
  }),
)
export const db = mongoose
const jobs = new Schema(
  {
    key: { ...required, unique: true },
    kind: required,
    ref: required,
    recipient: String,
    cursor: String,
    status: { type: String, default: 'pending' },
    due: { type: Date, default: Date.now },
    lease: String,
    tries: { type: Number, default: 0 },
    expires: { type: Date, expires: 0 },
  },
  { timestamps: true },
)
jobs.index({ status: 1, due: 1 })
export const Job = model('Job', jobs)
export const Notification = model(
  'Notification',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, index: true },
      category: String,
      app: String,
      message: String,
      url: String,
      read: { type: Boolean, default: false },
      expires: { type: Date, expires: 0 },
    },
    { timestamps: true },
  ),
)
export const Guestbook = model(
  'Guestbook',
  new Schema(
    {
      user: Schema.Types.ObjectId,
      name: String,
      message: String,
      status: { type: String, default: 'pending' },
    },
    { timestamps: true },
  ),
)
export const Setting = model(
  'Setting',
  new Schema(
    { key: { ...required, unique: true }, value: Schema.Types.Mixed },
    { timestamps: true },
  ),
)
const analytics = new Schema({
  day: required,
  kind: required,
  target: required,
  count: { type: Number, default: 0 },
  expires: { type: Date, expires: 0 },
})
analytics.index({ day: 1, kind: 1, target: 1 }, { unique: true })
export const Metric = model('Metric', analytics)
export const Role = model(
  'Role',
  new Schema(
    { slug: { ...required, unique: true }, name: required, permissions: [String] },
    { timestamps: true },
  ),
)
const assignment = new Schema(
  { app: required, user: { type: Schema.Types.ObjectId, required: true }, permissions: [String] },
  { timestamps: true },
)
assignment.index({ app: 1, user: 1 }, { unique: true })
export const Assignment = model('Assignment', assignment)
const reports = new Schema(
  { comment: Schema.Types.ObjectId, user: Schema.Types.ObjectId, reason: String },
  { timestamps: true },
)
reports.index({ comment: 1, user: 1 }, { unique: true })
export const Report = model('Report', reports)
const drafts = new Schema(
  {
    user: Schema.Types.ObjectId,
    kind: required,
    key: required,
    payload: Schema.Types.Mixed,
    expires: { type: Date, expires: 0 },
  },
  { timestamps: true },
)
drafts.index({ user: 1, kind: 1, key: 1 }, { unique: true })
export const WorkingDraft = model('WorkingDraft', drafts)
