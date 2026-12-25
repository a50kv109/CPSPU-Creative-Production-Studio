import { buildDefaultTaskPlan } from './dag';
import {
  ArtifactVersion,
  CharacterPassportPayload,
  CPSPUProjectBundle,
  LyricsPayload,
  MusicPassportPayload,
  VisualPassportPayload,
  VocalProfilePayload,
} from './types';

function makeBaseTime(offsetMinutes: number): string {
  return new Date(Date.UTC(2026, 11, 20, 10, offsetMinutes, 0)).toISOString();
}

export function createSeedProjects(): CPSPUProjectBundle[] {
  // 1. CPSPU-001 — «Свет в иллюминаторе» (TC-01 / TC-03: v1 -> v2 local ChangeImpact)
  const lightTasks = buildDefaultTaskPlan('song_new').map((t) => {
    if (t.task_id === 'task_brief' || t.task_id === 'task_lyrics' || t.task_id === 'task_music') {
      return { ...t, task_status: 'completed' as const };
    }
    if (t.task_id === 'task_vocal') return { ...t, task_status: 'in_progress' as const };
    if (t.task_id === 'task_ccl') return { ...t, task_status: 'ready' as const };
    return t;
  });

  const lightLyricsV1: ArtifactVersion<LyricsPayload> = {
    artifact_id: 'art_light_lyrics',
    logical_key: 'main_lyrics',
    version: 1,
    artifact_type: 'lyrics',
    title: 'Свет в иллюминаторе — Текст',
    status: 'keep',
    payload: {
      language: 'ru',
      sections: [
        {
          section_id: 'verse_1',
          kind: 'verse',
          label: 'Куплет 1',
          lines: [
            'Стекло прохладное дрожит под тонким пальцем,',
            'Внизу огни, как тихий рассыпавшийся снег.',
            'А мы плывём среди спокойных созерцаний,',
            'Где каждый миг чуть шире, чем привычный век.',
          ],
          breath_marks: ['пауза после 2-й строки'],
          prosody_notes: 'Ровный пятистопный ход, спокойное дыхание.',
        },
        {
          section_id: 'chorus_1',
          kind: 'chorus',
          label: 'Припев',
          lines: [
            'Свет в иллюминаторе — нитка домой,',
            'Даже если город за чёрной водой.',
            'Тихое дыхание держит штурвал,',
            'Я вернусь туда, где меня кто-то ждал.',
          ],
          breath_marks: ['вдох перед 3-й строкой'],
        },
        {
          section_id: 'verse_2',
          kind: 'verse',
          label: 'Куплет 2',
          lines: [
            'Приборы шепчут ровный счёт своих делений,',
            'Но мне слышнее, как звенит ночной вокзал.',
            'В кармане тёплый билетик прошлых поколений,',
            'Который я зачем-то в космос с собой взял.',
          ],
          prosody_notes: 'Строки 3–4 стоит проверить на слоги и естественность звучания («билетик»/«с собой»).',
        },
      ],
    },
    provenance: {
      input_artifact_refs: [],
      executor_id: 'human:author',
      model_or_service: 'manual',
      created_at: makeBaseTime(10),
    },
  };

  const lightMusic: ArtifactVersion<MusicPassportPayload> = {
    artifact_id: 'art_light_music',
    logical_key: 'main_music_passport',
    version: 1,
    artifact_type: 'music_passport',
    title: 'Свет в иллюминаторе — Музыкальный паспорт',
    status: 'keep',
    payload: {
      genre_blend: 'Камерный инди-балладный синти-поп с живым фортепиано',
      tempo_bpm_range: '84–88 BPM',
      time_signature: '4/4',
      key_or_mode: 'ре минор / фа мажор (просветление в припеве)',
      density_profile: 'Разрежённое начало → тёплая плотность в припеве → прозрачное аутро',
      tension_curve: 'Плавный подъём от созерцания к светлой точке опоры',
      instrumentation: ['фетровое пианино', 'мягкий аналоговый пэд', 'щётки на малом', 'тёплый бас'],
      dramaturgy_segments: [
        {
          id: 'seg_1',
          section_ref: 'verse_1',
          genre_or_texture: 'фортепиано + тихий дрон',
          energy_level: 'sparse',
          transition_note: 'Без ударных, акцент на близости дыхания.',
        },
        {
          id: 'seg_2',
          section_ref: 'chorus_1',
          genre_or_texture: 'тёплый синти-пульс + бас',
          energy_level: 'rising',
          transition_note: 'Мягкое раскрытие без стадионного пафоса.',
        },
        {
          id: 'seg_3',
          section_ref: 'verse_2',
          genre_or_texture: 'лёгкий ритм щёток + пианино',
          energy_level: 'low',
          transition_note: 'Возврат к интимной интонации перед финальным припевом.',
        },
      ],
      genre_transitions_rationale: 'Смена фактуры отражает движение от холода стекла к тёплому воспоминанию о доме.',
      exclusions: ['агрессивный EDM-дроп', 'автотюн', 'театральная декламация'],
    },
    provenance: {
      input_artifact_refs: [{ artifact_id: 'art_light_lyrics', version: 1 }],
      executor_id: 'human:author',
      model_or_service: 'manual',
      created_at: makeBaseTime(20),
    },
  };

  const lightVocal: ArtifactVersion<VocalProfilePayload> = {
    artifact_id: 'art_light_vocal',
    logical_key: 'main_vocal_profile',
    version: 1,
    artifact_type: 'vocal_profile',
    title: 'Свет в иллюминаторе — Вокальный профиль',
    status: 'draft',
    payload: {
      profile_name: 'Близкий лирический баритон / альт',
      physical_age_note: 'Взрослый спокойный рассказчик',
      vocal_delivery_style: 'Камерная напевная подача, близкий микрофон, без театральной патетики',
      register_and_timbre: 'Средний регистр, мягкое дыхание в окончаниях',
      articulation_and_breathing: 'Слова произносятся ясно, без растянутых искусственных ударений',
      emotional_arc: 'От сдержанной наблюдательности к тихой теплоте',
      exclusions: ['крик в верхнем регистре', 'хоровой пафос'],
    },
    provenance: {
      input_artifact_refs: [{ artifact_id: 'art_light_music', version: 1 }],
      executor_id: 'human:author',
      model_or_service: 'manual',
      created_at: makeBaseTime(25),
    },
  };

  const projectLight: CPSPUProjectBundle = {
    format: 'cpspu-project',
    format_version: '0.1.0',
    exported_at: makeBaseTime(30),
    passport: {
      id: 'proj_cpspu_001',
      schema_version: '0.1',
      title: 'Свет в иллюминаторе',
      subtitle: 'CPSPU-001 · Тест локальной ревизии и ChangeImpact',
      language: 'ru',
      work_type: 'song_new',
      artistic_goal: 'Удержать камерную интонацию космического ноктюрна и проверить локальную правку 2-го куплета.',
      audience: 'Слушатели вдумчивой авторской и инди-музыки',
      constraints: ['Не превращать песню в театральную сценку', 'Сохранять ясность дыхания'],
      done_criteria: ['Секция verse_2 выровнена по слогам', 'Все связи CCL подтверждены', 'Подготовлен Prompt Pack'],
      project_status: 'in_progress',
      created_at: makeBaseTime(0),
      updated_at: makeBaseTime(30),
    },
    brief: {
      scene: 'Ночной полёт, ладонь на прохладном стекле иллюминатора, редкие огни земли далеко внизу.',
      emotional_center: 'Тихая надежда и связь с домом на расстоянии.',
      narrative_perspective: 'От первого лица (интимный монолог).',
      style_options: [
        {
          id: 'opt_chamber',
          label: 'Камерный инди-балладный',
          description: 'Фетровое пианино, мягкий аналоговый пэд, интимный вокал.',
          mood_tags: ['спокойный', 'тёплый', 'ночной'],
          references: ['камерная авторская песня'],
        },
        {
          id: 'opt_ambient',
          label: 'Почти акустический ноктюрн',
          description: 'Минимум синтезаторов, фокус на паузах и голосе.',
          mood_tags: ['хрупкий', 'тихий'],
          references: ['минимализм'],
        },
      ],
      selected_style_ref: 'opt_chamber',
      exclusions: ['стадионный пафос', 'мелодраматичные штампы', 'театральный речитатив'],
    },
    tasks: lightTasks,
    artifacts: [lightLyricsV1, lightMusic, lightVocal],
    anchors: [
      {
        anchor_id: 'anc_light_tone',
        version: 1,
        title: 'Интонация тихого ноктюрна',
        statement: 'Произведение остаётся камерным и близким; голос не переходит в патетический крик.',
        status: 'active',
        locked_artifact_refs: [
          { artifact_id: 'art_light_music', version: 1 },
          { artifact_id: 'art_light_vocal', version: 1 },
        ],
        created_at: makeBaseTime(22),
      },
      {
        anchor_id: 'anc_light_chorus',
        version: 1,
        title: 'Образ света как нитки домой',
        statement: 'Припев удерживает простой осязаемый образ без абстрактных космических лозунгов.',
        status: 'active',
        locked_artifact_refs: [{ artifact_id: 'art_light_lyrics', version: 1 }],
        created_at: makeBaseTime(23),
      },
    ],
    links: [
      {
        link_id: 'lnk_light_v1_music',
        title: 'Куплет 1 → разрежённая фактура',
        source_artifact_id: 'art_light_lyrics',
        source_fragment_ref: 'verse_1',
        target_artifact_id: 'art_light_music',
        target_fragment_ref: 'seg_1',
        relation_type: 'prosody_to_music',
        check_mode: 'human',
        check_status: 'verified',
        linked_task_id: 'task_poetic_review',
        last_checked_at: makeBaseTime(28),
      },
      {
        link_id: 'lnk_light_chorus_music',
        title: 'Припев → просветление гармонии',
        source_artifact_id: 'art_light_lyrics',
        source_fragment_ref: 'chorus_1',
        target_artifact_id: 'art_light_music',
        target_fragment_ref: 'seg_2',
        relation_type: 'prosody_to_music',
        check_mode: 'human',
        check_status: 'verified',
        linked_task_id: 'task_ccl',
        last_checked_at: makeBaseTime(28),
      },
      {
        link_id: 'lnk_light_v2_music',
        title: 'Куплет 2 → лёгкий ритм щёток (Poetic-to-Music Fit)',
        source_artifact_id: 'art_light_lyrics',
        source_fragment_ref: 'verse_2',
        target_artifact_id: 'art_light_music',
        target_fragment_ref: 'seg_3',
        relation_type: 'prosody_to_music',
        check_mode: 'human',
        check_status: 'verified',
        linked_task_id: 'task_ccl',
        last_checked_at: makeBaseTime(28),
        note: 'Если править строки verse_2, перепроверить нужно только эту связь.',
      },
      {
        link_id: 'lnk_light_vocal_music',
        title: 'Вокальный профиль → камерная фактура',
        source_artifact_id: 'art_light_vocal',
        target_artifact_id: 'art_light_music',
        relation_type: 'character_to_vocal',
        check_mode: 'human',
        check_status: 'verified',
        linked_task_id: 'task_vocal',
        last_checked_at: makeBaseTime(29),
      },
    ],
    findings: [
      {
        finding_id: 'fnd_light_1',
        link_id: 'lnk_light_v2_music',
        level: 'local',
        severity: 'attention',
        message: 'В 3-й строке куплета 2 («билетик прошлых поколений») избыточные слоги — при пении может сбиваться доля.',
        affected_refs: ['art_light_lyrics:verse_2'],
        intentional_tension: false,
        resolution_status: 'open',
        created_at: makeBaseTime(29),
      },
    ],
    events: [
      {
        event_id: 'evt_light_1',
        timestamp: makeBaseTime(28),
        actor: 'human:author',
        event_type: 'REVIEW_RECORDED',
        entity_ref: 'art_light_lyrics@v1',
        summary: 'Зафиксировано замечание по ритмике verse_2 для проверки ChangeImpact.',
      },
      {
        event_id: 'evt_light_0',
        timestamp: makeBaseTime(0),
        actor: 'human:author',
        event_type: 'PROJECT_CREATED',
        entity_ref: 'proj_cpspu_001',
        summary: 'Создан пилотный проект CPSPU-001 «Свет в иллюминаторе».',
      },
    ],
  };

  // 2. CPSPU-002 — «Млечный путь» (TC-02: poem_to_song + ALICE_VOCAL_CHARACTER_PROFILE_V1)
  const milkyProject: CPSPUProjectBundle = {
    format: 'cpspu-project',
    format_version: '0.1.0',
    exported_at: makeBaseTime(40),
    passport: {
      id: 'proj_cpspu_002',
      schema_version: '0.1',
      title: 'Млечный путь',
      subtitle: 'CPSPU-002 · Готовое стихотворение и ALICE_VOCAL_CHARACTER_PROFILE_V1',
      language: 'ru',
      work_type: 'poem_to_song',
      artistic_goal: 'Переложить готовое стихотворение на музыку без искажения смысла, удерживая живой характер Алисы.',
      audience: 'Семейная и юная аудитория, любители светлой научной фантастики',
      constraints: ['Сохранить авторский текст v1 со статусом keep', 'Не делать голос карикатурно детским'],
      done_criteria: ['Вокальный профиль закреплён как якорь', 'Проверен Poetic-to-Music Fit'],
      project_status: 'in_review',
      created_at: makeBaseTime(31),
      updated_at: makeBaseTime(40),
    },
    brief: {
      scene: 'Алиса смотрит с веранды на ночное небо, где звёзды складываются в реку.',
      emotional_center: 'Живое любопытство и ощущение большого доброго мира.',
      narrative_perspective: 'От лица персонажа (Алиса).',
      style_options: [
        {
          id: 'opt_wonder',
          label: 'Светлый акустико-кинематографический',
          description: 'Щипковые струнные, глокеншпиль, лёгкий синт-воздух.',
          mood_tags: ['любознательный', 'светлый'],
          references: ['саундтрек доброй фантастики'],
        },
      ],
      selected_style_ref: 'opt_wonder',
      exclusions: ['игрушечный писклявый тембр', 'мрачный дарк-эмбиент'],
    },
    tasks: buildDefaultTaskPlan('poem_to_song').map((t) =>
      ['task_brief', 'task_lyrics', 'task_music', 'task_vocal'].includes(t.task_id)
        ? { ...t, task_status: 'completed' as const }
        : t
    ),
    artifacts: [
      {
        artifact_id: 'art_milky_lyrics',
        logical_key: 'source_poem',
        version: 1,
        artifact_type: 'lyrics',
        title: 'Млечный путь — Исходное стихотворение',
        status: 'keep',
        payload: {
          language: 'ru',
          sections: [
            {
              section_id: 'verse_1',
              kind: 'verse',
              label: 'Строфа 1',
              lines: [
                'Над крышей теплицы разлилось молоко,',
                'Но в чашке не остыл ещё вечерний чай.',
                'До самой дальней точки так далеко,',
                'Что можно просто руку протянуть: встречай!',
              ],
            },
            {
              section_id: 'chorus_1',
              kind: 'chorus',
              label: 'Припев',
              lines: [
                'По Млечному пути, без карты и без страха,',
                'Нам светят маяки из тысяч новых окон.',
                'И маленькая звёздочка, похожая на птаху,',
                'Зовёт меня в полёт над сонным небосклоном.',
              ],
            },
          ],
        },
        provenance: {
          input_artifact_refs: [],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(32),
        },
      },
      {
        artifact_id: 'art_milky_vocal',
        logical_key: 'alice_vocal_profile',
        version: 1,
        artifact_type: 'vocal_profile',
        title: 'ALICE_VOCAL_CHARACTER_PROFILE_V1',
        status: 'approved',
        payload: {
          profile_name: 'ALICE_VOCAL_CHARACTER_PROFILE_V1',
          character_ref: 'Алиса',
          physical_age_note: 'Юная героиня (школьный возраст) — отдельно от вокальной техники',
          vocal_delivery_style: 'Ясная, любознательная, естественная речь в мелодии — без «детского сюсюканья»',
          register_and_timbre: 'Светлое прозрачное сопрано без искусственной вибрато-манеры',
          articulation_and_breathing: 'Лёгкое живое дыхание, чёткие согласные на смысловых словах',
          emotional_arc: 'Удивление → улыбка → открытый горизонт',
          exclusions: ['карикатурный мультяшный писк', 'взрослая эстрадная драма'],
        },
        provenance: {
          input_artifact_refs: [],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(35),
        },
      },
      {
        artifact_id: 'art_milky_music',
        logical_key: 'main_music_passport',
        version: 1,
        artifact_type: 'music_passport',
        title: 'Млечный путь — Музыкальный паспорт',
        status: 'keep',
        payload: {
          genre_blend: 'Светлый акустический поп с лёгким кинематографическим воздухом',
          tempo_bpm_range: '104–108 BPM',
          time_signature: '6/8',
          key_or_mode: 'соль мажор',
          density_profile: 'Лёгкое дыхание, открытые верхние частоты, без тяжёлого низа',
          tension_curve: 'Движение вперёд как лёгкое покачивание',
          instrumentation: ['акустическая гитара', 'челеста', 'струнное пиццикато', 'мягкий шейкер'],
          dramaturgy_segments: [
            {
              id: 'm_seg_1',
              section_ref: 'verse_1',
              genre_or_texture: 'гитара + челеста',
              energy_level: 'low',
              transition_note: 'Ощущение тихой веранды.',
            },
            {
              id: 'm_seg_2',
              section_ref: 'chorus_1',
              genre_or_texture: 'добавляются пиццикато и тёплый воздух',
              energy_level: 'peak',
              transition_note: 'Раскрытие панорамы неба.',
            },
          ],
          genre_transitions_rationale: 'Размер 6/8 мягко поддерживает образ реки звёзд.',
          exclusions: ['перегруженные гитары', 'жёсткий техно-бит'],
        },
        provenance: {
          input_artifact_refs: [{ artifact_id: 'art_milky_lyrics', version: 1 }],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(36),
        },
      },
    ],
    anchors: [
      {
        anchor_id: 'anc_milky_alice',
        version: 1,
        title: 'Канон голоса Алисы',
        statement: 'Возраст персонажа не подменяется карикатурным тембром: голос остаётся чистым, умным и живым.',
        status: 'active',
        locked_artifact_refs: [{ artifact_id: 'art_milky_vocal', version: 1 }],
        created_at: makeBaseTime(36),
      },
    ],
    links: [
      {
        link_id: 'lnk_milky_fit',
        title: 'Стихотворение ↔ Музыка 6/8',
        source_artifact_id: 'art_milky_lyrics',
        target_artifact_id: 'art_milky_music',
        relation_type: 'prosody_to_music',
        check_mode: 'human',
        check_status: 'verified',
      },
      {
        link_id: 'lnk_milky_voice',
        title: 'Алиса → Вокальный профиль',
        source_artifact_id: 'art_milky_vocal',
        target_artifact_id: 'art_milky_music',
        relation_type: 'character_to_vocal',
        check_mode: 'human',
        check_status: 'verified',
      },
    ],
    findings: [],
    events: [
      {
        event_id: 'evt_milky_0',
        timestamp: makeBaseTime(31),
        actor: 'human:author',
        event_type: 'PROJECT_CREATED',
        entity_ref: 'proj_cpspu_002',
        summary: 'Импортирован кейс CPSPU-002 «Млечный путь».',
      },
    ],
  };

  // 3. «Де квіти співають» (TC-04: Ukrainian language prosody & naturalness)
  const flowersProject: CPSPUProjectBundle = {
    format: 'cpspu-project',
    format_version: '0.1.0',
    exported_at: makeBaseTime(50),
    passport: {
      id: 'proj_flowers_uk',
      schema_version: '0.1',
      title: 'Де квіти співають',
      subtitle: 'TC-04 · Перевірка природності української мови та милозвучності',
      language: 'uk',
      work_type: 'song_new',
      artistic_goal: 'Створити ліричну пісню живою українською мовою без кальок, з природним порядком слів і м’якою наспівністю.',
      audience: 'Слухачі сучасної української авторської пісні',
      constraints: ['Дотримуватися чергування у/в та і/й/та', 'Не використовувати дослівний переклад з російської'],
      done_criteria: ['Перевірена милозвучність усіх строф', 'Узгоджені акценти з мелодією'],
      project_status: 'in_progress',
      created_at: makeBaseTime(42),
      updated_at: makeBaseTime(50),
    },
    brief: {
      scene: 'Ранкова лука після дощу, прозорий туман над травою та перше тепло сонця.',
      emotional_center: 'Тиха вдячність і відчуття живого дихання землі.',
      narrative_perspective: 'М’яка споглядальна оповідь від першої особи.',
      style_options: [
        {
          id: 'opt_folk_indie',
          label: 'Камерний фольк-інді',
          description: 'Бандура або акустична гітара, теплий віолончельний фон.',
          mood_tags: ['світлий', 'природний'],
          references: ['сучасна українська лірика'],
        },
      ],
      selected_style_ref: 'opt_folk_indie',
      exclusions: ['шаблонна естрада', 'русизми та штучні інверсії'],
    },
    tasks: buildDefaultTaskPlan('song_new').map((t) =>
      ['task_brief', 'task_lyrics'].includes(t.task_id)
        ? { ...t, task_status: 'completed' as const }
        : t
    ),
    artifacts: [
      {
        artifact_id: 'art_flowers_lyrics',
        logical_key: 'main_lyrics',
        version: 1,
        artifact_type: 'lyrics',
        title: 'Де квіти співають — Текст (UK)',
        status: 'keep',
        payload: {
          language: 'uk',
          sections: [
            {
              section_id: 'verse_1',
              kind: 'verse',
              label: 'Куплет 1',
              lines: [
                'На стежці ще дихає срібна роса,',
                'І вітер торкається теплого листя.',
                'У тихому гаї прокинеться глас —',
                'Це ранок приносить нам спокій і чисте.',
              ],
              prosody_notes: 'Звернути увагу на риму «роса / глас» та завершення 4-го рядка («і чисте» — краще уточнити іменник).',
            },
            {
              section_id: 'chorus_1',
              kind: 'chorus',
              label: 'Приспів',
              lines: [
                'Де квіти співають у променях дня,',
                'Там серце згадає, як просто любити.',
                'І кожна травинка, і тиха ріка',
                'Уміють без слів нас із небом зріднити.',
              ],
            },
          ],
        },
        provenance: {
          input_artifact_refs: [],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(44),
        },
      },
    ],
    anchors: [
      {
        anchor_id: 'anc_flowers_uk',
        version: 1,
        title: 'Природна українська мова',
        statement: 'Текст будується одразу в українській мовній стихії, без перекладених кальок.',
        status: 'active',
        locked_artifact_refs: [{ artifact_id: 'art_flowers_lyrics', version: 1 }],
        created_at: makeBaseTime(45),
      },
    ],
    links: [],
    findings: [
      {
        finding_id: 'fnd_flowers_1',
        level: 'local',
        severity: 'note',
        message: 'Встроенные правила uk активны; словарный анализ ударений требует подключения внешнего репозитория Ukrainian-Poetry-Studio.',
        affected_refs: ['art_flowers_lyrics'],
        intentional_tension: false,
        resolution_status: 'open',
        created_at: makeBaseTime(46),
      },
    ],
    events: [
      {
        event_id: 'evt_flowers_0',
        timestamp: makeBaseTime(42),
        actor: 'human:author',
        event_type: 'PROJECT_CREATED',
        entity_ref: 'proj_flowers_uk',
        summary: 'Створено кейс «Де квіти співають» (UK).',
      },
    ],
  };

  // 4. «Бабусина біостанція» (TC-05: complex hybrid genre transitions + intentional_tension)
  const bioProject: CPSPUProjectBundle = {
    format: 'cpspu-project',
    format_version: '0.1.0',
    exported_at: makeBaseTime(60),
    passport: {
      id: 'proj_biostation',
      schema_version: '0.1',
      title: 'Бабусина біостанція',
      subtitle: 'TC-05 · Стресс-тест гибридной формы и жанровых переходов',
      language: 'uk',
      work_type: 'partial_revision',
      artistic_goal: 'Соединить тёплый акустический сказ с научной любознательностью и намеренным ритмическим сдвигом в бридже.',
      audience: 'Семейная аудитория и ценители экспериментальной песенной формы',
      constraints: ['Не допустить «пинг-понга» жанров без драматургического смысла'],
      done_criteria: ['Каждый жанровый переход имеет transition_note', 'Намеренный контраст зафиксирован как intentional_tension'],
      project_status: 'audio_pending',
      created_at: makeBaseTime(52),
      updated_at: makeBaseTime(60),
    },
    brief: {
      scene: 'Старый стеклянный павильон среди сосен: гербарии, микроскоп, запах мяты и гул радиоприёмника.',
      emotional_center: 'Уютная наука и живая связь поколений.',
      narrative_perspective: 'Внук/внучка рассказывает о мире бабушки-ботаника.',
      style_options: [
        {
          id: 'opt_hybrid',
          label: 'Акустический фольк ↔ тёплая электроника',
          description: 'Живая флейта и гитара встречаются с мягким модулярным пульсом.',
          mood_tags: ['тёплый', 'любопытный', 'игровой'],
          references: ['гибридная сказочная форма'],
        },
      ],
      selected_style_ref: 'opt_hybrid',
      exclusions: ['случайные жанровые склейки без связки'],
    },
    tasks: buildDefaultTaskPlan('partial_revision').map((t) =>
      ['task_brief', 'task_lyrics', 'task_music', 'task_ccl'].includes(t.task_id)
        ? { ...t, task_status: 'completed' as const }
        : t
    ),
    artifacts: [
      {
        artifact_id: 'art_bio_lyrics',
        logical_key: 'main_lyrics',
        version: 1,
        artifact_type: 'lyrics',
        title: 'Бабусина біостанція — Текст',
        status: 'keep',
        payload: {
          language: 'uk',
          sections: [
            {
              section_id: 'verse_1',
              kind: 'verse',
              label: 'Куплет 1',
              lines: [
                'На полиці скляні баночки з дощами,',
                'Бабуся знає імена усіх мохів.',
                'Пахне чебрецем і теплими книжками,',
                'А у приймачі тихо шепоче ефір.',
              ],
            },
            {
              section_id: 'bridge_1',
              kind: 'bridge',
              label: 'Бридж (режим спостереження)',
              lines: [
                'Пульс листа — раз-два, світло — три-чотири,',
                'Кожен корінь пише власний телеграф!',
              ],
            },
          ],
        },
        provenance: {
          input_artifact_refs: [],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(54),
        },
      },
      {
        artifact_id: 'art_bio_music',
        logical_key: 'main_music_passport',
        version: 1,
        artifact_type: 'music_passport',
        title: 'Бабусина біостанція — Гибридный паспорт',
        status: 'keep',
        payload: {
          genre_blend: 'Тёплый камерный фольк + мягкая аналоговая электроника (лабораторный пульс)',
          tempo_bpm_range: '96 → 112 BPM (намеренный сдвиг в бридже)',
          time_signature: '4/4',
          key_or_mode: 'до мажор / лидийский оттенок',
          density_profile: 'От камерного дерева к пульсирующей микроскопии и обратно',
          tension_curve: 'Два контрастных мира, объединённых общим мотивом',
          instrumentation: ['деревянная флейта', 'нейлоновая гитара', 'модулярный клик', 'тёплый бас'],
          dramaturgy_segments: [
            {
              id: 'bio_seg_1',
              section_ref: 'verse_1',
              genre_or_texture: 'акустический уют (гитара + флейта)',
              energy_level: 'low',
              transition_note: 'Тёплое живое вступление.',
            },
            {
              id: 'bio_seg_2',
              section_ref: 'bridge_1',
              genre_or_texture: 'ритмичный электронный пульс «микроскоп»',
              energy_level: 'peak',
              transition_note: 'Намеренный контраст, иллюстрирующий «телеграф корней».',
            },
          ],
          genre_transitions_rationale:
            'Переход от акустики к мягкой электронике выражает переход от домашнего сада к наблюдению жизни под линзой.',
          exclusions: ['клубный брейкбит без мелодии'],
        },
        provenance: {
          input_artifact_refs: [{ artifact_id: 'art_bio_lyrics', version: 1 }],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(56),
        },
      },
    ],
    anchors: [
      {
        anchor_id: 'anc_bio_bridge',
        version: 1,
        title: 'Смысл контраста акустики и пульса',
        statement: 'Электронный бридж — это «линза» биостанции, а не случайная смена стиля.',
        status: 'active',
        locked_artifact_refs: [{ artifact_id: 'art_bio_music', version: 1 }],
        created_at: makeBaseTime(57),
      },
    ],
    links: [
      {
        link_id: 'lnk_bio_bridge',
        title: 'Бридж → лабораторный пульс',
        source_artifact_id: 'art_bio_lyrics',
        source_fragment_ref: 'bridge_1',
        target_artifact_id: 'art_bio_music',
        target_fragment_ref: 'bio_seg_2',
        relation_type: 'prosody_to_music',
        check_mode: 'human',
        check_status: 'tension_accepted',
      },
    ],
    findings: [
      {
        finding_id: 'fnd_bio_tension',
        link_id: 'lnk_bio_bridge',
        level: 'cross_component',
        severity: 'note',
        message: 'Резкий скачок фактуры и темпа между verse_1 и bridge_1 (акустический фольк → модулярный пульс).',
        affected_refs: ['art_bio_lyrics:bridge_1', 'art_bio_music:bio_seg_2'],
        intentional_tension: true,
        tension_rationale:
          'Контраст намеренный: передаёт ощущение включения микроскопа и «телеграфа» живых растений внутри уютного сада.',
        resolution_status: 'accepted',
        created_at: makeBaseTime(58),
      },
    ],
    events: [
      {
        event_id: 'evt_bio_0',
        timestamp: makeBaseTime(52),
        actor: 'human:author',
        event_type: 'PROJECT_CREATED',
        entity_ref: 'proj_biostation',
        summary: 'Создан стресс-тест «Бабусина біостанція».',
      },
    ],
  };

  // 5. «Через звёзды — к тебе» (TC-06: multimedia project with character + visual passports)
  const starsChar: ArtifactVersion<CharacterPassportPayload> = {
    artifact_id: 'art_stars_char',
    logical_key: 'family_character',
    version: 1,
    artifact_type: 'character_passport',
    title: 'Паспорт персонажа — Рассказчик и Малыш',
    status: 'keep',
    payload: {
      name: 'Отец и дочь (космический дуэт)',
      role_or_archetype: 'Тёплый семейный диалог сквозь расстояние',
      voice_and_traits: 'Бережность, мягкий юмор, отсутствие пафоса и тревоги',
      emotional_core: 'Расстояние между орбитой и домом не разрывает связь.',
      constraints: ['Никакого мелодраматичного трагизма', 'Узнаваемая тёплая интонация'],
    },
    provenance: {
      input_artifact_refs: [],
      executor_id: 'human:author',
      model_or_service: 'manual',
      created_at: makeBaseTime(64),
    },
  };

  const starsVisual: ArtifactVersion<VisualPassportPayload> = {
    artifact_id: 'art_stars_visual',
    logical_key: 'visual_passport',
    version: 1,
    artifact_type: 'visual_passport',
    title: 'Визуальный паспорт — Тёплое окно и звёздная пыль',
    status: 'keep',
    payload: {
      visual_concept: 'Освещённое тёплой лампой детское окно и мягкая глубокая ночь созвездий за стеклом.',
      palette_notes: 'Глубокий индиго неба, мягкое золото лампы, приглушённый серый лен',
      lighting_and_atmosphere: 'Контраст домашнего тепла и тихой глубины космоса',
      scene_references: ['книжная акварельная иллюстрация', 'мягкий ночник на подоконнике'],
      exclusions: ['неоновый киберпанк', 'кислотные лазеры', 'пластиковый 3D-глянец'],
    },
    provenance: {
      input_artifact_refs: [{ artifact_id: 'art_stars_char', version: 1 }],
      executor_id: 'human:author',
      model_or_service: 'manual',
      created_at: makeBaseTime(65),
    },
  };

  const starsProject: CPSPUProjectBundle = {
    format: 'cpspu-project',
    format_version: '0.1.0',
    exported_at: makeBaseTime(68),
    passport: {
      id: 'proj_stars_family',
      schema_version: '0.1',
      title: 'Через звёзды — к тебе',
      subtitle: 'TC-06 · Мультимедийный семейный проект (текст, вокал, персонаж, визуал)',
      language: 'ru',
      work_type: 'multimedia',
      artistic_goal: 'Связать песню, вокальный образ, паспорт персонажа и визуальный мир обложки в единое произведение.',
      audience: 'Семьи, родители и дети',
      constraints: ['Сохранять спокойную колыбельно-светлую интонацию во всех медиа'],
      done_criteria: ['Синхронизированы визуальный и музыкальный паспорта', 'Якорь тепла подтверждён'],
      project_status: 'in_progress',
      created_at: makeBaseTime(62),
      updated_at: makeBaseTime(68),
    },
    brief: {
      scene: 'Перед сном в окне горит тёплая лампа, а далеко за облаками проплывает огонёк станции.',
      emotional_center: 'Безусловная семейная близость.',
      narrative_perspective: 'Тёплое обращение «к тебе» через пространство.',
      style_options: [
        {
          id: 'opt_lullaby',
          label: 'Кинематографическая семейная колыбельная',
          description: 'Мягкая акустика, струнный воздух, тёплое дыхание голоса.',
          mood_tags: ['нежный', 'спокойный', 'домашний'],
          references: ['тёплая камерная баллада'],
        },
      ],
      selected_style_ref: 'opt_lullaby',
      exclusions: ['холодный техно-звук', 'тревожный саспенс'],
    },
    tasks: buildDefaultTaskPlan('multimedia').map((t) =>
      ['task_brief', 'task_multimedia'].includes(t.task_id)
        ? { ...t, task_status: 'completed' as const }
        : t
    ),
    artifacts: [
      {
        artifact_id: 'art_stars_lyrics',
        logical_key: 'main_lyrics',
        version: 1,
        artifact_type: 'lyrics',
        title: 'Через звёзды — к тебе — Текст',
        status: 'draft',
        payload: {
          language: 'ru',
          sections: [
            {
              section_id: 'verse_1',
              kind: 'verse',
              label: 'Куплет 1',
              lines: [
                'Если лампа в окне догорает не спеша,',
                'Знай: мой тихий маршрут замирает на миг.',
                'Через звёзды — к тебе, где тепло и душа,',
                'Долетает и шёпот, и ласковый стих.',
              ],
            },
          ],
        },
        provenance: {
          input_artifact_refs: [{ artifact_id: 'art_stars_char', version: 1 }],
          executor_id: 'human:author',
          model_or_service: 'manual',
          created_at: makeBaseTime(66),
        },
      },
      starsChar,
      starsVisual,
    ],
    anchors: [
      {
        anchor_id: 'anc_stars_warmth',
        version: 1,
        title: 'Единое тепло дома',
        statement: 'И музыка, и текст, и визуальный паспорт сохраняют мягкий золотой акцент уюта.',
        status: 'active',
        locked_artifact_refs: [
          { artifact_id: 'art_stars_char', version: 1 },
          { artifact_id: 'art_stars_visual', version: 1 },
        ],
        created_at: makeBaseTime(67),
      },
    ],
    links: [
      {
        link_id: 'lnk_stars_vis',
        title: 'Визуальный паспорт ↔ настроение текста',
        source_artifact_id: 'art_stars_visual',
        target_artifact_id: 'art_stars_lyrics',
        relation_type: 'visual_to_mood',
        check_mode: 'human',
        check_status: 'verified',
      },
    ],
    findings: [],
    events: [
      {
        event_id: 'evt_stars_0',
        timestamp: makeBaseTime(62),
        actor: 'human:author',
        event_type: 'PROJECT_CREATED',
        entity_ref: 'proj_stars_family',
        summary: 'Создан мультимедийный кейс «Через звёзды — к тебе».',
      },
    ],
  };

  return [projectLight, milkyProject, flowersProject, bioProject, starsProject];
}
