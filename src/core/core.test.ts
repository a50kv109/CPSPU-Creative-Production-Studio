import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDefaultTaskPlan, validateDag } from './dag';
import { createArtifactRevision, setArtifactVersionStatus } from './artifacts';
import {
  propagateChangeImpact,
  supersedeAnchor,
  validateCoherenceFinding,
} from './ccl';
import {
  buildExportBundle,
  exportProjectJson,
  exportProjectMarkdown,
  exportProjectPromptPackText,
  validateAndParseImportJson,
  validateProjectBundle,
} from './export';
import { diffLyricsSections, estimateSyllables, getProsodyAdapter } from './prosody';
import { createSeedProjects } from './fixtures';
import {
  LocalStorageRepository,
  PROJECTS_BACKUP_KEY,
  PROJECTS_KEY,
} from './storage';
import { LyricsPayload, TaskNode } from './types';

test('DAG validation accepts adaptive plans and rejects cycles', () => {
  const songPlan = buildDefaultTaskPlan('song_new');
  const songCheck = validateDag(songPlan);
  assert.equal(songCheck.valid, true);
  assert.equal(songCheck.order.length, songPlan.length);

  const cyclicTasks: TaskNode[] = [
    {
      task_id: 'a',
      title: 'A',
      domain_module: 'core',
      depends_on: ['b'],
      input_artifact_ids: [],
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: 'pending',
    },
    {
      task_id: 'b',
      title: 'B',
      domain_module: 'core',
      depends_on: ['a'],
      input_artifact_ids: [],
      executor_type: 'human',
      execution_mode: 'manual',
      task_status: 'pending',
    },
  ];
  const cycleCheck = validateDag(cyclicTasks);
  assert.equal(cycleCheck.valid, false);
  assert.match(cycleCheck.errors.join(' '), /цикл/i);
});

test('Scenario E (instrumental) marks lyrics and vocal steps as not_applicable', () => {
  const plan = buildDefaultTaskPlan('instrumental');
  const byId = new Map(plan.map((t) => [t.task_id, t]));
  assert.equal(byId.get('task_lyrics')?.task_status, 'not_applicable');
  assert.equal(byId.get('task_poetic_review')?.task_status, 'not_applicable');
  assert.equal(byId.get('task_vocal')?.task_status, 'not_applicable');
  assert.equal(byId.get('task_music')?.task_status, 'pending');
});

test('Immutable artifact versioning preserves previous keep/approved versions', () => {
  const seeds = createSeedProjects();
  const light = seeds[0];
  const v1 = light.artifacts.find((a) => a.artifact_id === 'art_light_lyrics')!;

  const { artifacts, created } = createArtifactRevision<LyricsPayload>(light.artifacts, {
    artifact_id: v1.artifact_id,
    logical_key: v1.logical_key,
    artifact_type: 'lyrics',
    title: v1.title,
    payload: v1.payload as LyricsPayload,
    revision_reason: 'Выравнивание слогов во 2-м куплете',
    changed_fragment_refs: ['verse_2'],
    provenance: {
      input_artifact_refs: [{ artifact_id: v1.artifact_id, version: 1 }],
      executor_id: 'human:author',
      model_or_service: 'manual',
    },
    markPreviousAs: 'keep',
  });

  assert.equal(created.version, 2);
  assert.equal(created.parent_version, 1);
  assert.equal(created.status, 'draft');

  const preservedV1 = artifacts.find(
    (a) => a.artifact_id === 'art_light_lyrics' && a.version === 1
  )!;
  assert.equal(preservedV1.status, 'keep');

  // Approving v2 moves any previously approved version to keep without deleting
  const withV1Approved = setArtifactVersionStatus(artifacts, 'art_light_lyrics', 1, 'approved');
  const withV2Approved = setArtifactVersionStatus(withV1Approved, 'art_light_lyrics', 2, 'approved');
  assert.equal(
    withV2Approved.find((a) => a.artifact_id === 'art_light_lyrics' && a.version === 1)?.status,
    'keep'
  );
  assert.equal(
    withV2Approved.find((a) => a.artifact_id === 'art_light_lyrics' && a.version === 2)?.status,
    'approved'
  );
});

test('ChangeImpact marks ONLY links referencing the edited verse_2 (TC-03)', () => {
  const light = createSeedProjects()[0];
  const result = propagateChangeImpact(
    light.links,
    light.tasks,
    'art_light_lyrics',
    ['verse_2']
  );

  assert.deepEqual(result.affectedLinkIds, ['lnk_light_v2_music']);
  assert.equal(result.unaffectedVerifiedLinkCount, 3);
  assert.equal(
    result.links.find((l) => l.link_id === 'lnk_light_v1_music')?.check_status,
    'verified'
  );
  assert.equal(
    result.links.find((l) => l.link_id === 'lnk_light_chorus_music')?.check_status,
    'verified'
  );
  assert.equal(
    result.links.find((l) => l.link_id === 'lnk_light_v2_music')?.check_status,
    'needs_recheck'
  );
});

