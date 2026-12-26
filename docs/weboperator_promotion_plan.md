# План раскрутки WebOperator

> Репозиторий: https://github.com/KazKozDev/WebOperator
> Цель: звёзды, форки, контрибьюторы, установки, узнаваемость

---

## Этап 0: Подготовка репозитория (1-2 дня)

### 0.1 README — первое впечатление
- [ ] Добавить анимированный GIF/MP4 демо (5-10 сек: открыл сайт, сказал «найди цену», агент кликает → показывает результат)
- [ ] Бейджи: version, license, Chrome Web Store (когда будет), stars, TypeScript
- [ ] Секция «Why WebOperator?» — 3 буллета что отличает от других (Browser Use, Playwright AI, etc.)
- [ ] Секция «Who is this for?» — разработчики, QA, no-code пользователи
- [ ] Быстрый старт — 3 команды и 1 скриншот
- [ ] Ссылка на Chrome Web Store (когда опубликуешь)

### 0.2 Визуал
- [ ] Логотип / иконка расширения (512x512 + favicon)
- [ ] Обложка для GitHub (social preview image 1280x640)
- [ ] Скриншоты интерфейса (сайдбар, план, выполнение задачи)

### 0.3 Документация
- [ ] `CONTRIBUTING.md` — как контрибьютить
- [ ] `CODE_OF_CONDUCT.md`
- [ ] `SECURITY.md`
- [ ] GitHub Issues: шаблоны для bug report и feature request

---

## Этап 1: Платформы и дистрибуция (дни 2-3)

### 1.1 Chrome Web Store
- [ ] Подготовить listing: описание, скриншоты, иконка, категория
- [ ] Privacy policy (простое: «всё локально, данные не собираем»)
- [ ] Published → добавить бейдж в README

### 1.2 Package managers
- [ ] npm пакет? (если есть CLI-часть)
- [ ] Homebrew? (если есть CLI)

---

## Этап 2: Соцсети и комьюнити (дни 2-7)

### 2.1 X / Twitter
- [ ] Тред-анонс: проблема → решение → демо → ссылка
  - «Браузерные агенты слишком сложные. Я сделал минимального.»
  - Гифка демо
  - Технические детали (pure agent loop, TypeScript, никаких фреймворков)
  - CTA: звёзды, issues, контрибьюция
- [ ] Тэги: #ChromeExtension #AI #Agent #TypeScript #OpenSource #BuildInPublic
- [ ] Закрепить тред в профиле
- [ ] Пост в @ChromeDev, @typescript сообщества

### 2.2 Reddit
- [ ] r/programming — анонс (Show HN стиль)
- [ ] r/webdev — «I built a browser agent as a Chrome extension»
- [ ] r/chrome_extensions — целевая аудитория
- [ ] r/LocalLLaMA — твоя ЦА (люди с Ollama)
- [ ] r/opensource
- [ ] r/typescript

### 2.3 Hacker News
- [ ] «Show HN: WebOperator — a minimal browser agent that lives inside Chrome»
- [ ] Тайминг: вторник-среда 15:00 UTC
- [ ] Подготовиться отвечать на комментарии

### 2.4 dev.to / Medium / Habr
- [ ] Статья «How I built a browser agent in 500 lines of TypeScript»
- [ ] Архитектурный разбор agent loop
- [ ] Хабр на русском: «Пишем браузерного агента как Chrome extension»

### 2.5 YouTube
- [ ] Демо-видео (2-3 мин): установка, первый запуск, реальная задача
- [ ] Можно разместить на канале @SoundscapeBooks или отдельном

---

## Этап 3: Каталоги и списки (неделя 1-2)

### 3.1 Awesome-списки
- [ ] `awesome-chrome-extensions`
- [ ] `awesome-llm-apps`
- [ ] `awesome-ai-agents`
- [ ] `awesome-browser-automation`
- [ ] `awesome-typescript`

### 3.2 Директории
- [ ] Product Hunt (подготовить охоту: гифка, описание, первые комменты)
- [ ] AlternativeTo — как альтернатива Browser Use / Adept
- [ ] Futurepedia / There's an AI for that

---

## Этап 4: Контент-маркетинг (недели 2-4)

### 4.1 Серия статей
- [ ] «Browser agents: WTF are they and why you need one»
- [ ] «Agent loop from scratch: observe → decide → act → verify»
- [ ] «Why I chose Chrome Extension over Playwright for my AI agent»
- [ ] Сравнение: WebOperator vs Browser Use vs Playwright AI

### 4.2 Кейсы
- [ ] «How I automated invoice extraction with WebOperator»
- [ ] «Web scraping with AI: a Chrome extension approach»

### 4.3 Коллаборации
- [ ] Найти AI/LLM блогеров — попросить обзор
- [ ] LinkedIn пост про build-in-public

---

## Этап 5: Рост комьюнити (недели 4+)

- [ ] Discord сервер (или канал в существующем)
- [ ] GitHub Discussions включить
- [ ] Roadmap в README / GitHub Projects
- [ ] «Good first issue» теги для новых контрибьюторов
- [ ] Регулярные апдейты: changelog в Discussions / X

---

## Метрики успеха

| Метрика | Цель (мес 1) | Цель (мес 3) |
|---------|-------------|-------------|
| GitHub stars | 100 | 500 |
| Chrome Web Store установок | 50 | 500 |
| Уникальные контрибьюторы | 3 | 10 |
| X followers | 50 | 200 |
| Статьи | 2 | 6 |

---

## Приоритет на сегодня

1. 🔴 Демо-GIF в README
2. 🔴 Бейджи и визуал
3. 🟡 Х-тред + Reddit
4. 🟡 Chrome Web Store listing
5. 🟢 Статья на dev.to / Habr
