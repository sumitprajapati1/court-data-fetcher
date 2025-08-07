import { DataTypes } from 'sequelize';
import { sequelize } from '../utils/database.js';

const Query = sequelize.define('Query', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  caseType: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'case_type',
  },
  caseNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'case_number',
  },
  filingYear: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'filing_year',
  },
  status: {
    type: DataTypes.ENUM('success', 'error', 'pending'),
    defaultValue: 'pending',
  },
  responseData: {
    type: DataTypes.TEXT,
    field: 'response_data',
    get() {
      const rawValue = this.getDataValue('responseData');
      return rawValue ? JSON.parse(rawValue) : null;
    },
    set(value) {
      this.setDataValue('responseData', JSON.stringify(value));
    },
  },
  errorMessage: {
    type: DataTypes.TEXT,
    field: 'error_message',
  },
  executionTime: {
    type: DataTypes.INTEGER, // milliseconds
    field: 'execution_time',
  },
  ipAddress: {
    type: DataTypes.STRING,
    field: 'ip_address',
  },
}, {
  tableName: 'queries',
  indexes: [
    {
      fields: ['case_type', 'case_number', 'filing_year'],
      unique: false,
    },
    {
      fields: ['status'],
    },
    {
      fields: ['created_at'],
    },
  ],
});

export default Query;