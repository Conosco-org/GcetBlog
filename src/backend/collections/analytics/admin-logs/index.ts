import type { CollectionConfig } from 'payload'
import { isPostEditor } from '@backend/lib/post-api-permissions'
import { activityActions } from '@shared/lib/activity-actions'

export const AdminLogs: CollectionConfig = {
  slug: 'admin-logs',
  access: {
    read: ({ req: { user } }) => Boolean(user && isPostEditor(user)),
    create: () => false,
    update: () => false, // Logs should be immutable
    delete: () => false, // Logs should not be deleted
  },
  admin: {
    defaultColumns: ['action', 'resourceType', 'user', 'timestamp'],
    useAsTitle: 'action',
  },
  fields: [
    {
      name: 'action',
      type: 'select',
      options: activityActions,
      required: true,
    },
    {
      name: 'resourceType',
      type: 'select',
      options: [
        { label: 'Posts', value: 'posts' },
        { label: 'Comments', value: 'comments' },
        { label: 'Users', value: 'users' },
        { label: 'Media', value: 'media' },
        { label: 'Newsletters', value: 'newsletters' },
        { label: 'Newsletter Subscribers', value: 'newsletter-subscribers' },
        { label: 'Templates', value: 'templates' },
      ],
      required: true,
    },
    {
      name: 'resourceId',
      type: 'text',
      required: true,
      admin: {
        description: 'ID of the affected resource',
      },
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        description: 'User who performed the action',
      },
    },
    {
      name: 'actorName',
      type: 'text',
    },
    {
      name: 'details',
      type: 'textarea',
      admin: {
        description: 'Additional details about the action',
      },
    },
    {
      name: 'timestamp',
      type: 'date',
      required: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'ipAddress',
      type: 'text',
      admin: {
        description: 'IP address of the user',
      },
    },
  ],
  timestamps: true,
}
