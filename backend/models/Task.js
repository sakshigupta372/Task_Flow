const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    minlength: 3,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500,
    default: ''
  },
  importance: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: {
      validator: Number.isInteger,
      message: '{VALUE} is not an integer value'
    }
  },
  dueDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed'],
    default: 'pending'
  }
}, {
  timestamps: { createdAt: true, updatedAt: false },
  toJSON: {
    virtuals: true,
    transform: (_doc, ret) => {
      delete ret.__v;
      delete ret.id;
      return ret;
    }
  },
  toObject: { virtuals: true }
});

taskSchema.virtual('priorityScore').get(function() {
  if (this.status === 'completed') {
    return 0;
  }
  
  const now = new Date();
  // Ensure we compare based on midnight or accurate time diff.
  // Using simple difference in ms -> days
  const diffTime = this.dueDate.getTime() - now.getTime();
  let daysUntilDue = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  if (daysUntilDue < 1) {
    daysUntilDue = 1;
  }
  
  const score = (this.importance * 10) + (100 / daysUntilDue);
  return parseFloat(score.toFixed(2));
});

module.exports = mongoose.model('Task', taskSchema);