test('Anchor superseding retains history and marks previous anchor superseded', () => {
  const light = createSeedProjects()[0];
  const prev = light.anchors[0];
  const { anchors, created } = supersedeAnchor(
    light.anchors,
    prev.anchor_id,
    'Ноктюрн с лёгким светлым пульсом в финале.',
    prev.title,
    'Уточнение финала',
    prev.locked_artifact_refs
  );
  assert.equal(created.status, 'active');
  assert.equal(created.supersedes_anchor_id, prev.anchor_id);
  assert.equal(created.version, 2);
  assert.equal(anchors.find((a) => a.anchor_id === prev.anchor_id)?.status, 'superseded');
});

test('intentional_tension strictly requires tension_rationale', () => {
  const invalid = validateCoherenceFinding({
    message: 'Резкий переход темпа',
    intentional_tension: true,
    tension_rationale: '   ',
  });
  assert.equal(invalid.valid, false);

  const valid = validateCoherenceFinding({
    message: 'Резкий переход темпа',
    intentional_tension: true,
    tension_rationale: 'По замыслу это момент включения микроскопа.',
  });
  assert.equal(valid.valid, true);
});

test('Ukrainian and Russian prosody adapters stay honest about built-in rules', () => {
  const uk = getProsodyAdapter('uk');
  assert.equal(uk.sourceStatus, 'built_in_rules');
  assert.equal(estimateSyllables('Де квіти співають', 'uk'), 6);
  const ukChecks = uk.runDeterministicChecks([
    {
      section_id: 'v1',
      kind: 'verse',
      label: 'Куплет 1',
      lines: ['Це являється прикладом кальки'],
    },
  ]);
  assert.ok(ukChecks[0].notes.some((n) => n.includes('являється')));

  const diff = diffLyricsSections(
    [{ section_id: 'verse_1', kind: 'verse', label: 'K1', lines: ['a'] }],
    [
      { section_id: 'verse_1', kind: 'verse', label: 'K1', lines: ['a'] },
      { section_id: 'verse_2', kind: 'verse', label: 'K2', lines: ['b'] },
    ]
  );
  assert.deepEqual(diff, ['verse_2']);
});

test('Export/Import JSON round-trip and honest Prompt Pack notice (TC-07 / TC-08)', () => {
  const light = createSeedProjects()[0];
  const bundle = buildExportBundle({
    passport: light.passport,
    brief: light.brief,
    tasks: light.tasks,
    artifacts: light.artifacts,
    anchors: light.anchors,
    links: light.links,
    findings: light.findings,
    events: light.events,
  });

  const json = exportProjectJson(bundle);
  const parsed = validateAndParseImportJson(json);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.bundle?.passport.title, 'Свет в иллюминаторе');

  const broken = validateAndParseImportJson('{ "format": "wrong" }');
  assert.equal(broken.valid, false);
  assert.ok(broken.errors.length >= 2);

  const md = exportProjectMarkdown(bundle);
  assert.match(md, /Свет в иллюминаторе/);

  const pack = exportProjectPromptPackText(bundle);
  assert.match(pack, /аудиофайл ещё не сгенерирован/i);
  assert.match(pack, /Прямая интеграция с Suno в v0\.1 не реализована/i);
});

test('All seed projects pass strict bundle validation', () => {
  const seeds = createSeedProjects();
  assert.equal(seeds.length, 5);
  for (const project of seeds) {
    const check = validateProjectBundle(project);
    assert.equal(check.valid, true, `Seed "${project.passport.title}" failed: ${check.errors.join('; ')}`);
  }
});

test('Import validation rejects wrong format_version, malformed schema, and null array items', () => {
  const base = createSeedProjects()[0];

  const wrongVersion = validateAndParseImportJson(
    JSON.stringify({ ...base, format_version: '9.9.9' })
  );
  assert.equal(wrongVersion.valid, false);
  assert.ok(wrongVersion.errors.some((e) => e.includes('format_version')));

  const missingSchemaVersion = validateAndParseImportJson(
    JSON.stringify({ ...base, passport: { ...base.passport, schema_version: '9.9' } })
  );
  assert.equal(missingSchemaVersion.valid, false);
  assert.ok(missingSchemaVersion.errors.some((e) => e.includes('schema_version')));

  const nullArtifact = validateAndParseImportJson(
    JSON.stringify({ ...base, artifacts: [null, ...base.artifacts] })
  );
  assert.equal(nullArtifact.valid, false);
  assert.ok(nullArtifact.errors.some((e) => e.includes('artifacts[0]')));

  const badVersion = validateAndParseImportJson(
    JSON.stringify({
      ...base,
      artifacts: [{ ...base.artifacts[0], version: 0 }],
    })
  );
  assert.equal(badVersion.valid, false);
  assert.ok(badVersion.errors.some((e) => e.includes('version')));

  const nullFinding = validateAndParseImportJson(
    JSON.stringify({ ...base, findings: [null] })
  );
  assert.equal(nullFinding.valid, false);
  assert.ok(nullFinding.errors.some((e) => e.includes('findings[0]')));
});

