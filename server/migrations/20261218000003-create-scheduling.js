// Shifts, timesheets and leave requests
import { DataTypes } from 'sequelize'
import { assertTablesDoNotExist, companyRef, id, ref, timestamps } from './helpers.js'

export async function up({ context: queryInterface }) {
  await assertTablesDoNotExist(queryInterface, ['shifts', 'timesheets', 'leave_requests'])

  await queryInterface.createTable('shifts', {
    id: id(),
    company_id: companyRef(),
    employee_id: ref('employees', { onDelete: 'SET NULL' }), // null = open shift
    location_id: ref('locations', { allowNull: false, onDelete: 'RESTRICT' }),
    team_id: ref('teams', { onDelete: 'RESTRICT' }),
    job_role_id: ref('job_roles', { onDelete: 'RESTRICT' }),
    date: { type: DataTypes.DATEONLY, allowNull: false },
    start_time: { type: DataTypes.TIME, allowNull: false },
    end_time: { type: DataTypes.TIME, allowNull: false },
    break_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by_id: ref('employees', { onDelete: 'SET NULL' }),
    ...timestamps(),
  })
  await queryInterface.addIndex('shifts', ['company_id', 'date'])
  await queryInterface.addIndex('shifts', ['employee_id', 'date'])
  await queryInterface.sequelize.query('ALTER TABLE shifts ADD CONSTRAINT shifts_break_range CHECK (break_minutes BETWEEN 0 AND 600)')

  await queryInterface.createTable('timesheets', {
    id: id(),
    company_id: companyRef(),
    employee_id: ref('employees', { allowNull: false, onDelete: 'RESTRICT' }),
    shift_id: ref('shifts', { onDelete: 'SET NULL' }),
    location_id: ref('locations', { onDelete: 'RESTRICT' }),
    date: { type: DataTypes.DATEONLY, allowNull: false },
    clock_in: { type: DataTypes.TIME, allowNull: false },
    clock_out: { type: DataTypes.TIME },
    clock_in_at: { type: DataTypes.DATE },
    clock_out_at: { type: DataTypes.DATE },
    breaks: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    status: { type: DataTypes.ENUM('pending', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
    notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    history: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    reviewed_by_id: ref('employees', { onDelete: 'SET NULL' }),
    reviewed_at: { type: DataTypes.DATE },
    ...timestamps(),
  })
  await queryInterface.addIndex('timesheets', ['company_id', 'date'])
  await queryInterface.addIndex('timesheets', ['employee_id', 'date'])
  await queryInterface.addIndex('timesheets', ['shift_id'])
  // Someone can only be clocked in once at a time (stops double clock-ins from two tabs)
  await queryInterface.sequelize.query('CREATE UNIQUE INDEX timesheets_one_open_per_employee ON timesheets (employee_id) WHERE clock_out IS NULL')

  await queryInterface.createTable('leave_requests', {
    id: id(),
    company_id: companyRef(),
    employee_id: ref('employees', { allowNull: false, onDelete: 'CASCADE' }),
    type: { type: DataTypes.ENUM('Annual', 'Sick', 'Personal', 'Unpaid'), allowNull: false },
    start_date: { type: DataTypes.DATEONLY, allowNull: false },
    end_date: { type: DataTypes.DATEONLY, allowNull: false },
    reason: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    status: { type: DataTypes.ENUM('pending', 'approved', 'declined', 'cancelled'), allowNull: false, defaultValue: 'pending' },
    manager_note: { type: DataTypes.TEXT },
    reviewed_by_id: ref('employees', { onDelete: 'SET NULL' }),
    reviewed_at: { type: DataTypes.DATE },
    ...timestamps(),
  })
  await queryInterface.addIndex('leave_requests', ['company_id', 'status'])
  await queryInterface.addIndex('leave_requests', ['employee_id', 'start_date'])
  await queryInterface.sequelize.query('ALTER TABLE leave_requests ADD CONSTRAINT leave_dates_order CHECK (end_date >= start_date)')
}

export async function down({ context: queryInterface }) {
  await queryInterface.dropTable('leave_requests')
  await queryInterface.dropTable('timesheets')
  await queryInterface.dropTable('shifts')
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_timesheets_status", "enum_leave_requests_type", "enum_leave_requests_status"')
}
