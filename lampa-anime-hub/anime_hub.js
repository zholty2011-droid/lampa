/**
 * Аниме Хаб — плагин для Lampa (3.0+)
 * Топы, каталог по жанрам и годам, рекомендации, история, «смотреть позже», оценки.
 * Данные: TMDB через сам Lampa (учитывается прокси TMDB из настроек).
 * Код на ES5: плагины Lampa не транспилируются, а на старых ТВ нет ES6.
 */
(function () {
    'use strict';

    if (window.anime_hub_ready) return;
    window.anime_hub_ready = true;

    var VERSION   = '1.5.0';
    var STORE     = 'anime_hub_data';
    var HIDE      = 'anime_hub_hide';
    var HUB       = 'anime_hub';
    var GRID      = 'anime_hub_grid';
    var DAY       = 60 * 24; // минут, для кеша запросов
    var HISTORY_LIMIT = 300;
    var NEWS      = 'anime_hub_news';
    var ADULT     = 'anime_hub_adult';
    var SYNC_URL  = 'anime_hub_sync_url';
    var SYNC_CODE = 'anime_hub_sync_code';
    var SYNC_BASE = 'https://lampa-9f79a-default-rtdb.firebaseio.com'; // чтобы не вводить адрес пультом, закрыта кодом в правилах
    var HOUR      = 36e5;
    var NEWS_LIMIT = 200; // сколько аниме проверять на новые серии
    var NEWS_DAYS  = 60;  // сколько дней держать непросмотренную новинку в списке

    var ICONS = {
        hub:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6c6 2 12 2 18 0"/><path d="M5 11h14"/><path d="M7.5 7v14"/><path d="M16.5 7v14"/><path d="M12 7.5V11"/></svg>',
        catalog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>',
        search:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>',
        recs:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/></svg>',
        later:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
        news:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14l-2-3v-4a5 5 0 0 0-10 0v4z"/><path d="M10 20.5h4"/></svg>',
        history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5v5h5"/><path d="M4.5 10A8.5 8.5 0 1 1 4 14"/><path d="M12.5 8.5V13l3 2"/></svg>',
        like:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.5C5 15.5 3 12 3 8.8 3 6 5.1 4 7.6 4 9.4 4 11.1 5 12 6.7 12.9 5 14.6 4 16.4 4 18.9 4 21 6 21 8.8c0 3.2-2 6.7-9 11.7z"/></svg>',
        dislike: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/></svg>',
        watched: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.5 5.5L20 7"/></svg>'
    };

    // [ru, uk, en]
    var WORDS = {
        title:        ['Аниме Хаб', 'Аніме Хаб', 'Anime Hub'],
        catalog:      ['Каталог', 'Каталог', 'Catalog'],
        search:       ['Поиск', 'Пошук', 'Search'],
        search_title: ['Название аниме', 'Назва аніме', 'Anime title'],
        later:        ['Смотреть позже', 'Дивитися пізніше', 'Watch later'],
        history:      ['История', 'Історія', 'History'],
        like:         ['Нравится', 'Подобається', 'Liked'],
        dislike:      ['Не нравится', 'Не подобається', 'Disliked'],
        watched:      ['Просмотрено', 'Переглянуто', 'Watched'],
        recs:         ['Рекомендации для вас', 'Рекомендації для вас', 'Recommended for you'],
        recs_short:   ['Рекомендации', 'Рекомендації', 'For you'],
        recs_cold:    ['Рекомендации — отмечайте «Нравится», и они станут точнее', 'Рекомендації — позначайте «Подобається», і вони стануть точнішими', 'Recommendations — like titles to improve them'],
        news:         ['Новые серии', 'Нові серії', 'New episodes'],
        news_episode: ['Вышла серия', 'Вийшла серія', 'New episode'],
        news_many:    ['Вышли серии', 'Вийшли серії', 'New episodes'],
        news_season:  ['Новый сезон', 'Новий сезон', 'New season'],
        news_return:  ['Продолжение после перерыва', 'Продовження після перерви', 'Back after a break'],
        news_more:    ['Ещё новинок', 'Ще новинок', 'More updates'],
        news_seen:    ['Убрать из новых серий', 'Прибрати з нових серій', 'Remove from new episodes'],
        news_mute:    ['Не уведомлять о новых сериях', 'Не сповіщати про нові серії', 'Mute new episodes'],
        news_hint:    ['Отметьте аниме «Просмотрено» или начните смотреть — здесь появятся его новые серии и сезоны', 'Позначте аніме «Переглянуто» або почніть дивитися — тут з\'являться його нові серії та сезони', 'Mark an anime as watched or start it, and its new episodes will appear here'],
        set_news:     ['Уведомления о новых сериях', 'Сповіщення про нові серії', 'New episode notifications'],
        set_news_d:   ['Для аниме из «Просмотрено» и «Истории»', 'Для аніме з «Переглянуто» та «Історії»', 'For anime in Watched and History'],
        history_row:  ['Вы недавно смотрели', 'Ви нещодавно дивилися', 'Recently watched'],
        genres:       ['Жанры', 'Жанри', 'Genres'],
        years:        ['Годы', 'Роки', 'Years'],
        top_tv:       ['Топ аниме-сериалов', 'Топ аніме-серіалів', 'Top anime series'],
        top_movie:    ['Топ аниме-фильмов', 'Топ аніме-фільмів', 'Top anime movies'],
        popular:      ['Популярно сейчас', 'Популярно зараз', 'Popular now'],
        airing:       ['Сейчас выходит', 'Зараз виходить', 'Airing now'],
        fresh:        ['Новинки', 'Новинки', 'New releases'],
        f_type:       ['Тип', 'Тип', 'Type'],
        f_genres:     ['Жанры', 'Жанри', 'Genres'],
        f_year:       ['Год', 'Рік', 'Year'],
        f_sort:       ['Сортировка', 'Сортування', 'Sort'],
        f_rating:     ['Рейтинг', 'Рейтинг', 'Rating'],
        f_status:     ['Статус', 'Статус', 'Status'],
        f_age:        ['Возраст', 'Вік', 'Age'],
        age_title:    ['Аниме', 'Аніме', 'Anime'],
        f_reset:      ['Сбросить', 'Скинути', 'Reset'],
        f_apply:      ['Показать', 'Показати', 'Apply'],
        any:          ['Любой', 'Будь-який', 'Any'],
        all:          ['Все', 'Усі', 'All'],
        type_tv:      ['Сериалы', 'Серіали', 'Series'],
        type_movie:   ['Фильмы', 'Фільми', 'Movies'],
        sort_top:     ['По рейтингу', 'За рейтингом', 'Top rated'],
        sort_popular: ['По популярности', 'За популярністю', 'Popular'],
        sort_new:     ['Сначала новые', 'Спочатку нові', 'Newest'],
        sort_votes:   ['По числу оценок', 'За кількістю оцінок', 'Most voted'],
        st_airing:    ['Сейчас выходит', 'Зараз виходить', 'Airing now'],
        st_ended:     ['Завершено', 'Завершено', 'Ended'],
        add_to:       ['Добавлено', 'Додано', 'Added'],
        removed_from: ['Убрано', 'Прибрано', 'Removed'],
        history_del:  ['Убрать из истории', 'Прибрати з історії', 'Remove from history'],
        clear:        ['Очистить', 'Очистити', 'Clear'],
        clear_ask:    ['Очистить список?', 'Очистити список?', 'Clear this list?'],
        yes:          ['Да', 'Так', 'Yes'],
        no:           ['Нет', 'Ні', 'No'],
        my_mark:      ['Моя отметка', 'Моя позначка', 'My mark'],
        empty:        ['Здесь пока пусто', 'Тут поки порожньо', 'Nothing here yet'],
        empty_hint:   ['Удерживайте OK на карточке аниме, чтобы отметить её', 'Утримуйте OK на картці аніме, щоб позначити її', 'Hold OK on an anime card to mark it'],
        not_found:    ['Ничего не найдено', 'Нічого не знайдено', 'Nothing found'],
        not_hint:     ['Измените фильтры или запрос', 'Змініть фільтри або запит', 'Change the filters or the query'],
        net_error:    ['Не удалось загрузить данные', 'Не вдалося завантажити дані', 'Failed to load data'],
        net_hint:     ['Проверьте интернет или включите прокси TMDB в настройках Lampa', 'Перевірте інтернет або увімкніть проксі TMDB у налаштуваннях Lampa', 'Check the connection or enable the TMDB proxy in Lampa settings'],
        old_app:      ['Аниме Хаб: нужна Lampa 3.0 или новее', 'Аніме Хаб: потрібна Lampa 3.0 або новіша', 'Anime Hub requires Lampa 3.0 or newer'],
        version:      ['Версия', 'Версія', 'Version'],
        adult_on:     ['Разделы 16+ и 18+ включены', 'Розділи 16+ і 18+ увімкнено', '16+ and 18+ sections are on'],
        adult_off:    ['Разделы 16+ и 18+ скрыты: включён детский профиль Lampa', 'Розділи 16+ і 18+ приховано: увімкнено дитячий профіль Lampa', '16+ and 18+ sections are hidden: a Lampa child profile is active'],
        set_hide:     ['Скрывать просмотренное и непонравившееся', 'Приховувати переглянуте та те, що не сподобалося', 'Hide watched and disliked'],
        set_hide_d:   ['В топах и каталоге. В рекомендациях они скрыты всегда', 'У топах і каталозі. У рекомендаціях вони приховані завжди', 'In tops and the catalog. They never appear in recommendations'],
        set_reset:    ['Стереть все данные плагина', 'Стерти всі дані плагіна', 'Erase all plugin data'],
        set_reset_d:  ['Отметки, «Смотреть позже» и история. При синхронизации — на всех устройствах', 'Позначки, «Дивитися пізніше» та історія. Із синхронізацією — на всіх пристроях', 'Marks, watch later and history. With sync on, on all devices'],
        sync_code:    ['Код синхронизации', 'Код синхронізації', 'Sync code'],
        sync_code_d:  ['Одинаковый на всех устройствах, от 8 латинских букв и цифр', 'Однаковий на всіх пристроях, від 8 латинських літер і цифр', 'Same on every device, 8 or more letters and digits'],
        sync_url:     ['Адрес базы Firebase', 'Адреса бази Firebase', 'Firebase database address'],
        sync_now:     ['Синхронизировать сейчас', 'Синхронізувати зараз', 'Sync now'],
        sync_off:     ['Выключена: нужен код и адрес базы', 'Вимкнена: потрібні код і адреса бази', 'Off: a code and a database address are needed'],
        sync_bad:     ['Неверный адрес базы: он заканчивается на firebaseio.com или firebasedatabase.app', 'Неправильна адреса бази: вона закінчується на firebaseio.com або firebasedatabase.app', 'Wrong address: it ends with firebaseio.com or firebasedatabase.app'],
        sync_short:   ['Код слишком короткий: нужно от 8 букв и цифр', 'Код закороткий: потрібно від 8 літер і цифр', 'The code is too short: use 8 or more letters and digits'],
        sync_wait:    ['Синхронизация…', 'Синхронізація…', 'Syncing…'],
        sync_ok:      ['Синхронизировано в', 'Синхронізовано о', 'Synced at'],
        sync_denied:  ['Нет доступа: код не совпадает с кодом в правилах базы', 'Немає доступу: код не збігається з кодом у правилах бази', 'Access denied: the code does not match the database rules'],
        sync_fail:    ['Нет связи с базой, попробую позже', 'Немає зв’язку з базою, спробую пізніше', 'Database is unreachable, will retry later'],
        done:         ['Готово', 'Готово', 'Done']
    };

    // g — жанр TMDB, k — ключевое слово TMDB (у аниме многие жанры есть только ключевыми словами)
    var GENRES = [
        {id: 'action', name: ['Экшен', 'Екшен', 'Action'], tv: {g: 10759}, movie: {g: 28}, row: true},
        {id: 'fantasy', name: ['Фэнтези и фантастика', 'Фентезі та фантастика', 'Fantasy & Sci-Fi'], tv: {g: 10765}, movie: {g: 14}, row: true},
        {id: 'romance', name: ['Романтика', 'Романтика', 'Romance'], tv: {k: 9840}, movie: {g: 10749}, row: true},
        {id: 'comedy', name: ['Комедия', 'Комедія', 'Comedy'], tv: {g: 35}, movie: {g: 35}, row: true},
        {id: 'drama', name: ['Драма', 'Драма', 'Drama'], tv: {g: 18}, movie: {g: 18}, row: true},
        {id: 'isekai', name: ['Исекай', 'Ісекай', 'Isekai'], tv: {k: 237451}, movie: {k: 237451}, row: true},
        {id: 'slice', name: ['Повседневность', 'Повсякденність', 'Slice of life'], tv: {k: 9914}, movie: {k: 9914}, row: true},
        {id: 'school', name: ['Школа', 'Школа', 'School'], tv: {k: 10873}, movie: {k: 10873}},
        {id: 'mystery', name: ['Детектив и тайны', 'Детектив і таємниці', 'Mystery'], tv: {g: 9648}, movie: {g: 9648}, row: true},
        {id: 'horror', name: ['Ужасы', 'Жахи', 'Horror'], tv: {k: 315058}, movie: {g: 27}, row: true},
        {id: 'psycho', name: ['Психологическое', 'Психологічне', 'Psychological'], tv: {k: 272553}, movie: {k: 272553}, row: true},
        {id: 'super', name: ['Сверхъестественное', 'Надприродне', 'Supernatural'], tv: {k: 6152}, movie: {k: 6152}},
        {id: 'magic', name: ['Магия', 'Магія', 'Magic'], tv: {k: 2343}, movie: {k: 2343}},
        {id: 'mecha', name: ['Меха', 'Меха', 'Mecha'], tv: {k: 10046}, movie: {k: 10046}, row: true},
        {id: 'sport', name: ['Спорт', 'Спорт', 'Sports'], tv: {k: 6075}, movie: {k: 6075}, row: true},
        {id: 'shounen', name: ['Сёнен', 'Шьонен', 'Shounen'], tv: {k: 207826}, movie: {k: 207826}},
        {id: 'seinen', name: ['Сэйнэн', 'Сейнен', 'Seinen'], tv: {k: 195668}, movie: {k: 195668}},
        {id: 'shoujo', name: ['Сёдзё', 'Шьоджьо', 'Shoujo'], tv: {k: 206437}, movie: {k: 206437}},
        {id: 'harem', name: ['Гарем', 'Гарем', 'Harem'], tv: {k: 9194}},
        {id: 'powers', name: ['Суперсила', 'Суперсила', 'Super power'], tv: {k: 33637}, movie: {k: 33637}},
        {id: 'martial', name: ['Боевые искусства', 'Бойові мистецтва', 'Martial arts'], tv: {k: 779}, movie: {k: 779}},
        {id: 'samurai', name: ['Самураи', 'Самураї', 'Samurai'], tv: {k: 1462}, movie: {k: 1462}},
        {id: 'demons', name: ['Демоны', 'Демони', 'Demons'], tv: {k: 15001}, movie: {k: 15001}},
        {id: 'vampire', name: ['Вампиры', 'Вампіри', 'Vampires'], tv: {k: 3133}, movie: {k: 3133}},
        {id: 'history', name: ['Исторический', 'Історичний', 'Historical'], tv: {k: 15126}, movie: {g: 36}},
        {id: 'war', name: ['Военное', 'Військове', 'Military'], tv: {k: 162365}, movie: {g: 10752}},
        {id: 'time', name: ['Путешествия во времени', 'Подорожі в часі', 'Time travel'], tv: {k: 4379}, movie: {k: 4379}},
        {id: 'postapoc', name: ['Постапокалипсис', 'Постапокаліпсис', 'Post-apocalyptic'], tv: {k: 4458}, movie: {k: 4458}},
        {id: 'cyber', name: ['Киберпанк', 'Кіберпанк', 'Cyberpunk'], tv: {k: 12190}, movie: {k: 12190}},
        {id: 'space', name: ['Космос', 'Космос', 'Space'], tv: {k: 9882}, movie: {k: 9882}},
        {id: 'music', name: ['Музыка', 'Музика', 'Music'], tv: {k: 283297}, movie: {g: 10402}},
        {id: 'idol', name: ['Айдолы', 'Айдоли', 'Idols'], tv: {k: 287664}, movie: {k: 287664}},
        {id: 'iyashi', name: ['Уютное', 'Затишне', 'Iyashikei'], tv: {k: 291483}, movie: {k: 291483}},
        {id: 'kids', name: ['Детское и семейное', 'Дитяче та сімейне', 'Kids & family'], tv: {g: 10762}, movie: {g: 10751}}
    ];

    var YEAR_RANGES = [[2020, 2029], [2010, 2019], [2000, 2009], [1990, 1999], [1960, 1989]];
    var LISTS = ['news', 'later', 'history', 'like', 'watched', 'dislike'];
    var MARKS = ['like', 'dislike', 'watched', 'later'];

    /* ------------------------------ Утилиты ------------------------------ */

    function t(name) {
        return Lampa.Lang.translate('ahub_' + name);
    }

    function keys(obj) {
        return Object.keys(obj);
    }

    function pad(n) {
        return ('0' + n).slice(-2);
    }

    function dateString(shift_days) {
        var d = new Date(Date.now() + (shift_days || 0) * 864e5);
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    // Сравнивать надо original_name: Lampa дописывает сериалам title и release_date
    function typeOf(card) {
        return card.original_name || card.first_air_date || card.number_of_seasons ? 'tv' : 'movie';
    }

    function keyOf(card) {
        return typeOf(card) + ':' + card.id;
    }

    function genreIds(card) {
        if (card.genre_ids && card.genre_ids.length) return card.genre_ids;
        return (card.genres || []).map(function (g) { return g.id; });
    }

    function isAnime(card) {
        if (!card || !card.id || card.original_language !== 'ja') return false;
        if (card.source && card.source !== 'tmdb' && card.source !== 'cub') return false;

        var ids = genreIds(card);

        // В старых записях истории Lampa жанров может не быть
        return !ids.length || ids.indexOf(16) >= 0;
    }

    function escapeHtml(text) {
        return (text + '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function hideMarked() {
        return Lampa.Storage.field(HIDE) !== false;
    }

    /* ------------------------------ Хранилище ------------------------------ */

    var Store = {
        listener: null,
        data: null,

        init: function () {
            this.listener = Lampa.Subscribe();
            this.load();
        },

        load: function () {
            var data = Lampa.Storage.get(STORE, '{}');

            if (!data || typeof data !== 'object' || Lampa.Arrays.isArray(data)) data = {};

            ['cards', 'history', 'track', 'mute'].concat(MARKS).forEach(function (n) {
                if (!data[n] || typeof data[n] !== 'object') data[n] = {};
            });

            this.data = data;
        },

        save: function () {
            var data = this.data;

            // Карточки, на которые никто не ссылается, не храним
            keys(data.cards).forEach(function (key) {
                var used = data.history[key] || (data.track[key] && data.track[key].n) || MARKS.some(function (m) { return data[m][key]; });
                if (!used) delete data.cards[key];
            });

            Lampa.Storage.set(STORE, data);
        },

        put: function (card) {
            var clean = {};

            ['id', 'title', 'original_title', 'name', 'original_name', 'poster_path', 'backdrop_path', 'overview',
                'vote_average', 'vote_count', 'release_date', 'first_air_date', 'original_language', 'number_of_seasons', 'imdb_id'].forEach(function (f) {
                if (card[f]) clean[f] = card[f];
            });

            if (clean.overview) clean.overview = clean.overview.slice(0, 200);

            clean.genre_ids = genreIds(card);
            clean.source    = 'tmdb';

            this.data.cards[keyOf(card)] = clean;
        },

        changed: function (card, where) {
            this.save();
            this.listener.send('change', {card: card, key: card ? keyOf(card) : '', where: where});
        },

        has: function (where, card) {
            return Boolean(this.data[where][keyOf(card)]);
        },

        toggle: function (where, card) {
            var key = keyOf(card);
            var on  = !this.data[where][key];

            if (on) {
                this.put(card);
                this.data[where][key] = Date.now();

                if (where === 'like') delete this.data.dislike[key];
                if (where === 'dislike') {
                    delete this.data.like[key];
                    delete this.data.later[key];
                }
                if (where === 'watched') delete this.data.later[key];
            }
            else delete this.data[where][key];

            this.changed(card, where);

            return on;
        },

        addHistory: function (card, season, episode) {
            var key = keyOf(card);
            var all = this.data.history;

            this.put(card);

            all[key] = {t: Date.now(), s: parseInt(season) || 0, e: parseInt(episode) || 0};

            keys(all).sort(function (a, b) { return all[b].t - all[a].t; }).slice(HISTORY_LIMIT).forEach(function (k) {
                delete all[k];
            });

            this.changed(card, 'history');
        },

        removeHistory: function (card) {
            delete this.data.history[keyOf(card)];

            // Список «История» показывает и закладку самой Lampa, иначе карточка вернулась бы
            if (Native.has('history', card)) Lampa.Favorite.remove('history', card);

            this.changed(card, 'history');
        },

        clear: function (where) {
            if (where === 'news') return News.seenAll();

            if (where === 'history') {
                Native.list('history').forEach(function (card) { Lampa.Favorite.remove('history', card); });
            }

            this.data[where] = {};
            this.changed(null, where);
        },

        reset: function () {
            this.data = {cards: {}, history: {}, like: {}, dislike: {}, watched: {}, later: {}, track: {}, mute: {}, sync: this.data.sync || {}};
            this.changed(null, 'all');
            News.draw();
        },

        // Список карточек, новые первыми. Отдаются копии: Lampa дописывает в карточки свои поля
        list: function (where) {
            if (where === 'news') return News.list();

            var data = this.data;
            var map  = data[where];
            var time = function (key) { return map[key].t || map[key]; };

            var result = keys(map).filter(function (key) { return data.cards[key]; })
                .sort(function (a, b) { return time(b) - time(a); })
                .map(function (key) { return Lampa.Arrays.clone(data.cards[key]); });

            if (where === 'history') {
                Native.list('history').forEach(function (card) {
                    if (!map[keyOf(card)]) result.push(Lampa.Arrays.clone(card));
                });
            }

            return result;
        },

        // Просмотренное и непонравившееся, включая статусы CUB «Просмотрено» и «Брошено»
        excluded: function (card) {
            return this.has('watched', card) || this.has('dislike', card) || Native.has('viewed', card) || Native.has('thrown', card);
        },

        // Для рекомендаций: плюс всё, что пользователь и так уже знает
        known: function (card) {
            return this.excluded(card) || this.has('like', card) || this.has('later', card) || this.has('history', card) || Native.has('history', card);
        },

        inList: function (where, card) {
            if (where === 'news') return News.has(card);

            return this.has(where, card) || (where === 'history' && Native.has('history', card));
        }
    };

    // Закладки самой Lampa. Список собирается заново не чаще раза в секунду: known() зовётся для каждой карточки
    var Native = {
        cache: {},

        list: function (type) {
            var hit = this.cache[type];

            if (hit && hit.time > Date.now() - 1000) return hit.list;

            var list = [];

            try {
                list = (Lampa.Favorite.get({type: type}) || []).filter(isAnime);
            }
            catch (e) {
                console.log('AnimeHub', 'favorite', e.message);
            }

            this.cache[type] = {time: Date.now(), list: list, keys: list.map(keyOf)};

            return list;
        },

        has: function (type, card) {
            this.list(type);
            return this.cache[type].keys.indexOf(keyOf(card)) >= 0;
        },

        reset: function () {
            this.cache = {};
        }
    };

    /* ------------------------------ TMDB ------------------------------ */

    function newFilter(extra) {
        var filter = {type: 'tv', genres: [], year: '', sort: 'top', rating: 0, status: '', age: ''};

        for (var i in extra || {}) filter[i] = extra[i];

        return filter;
    }

    function genreById(id) {
        return GENRES.filter(function (g) { return g.id === id; })[0];
    }

    // Американский рейтинг: он в TMDB заполнен полнее всех, российский 18+ есть лишь у единиц
    function adultRule(type) {
        return 'certification_country=US&certification=' + (type === 'tv' ? 'TV-MA' : encodeURIComponent('R|NC-17'));
    }

    function discoverPath(filter) {
        var tv     = filter.type === 'tv';
        var date   = tv ? 'first_air_date' : 'primary_release_date';
        var genres = [16];
        var words  = [];
        var query  = [];
        var narrow = filter.genres.length || filter.year || filter.age;
        var votes  = {top: narrow ? 40 : 200, popular: 5, 'new': 3, votes: 0}[filter.sort];
        var sort   = {top: 'vote_average.desc', popular: 'popularity.desc', 'new': date + '.desc', votes: 'vote_count.desc'}[filter.sort];
        var till   = dateString();

        filter.genres.forEach(function (id) {
            var genre = genreById(id);
            var rule  = genre && genre[filter.type];

            if (!rule) return;
            if (rule.g && genres.indexOf(rule.g) < 0) genres.push(rule.g);
            if (rule.k && words.indexOf(rule.k) < 0) words.push(rule.k);
        });

        query.push('with_original_language=ja', 'include_adult=false', 'with_genres=' + genres.join(','), 'sort_by=' + sort);

        if (words.length)  query.push('with_keywords=' + words.join(','));
        if (votes)         query.push('vote_count.gte=' + votes);
        if (filter.age === '18') query.push(adultRule(filter.type));

        // Фильмов 16+ мало, без сужения их пришлось бы искать по десяткам страниц. Германия покрывает почти все
        if (filter.age === '16' && !tv) query.push('certification_country=DE&certification=' + encodeURIComponent('16|18'));

        if (filter.rating) query.push('vote_average.gte=' + filter.rating);

        if (filter.year) {
            var range = (filter.year + '').split('-');
            var last  = (range[1] || range[0]) + '-12-31';

            query.push(date + '.gte=' + range[0] + '-01-01');

            if (last < till) till = last;
        }

        query.push(date + '.lte=' + till);

        if (tv && filter.status === 'airing') query.push('air_date.gte=' + dateString(-7), 'air_date.lte=' + dateString(7));
        if (tv && filter.status === 'ended')  query.push('with_status=3');

        return 'discover/' + filter.type + '?' + query.join('&');
    }

    function tmdbUrl(path, extra) {
        return Lampa.TMDB.api(path + (path.indexOf('?') >= 0 ? '&' : '?') +
            'api_key=' + Lampa.TMDB.key() +
            '&language=' + (Lampa.Storage.field('tmdb_lang') || 'ru') +
            (extra ? '&' + extra : ''));
    }

    function Api() {
        var network = new Lampa.Reguest();
        var dead    = false;

        function request(path, page, life, done, fail) {
            network.timeout(15000);
            network.silent(tmdbUrl(path, 'page=' + page), function (json) {
                if (dead) return;

                done({
                    results: (json.results || []).filter(function (c) { return !c.adult && c.poster_path && isAnime(c); }).map(function (c) {
                        c.source = 'tmdb';
                        return c;
                    }),
                    total_pages: Math.min(json.total_pages || 1, 500)
                });
            }, function () {
                if (!dead) fail();
            }, false, {cache: {life: life}});
        }

        /**
         * Страница с учётом фильтра keep: скрытое может съесть её почти целиком,
         * поэтому добираем следующими, пока не наберётся min карточек (не больше limit запросов, обычно 5)
         */
        this.filled = function (load, page, keep, min, done, fail, limit) {
            var results = [];
            var tries   = 0;

            (function next() {
                load(page, function (json) {
                    results = results.concat(json.results.filter(keep));
                    tries++;

                    if (results.length < min && page < json.total_pages && tries < (limit || 5)) {
                        page++;
                        next();
                    }
                    else done({results: results, page: page, total_pages: json.total_pages});
                }, function () {
                    if (results.length) done({results: results, page: page, total_pages: page});
                    else fail();
                });
            })();
        };

        this.discover = function (filter) {
            var path = discoverPath(filter);

            return function (page, done, fail) {
                request(path, page, DAY / 2, done, fail);
            };
        };

        this.search = function (query) {
            return function (page, done, fail) {
                var answers = [];
                var wait    = 2;

                function ready(json) {
                    if (json) answers.push(json);
                    if (--wait) return;
                    if (!answers.length) return fail();

                    var results = [];
                    var total   = 1;

                    answers.forEach(function (a) {
                        results = results.concat(a.results);
                        total   = Math.max(total, a.total_pages);
                    });

                    results.sort(function (a, b) { return (b.vote_count || 0) - (a.vote_count || 0); });

                    done({results: results, total_pages: total});
                }

                ['tv', 'movie'].forEach(function (type) {
                    request('search/' + type + '?include_adult=false&query=' + encodeURIComponent(query), page, DAY, ready, function () { ready(null); });
                });
            };
        };

        /**
         * Рекомендации: «похожие» TMDB для того, что понравилось и смотрелось.
         * Тайтл, который советуют сразу несколько любимых аниме, поднимается выше; жанры из «Не нравится» тянут вниз
         */
        this.recommend = function (done, fail) {
            var seeds  = [];
            var used   = {};
            var taste  = {};
            var scores = {};
            var api    = this;

            [['like', 3, 12], ['watched', 1.5, 6], ['history', 1.2, 6], ['later', 1, 4]].forEach(function (source) {
                Store.list(source[0]).slice(0, source[2]).forEach(function (card) {
                    var key = keyOf(card);

                    if (used[key] || Store.has('dislike', card) || Native.has('thrown', card)) return;

                    used[key] = true;
                    seeds.push({card: card, weight: source[1]});

                    genreIds(card).forEach(function (g) { taste[g] = (taste[g] || 0) + source[1]; });
                });
            });

            Store.list('dislike').slice(0, 20).forEach(function (card) {
                genreIds(card).forEach(function (g) { taste[g] = (taste[g] || 0) - 1.5; });
            });

            delete taste[16]; // «мультфильм» есть у всех

            seeds = seeds.slice(0, 12);

            // Ничего не отмечено или «похожих» не хватило — добираем топом и популярным
            function finish() {
                var ranked = keys(scores).map(function (k) { return scores[k]; }).sort(function (a, b) { return b.score - a.score; })
                    .map(function (s) { return s.card; });

                var mode = seeds.length ? 'popular' : 'top';

                if (ranked.length >= 40) return done(ranked);

                api.filled(api.discover(newFilter({sort: mode})), 1, function (c) {
                    return !Store.known(c) && !scores[keyOf(c)];
                }, 20, function (json) {
                    done(ranked.concat(json.results));
                }, function () {
                    if (ranked.length) done(ranked);
                    else fail();
                });
            }

            if (!seeds.length) return finish();

            var wait  = seeds.length;
            var total = keys(taste).reduce(function (sum, g) { return sum + Math.abs(taste[g]); }, 0) || 1;

            seeds.forEach(function (seed) {
                var path = typeOf(seed.card) + '/' + seed.card.id + '/recommendations';

                request(path, 1, DAY * 3, function (json) {
                    json.results.forEach(function (card, index) {
                        if (Store.known(card)) return;

                        var key = keyOf(card);

                        if (!scores[key]) {
                            var liking = genreIds(card).reduce(function (sum, g) { return sum + (taste[g] || 0); }, 0) / total;
                            var rate   = card.vote_count > 20 ? (card.vote_average - 6.5) / 3 : -0.3;

                            scores[key] = {card: card, score: rate + liking * 3};
                        }

                        scores[key].score += seed.weight * (1 - index / 40);
                    });

                    if (!--wait) finish();
                }, function () {
                    if (!--wait) finish();
                });
            });
        };

        this.destroy = function () {
            dead = true;
            network.clear();
        };
    }

    /* ------------------------------ Возраст 18+ ------------------------------ */

    /**
     * Одному рейтингу США верить нельзя: TV-MA в TMDB стоит и у детского «Син-тяна», и у сотни тайтлов,
     * которые больше никто не оценивал. Поэтому сверяем страны:
     *   18+ — взрослый рейтинг в США и ещё минимум в двух странах;
     *   16+ — не меньше 16 в четырёх странах или в трёх, если где-то 18. Детский рейтинг США исключает.
     * Перечень вшит в плагин, раз в две недели обновляется в фоне
     */
    var ADULT_RULES = {
        18: [['US'], ['DE', '18'], ['GB', '18'], ['BR', '18'], ['KR', '19'], ['FR', '18'], ['RU', '18+'], ['ES', '18'], ['SG', 'M18|R21'], ['NL', '18'], ['HU', '18']],
        16: [['DE', '16'], ['BR', '16'], ['FR', '16'], ['RU', '16+'], ['ES', '16'], ['SG', 'NC16'], ['NL', '16']]
    };

    var ADULT_SEED = {
        movie16: [9323,12140,15999,64847,75629,144288,260516,283566,400136,573730,631132,839100,930821,965244,1014505,1056133,1083862,1311031,1333100,1539104],
        movie18: [10494,13648,14282,18491,48624,133121,396263,665251,1218925,1263421,1322218],
        tv16: [890,11279,13916,28061,30981,30991,35138,35973,38464,42421,42951,43865,45845,46195,46440,50712,60728,60808,61223,61440,63576,64375,65249,65292,65439,65931,65942,67011,67710,69346,73946,74095,78239,80477,80504,80662,85937,85940,88061,91270,93149,95479,99769,99772,100567,103157,103409,104711,105009,105556,112940,114410,114868,114892,117465,120155,120241,123249,123528,127532,128510,132917,138357,154494,158373,195081,198152,199920,203740,204266,204635,204716,206799,207332,207784,207840,208891,211057,213830,214540,215401,216074,217710,217766,218843,223119,229743,229906,231677,235389,236385,244808,247367,252425,255107,256324,258348,259544,259787,260463,260823,261091,270603,280038,284445,296232,301944,316973,320909],
        tv18: [889,1063,1095,1429,9343,9410,12598,16830,19855,31724,34121,34144,34742,35464,35935,36243,36983,37183,37584,37806,38420,42503,42671,42953,45125,45133,45782,45790,45860,45950,46227,46279,46671,56387,56998,61178,61374,61459,61752,61901,62745,63323,63330,64163,64196,64706,65764,65945,66053,66104,67043,67154,67674,69284,70637,71000,71018,71441,71834,72636,74083,74089,75208,75775,76757,77529,77939,80563,80564,80623,82591,83019,83103,87476,88803,90660,90937,92090,92602,93816,94404,94664,94925,96444,99071,99080,103830,107001,110642,112163,112166,114477,117933,118588,119495,127599,129600,133154,156898,194831,203704,209077,210945,210946,212568,213044,220286,223121,229926,236000,236338,238843,240411,246862,249812,249891,253811,255358,273051,276880,295357,299778,300054,312949,326247]
    };

    var Adult = {
        ids: {}, // 'tv:1' -> 18 или 16
        busy: false,

        // В детском профиле 16+ и 18+ не предлагаем
        allowed: function () {
            var permit = Lampa.Account && Lampa.Account.Permit;

            return !(permit && permit.child);
        },

        // 18, 16 или 0
        level: function (card) {
            return this.ids[keyOf(card)] || 0;
        },

        init: function () {
            var saved = Lampa.Storage.get(ADULT, '{}') || {};

            // v: 3 — с уровнями 16+ и 18+, прежние перечни не подходят
            if (saved.v === 3 && saved.ids) this.ids = saved.ids;
            else {
                saved = {};

                [18, 16].forEach(function (level) {
                    ['tv', 'movie'].forEach(function (type) {
                        (ADULT_SEED[type + level] || []).forEach(function (id) { this.ids[type + ':' + id] = level; }, this);
                    }, this);
                }, this);
            }

            if (!(saved.time > Date.now() - 14 * 24 * HOUR)) setTimeout(this.load.bind(this), 30000);
        },

        load: function () {
            if (this.busy) return;

            this.busy = true;

            var self  = this;
            var net   = new Lampa.Reguest();
            var queue = [];
            var votes = {};
            var page  = 1;
            var fails = 0;

            function rule(country, rating) {
                return 'certification_country=' + country + '&certification=' + encodeURIComponent(rating);
            }

            ['tv', 'movie'].forEach(function (type) {
                // У страны бывает и 16, и 18 для одного тайтла: 18 важнее, поэтому идёт вторым
                [16, 18].forEach(function (level) {
                    ADULT_RULES[level].forEach(function (r) {
                        queue.push({type: type, country: r[0], level: level, query: r[1] ? rule(r[0], r[1]) : adultRule(type)});
                    });
                });

                queue.push({type: type, country: 'KIDS', level: 0, query: rule('US', type === 'tv' ? 'TV-PG|TV-G|TV-Y|TV-Y7' : 'PG|G')});
            });

            function levelOf(vote) {
                var strict = 0; // стран с 18, кроме США
                var all    = 0; // стран с 16 и выше

                keys(vote).forEach(function (country) {
                    if (country === 'US' || country === 'KIDS') return;
                    if (vote[country] === 18) strict++;
                    if (country !== 'HU') all++; // Венгрия ставит 16 почти всем, берём только её 18
                });

                if (vote.US && strict > 1) return 18;
                if ('KIDS' in vote) return 0;

                return all > 3 || (all === 3 && strict) ? 16 : 0;
            }

            (function next() {
                var step = queue[0];

                if (!step) {
                    self.busy = false;

                    var ids = {};

                    keys(votes).forEach(function (key) {
                        var level = levelOf(votes[key]);

                        if (level) ids[key] = level;
                    });

                    // TMDB мог ответить пустыми списками — тогда остаёмся при прежнем
                    if (keys(ids).length < 100) return;

                    self.ids = ids;

                    Lampa.Storage.set(ADULT, {v: 3, time: Date.now(), ids: ids});

                    return Store.listener.send('change', {card: null, key: '', where: 'adult'});
                }

                net.timeout(15000);
                net.silent(tmdbUrl('discover/' + step.type + '?with_genres=16&with_original_language=ja&include_adult=false&sort_by=vote_count.desc&' + step.query, 'page=' + page), function (json) {
                    (json.results || []).forEach(function (card) {
                        var key = step.type + ':' + card.id;

                        if (!votes[key]) votes[key] = {};

                        votes[key][step.country] = step.level;
                    });

                    fails = 0;

                    if (page < Math.min(json.total_pages || 1, 60)) page++;
                    else {
                        queue.shift();
                        page = 1;
                    }

                    setTimeout(next, 200);
                }, function () {
                    if (++fails < 4) return setTimeout(next, 5000);

                    // Неполный перечень не сохраняем: попробуем при следующем запуске
                    self.busy = false;
                });
            })();
        }
    };

    /* ------------------------------ Синхронизация ------------------------------ */

    /**
     * Своя база Firebase пользователя: {база}/hub/{код}. Сравниваем три версии каждой записи: здешнюю, облачную
     * и общую с прошлого раза (Store.data.sync.base). Поэтому видно, кто именно изменил или удалил запись,
     * и удалённое на одном устройстве не возвращается с другого. Отправляем только отличия
     */
    var Sync = {
        PARTS: ['history', 'mute'].concat(MARKS),
        busy: false,
        dirty: true,
        rev: null,
        run: 0,
        timer: 0,
        status: 'sync_off',
        time: 0,

        value: function (name) {
            // Lampa.Storage.get превратил бы код из цифр в число
            return ((Lampa.Storage.value ? Lampa.Storage.value(name, '') : Lampa.Storage.get(name, '')) + '').trim();
        },

        // Адрес узла с данными или '' — тогда status объясняет, чего не хватает
        address: function () {
            var url  = (this.value(SYNC_URL) || SYNC_BASE).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
            var code = this.value(SYNC_CODE).replace(/[^\w-]/g, '');

            if (!url || !code) this.status = 'sync_off';
            else if (!/\.(firebaseio\.com|firebasedatabase\.app)$/.test(url)) this.status = 'sync_bad';
            else if (code.length < 8) this.status = 'sync_short';
            else return 'https://' + url + '/hub/' + code;

            return '';
        },

        text: function () {
            var date = new Date(this.time);

            return t(this.status) + (this.status === 'sync_ok' ? ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) : '');
        },

        show: function (status) {
            this.status = status;

            $('.ahub-sync').text(this.text());
        },

        // text/plain и POST вместо PATCH: без предварительного запроса CORS, с которым не справляются старые ТВ
        request: function (url, body, done, fail) {
            var xhr   = new XMLHttpRequest();
            var ended = false;

            function end(call, value) {
                if (ended) return;
                ended = true;
                call(value);
            }

            xhr.open(body ? 'POST' : 'GET', url, true);
            xhr.timeout = 20000;

            if (body) xhr.setRequestHeader('Content-Type', 'text/plain;charset=UTF-8');

            xhr.onload = function () {
                var json;

                if (xhr.status !== 200) return end(fail, xhr.status);

                try { json = JSON.parse(xhr.responseText); }
                catch (e) { return end(fail, 0); }

                end(done, json);
            };
            xhr.onerror = xhr.ontimeout = function () { end(fail, 0); };

            xhr.send(body ? JSON.stringify(body) : null);
        },

        // Firebase отдаёт поля объекта в другом порядке, поэтому сравниваем по содержанию
        sign: function (value) {
            return !value ? '' : typeof value === 'object' ? [value.t, value.s || 0, value.e || 0].join() : value + '';
        },

        merge: function (local, base, remote) {
            var self = this;
            var out  = {};

            function when(value) { return value.t || value; }

            this.PARTS.forEach(function (part) {
                var l = local[part] || {}, b = base[part] || {}, r = remote[part] || {};
                var all = {};

                out[part] = {};

                keys(l).concat(keys(r)).forEach(function (key) { all[key] = 1; });

                keys(all).forEach(function (key) {
                    var was = self.sign(b[key]);
                    var value;

                    if (self.sign(l[key]) === was) value = r[key];
                    else if (self.sign(r[key]) === was) value = l[key];
                    else if (!l[key] || !r[key]) value = l[key] || r[key];
                    else value = when(l[key]) >= when(r[key]) ? l[key] : r[key];

                    if (value) out[part][key] = value;
                });
            });

            // Отметки, которые не уживаются вместе: на разных устройствах могли поставить обе, остаётся поздняя
            [['like', 'dislike'], ['later', 'dislike'], ['later', 'watched']].forEach(function (pair) {
                keys(out[pair[0]]).forEach(function (key) {
                    var a = out[pair[0]][key], b = out[pair[1]][key];

                    if (!b) return;
                    if (a < b) delete out[pair[0]][key];
                    else if (pair[1] === 'dislike') delete out.dislike[key];
                });
            });

            return out;
        },

        // Что записать в облако, чтобы оно совпало с объединённым. null — удалить
        diff: function (merged, remote, cards) {
            var self  = this;
            var patch = {};
            var used  = {};
            var have  = remote.cards || {};

            this.PARTS.forEach(function (part) {
                var m = merged[part], r = remote[part] || {};

                keys(m).forEach(function (key) {
                    if (part !== 'mute') used[key] = 1;
                    if (self.sign(m[key]) !== self.sign(r[key])) patch[part + '/' + key] = m[key];
                });

                keys(r).forEach(function (key) {
                    if (!m[key]) patch[part + '/' + key] = null;
                });
            });

            keys(used).forEach(function (key) {
                if (!have[key] && cards[key]) patch['cards/' + key] = cards[key];
            });

            keys(have).forEach(function (key) {
                if (!used[key]) patch['cards/' + key] = null;
            });

            return patch;
        },

        apply: function (merged, remote) {
            var self    = this;
            var data    = Store.data;
            var changed = false;

            this.PARTS.forEach(function (part) {
                keys(merged[part]).concat(keys(data[part])).forEach(function (key) {
                    var value = merged[part][key];

                    if (self.sign(value) === self.sign(data[part][key])) return;

                    changed = true;

                    // Новую серию посмотрели на другом устройстве
                    if (part === 'history' && value && News.covers(key, value.s, value.e)) delete data.track[key].n;
                });

                data[part] = merged[part];
            });

            keys(remote.cards || {}).forEach(function (key) {
                if (!data.cards[key]) data.cards[key] = remote.cards[key];
            });

            return changed;
        },

        // Держится в самих данных: пропадут они — пропадёт и точка отсчёта, и пустота не сойдёт за удаление
        remember: function (url, merged) {
            Store.data.sync = {url: url, base: merged};
            Store.save();
        },

        start: function () {
            var self = this;
            var url  = this.address();

            clearTimeout(this.timer);

            if (this.busy) return;
            if (!url) return this.show(this.status);

            var run = this.run;

            this.busy = true;
            this.show('sync_wait');

            function alive() { return run === self.run; }

            function finish(status) {
                if (!alive()) return;

                self.busy = false;

                if (status === 'sync_ok') self.time = Date.now();

                self.show(status);
                self.plan(self.dirty && status === 'sync_ok' ? 3000 : 120000);
            }

            function fail(code) {
                if (!alive()) return;

                self.dirty = true;
                finish(code === 401 || code === 403 ? 'sync_denied' : 'sync_fail');
            }

            // Сначала только номер версии: весь список незачем качать, если ничего не менялось
            this.request(url + '/rev.json', null, function (rev) {
                if (!alive()) return;
                if (rev && rev === self.rev && !self.dirty) return finish('sync_ok');

                self.request(url + '.json', null, function (remote) {
                    if (!alive()) return;

                    remote = remote || {};

                    var old    = Store.data.sync;
                    // Базу очистили или она новая — сравнивать не с чем, просто объединяем
                    var base   = old && old.url === url && remote.rev ? old.base : {};
                    var merged = self.merge(Store.data, base, remote);
                    var patch  = self.diff(merged, remote, Store.data.cards);
                    var copy   = Lampa.Arrays.clone(merged);

                    if (self.apply(merged, remote)) {
                        self.quiet = true;
                        Store.changed(null, 'sync');
                        self.quiet = false;

                        News.draw();
                        News.plan(5000);
                    }

                    self.dirty = false;

                    if (!keys(patch).length && remote.rev) {
                        self.rev = rev;
                        self.remember(url, copy);

                        return finish('sync_ok');
                    }

                    patch.rev = {'.sv': 'timestamp'};

                    self.request(url + '.json?x-http-method-override=PATCH', patch, function () {
                        if (!alive()) return;

                        // Свою версию не запоминаем: рядом могло записать и другое устройство
                        self.rev = null;
                        self.remember(url, copy);
                        finish('sync_ok');
                    }, fail);
                }, fail);
            }, fail);
        },

        plan: function (delay) {
            clearTimeout(this.timer);
            this.timer = setTimeout(this.start.bind(this), delay);
        },

        // Поменяли код или адрес: ответы на прежние запросы больше не нужны
        restart: function () {
            this.run++;
            this.busy  = false;
            this.dirty = true;
            this.rev   = null;
            this.start();
        },

        init: function () {
            var self = this;

            Store.listener.follow('change', function (e) {
                if (self.quiet || e.where === 'adult' || (e.where === 'news' && !e.card)) return;

                self.dirty = true;

                if (!self.busy && self.address()) self.plan(3000);
            });

            document.addEventListener('visibilitychange', function () {
                if (!document.hidden && !self.busy && self.address()) self.plan(1000);
            });

            this.start();
        }
    };

    /* ------------------------------ Новые серии ------------------------------ */

    /**
     * Следит за сериалами из «Просмотрено» и «Истории».
     * track[key] = {c: когда проверяли, s, e, d: последняя известная серия и её дата, end: сериал завершён, n: новинка}
     * n = {s, e, d, kind: episode|season|return, from: первая новая серия, t: когда нашли}
     */
    var News = {
        busy: false,
        timer: 0,

        enabled: function () {
            return Lampa.Storage.field(NEWS) !== false;
        },

        // Когда пользователь в последний раз видел это аниме; 0 — не отслеживается
        since: function (card) {
            var key  = keyOf(card);
            var data = Store.data;

            if (typeOf(card) !== 'tv' || data.mute[key] || data.dislike[key] || Native.has('thrown', card)) return 0;

            return Math.max(data.watched[key] || 0, data.history[key] ? data.history[key].t : 0) ||
                (Native.has('history', card) || Native.has('viewed', card) ? Date.now() : 0);
        },

        // Всё, что смотрели, включая закладки самой Lampa; недавнее первым
        targets: function () {
            var self = this;
            var seen = {};

            return Store.list('watched').concat(Store.list('history'), Native.list('viewed')).filter(function (card) {
                var key = keyOf(card);

                if (seen[key] || !self.since(card)) return false;

                return seen[key] = true;
            }).sort(function (a, b) { return self.since(b) - self.since(a); }).slice(0, NEWS_LIMIT);
        },

        has: function (card) {
            var item = Store.data.track[keyOf(card)];

            return Boolean(this.enabled() && item && item.n && item.n.t > Date.now() - NEWS_DAYS * 24 * HOUR && this.since(card));
        },

        list: function () {
            var self = this;
            var data = Store.data;

            return keys(data.track).filter(function (key) { return data.cards[key] && self.has(data.cards[key]); })
                .sort(function (a, b) { return data.track[b].n.t - data.track[a].n.t; })
                .map(function (key) { return Lampa.Arrays.clone(data.cards[key]); });
        },

        label: function (card) {
            var n = Store.data.track[keyOf(card)].n;

            return 'S' + n.s + ' E' + (n.from < n.e ? n.from + '–' + n.e : n.e);
        },

        text: function (card) {
            var n = Store.data.track[keyOf(card)].n;

            if (n.kind === 'season') return t('news_season') + ' — ' + this.label(card);
            if (n.kind === 'return') return t('news_return') + ' — ' + this.label(card);

            return t(n.from < n.e ? 'news_many' : 'news_episode') + ' ' + this.label(card);
        },

        // Сравнение ответа TMDB с тем, что уже знаем. true — появилась новинка
        compare: function (card, json) {
            var key   = keyOf(card);
            var old   = Store.data.track[key];
            var last  = json.last_episode_to_air;
            var item  = {c: Date.now(), end: json.status === 'Ended' || json.status === 'Canceled' ? 1 : 0};
            var fresh = false;

            Store.data.track[key] = item;

            if (old && old.n) item.n = old.n;

            if (!last || !last.season_number || !last.air_date) {
                if (old && old.e) { item.s = old.s; item.e = old.e; item.d = old.d; }
                return false;
            }

            item.s = last.season_number;
            item.e = last.episode_number;
            item.d = last.air_date;

            var season = (json.seasons || []).filter(function (x) { return x.season_number === item.s; })[0] || {};
            var kind   = 'episode';
            var from   = item.e;

            if (old && old.e) {
                fresh = item.s > old.s || (item.s === old.s && item.e > old.e);

                if (item.s > old.s) {
                    kind = 'season';
                    from = 1;
                }
                else if (fresh) {
                    from = old.e + 1;

                    // TMDB часто ведёт всё аниме одним сезоном: новый сезон виден только по долгому перерыву
                    var gap = (new Date(item.d) - new Date(old.d)) / 864e5 - 7 * (item.e - old.e);

                    if (gap > 60) kind = 'return';
                }
            }
            else {
                // Первая проверка: новое — только то, что вышло после отметки или просмотра
                var since = this.since(card);
                var day   = new Date(since);

                day   = day.getFullYear() + '-' + pad(day.getMonth() + 1) + '-' + pad(day.getDate());
                fresh = item.d > day;

                if (fresh && item.s > 1 && season.air_date > day) {
                    kind = 'season';
                    from = 1;
                }
            }

            if (!fresh) return false;

            // Прошлую новинку ещё не посмотрели — продолжаем её, а не затираем
            if (item.n && item.n.s === item.s) {
                from = Math.min(from, item.n.from);
                if (kind === 'episode') kind = item.n.kind;
            }

            item.n = {s: item.s, e: item.e, d: item.d, kind: kind, from: from, t: Date.now()};

            if (!Store.data.cards[key]) Store.put(card);

            return true;
        },

        // Проверяет по одному тайтлу, чтобы не мешать телевизору и не упираться в лимиты TMDB
        check: function () {
            if (this.busy || !this.enabled()) return;

            var self  = this;
            var now   = Date.now();
            var net   = new Lampa.Reguest();
            var found = [];
            var fails = 0;
            var all   = this.targets();
            var track = Store.data.track;
            var alive = {};

            all.forEach(function (card) { alive[keyOf(card)] = true; });

            keys(track).forEach(function (key) {
                if (!alive[key] && !track[key].n) delete track[key];
            });

            var queue = all.filter(function (card) {
                var item = track[keyOf(card)];

                return !item || item.c < now - (item.end ? 7 * 24 : 6) * HOUR;
            });

            if (!queue.length) return;

            this.busy = true;

            function finish() {
                self.busy = false;

                Store.changed(null, 'news');
                self.draw();
                self.notify(found.filter(function (card) { return self.has(card); }));
            }

            (function next() {
                var card = queue.shift();

                if (!card || fails > 2 || !self.enabled()) return finish();

                // За время проверки отметку могли снять
                if (!self.since(card)) return next();

                net.timeout(15000);
                net.silent(tmdbUrl('tv/' + card.id), function (json) {
                    fails = 0;

                    if (self.since(card) && self.compare(card, json)) found.push(card);

                    setTimeout(next, 250);
                }, function () {
                    fails++;
                    setTimeout(next, 1000);
                });
            })();
        },

        // Отложенная проверка: после отметки нужно запомнить текущую серию как точку отсчёта
        plan: function (delay) {
            clearTimeout(this.timer);
            this.timer = setTimeout(this.check.bind(this), delay);
        },

        notify: function (cards) {
            // Во время просмотра не мешаем: новинки остаются в колокольчике и в «Новых сериях»
            if (!cards.length || (Lampa.Player.opened && Lampa.Player.opened())) return;

            var self = this;

            cards.slice(0, 3).forEach(function (card) {
                Lampa.Bell.push({from: escapeHtml(card.title || card.name), text: escapeHtml(self.text(card)), time: 7000});
            });

            if (cards.length > 3) Lampa.Bell.push({from: t('title'), text: t('news_more') + ': ' + (cards.length - 3), time: 7000});
        },

        seen: function (card) {
            var item = Store.data.track[keyOf(card)];

            if (!item || !item.n) return;

            delete item.n;

            Store.changed(card, 'news');
            this.draw();
        },

        seenAll: function () {
            var track = Store.data.track;

            keys(track).forEach(function (key) { delete track[key].n; });

            Store.changed(null, 'news');
            this.draw();
        },

        // Запуск старой серии новинку не снимает
        played: function (card, season, episode) {
            if (this.covers(keyOf(card), season, episode)) this.seen(card);
        },

        covers: function (key, season, episode) {
            var item = Store.data.track[key];

            if (!item || !item.n) return false;

            season  = parseInt(season) || 1;
            episode = parseInt(episode) || 0;

            return !episode || season > item.n.s || (season === item.n.s && episode >= item.n.e);
        },

        mute: function (card) {
            var key = keyOf(card);

            if (Store.data.mute[key]) delete Store.data.mute[key];
            else Store.data.mute[key] = 1;

            // После включения отсчёт начинается заново, без накопившихся серий
            delete Store.data.track[key];

            Store.changed(card, 'news');
            this.draw();
            this.plan(3000);
        },

        draw: function () {
            if (Lampa.Notice.icon) Lampa.Notice.drawCount();
        },

        // Своя вкладка в колокольчике Lampa
        addNotice: function () {
            var self = this;
            var tab  = new Lampa.NoticeClass();

            tab.name = t('title');

            tab.items = function () {
                return self.list().map(function (card) {
                    var n = Store.data.track[keyOf(card)].n;

                    return {
                        time: n.t,
                        title: escapeHtml(card.title || card.name),
                        text: escapeHtml(self.text(card)),
                        poster: card.poster_path,
                        card: card,
                        method: 'tv',
                        labels: [self.label(card), n.d.split('-').reverse().join('.')]
                    };
                });
            };

            tab.count = function () {
                var time = Store.data.news_time || 0;

                return tab.items().filter(function (item) { return item.time > time; }).length;
            };

            tab.viewed = function () {
                Store.data.news_time = Date.now();
                Store.save();
                self.draw();
            };

            var empty = tab.empty;

            tab.empty = function () {
                return empty.call(tab, t('news'), t('news_hint'));
            };

            Lampa.Notice.addClass('anime_hub', tab);
        },

        init: function () {
            var self = this;

            this.addNotice();
            this.draw();

            Store.listener.follow('change', function (e) {
                if (e.where === 'watched' || e.where === 'history') {
                    self.draw();
                    self.plan(5000);
                }
            });

            this.plan(10000);
            setInterval(this.check.bind(this), HOUR / 2);
        }
    };

    /* ------------------------------ Карточки и отметки ------------------------------ */

    function openCard(card) {
        Lampa.Activity.push({
            url: '',
            component: 'full',
            id: card.id,
            method: typeOf(card),
            card: card,
            source: 'tmdb'
        });
    }

    function openGrid(params) {
        params.url       = '';
        params.component = GRID;
        params.page      = 1;
        params.source    = 'tmdb';

        Lampa.Activity.push(params);
    }

    function openCatalog(filter, title) {
        openGrid({mode: 'catalog', title: title || t('title') + ' — ' + t('catalog'), ahub_filter: newFilter(filter)});
    }

    function openList(where) {
        openGrid({mode: where, title: t('title') + ' — ' + t(where)});
    }

    function openSearch(value) {
        Lampa.Input.edit({title: t('search_title'), value: value || '', free: true, nosave: true}, function (text) {
            text = (text || '').trim();

            Lampa.Controller.toggle('content');

            if (text) openGrid({mode: 'search', title: t('search') + ' — ' + text, query: text});
        });
    }

    function mark(where, card) {
        var on = Store.toggle(where, card);

        Lampa.Noty.show((on ? t('add_to') : t('removed_from')) + ': ' + t(where));
    }

    function markItems(card) {
        var items = MARKS.map(function (where) {
            return {
                title: t(where),
                picked: Store.has(where, card),
                onSelect: function () { mark(where, card); }
            };
        });

        if (Store.inList('history', card)) {
            items.push({title: t('history_del'), onSelect: function () { Store.removeHistory(card); }});
        }

        if (News.has(card)) {
            items.push({title: t('news_seen'), onSelect: function () { News.seen(card); }});
        }

        if (News.enabled() && (News.since(card) || Store.data.mute[keyOf(card)])) {
            items.push({title: t('news_mute'), picked: Boolean(Store.data.mute[keyOf(card)]), onSelect: function () { News.mute(card); }});
        }

        return items;
    }

    function badges(card, node, options) {
        var view = node.find('.card__view');
        var html = '';

        view.find('.ahub-badges,.ahub-age').remove();

        var age = Adult.level(card);

        if (age) view.append('<div class="ahub-age ahub-age--' + age + '">' + age + '+</div>');

        MARKS.forEach(function (where) {
            if (Store.has(where, card)) html += '<div class="ahub-badge ahub-badge--' + where + '">' + ICONS[where] + '</div>';
        });

        if (html) view.append('<div class="ahub-badges">' + html + '</div>');

        // Среди новых серий просмотренное не приглушаем: там оно и должно быть
        node.toggleClass('ahub-dim', Store.excluded(card) && !(options && options.news));
    }

    function historyLabel(card, node) {
        var info = Store.data.history[keyOf(card)];

        if (!info) return;

        var date = new Date(info.t);
        var text = pad(date.getDate()) + '.' + pad(date.getMonth() + 1);

        if (info.e) text = 'S' + (info.s || 1) + ' E' + info.e + ' · ' + text;

        node.find('.card__view').append($('<div class="ahub-seen"></div>').text(text));
    }

    function newsLabel(card, node) {
        if (News.has(card)) node.find('.card__view').append($('<div class="ahub-seen ahub-seen--new"></div>').text(News.label(card)));
    }

    // Свои действия в меню карточки вместо закладок Lampa: два «Нравится» рядом только путают
    function prepareCard(card) {
        if (!card.params) card.params = {};

        card.params.module = Lampa.Maker.module('Card').remove(Lampa.Maker.module('Card').MASK.base, 'Favorite');
    }

    function decorate(item, card, options) {
        item.use({
            onCreate: function () {
                // Именно в menu_list: пустое меню (нет других плагинов) Lampa не открывает вовсе
                this.menu_list.unshift({title: t('title'), menu: function () { return markItems(card); }});

                badges(card, this.render(), options);
                if (options.news) newsLabel(card, this.render());
                if (options.history) historyLabel(card, this.render());
            },
            onFocus: function () {
                Lampa.Background.change(Lampa.Utils.cardImgBackground(card));
            },
            onEnter: function () {
                openCard(card);
            }
        });
    }

    /* ------------------------------ Главный экран ------------------------------ */

    function tile(data) {
        data.params = {
            createInstance: function (element) {
                var item = Lampa.Maker.make('Register', element, function (module) {
                    return module.only('Line', 'Callback');
                });

                item.use({
                    onCreate: function () {
                        var node = this.render();

                        node.addClass('ahub-tile');

                        if (data.icon) node.prepend('<div class="ahub-tile__icon">' + data.icon + '</div>');
                        if (data.count === undefined) node.find('.register__counter').remove();
                    },
                    onEnter: data.onEnter
                });

                return item;
            }
        };

        return data;
    }

    function tilesRow(title, tiles) {
        return {title: title, results: tiles.map(tile), tiles: true, params: {items: {view: 12}}};
    }

    function Hub(object) {
        var comp  = Lampa.Maker.make('Main', object);
        var api   = new Api();
        var lines = [];
        var queue = [];

        function visible(card) { return !(hideMarked() && Store.excluded(card)); }

        function listRow(title, where, keep, options) {
            return function (done) {
                var list = Store.list(where).filter(keep);

                if (!list.length) return done(null);

                done({
                    title: title, results: list.slice(0, 20), total_pages: list.length > 20 ? 2 : 1, keep: keep, options: options || {},
                    more: function () { openList(where); }
                });
            };
        }

        function discoverRow(title, filter) {
            filter = newFilter(filter);

            return function (done) {
                api.filled(api.discover(filter), 1, visible, 10, function (json) {
                    done(!json.results.length ? null : {
                        title: title, results: json.results, total_pages: 2, keep: visible, options: {},
                        more: function () { openCatalog(filter, title); }
                    });
                }, function () { done(null, true); });
            };
        }

        function ageTile(age) {
            return {title: age + '+', onEnter: function () { openCatalog({age: age}, t('age_title') + ' ' + age + '+'); }};
        }

        function menuRow(done) {
            var tiles = [
                {title: t('catalog'), icon: ICONS.catalog, onEnter: function () { openCatalog(); }},
                {title: t('search'), icon: ICONS.search, onEnter: function () { openSearch(); }},
                {title: t('recs_short'), icon: ICONS.recs, onEnter: openRecs}
            ];

            if (Adult.allowed()) tiles.splice(1, 0, ageTile('18'), ageTile('16'));

            LISTS.forEach(function (where) {
                tiles.push({title: t(where), icon: ICONS[where], where: where, count: Store.list(where).length, onEnter: function () { openList(where); }});
            });

            done(tilesRow('', tiles));
        }

        function recsRow(done) {
            api.recommend(function (list) {
                var cold = !LISTS.some(function (w) { return w !== 'dislike' && Store.list(w).length; });

                done(!list.length ? null : {
                    title: cold ? t('recs_cold') : t('recs'),
                    results: list.slice(0, 20), total_pages: 2, options: {},
                    keep: function (card) { return !Store.known(card); },
                    more: openRecs
                });
            }, function () { done(null, true); });
        }

        function genresRow(done) {
            var adult = Adult.allowed() ? [ageTile('18'), ageTile('16')] : [];

            done(tilesRow(t('genres'), adult.concat(GENRES.map(function (genre) {
                return {title: t('g_' + genre.id), onEnter: function () {
                    openCatalog({genres: [genre.id], type: genre.tv ? 'tv' : 'movie'});
                }};
            }))));
        }

        function yearsRow(done) {
            var now   = new Date().getFullYear();
            var tiles = [];

            for (var y = now; y > now - 10; y--) tiles.push(y + '');

            YEAR_RANGES.forEach(function (r) { tiles.push(r.join('-')); });

            done(tilesRow(t('years'), tiles.map(function (year) {
                return {title: year, onEnter: function () { openCatalog({year: year}); }};
            })));
        }

        function openRecs() {
            openGrid({mode: 'recs', title: t('recs')});
        }

        // Берёт из очереди по count строк; пустые пропускает
        function take(count, done) {
            var part   = queue.splice(0, count);
            var rows   = [];
            var wait   = part.length;
            var errors = 0;

            if (!wait) return done([], 0);

            part.forEach(function (loader, index) {
                loader(function (row, error) {
                    rows[index] = row;
                    if (error) errors++;
                    if (--wait) return;

                    rows = rows.filter(Boolean);

                    if (!rows.length && queue.length && !errors) take(count, done);
                    else done(rows, errors);
                });
            });
        }

        function removeFromLine(line, key) {
            var index = -1;

            line.items.forEach(function (item, i) {
                if (item.data && item.data.id && keyOf(item.data) === key) index = i;
            });

            if (index < 0) return;

            var focused = line.items[index].render(true) === line.last;

            line.items[index].destroy();
            line.items.splice(index, 1);
            line.data.results.splice(index, 1);
            line.active = Math.max(0, Math.min(line.active, line.items.length - 1));

            if (focused) line.last = line.items[line.active] ? line.items[line.active].render(true) : false;

            line.emit('scroll');

            if (line.items.length) {
                if (Lampa.Controller.own(line)) line.toggle();
            }
            else dropLine(line);
        }

        function dropLine(line) {
            var own   = Lampa.Controller.own(line);
            var index = comp.items.indexOf(line);

            if (index < 0) return;

            comp.items.splice(index, 1);
            lines.splice(lines.indexOf(line), 1);

            if (comp.active >= index) comp.active = Math.max(0, comp.active - 1);

            line.destroy();

            if (own && comp.items[comp.active]) comp.items[comp.active].toggle();
        }

        function onChange(e) {
            lines.slice().forEach(function (line) {
                if (line.data.tiles) {
                    line.items.forEach(function (item) {
                        if (item.data.where) item.render().find('.register__counter').text(Store.list(item.data.where).length);
                    });

                    return;
                }

                // Очистка целого списка или обновление перечня 16+ и 18+
                if (!e.card) {
                    line.items.forEach(function (item) {
                        if (item.data && item.data.id) badges(item.data, item.render(), line.data.options);
                    });

                    line.data.results.slice().forEach(function (card) {
                        if (!line.data.keep(card)) removeFromLine(line, keyOf(card));
                    });

                    return;
                }

                line.items.forEach(function (item) {
                    if (item.data && item.data.id && keyOf(item.data) === e.key) badges(item.data, item.render(), line.data.options);
                });

                var index = line.data.results.map(keyOf).indexOf(e.key);

                if (index < 0 || line.data.keep(line.data.results[index])) return;

                // Карточка ещё не отрисована — достаточно убрать из данных
                if (index >= line.items.length) line.data.results.splice(index, 1);
                else removeFromLine(line, e.key);
            });
        }

        comp.use({
            onCreate: function () {
                var self = this;
                var now  = new Date();
                var year = now.getFullYear() + '';

                // В начале года новинок этого года ещё почти нет
                if (now.getMonth() < 3) year = (now.getFullYear() - 1) + '-' + year;

                queue = [
                    menuRow,
                    listRow(t('news'), 'news', function (c) { return News.has(c); }, {news: true}),
                    listRow(t('history_row'), 'history', function (c) { return Store.inList('history', c) && !Store.excluded(c); }, {history: true}),
                    recsRow,
                    listRow(t('later'), 'later', function (c) { return Store.has('later', c); }),
                    genresRow,
                    discoverRow(t('top_tv'), {}),
                    yearsRow,
                    discoverRow(t('top_movie'), {type: 'movie'}),
                    discoverRow(t('popular'), {sort: 'popular'}),
                    discoverRow(t('airing'), {sort: 'popular', status: 'airing'}),
                    discoverRow(t('fresh'), {sort: 'popular', year: year})
                ];

                GENRES.forEach(function (genre) {
                    if (genre.row) queue.push(discoverRow(t('g_' + genre.id), {genres: [genre.id], sort: 'votes'}));
                });

                Store.listener.follow('change', onChange);

                take(7, function (rows, errors) {
                    self.build(rows);
                    if (errors) Lampa.Noty.show(t('net_error') + '. ' + t('net_hint'), {time: 6000});
                });
            },
            onNext: function (resolve, reject) {
                var self = this;

                take(2, function (rows) {
                    if (rows.length) resolve.call(self, rows);
                    else reject.call(self);
                });
            },
            onInstance: function (line, row) {
                lines.push(line);

                if (row.tiles) return;

                row.results.forEach(prepareCard);

                line.use({
                    onMore: row.more,
                    onInstance: function (item, card) { decorate(item, card, row.options); }
                });
            },
            onDestroy: function () {
                Store.listener.remove('change', onChange);
                api.destroy();
            }
        });

        return comp;
    }

    /* ------------------------------ Каталог, поиск и списки ------------------------------ */

    function Grid(object) {
        var api    = new Api();
        var scroll = new Lampa.Scroll({mask: true, over: true, step: 250, end_ratio: 2});
        var html   = $('<div class="ahub-grid"></div>');
        var bar    = $('<div class="ahub-bar"></div>');
        var body   = $('<div class="ahub-grid__body mapping--grid cols--6"></div>');
        var self   = this;
        var mode   = object.mode || 'catalog';
        var local  = LISTS.indexOf(mode) >= 0;
        var filter = newFilter(object.ahub_filter);
        var items  = [];
        var seen   = {};
        var page   = 0;
        var total  = 1;
        var token  = 0;     // отсекает ответы на запросы со старыми фильтрами
        var busy   = false;
        var ready  = false;
        var dead   = false;
        var last;

        function keep(card) {
            if (local) return Store.inList(mode, card);
            if (mode === 'recs') return !Store.known(card);
            if (mode === 'search') return true; // искали явно — показываем и отмеченное

            // TMDB не умеет отбирать по нескольким странам сразу, лишнее отсеиваем сами
            if (filter.age && Adult.level(card) !== parseInt(filter.age)) return false;

            return !(hideMarked() && Store.excluded(card));
        }

        function active() {
            return Lampa.Controller.own(self);
        }

        /* --- панель кнопок --- */

        function button(label, value, call) {
            var node = $('<div class="ahub-bar__button selector"><span></span></div>');

            node.find('span').text(label);

            if (value) node.append($('<b></b>').text(value));

            node.on('hover:focus hover:touch hover:enter', function () { last = node[0]; });
            node.on('hover:focus', function () { scroll.update(node); });
            node.on('hover:enter', call);

            bar.append(node);

            return node;
        }

        function drawBar() {
            var index = last ? bar.find('.selector').index(last) : -1; // index(false) вернул бы 0

            bar.empty();

            if (local) {
                LISTS.forEach(function (where) {
                    var node = button(t(where), Store.list(where).length + '', function () {
                        if (where === mode) return;

                        Lampa.Activity.replace({mode: where, title: t('title') + ' — ' + t(where)});
                    });

                    node.toggleClass('ahub-bar__button--active', where === mode);

                    if (where === mode && !last) last = node[0];
                });

                if (items.length) button(t('clear'), '', askClear);
            }
            else if (mode === 'search') button(t('search'), object.query, function () { openSearch(object.query); });
            else if (mode === 'catalog') drawFilters();

            if (index >= 0) last = bar.find('.selector').eq(index)[0] || bar.find('.ahub-bar__button--active')[0] || bar.find('.selector')[0];
        }

        function drawFilters() {
            var genres = filter.genres.map(function (id) { return t('g_' + id); });

            button(t('f_type'), t('type_' + filter.type), function () {
                choose(t('f_type'), [['tv', t('type_tv')], ['movie', t('type_movie')]], 'type');
            });

            button(t('f_genres'), genres.length > 2 ? genres.slice(0, 2).join(', ') + ' +' + (genres.length - 2) : genres.join(', ') || t('all'), chooseGenres);

            button(t('f_year'), filter.year || t('any'), function () {
                var years = [['', t('any')]];

                YEAR_RANGES.forEach(function (r) { years.push([r.join('-'), r.join('–')]); });

                for (var y = new Date().getFullYear(); y >= 1970; y--) years.push([y + '', y + '']);

                choose(t('f_year'), years, 'year');
            });

            button(t('f_sort'), t('sort_' + filter.sort), function () {
                choose(t('f_sort'), ['top', 'popular', 'new', 'votes'].map(function (s) { return [s, t('sort_' + s)]; }), 'sort');
            });

            button(t('f_rating'), filter.rating ? filter.rating + '+' : t('any'), function () {
                choose(t('f_rating'), [[0, t('any')]].concat([9, 8, 7, 6, 5].map(function (r) { return [r, r + '+']; })), 'rating');
            });

            if (filter.type === 'tv') {
                button(t('f_status'), filter.status ? t('st_' + filter.status) : t('any'), function () {
                    choose(t('f_status'), [['', t('any')], ['airing', t('st_airing')], ['ended', t('st_ended')]], 'status');
                });
            }

            if (Adult.allowed()) {
                button(t('f_age'), filter.age ? filter.age + '+' : t('any'), function () {
                    choose(t('f_age'), [['', t('any')], ['16', '16+'], ['18', '18+']], 'age');
                });
            }

            button(t('search'), '', function () { openSearch(); });

            button(t('f_reset'), '', function () {
                filter = newFilter();
                reload();
            });
        }

        function choose(title, values, field) {
            Lampa.Select.show({
                title: title,
                items: values.map(function (v) { return {title: v[1], value: v[0], selected: filter[field] === v[0]}; }),
                onSelect: function (item) {
                    Lampa.Controller.toggle('content');

                    if (filter[field] === item.value) return;

                    filter[field] = item.value;

                    if (field === 'type') {
                        filter.status = '';
                        filter.genres = filter.genres.filter(function (id) { return genreById(id)[filter.type]; });
                    }

                    reload();
                },
                onBack: function () { Lampa.Controller.toggle('content'); }
            });
        }

        function chooseGenres() {
            var before = filter.genres.join();
            var picked = filter.genres.slice();

            function apply() {
                Lampa.Controller.toggle('content');

                if (picked.join() === before) return;

                filter.genres = picked;
                reload();
            }

            var list = GENRES.filter(function (g) { return g[filter.type]; }).map(function (genre) {
                return {
                    title: t('g_' + genre.id),
                    checkbox: true,
                    checked: picked.indexOf(genre.id) >= 0,
                    onCheck: function (item) {
                        picked = picked.filter(function (id) { return id !== genre.id; });
                        if (item.checked) picked.push(genre.id);
                    }
                };
            });

            Lampa.Select.show({
                title: t('f_genres'),
                items: [
                    {title: t('f_apply'), onSelect: apply},
                    {title: t('f_reset'), onSelect: function () { picked = []; apply(); }}
                ].concat(list),
                onBack: apply
            });
        }

        function askClear() {
            Lampa.Select.show({
                title: t('clear_ask'),
                items: [{title: t('no')}, {title: t('yes'), yes: true}],
                onSelect: function (item) {
                    Lampa.Controller.toggle('content');
                    if (item.yes) Store.clear(mode);
                },
                onBack: function () { Lampa.Controller.toggle('content'); }
            });
        }

        /* --- карточки --- */

        function append(list) {
            var fragment = document.createDocumentFragment();

            list.forEach(function (card) {
                var key = keyOf(card);

                if (seen[key]) return;

                seen[key] = true;

                prepareCard(card);

                var item = Lampa.Maker.make('Card', card);

                decorate(item, card, {history: mode === 'history', news: mode === 'news'});

                item.create();

                var node = item.render(true);

                $(node).on('hover:focus hover:touch hover:enter', function () { last = node; });
                $(node).on('hover:focus', function () { scroll.update($(node)); });

                items.push(item);
                fragment.appendChild(node);
            });

            body[0].appendChild(fragment);

            Lampa.Layer.visible(scroll.render(true));
        }

        function remove(index) {
            var focused = items[index].render(true) === last;

            items[index].destroy();
            items.splice(index, 1);

            if (focused) {
                var near = items[Math.min(index, items.length - 1)];

                last = near ? near.render(true) : false;
            }
        }

        function notice(title, hint) {
            body.find('.ahub-empty').remove();

            if (title) body.append($('<div class="ahub-empty"><div></div><span></span></div>').find('div').text(title).end().find('span').text(hint).end());
        }

        function clearItems() {
            Lampa.Arrays.destroy(items);

            items = [];
            seen  = {};
            page  = 0;
            total = 1;

            body.empty();
        }

        function reload() {
            token++;
            busy = false;

            clearItems();
            drawBar();
            scroll.reset();

            // Возврат из карточки или перезапуск экрана должны видеть текущий фильтр
            object.ahub_filter = filter;

            self.activity.loader(true);
            load();
        }

        function load() {
            if (busy || page >= total) return;

            busy = true;

            var mine  = token;
            var first = page === 0;

            function done(json) {
                if (dead || mine !== token) return;

                busy  = false;
                page  = json.page;
                total = json.total_pages;

                append(json.results);

                if (!items.length && page >= total) {
                    if (local) notice(t('empty'), t(mode === 'news' ? 'news_hint' : 'empty_hint'));
                    else notice(t('not_found'), t('not_hint'));
                }

                finish(first);
            }

            function fail() {
                if (dead || mine !== token) return;

                busy = false;

                if (first) notice(t('net_error'), t('net_hint'));

                finish(first);
            }

            if (local) done({results: Store.list(mode), page: 1, total_pages: 1});
            else if (mode === 'recs') loadRecs(done, fail);
            else api.filled(mode === 'search' ? api.search(object.query) : api.discover(filter), page + 1, fresh, 18, done, fail, filter.age ? 40 : 5);
        }

        function fresh(card) {
            return keep(card) && !seen[keyOf(card)];
        }

        // Первая страница — подборка по вкусу, дальше бесконечно добираем популярным
        function loadRecs(done, fail) {
            if (page === 0) return api.recommend(function (list) { done({results: list, page: 1, total_pages: 2}); }, fail);

            api.filled(api.discover(newFilter({sort: 'popular'})), page, fresh, 18, function (json) {
                done({results: json.results, page: json.page + 1, total_pages: json.total_pages + 1});
            }, fail);
        }

        function finish(first) {
            if (first) {
                if (local) drawBar(); // появляется кнопка «Очистить»

                if (!ready) {
                    ready = true;
                    // В каталоге сначала удобнее фильтры, в остальных экранах — карточки
                    if (mode !== 'catalog' && items.length) last = items[0].render(true);
                }

                self.activity.loader(false);

                // Ответ мог прийти, когда открыт уже другой экран, меню или выбор фильтра
                if (!self.started) self.activity.toggle();
            }

            if (active()) focus();
        }

        function focus() {
            Lampa.Controller.collectionSet(scroll.render(true));

            if (Lampa.Platform.screen('tv')) Lampa.Controller.collectionFocus(last && document.body.contains(last) ? last : false, scroll.render(true));
        }

        function onChange(e) {
            for (var i = items.length - 1; i >= 0; i--) {
                var card = items[i].data;

                if (e.card && keyOf(card) !== e.key) continue;

                if (keep(card)) badges(card, items[i].render(), {news: mode === 'news'});
                else remove(i);
            }

            // В открытом списке появились карточки: из фона или с другого устройства
            var list  = local ? Store.list(mode) : [];
            var shown = items.map(function (item) { return keyOf(item.data); });

            if (list.some(function (c) { return shown.indexOf(keyOf(c)) < 0; })) {
                var was  = last;
                var key  = items.filter(function (item) { return item.render(true) === was; }).map(function (item) { return keyOf(item.data); })[0];

                clearItems();
                append(list);

                var same = items.filter(function (item) { return keyOf(item.data) === key; })[0];

                last = was && document.body.contains(was) ? was : (same || items[0]).render(true);
            }

            if (local) {
                drawBar();
                notice(items.length ? '' : t('empty'), t(mode === 'news' ? 'news_hint' : 'empty_hint'));
            }

            Lampa.Layer.visible(scroll.render(true));

            if (active()) focus();

            if (!local && items.length < 12) load();
        }

        /* --- методы компонента --- */

        this.create = function () {
            this.activity.loader(true);

            scroll.minus();
            scroll.append(bar);
            scroll.append(body);

            html.append(scroll.render());

            scroll.onEnd        = load;
            scroll.onScroll     = function () { Lampa.Layer.visible(scroll.render(true)); };
            scroll.onAnimateEnd = scroll.onScroll;
            scroll.onWheel      = function (step) {
                if (!active()) self.start();
                Navigator.move(step > 0 ? 'down' : 'up');
            };

            Store.listener.follow('change', onChange);

            drawBar();
            load();

            return this.render();
        };

        this.start = function () {
            this.started = true;

            Lampa.Controller.add('content', {
                link: this,
                invisible: true,
                toggle: function () {
                    scroll.restorePosition();
                    focus();
                },
                left: function () {
                    if (Navigator.canmove('left')) Navigator.move('left');
                    else Lampa.Controller.toggle('menu');
                },
                right: function () {
                    if (Navigator.canmove('right')) Navigator.move('right');
                },
                up: function () {
                    if (Navigator.canmove('up')) Navigator.move('up');
                    else Lampa.Controller.toggle('head');
                },
                down: function () {
                    if (Navigator.canmove('down')) Navigator.move('down');
                },
                back: function () {
                    Lampa.Activity.backward();
                }
            });

            Lampa.Controller.toggle('content');
        };

        this.pause = function () {};
        this.stop  = function () {};

        this.render = function (js) {
            return js ? html[0] : html;
        };

        this.destroy = function () {
            dead = true;

            Store.listener.remove('change', onChange);

            api.destroy();
            clearItems();
            scroll.destroy();
            html.remove();
        };
    }

    /* ------------------------------ Встраивание в Lampa ------------------------------ */

    // Кнопка «Моя отметка» на странице аниме
    function fullButton(e) {
        if (e.type !== 'complite' || !e.data || !isAnime(e.data.movie)) return;

        var card = e.data.movie;
        var root = e.body || e.object.activity.render();
        var box  = root.find('.full-start-new__buttons, .full-start__buttons').eq(0);

        if (!box.length || box.find('.ahub-full').length) return;

        var node = $('<div class="full-start__button selector ahub-full"><span></span></div>');

        function draw() {
            var on = MARKS.filter(function (m) { return Store.has(m, card); });

            node.find('svg').remove();
            node.prepend(ICONS[on[0] || 'hub']);
            node.find('span').text(on.length ? on.map(t).join(', ') : t('my_mark'));
        }

        node.on('hover:focus', function () {
            // Чтобы после выбора фокус вернулся на эту же кнопку
            if (e.link && e.link.items && e.link.items[0]) e.link.items[0].last = node[0];
        });

        node.on('hover:enter', function () {
            var back = Lampa.Controller.enabled().name;

            Lampa.Select.show({
                title: t('my_mark'),
                items: markItems(card),
                onBeforeClose: function () {
                    Lampa.Controller.toggle(back);
                    return true;
                },
                onSelect: function () {},
                onBack: function () { Lampa.Controller.toggle(back); }
            });
        });

        draw();

        var book = box.find('.button--book');

        if (book.length) book.after(node);
        else box.append(node);

        function onChange(event) {
            if (!document.body.contains(node[0]) && !node.closest('.activity').length) return Store.listener.remove('change', onChange);
            if (!event.card || event.key === keyOf(card)) draw();
        }

        Store.listener.follow('change', onChange);
    }

    // История: запуск любого видео, у которого известна карточка аниме
    function onPlay(data) {
        if (!data || data.iptv) return;

        var activity = Lampa.Activity.active() || {};
        var card     = data.card || activity.movie || activity.card;

        if (!isAnime(card)) return;

        Store.addHistory(card, data.season, data.episode);
        News.played(card, data.season, data.episode);
    }

    function addSettings() {
        Lampa.SettingsApi.addComponent({component: HUB, name: t('title'), icon: ICONS.hub});

        Lampa.SettingsApi.addParam({
            component: HUB,
            param: {name: 'anime_hub_version', type: 'static'},
            field: {name: t('version') + ' ' + VERSION, description: ' '},
            onRender: function (item) {
                // Профиль могли сменить, поэтому состояние читаем при каждом открытии настроек
                item.find('.settings-param__descr').text(t(Adult.allowed() ? 'adult_on' : 'adult_off'));
            }
        });

        Lampa.SettingsApi.addParam({
            component: HUB,
            param: {name: HIDE, type: 'trigger', 'default': true},
            field: {name: t('set_hide'), description: t('set_hide_d')}
        });

        Lampa.SettingsApi.addParam({
            component: HUB,
            param: {name: NEWS, type: 'trigger', 'default': true},
            field: {name: t('set_news'), description: t('set_news_d')},
            onChange: function () {
                News.draw();
                News.plan(3000);
            }
        });

        [[SYNC_CODE, 'sync_code', function () { return t('sync_code_d'); }], [SYNC_URL, 'sync_url', function () { return SYNC_BASE || 'https://…firebaseio.com'; }]].forEach(function (p) {
            Lampa.SettingsApi.addParam({
                component: HUB,
                param: {name: p[0], type: 'input', values: '', 'default': '', placeholder: ''},
                field: {name: t(p[1]), description: p[2]()},
                onRender: function (item) { item.attr('data-string', 'true'); },
                onChange: function () { Sync.restart(); }
            });
        });

        Lampa.SettingsApi.addParam({
            component: HUB,
            param: {name: 'anime_hub_sync_now', type: 'button'},
            field: {name: t('sync_now'), description: ' '},
            onRender: function (item) { item.find('.settings-param__descr').addClass('ahub-sync').text(Sync.text()); },
            onChange: function () { Sync.restart(); }
        });

        Lampa.SettingsApi.addParam({
            component: HUB,
            param: {name: 'anime_hub_reset', type: 'button'},
            field: {name: t('set_reset'), description: t('set_reset_d')},
            onChange: function () {
                var back = Lampa.Controller.enabled().name;

                Lampa.Select.show({
                    title: t('set_reset') + '?',
                    items: [{title: t('no')}, {title: t('yes'), yes: true}],
                    onSelect: function (item) {
                        Lampa.Controller.toggle(back);

                        if (!item.yes) return;

                        Store.reset();
                        Lampa.Noty.show(t('done'));
                    },
                    onBack: function () { Lampa.Controller.toggle(back); }
                });
            }
        });
    }

    function addMenu() {
        var node = $('<li class="menu__item selector" data-action="anime_hub"><div class="menu__ico">' + ICONS.hub + '</div><div class="menu__text"></div></li>');

        node.find('.menu__text').text(t('title'));

        node.on('hover:enter', function () {
            Lampa.Activity.push({url: '', title: t('title'), component: HUB, page: 1, source: 'tmdb'});
        });

        $('.menu .menu__list').eq(0).append(node);
    }

    function addStyles() {
        $('body').append('<style id="ahub-style">' +
            '.ahub-tile{min-width:0;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;margin-right:1em}' +
            '.ahub-tile .register__name{max-width:none;font-size:1.3em}' +
            '.ahub-tile .register__counter{font-size:1.3em;margin-left:.6em;opacity:.6}' +
            '.ahub-tile__icon{width:1.7em;height:1.7em;margin-right:.7em;-webkit-flex-shrink:0;flex-shrink:0}' +
            '.ahub-tile__icon svg,.ahub-badge svg{width:100%;height:100%;display:block}' +
            '.ahub-bar{padding:1em 1.5em .5em}' +
            '.ahub-bar__button{display:inline-block;vertical-align:top;background:rgba(255,255,255,.1);border-radius:.8em;padding:.6em 1em;margin:0 .7em .7em 0;font-size:1.2em;line-height:1.3}' +
            '.ahub-bar__button b{font-weight:600;margin-left:.5em}' +
            '.ahub-bar__button span{opacity:.7}' +
            '.ahub-bar__button span:only-child{opacity:1}' +
            '.ahub-bar__button--active{background:rgba(255,255,255,.28)}' +
            '.ahub-bar__button.focus{background:#fff;color:#000}' +
            '.ahub-grid__body{padding:0 .5em}' +
            '.ahub-grid__body .ahub-empty{width:100%;float:none;text-align:center;padding:4em 1em;font-size:1.3em}' +
            '.ahub-empty div{font-size:1.4em;margin-bottom:.5em}' +
            '.ahub-empty span{opacity:.6}' +
            '.ahub-badges{position:absolute;left:.5em;top:.5em;z-index:2}' +
            '.card--tv .ahub-badges{top:2.8em}' +
            '.ahub-badge{width:1.9em;height:1.9em;padding:.35em;border-radius:50%;margin-bottom:.3em;background:rgba(0,0,0,.75);color:#fff;-webkit-box-sizing:border-box;box-sizing:border-box}' +
            '.ahub-badge--like{background:#d6336c}' +
            '.ahub-badge--dislike{background:#5c5f66}' +
            '.ahub-badge--watched{background:#2b8a3e}' +
            '.ahub-badge--later{background:#1864ab}' +
            '.ahub-age{position:absolute;right:.5em;top:.5em;z-index:2;padding:.25em .5em;border-radius:.4em;background:#c92a2a;color:#fff;font-size:.95em;font-weight:600;line-height:1.2}' +
            '.ahub-age--16{background:#e8590c}' +
            '.ahub-dim .card__img{opacity:.35}' +
            '.ahub-seen{position:absolute;left:0;right:0;bottom:0;padding:.5em;font-size:.95em;text-align:left;background:rgba(0,0,0,.75);border-radius:0 0 1em 1em}' +
            '.ahub-seen--new{background:#d6336c;font-weight:600}' +
            '</style>');
    }

    function addLang() {
        var words = {};

        function add(name, list) {
            words['ahub_' + name] = {ru: list[0], uk: list[1], en: list[2]};
        }

        keys(WORDS).forEach(function (name) { add(name, WORDS[name]); });

        GENRES.forEach(function (genre) { add('g_' + genre.id, genre.name); });

        Lampa.Lang.add(words);
    }

    function init() {
        addLang();

        if (!Lampa.Maker || !Lampa.Maker.module || Lampa.Manifest.app_digital < 300) return Lampa.Noty.show(t('old_app'), {time: 7000});

        Store.init();

        addStyles();
        addSettings();
        addMenu();
        News.init();
        Adult.init();
        Sync.init();

        Lampa.Component.add(HUB, Hub);
        Lampa.Component.add(GRID, Grid);

        Lampa.Listener.follow('full', fullButton);
        Lampa.Listener.follow('state:changed', function (e) {
            if (e.target === 'favorite') Native.reset();
        });

        Lampa.Player.listener.follow('start', onPlay);
        Lampa.Player.listener.follow('external', onPlay);
    }

    if (window.appready) init();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') init();
    });
})();