test('LocalStorageRepository safely handles corrupt JSON, mixed valid/invalid entries, and write errors', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalWarn = console.warn;
  const store = new Map<string, string>();
  let failWrite = false;

  console.warn = () => {};
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        if (failWrite) throw new Error('QuotaExceededError');
        store.set(key, val);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };

  try {
    const repo = new LocalStorageRepository();
    const seeds = createSeedProjects();

    // Valid round-trip
    repo.saveAll([seeds[0]]);
    assert.equal(repo.getLastError(), null);
    assert.equal(repo.loadAll().length, 1);
    assert.equal(repo.getLastError(), null);

    // Corrupt JSON
    store.set('cpspu_studio_projects_v01', '{broken-json');
    const corruptRepo = new LocalStorageRepository();
    assert.deepEqual(corruptRepo.loadAll(), []);
    assert.match(corruptRepo.getLastError() ?? '', /Повреждённый JSON/i);

    // Non-array JSON
    store.set('cpspu_studio_projects_v01', '{"format":"cpspu-project"}');
    const nonArrayRepo = new LocalStorageRepository();
    assert.deepEqual(nonArrayRepo.loadAll(), []);
    assert.match(nonArrayRepo.getLastError() ?? '', /массив/i);

    // Mixed valid + invalid keeps valid project intact
    store.set(
      'cpspu_studio_projects_v01',
      JSON.stringify([seeds[0], { format: 'wrong' }, null])
    );
    const mixedRepo = new LocalStorageRepository();
    const recovered = mixedRepo.loadAll();
    assert.equal(recovered.length, 1);
    assert.equal(recovered[0].passport.id, seeds[0].passport.id);
    assert.match(mixedRepo.getLastError() ?? '', /Пропущены некорректные записи в localStorage \(2\)/i);

    // Write error handled without throwing
    failWrite = true;
    const savedOk = repo.saveAll([seeds[0]]);
    assert.equal(savedOk, false);
    assert.match(repo.getLastError() ?? '', /Не удалось сохранить/i);
  } finally {
    console.warn = originalWarn;
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});

