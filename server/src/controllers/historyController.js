import { Op } from 'sequelize';
import Query from '../models/Query.js';

// Get query history with pagination
const getHistory = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status;
    const search = req.query.search;
    
    const offset = (page - 1) * limit;
    
    // Build where clause
    const whereClause = {};
    
    if (status && ['success', 'error', 'pending'].includes(status)) {
      whereClause.status = status;
    }
    
    if (search) {
      whereClause[Op.or] = [
        { caseType: { [Op.like]: `%${search}%` } },
        { caseNumber: { [Op.like]: `%${search}%` } },
        { filingYear: { [Op.like]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Query.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      attributes: [
        'id',
        'caseType',
        'caseNumber', 
        'filingYear',
        'status',
        'executionTime',
        'ipAddress',
        'createdAt',
        'errorMessage',
      ],
    });

    const totalPages = Math.ceil(count / limit);

    res.json({
      success: true,
      data: {
        queries: rows,
        pagination: {
          currentPage: page,
          totalPages,
          totalItems: count,
          itemsPerPage: limit,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    });

  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch query history',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    });
  }
};

// Get single query details
const getQueryDetails = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = await Query.findByPk(id);
    
    if (!query) {
      return res.status(404).json({
        success: false,
        message: 'Query not found',
      });
    }

    res.json({
      success: true,
      data: query,
    });

  } catch (error) {
    console.error('Query details fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch query details',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    });
  }
};

// Get statistics
const getStats = async (req, res) => {
  try {
    const stats = await Query.findAll({
      attributes: [
        'status',
        [Query.sequelize.fn('COUNT', Query.sequelize.col('id')), 'count'],
      ],
      group: 'status',
      raw: true,
    });

    const totalQueries = await Query.count();
    
    const avgExecutionTime = await Query.findOne({
      attributes: [
        [Query.sequelize.fn('AVG', Query.sequelize.col('executionTime')), 'avgTime'],
      ],
      where: {
        executionTime: { [Op.not]: null },
      },
      raw: true,
    });

    const recentActivity = await Query.findAll({
      where: {
        createdAt: {
          [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
        },
      },
      attributes: ['status'],
      raw: true,
    });

    const statsObj = {
      total: totalQueries,
      success: 0,
      error: 0,
      pending: 0,
    };

    stats.forEach(stat => {
      statsObj[stat.status] = parseInt(stat.count);
    });

    res.json({
      success: true,
      data: {
        overview: statsObj,
        averageExecutionTime: Math.round(avgExecutionTime?.avgTime || 0),
        recentActivity: recentActivity.length,
        successRate: totalQueries > 0 ? ((statsObj.success / totalQueries) * 100).toFixed(1) : 0,
      },
    });

  } catch (error) {
    console.error('Stats fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    });
  }
};

// Delete query (admin function)
const deleteQuery = async (req, res) => {
  try {
    const { id } = req.params;
    
    const deleted = await Query.destroy({
      where: { id },
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Query not found',
      });
    }

    res.json({
      success: true,
      message: 'Query deleted successfully',
    });

  } catch (error) {
    console.error('Query deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete query',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    });
  }
};

export {
  getHistory,
  getQueryDetails,
  getStats,
  deleteQuery,
};