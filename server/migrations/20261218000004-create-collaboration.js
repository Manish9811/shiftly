// Tasks, newsfeed (posts, comments, likes) and the activity feed
import { DataTypes } from 'sequelize'
import { assertTablesDoNotExist, companyRef, id, ref, timestamps } from './helpers.js'

export async function up({ context: queryInterface }) {
  await assertTablesDoNotExist(queryInterface, ['tasks', 'posts', 'post_comments', 'post_likes', 'activities'])

  await queryInterface.createTable('tasks', {
    id: id(),
    company_id: companyRef(),
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    assignee_id: ref('employees', { onDelete: 'SET NULL' }),
    location_id: ref('locations', { onDelete: 'SET NULL' }),
    due_date: { type: DataTypes.DATEONLY, allowNull: false },
    status: { type: DataTypes.ENUM('todo', 'in_progress', 'done'), allowNull: false, defaultValue: 'todo' },
    priority: { type: DataTypes.ENUM('High', 'Medium', 'Low'), allowNull: false, defaultValue: 'Medium' },
    created_by_id: ref('employees', { onDelete: 'SET NULL' }),
    completed_at: { type: DataTypes.DATE },
    ...timestamps(),
  })
  await queryInterface.addIndex('tasks', ['company_id', 'status'])
  await queryInterface.addIndex('tasks', ['assignee_id'])

  await queryInterface.createTable('posts', {
    id: id(),
    company_id: companyRef(),
    author_id: ref('employees', { allowNull: false, onDelete: 'CASCADE' }),
    location_id: ref('locations', { onDelete: 'SET NULL' }),
    body: { type: DataTypes.TEXT, allowNull: false },
    pinned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ...timestamps(),
  })
  await queryInterface.addIndex('posts', ['company_id', 'created_at'])

  await queryInterface.createTable('post_comments', {
    id: id(),
    company_id: companyRef(),
    post_id: ref('posts', { allowNull: false, onDelete: 'CASCADE' }),
    author_id: ref('employees', { allowNull: false, onDelete: 'CASCADE' }),
    body: { type: DataTypes.TEXT, allowNull: false },
    ...timestamps(),
  })
  await queryInterface.addIndex('post_comments', ['post_id'])

  await queryInterface.createTable('post_likes', {
    id: id(),
    company_id: companyRef(),
    post_id: ref('posts', { allowNull: false, onDelete: 'CASCADE' }),
    employee_id: ref('employees', { allowNull: false, onDelete: 'CASCADE' }),
    created_at: timestamps().created_at,
  })
  await queryInterface.addIndex('post_likes', ['post_id', 'employee_id'], { unique: true, name: 'post_likes_once_per_person' })

  await queryInterface.createTable('activities', {
    id: id(),
    company_id: companyRef(),
    actor_id: ref('employees', { onDelete: 'SET NULL' }),
    type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'general' },
    text: { type: DataTypes.STRING(500), allowNull: false },
    created_at: timestamps().created_at,
  })
  await queryInterface.addIndex('activities', ['company_id', 'created_at'])
}

export async function down({ context: queryInterface }) {
  await queryInterface.dropTable('activities')
  await queryInterface.dropTable('post_likes')
  await queryInterface.dropTable('post_comments')
  await queryInterface.dropTable('posts')
  await queryInterface.dropTable('tasks')
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_tasks_status", "enum_tasks_priority"')
}
