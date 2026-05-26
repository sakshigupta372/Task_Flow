import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Trash2, CheckCircle, Clock } from 'lucide-react';
import './index.css';

const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TASKS_ENDPOINT = API_ROOT.endsWith('/bfhl/tasks') ? API_ROOT : `${API_ROOT}/bfhl/tasks`;

const getTomorrowDateInput = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split('T')[0];
};

const getRequestError = (err, fallback) => err.response?.data?.error || fallback;

const renderStars = (importance) => {
  const filled = '★'.repeat(importance);
  const empty = '☆'.repeat(5 - importance);
  return `${filled}${empty}`;
};

function App() {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState('');
  
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterImportance, setFilterImportance] = useState('');
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    importance: 3,
    dueDate: ''
  });
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    setActionError('');

    try {
      const params = new URLSearchParams();
      if (filterStatus !== 'all') params.append('status', filterStatus);
      if (filterImportance !== '') params.append('minImportance', filterImportance);
      
      const [tasksRes, statsRes] = await Promise.all([
        axios.get(TASKS_ENDPOINT, { params }),
        axios.get(`${TASKS_ENDPOINT}/stats`).catch(() => null)
      ]);
      
      setTasks(tasksRes.data);
      setStats(statsRes?.data || null);
    } catch (err) {
      setError(getRequestError(err, 'Failed to fetch tasks. Make sure the backend is running.'));
    } finally {
      setLoading(false);
    }
  }, [filterImportance, filterStatus]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const validateForm = () => {
    const title = formData.title.trim();
    const description = formData.description.trim();
    const importance = Number(formData.importance);
    const dueDate = new Date(`${formData.dueDate}T00:00:00`);

    if (title.length < 3 || title.length > 100) {
      return 'Title must be between 3 and 100 characters';
    }

    if (description.length > 500) {
      return 'Description must be 500 characters or less';
    }

    if (!Number.isInteger(importance) || importance < 1 || importance > 5) {
      return 'Importance must be an integer between 1 and 5';
    }

    if (!formData.dueDate || Number.isNaN(dueDate.getTime()) || dueDate <= new Date()) {
      return 'Due date must be a future date';
    }

    return '';
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionError('');
    
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      await axios.post(TASKS_ENDPOINT, {
        title: formData.title.trim(),
        description: formData.description.trim(),
        importance: Number(formData.importance),
        dueDate: formData.dueDate
      });
      setFormData({ title: '', description: '', importance: 3, dueDate: '' });
      await fetchTasks();
    } catch (err) {
      setFormError(getRequestError(err, 'Failed to create task'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkComplete = async (id) => {
    setActionError('');
    
    try {
      await axios.patch(`${TASKS_ENDPOINT}/${id}`, { status: 'completed' });
      await fetchTasks();
    } catch (err) {
      setActionError(getRequestError(err, 'Failed to update task'));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;

    setActionError('');
    
    try {
      await axios.delete(`${TASKS_ENDPOINT}/${id}`);
      await fetchTasks();
    } catch (err) {
      setActionError(getRequestError(err, 'Failed to delete task'));
    }
  };

  const formatDaysUntil = (dateStr) => {
    const due = new Date(dateStr);
    const now = new Date();
    const diffTime = due.getTime() - now.getTime();
    const days = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Due today';
    if (days === 1) return 'in 1 day';
    return `in ${days} days`;
  };

  return (
    <div className="container">
      <header className="header">
        <h1>TaskFlow</h1>
        <p>Smart Task Manager with Priority Scoring</p>
      </header>

      {stats && (
        <div className="card dashboard-card">
          <div className="stat-item">
            <div className="stat-value">{stats.totalTasks}</div>
            <div className="stat-label">Total Tasks</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.pendingTasks}</div>
            <div className="stat-label">Pending</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.completedTasks}</div>
            <div className="stat-label">Completed</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.overdueTasks}</div>
            <div className="stat-label">Overdue</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.averageImportance}</div>
            <div className="stat-label">Avg Importance</div>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Create New Task</h2>
        <form onSubmit={handleCreateTask} className="task-form">
          <div className="form-group">
            <input 
              type="text" 
              placeholder="Task Title (3-100 chars)" 
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
              maxLength="100"
              required 
            />
          </div>
          <div className="form-group">
            <textarea 
              placeholder="Description (Optional)" 
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
              maxLength="500"
              rows="2"
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Importance (1-5)</label>
              <input 
                type="number" 
                min="1" max="5" 
                value={formData.importance}
                onChange={e => setFormData({...formData, importance: parseInt(e.target.value)})}
                required 
              />
            </div>
            <div className="form-group">
              <label>Due Date</label>
              <input 
                type="date" 
                value={formData.dueDate}
                onChange={e => setFormData({...formData, dueDate: e.target.value})}
                min={getTomorrowDateInput()}
                required 
              />
            </div>
          </div>
          {formError && <div className="error-message">{formError}</div>}
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create Task'}
          </button>
        </form>
      </div>

      <div className="filters card">
        <div className="form-group">
          <label>Status Filter</label>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div className="form-group">
          <label>Min Importance</label>
          <input 
            type="number" 
            min="1"
            max="5"
            placeholder="Any"
            value={filterImportance}
            onChange={e => setFilterImportance(e.target.value)}
          />
        </div>
      </div>

      {actionError && <div className="error-message action-error">{actionError}</div>}

      <div className="task-list">
        {loading ? (
          <div className="loading">Loading tasks...</div>
        ) : error ? (
          <div className="error-message" style={{textAlign: 'center', padding: '2rem'}}>{error}</div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">No tasks found matching your filters.</div>
        ) : (
          tasks.map(task => (
            <div key={task._id} className={`card task-item ${task.priorityScore >= 50 ? 'high-priority' : ''}`}>
              <div className="task-content">
                <h3>
                  {task.title}
                  {task.priorityScore >= 50 && <span className="badge high-priority-badge">High Priority</span>}
                </h3>
                {task.description && <p style={{color: 'var(--text-secondary)', fontSize: '0.875rem'}}>{task.description}</p>}
                
                <div className="task-meta">
                  <span>Priority Score: {task.priorityScore}</span>
                  <span title={`Importance ${task.importance}/5`}>{renderStars(task.importance)}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={14} /> {formatDaysUntil(task.dueDate)}
                  </span>
                  <span className={`badge ${task.status}`}>{task.status.toUpperCase()}</span>
                </div>
              </div>
              
              <div className="task-actions">
                {task.status !== 'completed' && (
                  <button 
                    className="btn-success" 
                    title="Mark as Complete"
                    onClick={() => handleMarkComplete(task._id)}
                  >
                    <CheckCircle size={18} />
                  </button>
                )}
                <button 
                  className="btn-danger" 
                  title="Delete"
                  onClick={() => handleDelete(task._id)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default App;
