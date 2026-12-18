// Locations, teams, job roles and employees
import { DataTypes } from 'sequelize'
import { assertTablesDoNotExist, companyRef, id, ref, timestamps } from './helpers.js'

export async function up({ context: queryInterface }) {
  await assertTablesDoNotExist(queryInterface, ['locations', 'teams', 'job_roles', 'employees'])

  await queryInterface.createTable('locations', {
    id: id(),
    company_id: companyRef(),
    name: { type: DataTypes.STRING(120), allowNull: false },
    address: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
    phone: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
    timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
    ...timestamps(),
  })
  await queryInterface.addIndex('locations', ['company_id', 'name'], { unique: true, name: 'locations_company_name_unique' })

  await queryInterface.createTable('teams', {
    id: id(),
    company_id: companyRef(),
    // A location can't be deleted while it still has teams
    location_id: ref('locations', { allowNull: false, onDelete: 'RESTRICT' }),
    name: { type: DataTypes.STRING(120), allowNull: false },
    color: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'sky' },
    ...timestamps(),
  })
  await queryInterface.addIndex('teams', ['company_id'])
  await queryInterface.addIndex('teams', ['location_id', 'name'], { unique: true, name: 'teams_location_name_unique' })

  await queryInterface.createTable('job_roles', {
    id: id(),
    company_id: companyRef(),
    name: { type: DataTypes.STRING(120), allowNull: false },
    hourly_rate: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    ...timestamps(),
  })
  await queryInterface.addIndex('job_roles', ['company_id', 'name'], { unique: true, name: 'job_roles_company_name_unique' })
  await queryInterface.sequelize.query('ALTER TABLE job_roles ADD CONSTRAINT job_roles_rate_positive CHECK (hourly_rate >= 0)')

  await queryInterface.createTable('employees', {
    id: id(),
    company_id: companyRef(),
    user_id: { ...ref('users', { onDelete: 'SET NULL' }), unique: true },
    first_name: { type: DataTypes.STRING(80), allowNull: false },
    last_name: { type: DataTypes.STRING(80), allowNull: false, defaultValue: '' },
    email: { type: DataTypes.STRING(254), allowNull: false },
    phone: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
    job_role_id: ref('job_roles', { onDelete: 'RESTRICT' }),
    location_id: ref('locations', { onDelete: 'RESTRICT' }),
    team_id: ref('teams', { onDelete: 'RESTRICT' }),
    access_level: { type: DataTypes.ENUM('ADMIN', 'MANAGER', 'EMPLOYEE'), allowNull: false, defaultValue: 'EMPLOYEE' },
    employment_type: { type: DataTypes.ENUM('Full-time', 'Part-time', 'Casual'), allowNull: false, defaultValue: 'Part-time' },
    hourly_rate: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
    start_date: { type: DataTypes.DATEONLY },
    emergency_contact: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
    ...timestamps(),
  })
  // One employee per email inside a company (different companies may share a person)
  await queryInterface.addIndex('employees', ['company_id', 'email'], { unique: true, name: 'employees_company_email_unique' })
  await queryInterface.addIndex('employees', ['company_id', 'status'])
  await queryInterface.addIndex('employees', ['location_id'])
  await queryInterface.sequelize.query('ALTER TABLE employees ADD CONSTRAINT employees_rate_positive CHECK (hourly_rate >= 0)')
}

export async function down({ context: queryInterface }) {
  await queryInterface.dropTable('employees')
  await queryInterface.dropTable('job_roles')
  await queryInterface.dropTable('teams')
  await queryInterface.dropTable('locations')
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_employees_access_level", "enum_employees_employment_type", "enum_employees_status"')
}