test('Patch 03: three-state storage, backup preservation, blocked auto-save, and no error wipe on re-read', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalWarn = console.warn;
  console.warn = () => {};

  const makeMockStorage = (initial?: Record<string, string>, failKey?: string) => {
    const store = new Map<string, string>(Object.entries(initial ?? {}));
    return {
      store,
      api: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          if (failKey && key === failKey) throw new Error('QuotaExceededError');
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    };
  };

  try {
    const seeds = createSeedProjects();

    // 1. First run: absent key -> status 'empty', saveAll succeeds
    const s1 = makeMockStorage();
    (globalThis as { window?: unknown }).window = { localStorage: s1.api };
    const r1 = new LocalStorageRepository();
    const res1 = r1.loadWithStatus();
    assert.equal(res1.status, 'empty');
    assert.equal(r1.isAutoSaveBlocked(), false);
    assert.equal(r1.saveAll(seeds), true);
    assert.equal(JSON.parse(s1.store.get(PROJECTS_KEY)!).length, 5);

    // 2. Valid storage -> status 'ok'
    const r2 = new LocalStorageRepository();
    const res2 = r2.loadWithStatus();
    assert.equal(res2.status, 'ok');
    assert.equal(res2.projects.length, 5);
    assert.equal(res2.error, null);
    assert.equal(r2.isAutoSaveBlocked(), false);

    // 3. Fully corrupt JSON -> original preserved, backup created, auto-save blocked
    const brokenRaw = '{totally-broken-json';
    const s3 = makeMockStorage({ [PROJECTS_KEY]: brokenRaw });
    (globalThis as { window?: unknown }).window = { localStorage: s3.api };
    const r3 = new LocalStorageRepository();
    const res3 = r3.loadWithStatus();
    assert.equal(res3.status, 'corrupt');
    assert.equal(res3.backupCreated, true);
    assert.equal(s3.store.get(PROJECTS_KEY), brokenRaw);
    assert.equal(s3.store.get(PROJECTS_BACKUP_KEY), brokenRaw);
    assert.equal(r3.isAutoSaveBlocked(), true);
    assert.equal(r3.saveAll(seeds), false);
    assert.equal(s3.store.get(PROJECTS_KEY), brokenRaw);

    // 7. Re-calling loadAll()/loadWithStatus() must NOT clear original error
    const errBefore = r3.getLastError();
    assert.equal(r3.loadAll().length, 0);
    assert.equal(r3.loadWithStatus().status, 'corrupt');
    assert.equal(r3.getLastError(), errBefore);

    // 4. Non-array JSON -> preserved & backed up
    const nonArrayRaw = '{"unexpected":"object"}';
    const s4 = makeMockStorage({ [PROJECTS_KEY]: nonArrayRaw });
    (globalThis as { window?: unknown }).window = { localStorage: s4.api };
    const r4 = new LocalStorageRepository();
    const res4 = r4.loadWithStatus();
    assert.equal(res4.status, 'corrupt');
    assert.equal(res4.backupCreated, true);
    assert.equal(s4.store.get(PROJECTS_KEY), nonArrayRaw);
    assert.equal(s4.store.get(PROJECTS_BACKUP_KEY), nonArrayRaw);
    assert.equal(r4.saveAll(seeds), false);
    assert.equal(s4.store.get(PROJECTS_KEY), nonArrayRaw);

    // 5. Partially corrupt array -> valid projects loaded, full original array backed up, overwrite blocked
    const partialRaw = JSON.stringify([seeds[0], { bad: true }, seeds[1]]);
    const s5 = makeMockStorage({ [PROJECTS_KEY]: partialRaw });
    (globalThis as { window?: unknown }).window = { localStorage: s5.api };
    const r5 = new LocalStorageRepository();
    const res5 = r5.loadWithStatus();
    assert.equal(res5.status, 'partial_corrupt');
    assert.equal(res5.projects.length, 2);
    assert.equal(res5.skippedCount, 1);
    assert.equal(res5.backupCreated, true);
    assert.equal(s5.store.get(PROJECTS_BACKUP_KEY), partialRaw);
    assert.equal(s5.store.get(PROJECTS_KEY), partialRaw);
    assert.equal(r5.saveAll(res5.projects), false);
    assert.equal(s5.store.get(PROJECTS_KEY), partialRaw);

    // 6. Backup write failure -> original content still untouched and auto-save blocked
    const s6 = makeMockStorage({ [PROJECTS_KEY]: brokenRaw }, PROJECTS_BACKUP_KEY);
    (globalThis as { window?: unknown }).window = { localStorage: s6.api };
    const r6 = new LocalStorageRepository();
    const res6 = r6.loadWithStatus();
    assert.equal(res6.status, 'corrupt');
    assert.equal(res6.backupCreated, false);
    assert.ok(res6.backupError && res6.backupError.includes('QuotaExceededError'));
    assert.equal(r6.isAutoSaveBlocked(), true);
    assert.equal(r6.saveAll(seeds), false);
    assert.equal(s6.store.get(PROJECTS_KEY), brokenRaw);
  } finally {
    console.warn = originalWarn;
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});

test('Patch 03: CoherenceLink referential integrity warns without blocking import or losing data', () => {
  const seeds = createSeedProjects();
  const base = seeds[0];

  // Valid links produce no warnings
  const cleanCheck = validateProjectBundle(base);
  assert.equal(cleanCheck.valid, true);
  assert.equal((cleanCheck.warnings ?? []).length, 0);

  // Missing source & target artifact references emit warnings while keeping project valid & intact
  const brokenLinksBundle = {
    ...base,
    links: [
      ...base.links,
      {
        link_id: 'lnk_dangling',
        title: 'Сломанная ссылка',
        source_artifact_id: 'missing_src_art',
        target_artifact_id: 'missing_tgt_art',
        relation_type: 'custom' as const,
        check_mode: 'human' as const,
        check_status: 'unverified' as const,
      },
    ],
  };

  const check = validateAndParseImportJson(JSON.stringify(brokenLinksBundle));
  assert.equal(check.valid, true);
  assert.equal(check.bundle?.passport.id, base.passport.id);
  assert.equal(check.bundle?.artifacts.length, base.artifacts.length);
  assert.equal(check.bundle?.links.length, base.links.length + 1);
  assert.equal(check.warnings?.length, 2);
  assert.ok(check.warnings?.some((w) => w.includes('missing_src_art')));
  assert.ok(check.warnings?.some((w) => w.includes('missing_tgt_art')));
});

