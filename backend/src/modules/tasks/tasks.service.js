import { HttpError } from "../../core/httpError.js";
import { field, parse } from "../../core/validate.js";
import { userRepository } from "../users/users.repository.js";
import { TASK_PRIORITIES, TASK_STATUSES, taskRepository } from "./tasks.repository.js";

const taskSchema = {
  title: field.text({ max: 200, required: true }),
  description: field.text({ max: 5000 }),
  status: field.oneOf(TASK_STATUSES),
  priority: field.oneOf(TASK_PRIORITIES),
  assigneeId: field.id({ nullable: true }),
  dueDate: field.date({ nullable: true })
};

const listSchema = { status: field.oneOf(TASK_STATUSES) };

// The assignee has to be someone in this workspace.
function checkAssignee(tenantId, { assigneeId }) {
  if (assigneeId && !userRepository.get(tenantId, assigneeId)) {
    throw HttpError.badRequest("assigneeId must be a member of this workspace");
  }
}

const notFound = () => HttpError.notFound("Task not found");

// Callers have already checked that the project exists in the tenant.
export const taskService = {
  list: (tenantId, projectId, query) =>
    taskRepository.list(tenantId, projectId, parse(listSchema, query)),

  create(tenantId, projectId, body, userId) {
    const input = parse(taskSchema, body);
    checkAssignee(tenantId, input);
    return taskRepository.create(tenantId, projectId, input, userId);
  },

  update(tenantId, projectId, id, body) {
    const changes = parse(taskSchema, body, { partial: true });
    checkAssignee(tenantId, changes);
    const task = taskRepository.update(tenantId, projectId, id, changes);
    if (!task) throw notFound();
    return task;
  },

  remove(tenantId, projectId, id) {
    if (!taskRepository.remove(tenantId, projectId, id)) throw notFound();
  }
};
