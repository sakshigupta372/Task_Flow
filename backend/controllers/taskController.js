const Task = require('../models/Task');
const Joi = require('joi');
const mongoose = require('mongoose');

const createTaskSchema = Joi.object({
  title: Joi.string().trim().min(3).max(100).required(),
  description: Joi.string().max(500).allow('', null),
  importance: Joi.number().integer().min(1).max(5).required(),
  dueDate: Joi.date().greater('now').required(),
  status: Joi.string().valid('pending', 'completed')
});

const updateTaskSchema = Joi.object({
  title: Joi.string().trim().min(3).max(100),
  description: Joi.string().max(500).allow('', null),
  importance: Joi.number().integer().min(1).max(5),
  dueDate: Joi.date().greater('now'),
  status: Joi.string().valid('pending', 'completed')
}).min(1);

const taskQuerySchema = Joi.object({
  status: Joi.string().valid('pending', 'completed'),
  minImportance: Joi.number().integer().min(1).max(5)
});

const validateOptions = {
  abortEarly: true,
  stripUnknown: false
};

const getValidationMessage = (error) => error.details[0].message.replaceAll('"', '');

const isInvalidObjectId = (id) => !mongoose.Types.ObjectId.isValid(id);

exports.createTask = async (req, res) => {
  try {
    const { error, value } = createTaskSchema.validate(req.body, validateOptions);
    if (error) {
      return res.status(400).json({ error: getValidationMessage(error) });
    }

    const task = new Task(value);
    await task.save();
    
    res.status(201).json(task);
  } catch (err) {
    res.status(500).json({ error: 'Unexpected server error' });
  }
};

exports.getTasks = async (req, res) => {
  try {
    const { error, value } = taskQuerySchema.validate(req.query, validateOptions);
    if (error) {
      return res.status(400).json({ error: getValidationMessage(error) });
    }

    const { status, minImportance } = value;
    const filter = {};
    
    if (status) {
      filter.status = status;
    }
    
    if (minImportance) {
      filter.importance = { $gte: minImportance };
    }

    const tasks = await Task.find(filter);
    
    // Sort tasks by priorityScore DESC. Since it's a virtual, we sort in JS.
    // If it were stored, we could do it in DB, but requirement says "do not store it".
    const sortedTasks = tasks.sort((a, b) => b.priorityScore - a.priorityScore);

    res.json(sortedTasks);
  } catch (err) {
    res.status(500).json({ error: 'Unexpected server error' });
  }
};

exports.updateTask = async (req, res) => {
  try {
    if (isInvalidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid Task ID format' });
    }

    const { error, value } = updateTaskSchema.validate(req.body, validateOptions);
    if (error) {
      return res.status(400).json({ error: getValidationMessage(error) });
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    Object.assign(task, value);
    await task.save();

    res.json(task);
  } catch (err) {
    res.status(500).json({ error: 'Unexpected server error' });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    if (isInvalidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid Task ID format' });
    }

    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Unexpected server error' });
  }
};

exports.getStats = async (req, res) => {
  try {
    const now = new Date();

    const stats = await Task.aggregate([
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalTasks: { $sum: 1 },
                pendingTasks: {
                  $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
                },
                completedTasks: {
                  $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
                },
                averageImportance: { $avg: '$importance' },
                overdueTasks: {
                  $sum: {
                    $cond: [
                      { $and: [{ $eq: ['$status', 'pending'] }, { $lt: ['$dueDate', now] }] },
                      1,
                      0
                    ]
                  }
                }
              }
            }
          ],
          importanceCounts: [
            {
              $group: {
                _id: '$importance',
                count: { $sum: 1 }
              }
            }
          ]
        }
      }
    ]);

    const result = stats[0];
    const totals = result.totals[0] || {
      totalTasks: 0,
      pendingTasks: 0,
      completedTasks: 0,
      averageImportance: 0,
      overdueTasks: 0
    };

    const tasksByImportance = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
    result.importanceCounts.forEach(item => {
      tasksByImportance[item._id] = item.count;
    });

    res.json({
      totalTasks: totals.totalTasks,
      pendingTasks: totals.pendingTasks,
      completedTasks: totals.completedTasks,
      averageImportance: totals.averageImportance ? parseFloat(totals.averageImportance.toFixed(2)) : 0,
      overdueTasks: totals.overdueTasks,
      tasksByImportance
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Unexpected server error' });
  }
};
