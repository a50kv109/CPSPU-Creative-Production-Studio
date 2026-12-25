import { TaskNode, TaskStatus, WorkType } from './types';

export interface DagValidationResult {
  valid: boolean;
  errors: string[];
  order: string[];
}

/**
 * Validates that a TaskPlan is a valid acyclic directed graph (DAG).
 * Creative iteration must happen via new artifact/task versions and EventLog, never graph cycles.
 */
export function validateDag(tasks: TaskNode[]): DagValidationResult {
  const errors: string[] = [];
  const taskMap = new Map<string, TaskNode>();

  for (const task of tasks) {
    if (taskMap.has(task.task_id)) {
      errors.push(`Дублирующийся идентификатор задачи: ${task.task_id}`);
    }
    taskMap.set(task.task_id, task);
  }

  for (const task of tasks) {
    for (const dep of task.depends_on) {
      if (!taskMap.has(dep)) {
        errors.push(`Задача "${task.task_id}" ссылается на несуществующую зависимость "${dep}"`);
      }
      if (dep === task.task_id) {
        errors.push(`Задача "${task.task_id}" не может зависеть сама от себя`);
      }
    }
  }

  // Kahn's algorithm for cycle detection & topological ordering
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const task of tasks) {
    inDegree.set(task.task_id, 0);
    adjacency.set(task.task_id, []);
  }

  for (const task of tasks) {
    for (const dep of task.depends_on) {
      if (taskMap.has(dep) && dep !== task.task_id) {
        adjacency.get(dep)?.push(task.task_id);
        inDegree.set(task.task_id, (inDegree.get(task.task_id) ?? 0) + 1);
      }
    }
  }

  const queue: string[] = [];
  for (const [id, degree] of inDegree.entries()) {
    if (degree === 0) queue.push(id);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    order.push(current);
    for (const next of adjacency.get(current) ?? []) {
      const nextDegree = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDegree);
      if (nextDegree === 0) queue.push(next);
    }
  }

  if (order.length !== taskMap.size) {
    const remaining = [...taskMap.keys()].filter((id) => !order.includes(id));
    errors.push(`Обнаружен цикл в графе задач (узлы: ${remaining.join(', ')})`);
  }

  return {
    valid: errors.length === 0,
    errors,
    order,
  };
}

/**
 * Generates an adaptive TaskPlan DAG tailored to the work type.
 * Crucial invariant: instrumental works mark lyrics & vocal steps as 'not_applicable'.
 */
export function buildDefaultTaskPlan(workType: WorkType): TaskNode[] {
  const isInstrumental = workType === 'instrumental';
  const isMultimedia = workType === 'multimedia';
  const isPoem = workType === 'poem_to_song';
  const isMusicOnly = workType === 'music_for_lyrics';

  const vocalStatus: TaskStatus = isInstrumental ? 'not_applicable' : 'pending';

  const tasks: TaskNode[] = [
    {
      task_id: 'task_brief',
      title: 'Паспорт проекта и творческий бриф',
      domain_module: 'core',
      depends_on: [],
      input_artifact_ids: [],
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: 'ready',
      notes: 'Зафиксировать художественную цель, сцену, ограничения и критерии готовности.',
    },
    {
      task_id: 'task_lyrics',
      title: isPoem
        ? 'Импорт и разметка готового стихотворения'
        : isMusicOnly
        ? 'Фиксация готового текста как якоря'
        : 'Разработка текста и секционной структуры',
      domain_module: 'literary',
      depends_on: ['task_brief'],
      input_artifact_ids: [],
      output_artifact_type: 'lyrics',
      executor_type: isPoem || isMusicOnly ? 'human' : 'ai',
      execution_mode: isPoem || isMusicOnly ? 'manual' : 'real',
      task_status: isInstrumental ? 'not_applicable' : 'pending',
      notes: isInstrumental
        ? 'Для инструментальной заставки текст не требуется.'
        : 'Соблюдать секции (section_id), точки дыхания и естественность речи.',
    },
    {
      task_id: 'task_poetic_review',
      title: 'Poetic Integrity Review (3 уровня)',
      domain_module: 'literary',
      depends_on: ['task_lyrics'],
      input_artifact_ids: [],
      output_artifact_type: 'poetic_review',
      executor_type: 'deterministic',
      execution_mode: 'real',
      task_status: vocalStatus,
      notes: isInstrumental
        ? 'Неприменимо к инструменталу.'
        : 'Формальный, речевой и художественный разбор без сводного балла.',
    },
    {
      task_id: 'task_music',
      title: 'Музыкальный паспорт и драматургия',
      domain_module: 'music',
      depends_on: ['task_brief'],
      input_artifact_ids: [],
      output_artifact_type: 'music_passport',
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: 'pending',
      notes: 'Характер звучания, плотность, кривая напряжения и обоснование переходов.',
    },
    {
      task_id: 'task_vocal',
      title: 'Вокальный профиль персонажа (AAM-V3)',
      domain_module: 'music',
      depends_on: ['task_music'],
      input_artifact_ids: [],
      output_artifact_type: 'vocal_profile',
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: vocalStatus,
      notes: isInstrumental
        ? 'Для инструментала вокальный профиль не заполняется.'
        : 'Разделять возраст/образ персонажа и вокально-эмоциональную подачу.',
    },
    {
      task_id: 'task_multimedia',
      title: 'Паспорт персонажа и визуальный образ',
      domain_module: 'multimedia',
      depends_on: ['task_brief'],
      input_artifact_ids: [],
      output_artifact_type: 'character_passport',
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: isMultimedia ? 'pending' : 'not_applicable',
      notes: isMultimedia
        ? 'Синхронизация образа персонажа, цветовой палитры и сцен с песней.'
        : 'Опциональный модуль для мультимедийных проектов (сценарий F).',
    },
    {
      task_id: 'task_ccl',
      title: 'Проверка связности (CCL & Poetic-to-Music Fit)',
      domain_module: 'ccl',
      depends_on: isInstrumental
        ? ['task_music']
        : isMultimedia
        ? ['task_poetic_review', 'task_music', 'task_vocal', 'task_multimedia']
        : ['task_poetic_review', 'task_music', 'task_vocal'],
      input_artifact_ids: [],
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: 'pending',
      notes: 'Проверка якорей, связей и фиксация намеренных контрастов (intentional_tension).',
    },
    {
      task_id: 'task_export',
      title: 'Сборка экспортного пакета (JSON / MD / Prompt Pack)',
      domain_module: 'export',
      depends_on: ['task_ccl'],
      input_artifact_ids: [],
      output_artifact_type: 'export_prompt_pack',
      executor_type: 'deterministic',
      execution_mode: 'real',
      task_status: 'pending',
      notes: 'Прямая интеграция с Suno не заявляется; готовится структурированный пакет.',
    },
  ];

  return tasks;
}

export function isTaskActionable(task: TaskNode, allTasks: TaskNode[]): boolean {
  if (task.task_status === 'not_applicable' || task.task_status === 'completed' || task.task_status === 'skipped') {
    return false;
  }
  const byId = new Map(allTasks.map((t) => [t.task_id, t]));
  return task.depends_on.every((depId) => {
    const dep = byId.get(depId);
    if (!dep) return true;
    return (
      dep.task_status === 'completed' ||
      dep.task_status === 'skipped' ||
      dep.task_status === 'not_applicable'
    );
  });
}
