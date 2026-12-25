# Patch 04C — Инструкция для владельца (ручная публикация `bun.lock` и усиление CI)

**Репозиторий:** `https://github.com/a50kv109/CPSPU-Creative-Production-Studio`  
**Ветка:** `main`  
**Текущий известный коммит:** `b7b182da4e2eb98579dc7d6346d66e2d7215c3f8`  
**Рекомендуемое сообщение коммита:** `fix: publish lockfile and enforce frozen CI installation`

> **Зачем это нужно:** встроенный экспортёр AI Studio пропустил `bun.lock` при прошлых публикациях, а Bun `1.4.5` возвращает код `0` для `bun install --frozen-lockfile`, даже если `bun.lock` вообще отсутствует. Ручная загрузка обоих файлов закрывает проблему воспроизводимости установки и защищает CI от ложно-зелёных запусков.

---

## 1. Какие два файла подготовлены

| Файл в проекте | Куда загрузить на GitHub | Назначение |
|----------------|--------------------------|------------|
| `/bun.lock` | Корень репозитория (`bun.lock`) | Оригинальный проверенный lock-файл (`67,709` байт) |
| `/.github/workflows/ci.yml` | `.github/workflows/ci.yml` | Обновлённый CI workflow с шагом `test -f bun.lock` |

### Контрольные параметры `bun.lock` (не изменять содержимое!)
- **Размер:** `67,709` байт
- **SHA-256:** `6a04cc9597df1619dfd9844a7d4e0f1934f8960f96d6430f094aa393238092cd`
- **Формат:** `lockfileVersion: 2`, `configVersion: 1`, Bun `1.4.5`

---

## 2. Пошаговая загрузка через GitHub UI

### Шаг 1 — Открыть репозиторий
Перейдите в `https://github.com/a50kv109/CPSPU-Creative-Production-Studio` и убедитесь, что выбрана ветка **`main`**.

### Шаг 2 — Загрузить `bun.lock` в корень
1. Нажмите **`Add file` → `Upload files`**.
2. Возьмите оригинальный файл **`/bun.lock`** из рабочей директории AI Studio (в файловом дереве проекта скачайте `bun.lock`; если скачиваете проект целиком в ZIP, извлеките **только** файл `bun.lock`).
3. Перетащите `bun.lock` в область загрузки **корня** репозитория (путь должен быть `bun.lock`, без вложенных папок).
4. При желании проверьте SHA-256 перед загрузкой:
   - macOS/Linux: `shasum -a 256 bun.lock` или `sha256sum bun.lock`
   - Windows PowerShell: `Get-FileHash bun.lock -Algorithm SHA256`
   - Ожидаемое значение: `6a04cc9597df1619dfd9844a7d4e0f1934f8960f96d6430f094aa393238092cd`

### Шаг 3 — Обновить `.github/workflows/ci.yml`
1. Откройте на GitHub файл **`.github/workflows/ci.yml`**.
2. Нажмите значок редактирования (**Edit this file**, карандаш).
3. Полностью замените содержимое на текст ниже (или загрузите обновлённый `/.github/workflows/ci.yml`):

```yaml
name: CI

on:
  push:
    branches:
      - main
  pull_request:
    branches:
      - main

jobs:
  verify:
    name: Install, Test, Lint & Build
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: "1.4.5"

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Verify lockfile exists
        run: test -f bun.lock

      - name: Install dependencies (frozen lockfile)
        run: bun install --frozen-lockfile

      - name: Run unit tests
        run: npm test

      - name: Run TypeScript type check
        run: npm run lint

      - name: Build production bundle
        run: npm run build
```

### Шаг 4 — Закоммитить изменения в `main`
Укажите сообщение коммита:

```text
fix: publish lockfile and enforce frozen CI installation
```

*(Если делаете два отдельных коммита через GitHub UI: сначала `bun.lock` в корне, затем обновление `.github/workflows/ci.yml` — либо оба сразу через локальный Git CLI: `git add bun.lock .github/workflows/ci.yml && git commit -m "fix: publish lockfile and enforce frozen CI installation" && git push origin main`.)*

---

## 3. Что проверить после коммита

1. В корне `main` отображается файл `bun.lock` (`67,709` байт).
2. Перейдите во вкладку **`Actions`** → откройте **новый** запуск workflow `CI` (не старый Run `#1`).
3. Убедитесь, что все шаги зелёные, включая новый шаг **`Verify lockfile exists`** (`test -f bun.lock`) и **`Install dependencies (frozen lockfile)`** (`bun install --frozen-lockfile`).

*(Опционально: после этого также можно загрузить сам файл `docs/POST_PUBLICATION/PATCH_04C_OWNER_INSTRUCTIONS.md`, но для работы CI он не требуется.)*
