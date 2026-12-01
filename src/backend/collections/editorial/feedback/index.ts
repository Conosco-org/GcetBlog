import type { Access, CollectionConfig, Where } from 'payload'

import { isAdminAccess } from '@backend/access/is-admin-access'

const feedbackRead: Access = ({ req: { user } }) => {
  if (!user) return false
  if (user.isAdmin === true) return true
  const participant: Where = {
    or: [{ contributor: { equals: user.id } }, { editor: { equals: user.id } }],
  }
  return participant
}

export const Feedback: CollectionConfig = {
  slug: 'feedback',
  access: {
    create: () => false,
    delete: isAdminAccess,
    read: feedbackRead,
    update: () => false,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'post', 'type', 'status', 'createdAt'],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      required: true,
      admin: {
        description: 'The post this feedback is related to',
      },
    },
    {
      name: 'contributor',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        description: 'The contributor receiving the feedback',
      },
    },
    {
      name: 'editor',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        description: 'The editor providing the feedback',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Critical Issues', value: 'critical' },
        { label: 'Suggestions', value: 'suggestions' },
        { label: 'Praise', value: 'praise' },
        { label: 'Questions', value: 'questions' },
      ],
      admin: {
        description: 'Type of feedback',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Resolved', value: 'resolved' },
        { label: 'Closed', value: 'closed' },
      ],
    },
    {
      name: 'messages',
      type: 'array',
      fields: [
        {
          name: 'content',
          type: 'textarea',
          required: true,
        },
        {
          name: 'sender',
          type: 'relationship',
          relationTo: 'users',
          required: true,
        },
        {
          name: 'timestamp',
          type: 'date',
          defaultValue: () => new Date().toISOString(),
          admin: {
            readOnly: true,
          },
        },
      ],
    },
  ],
}
