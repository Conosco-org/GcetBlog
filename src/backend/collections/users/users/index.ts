import { Forbidden, type Access, type CollectionConfig, type FieldAccess } from 'payload'
import type { MongooseAdapter } from '@payloadcms/db-mongodb'

import { isAdminAccess } from '@backend/access/is-admin-access'
import { adminOrSelf } from '@backend/access/admin-or-self'
import type { User } from '@/shared/types/payload-types'

type LinkedProvider = NonNullable<User['linkedProviders']>[number]

export const trustedUserProvisioning = Symbol('trusted user provisioning')
export const verifiedOAuthEnrollment = Symbol('verified OAuth enrollment')

const canSetPrivileges: FieldAccess = ({ req: { user } }) =>
  user?.isAdmin === true && user.canManageAdmins === true

const protectAdminManagers: Access = ({ req: { user } }) => {
  if (user?.isAdmin !== true) return false
  return { canManageAdmins: { not_equals: true } }
}

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: ({ req: { user } }) => {
      if (!user || typeof user !== 'object') return false
      return Boolean((user as unknown as Record<string, unknown>).isAdmin === true)
    },
    create: isAdminAccess,
    delete: protectAdminManagers,
    read: adminOrSelf,
    update: (args) => {
      const { user } = args.req
      if (user?.isAdmin !== true || user.canManageAdmins === true) return adminOrSelf(args)

      return {
        or: [{ id: { equals: user.id } }, { canManageAdmins: { not_equals: true } }],
      }
    },
  },
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    useAsTitle: 'name',
  },
  auth: true,
  hooks: {
    beforeLogin: [
      async ({ user }) => {
        // Check if the account is active
        if (user && 'isActive' in user && user.isActive === false) {
          throw new Error('Your account has been disabled. Please contact support.')
        }
        return user
      },
    ],
    afterLogin: [
      async ({ req, user }) => {
        const payload = req.payload
        // Use setTimeout to avoid write conflicts during login
        // This makes the update non-blocking and happens after the login completes
        setTimeout(async () => {
          try {
            const now = new Date()
            const users = (payload.db as MongooseAdapter).collections.users
            await users.updateOne(
              { _id: user.id },
              {
                $set: { lastLoginAt: now, lastActiveAt: now },
                $inc: { loginCount: 1 },
              },
              { timestamps: false },
            )
          } catch (error) {
            // Silently fail - login tracking is not critical
            console.error('Failed to update login tracking:', error)
          }
        }, 0)
      },
    ],
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        // Payload's first-user action bypasses collection create access.
        if (operation === 'create' && req.payloadAPI !== 'local' && req.user?.isAdmin !== true) {
          throw new Forbidden(req.t)
        }
        if (
          operation === 'update' &&
          typeof data.email === 'string' &&
          data.email.trim().toLowerCase() !== originalDoc?.email?.trim().toLowerCase() &&
          (req.payloadAPI !== 'local' || req.user) &&
          req.user?.isAdmin !== true
        ) {
          throw new Forbidden(req.t)
        }
        return data
      },
      ({ data, originalDoc }) => {
        if (data.isActive === false && originalDoc?.isActive !== false) {
          data.sessions = []
        }
        return data
      },
      ({ context, data, operation, req }) => {
        // Payload's first-user registration can create with access overridden.
        if (
          operation === 'create' &&
          !canSetPrivileges({ req }) &&
          context.userProvisioning !== trustedUserProvisioning
        ) {
          data.role = 'contributor'
          data.isAdmin = false
          data.canManageAdmins = false
        }
        return data
      },
      // Ensure 'local' is in linkedProviders if a user sets a password
      ({ context, data, originalDoc }) => {
        if (data?.password && context.oauthEnrollment !== verifiedOAuthEnrollment) {
          const currentProviders: LinkedProvider[] = (originalDoc?.linkedProviders || data?.linkedProviders || []) as LinkedProvider[]
          if (!currentProviders.includes('local')) {
            data.linkedProviders = [...currentProviders, 'local']
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'username',
      type: 'text',
      unique: true,
      admin: {
        description: 'Unique username for @mentions',
      },
    },
    {
      name: 'role',
      type: 'select',
      options: [
        { label: 'Contributor', value: 'contributor' },
        { label: 'Editor', value: 'editor' },
        { label: 'Admin', value: 'admin' },
      ],
      defaultValue: 'contributor',
      access: {
        create: canSetPrivileges,
        update: canSetPrivileges,
      },
    },
    {
      name: 'isAdmin',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Grant admin privileges for user management, logs, and system oversight',
        position: 'sidebar',
      },
      access: {
        create: canSetPrivileges,
        update: canSetPrivileges,
      },
    },
    {
      name: 'canManageAdmins',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Can grant/revoke admin privileges. Protected from deletion.',
        position: 'sidebar',
      },
      access: {
        create: canSetPrivileges,
        update: canSetPrivileges,
      },
    },
    {
      name: 'bio',
      type: 'textarea',
      admin: {
        description: 'Short bio for author pages (max 500 characters)',
      },
      maxLength: 500,
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'department',
      type: 'text',
      admin: {
        description: 'Department or branch (e.g., CSE, ECE, ME)',
      },
    },
    {
      name: 'year',
      type: 'text',
      admin: {
        description: 'Year of study or designation',
      },
    },
    // Activity tracking fields
    {
      name: 'lastLoginAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'loginCount',
      type: 'number',
      defaultValue: 0,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'lastActiveAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'postCount',
      type: 'number',
      defaultValue: 0,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Number of published posts',
      },
    },
    {
      name: 'commentCount',
      type: 'number',
      defaultValue: 0,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
      access: {
        create: ({ req: { user } }) => user?.isAdmin === true,
        update: ({ req: { user } }) => user?.isAdmin === true,
      },
      admin: {
        position: 'sidebar',
        description: 'Deactivate instead of deleting accounts',
      },
    },
    {
      name: 'deactivatedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        condition: (data) => !data.isActive,
        readOnly: true,
      },
    },
    {
      name: 'deactivatedBy',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
        condition: (data) => !data.isActive,
        readOnly: true,
      },
    },
    {
      name: 'linkedProviders',
      type: 'select',
      hasMany: true,
      options: [
        { label: 'Local (Email/Password)', value: 'local' },
        { label: 'Google', value: 'google' },
        { label: 'Microsoft', value: 'microsoft' },
      ],
      defaultValue: ['local'],
      admin: {
        description: 'Authentication methods linked to this account',
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: 'googleSubId',
      type: 'text',
      unique: true,
      admin: {
        description: 'Google account unique ID (set automatically on Google sign-in)',
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: 'microsoftSubId',
      type: 'text',
      unique: true, // Unique because we only accept one tenant, so oid alone is practically unique, plus this enforces one MS account per user
      admin: {
        description: 'Microsoft Entra Object ID (set automatically on Microsoft sign-in)',
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: 'microsoftTenantId',
      type: 'text',
      admin: {
        description: 'Microsoft Entra Tenant ID (set automatically on Microsoft sign-in)',
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: 'socialLinks',
      type: 'group',
      admin: {
        description: 'Social media profiles',
      },
      fields: [
        {
          name: 'twitter',
          type: 'text',
          admin: { description: 'Twitter/X profile URL' },
        },
        {
          name: 'linkedin',
          type: 'text',
          admin: { description: 'LinkedIn profile URL' },
        },
        {
          name: 'github',
          type: 'text',
          admin: { description: 'GitHub profile URL' },
        },
        {
          name: 'website',
          type: 'text',
          admin: { description: 'Personal website URL' },
        },
      ],
    },
    {
      name: 'newsletterOptIn',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Opt-in to receive the GCET Blog newsletter',
        position: 'sidebar',
      },
    },
    {
      name: 'newsletterFrequency',
      type: 'select',
      options: [
        { label: 'Daily', value: 'daily' },
        { label: 'Weekly', value: 'weekly' },
        { label: 'Monthly', value: 'monthly' },
      ],
      defaultValue: 'weekly',
      admin: {
        description: 'How often you want to receive newsletters',
        position: 'sidebar',
        condition: (data) => data?.newsletterOptIn === true,
      },
    },
    {
      name: 'newsletterCategories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      admin: {
        description: 'Only receive newsletters about these categories (leave empty for all)',
        position: 'sidebar',
        condition: (data) => data?.newsletterOptIn === true,
      },
    },
    {
      name: 'emailNotifications',
      type: 'group',
      admin: {
        description: 'Email notification preferences',
      },
      fields: [
        {
          name: 'onPostApproved',
          type: 'checkbox',
          defaultValue: true,
          label: 'Post Approved',
          admin: { description: 'Notify when your post is approved' },
        },
        {
          name: 'onPostRejected',
          type: 'checkbox',
          defaultValue: true,
          label: 'Post Rejected',
          admin: { description: 'Notify when your post is rejected' },
        },
        {
          name: 'onEditorFeedback',
          type: 'checkbox',
          defaultValue: true,
          label: 'Editor Feedback',
          admin: { description: 'Notify when editor provides feedback' },
        },
        {
          name: 'onCommentReply',
          type: 'checkbox',
          defaultValue: true,
          label: 'Comment Reply',
          admin: { description: 'Notify when someone replies to your comment' },
        },
        {
          name: 'newsletter',
          type: 'checkbox',
          defaultValue: false,
          label: 'Newsletter',
          admin: { description: 'Receive newsletter emails' },
        },
      ],
    },
  ],
  timestamps: true,
}
