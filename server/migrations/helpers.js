// Shared column definitions for migrations (keeps each migration short and consistent)
import { DataTypes, Sequelize } from 'sequelize'

export const id = () => ({ type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: Sequelize.literal('gen_random_uuid()') })

export const timestamps = () => ({
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('NOW()') },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('NOW()') },
})

/** Foreign key column. onDelete: CASCADE | SET NULL | RESTRICT */
export const ref = (table, { allowNull = true, onDelete = 'SET NULL' } = {}) => ({
  type: DataTypes.UUID,
  allowNull,
  references: { model: table, key: 'id' },
  onUpdate: 'CASCADE',
  onDelete,
})

export const companyRef = () => ref('companies', { allowNull: false, onDelete: 'CASCADE' })

/**
 * Stop if any table already exists, so a migration never silently adopts
 * (or damages) tables that belong to something else in the same database.
 */
export async function assertTablesDoNotExist(queryInterface, tables) {
  const existing = (await queryInterface.showAllTables()).map((t) => (typeof t === 'string' ? t : t.tableName))
  const clashes = tables.filter((t) => existing.includes(t))
  if (clashes.length) {
    throw new Error(
      `Refusing to migrate: table(s) ${clashes.join(', ')} already exist in this database. ` +
        'Use an empty database/branch (e.g. a new Neon branch) or rename the existing tables first. Nothing was changed.'
    )
  }
}
