/**
 * Script to create an editor user for local development
 * Run with: npx tsx scripts/create-editor-user.ts
 */

import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { getPayload } from 'payload'
import { trustedUserProvisioning } from '../src/backend/collections/users/users'
import config from '../src/backend/payload.config'

async function createEditorUser() {
  console.log('Creating editor user...')

  try {
    const payload = await getPayload({ config })

    // Check if user already exists
    const existingUsers = await payload.find({
      collection: 'users',
      where: {
        email: { equals: 'editor@gcet.edu.in' },
      },
    })

    if (existingUsers.docs.length > 0) {
      if (existingUsers.docs[0].role !== 'editor' || existingUsers.docs[0].isAdmin === true) {
        throw new Error('The requested email already belongs to a different account type.')
      }
      console.log('✓ Editor user already exists!')
      console.log('Email: editor@gcet.edu.in')
      console.log('You can reset the password if needed.')
      
    } else {
      const password = randomBytes(32).toString('base64url')
      // Create new editor user
      const user = await payload.create({
        collection: 'users',
        context: { userProvisioning: trustedUserProvisioning },
        data: {
          email: 'editor@gcet.edu.in',
          password,
          name: 'Editor User',
          role: 'editor',
        },
      })

      console.log('✓ Editor user created successfully!')
      console.log('Email: editor@gcet.edu.in')
      console.log('Password:', password)
      console.log('Role: editor')
      console.log(`User ID: ${user.id}`)
    }

    console.log('\nYou can now login at: http://localhost:3000/login')
  } catch (error) {
    console.error('Error creating editor user:', error)
    process.exit(1)
  }

  process.exit(0)
}

// Run the script
createEditorUser()
