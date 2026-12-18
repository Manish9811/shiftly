// Companies (tenants) and login accounts
import { DataTypes, Sequelize } from 'sequelize'
import { assertTablesDoNotExist, companyRef, id, timestamps } from './helpers.js'

export async function up({ context: queryInterface }) {
  await assertTablesDoNotExist(queryInterface, ['companies', 'users'])

  await queryInterface.createTable('companies', {
    id: id(),
    code: { type: DataTypes.STRING(16), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    industry: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'Other' },
    timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
    week_start: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'Monday' },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'USD' },
    permissions: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    leave_entitlements: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    is_demo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ...timestamps(),
  })

  await queryInterface.createTable('users', {
    id: id(),
    company_id: companyRef(),
    email: { type: DataTypes.STRING(254), allowNull: false },
    password_hash: { type: DataTypes.STRING(100) },
    is_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    email_verified_at: { type: DataTypes.DATE },
    otp_hash: { type: DataTypes.STRING(128) },
    otp_expires_at: { type: DataTypes.DATE },
    otp_attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    otp_last_sent_at: { type: DataTypes.DATE },
    reset_token_hash: { type: DataTypes.STRING(128) },
    reset_token_expires_at: { type: DataTypes.DATE },
    invite_token_hash: { type: DataTypes.STRING(128) },
    invite_expires_at: { type: DataTypes.DATE },
    token_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    last_login_at: { type: DataTypes.DATE },
    notification_prefs: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    notifications_seen_at: { type: DataTypes.DATE },
    ...timestamps(),
  })
  // Emails are stored lower-case; this index makes duplicates impossible even under concurrent sign-ups
  await queryInterface.addIndex('users', ['email'], { unique: true, name: 'users_email_unique' })
  await queryInterface.addIndex('users', ['company_id'])
  await queryInterface.addIndex('users', ['reset_token_hash'])
  await queryInterface.addIndex('users', ['invite_token_hash'])
  await queryInterface.sequelize.query('ALTER TABLE users ADD CONSTRAINT users_email_lowercase CHECK (email = lower(email))')
  void Sequelize
}

export async function down({ context: queryInterface }) {
  await queryInterface.dropTable('users')
  await queryInterface.dropTable('companies')
}
