(function () {
  'use strict';

  const STORAGE_KEY = 'novgorod-lang';
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE', 'SVG']);
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  const DICT = {
    "Н": "N",
    "ГИС Атлас Великого Новгорода": "GIS Atlas of Veliky Novgorod",
    "ГИС Атлас": "GIS Atlas",
    "ГИС-атлас": "GIS Atlas",
    "Великого Новгорода": "of Veliky Novgorod",
    "Карта": "Map",
    "Карты": "Maps",
    "Редактировать карту": "Edit map",
    "О проекте": "About the project",
    "О проекте — ГИС-атлас Великого Новгорода": "About — GIS Atlas of Veliky Novgorod",
    "Карта — ГИС Атлас Великого Новгорода": "Map — GIS Atlas of Veliky Novgorod",
    "История · География · Развитие": "History · Geography · Development",
    "Интерактивная карта города с историческими и современными данными. Исследуйте границы уездов, находите города и смотрите, как менялась территория края.": "An interactive map of the city with historical and modern data. Explore district borders, find towns and villages, and see how the territory of the region changed.",
    "Перейти к карте": "Go to map",
    "Узнать больше": "Learn more",
    "стартовый год": "starting year",
    "уезда в архиве": "districts in the archive",
    "линий границы": "border lines",
    "Архив, который можно исследовать": "An archive to explore",
    "Три направления объединены в одном атласе: источники, территория и люди.": "Three themes are combined in one atlas: sources, territory and people.",
    "Исторические контуры": "Historical outlines",
    "Границы построены по исходным файлам MapInfo: без приблизительных линий и случайных контуров.": "Borders are built from the original MapInfo files: no approximate lines or random outlines.",
    "Открыть карту →": "Open map →",
    "Поиск места": "Search for a place",
    "Введите город или деревню — атлас поставит маркер и подсветит уезд либо район.": "Enter a town or village — the atlas will place a marker and highlight the district or county.",
    "Открыть поиск →": "Open search →",
    "Хронология границ": "Chronology of borders",
    "Шкала лет помогает сравнивать административные изменения и видеть, как менялась территория.": "The timeline helps compare administrative changes and see how the territory changed.",
    "О проекте →": "About the project →",
    "Подложка: © OpenStreetMap · © EvaMaps": "Base map: © OpenStreetMap · © EvaMaps",
    "Подложка: © OpenStreetMap · © EvaMaps. Границы и пункты: © OpenStreetMap contributors (ODbL).": "Base map: © OpenStreetMap · © EvaMaps. Borders and places: © OpenStreetMap contributors (ODbL).",
    "© ГИС Атлас Великого Новгорода": "© GIS Atlas of Veliky Novgorod",
    "© ГИС-атлас Великого Новгорода": "© GIS Atlas of Veliky Novgorod",
    "Год": "Year",
    "Место, город, деревня или уезд": "Place, town, village or district",
    "Показать на карте": "Show on map",
    "Сводка по справочнику": "Reference summary",
    "Сводка": "Summary",
    "Введите название уезда — он подсветится целиком. Или введите деревню: маркер появится в любом случае, а подсветка уезда — если точка попала в загруженный контур.": "Enter a district name to highlight it entirely. Or enter a village: a marker will appear in any case, and the district will be highlighted if the point falls within the loaded outline.",
    "Вернуться к Новгородской области": "Back to Novgorod Oblast",
    "Обозначения на карте": "Map legend",
    "Граница из загруженных файлов": "Border from loaded files",
    "Искомый пункт": "Searched place",
    "Контуры из загруженных файлов": "Outlines from loaded files",
    "Рисуется только то, что загружено в выбранной карте. Выбранный контур подсвечивается ярче.": "Only what is loaded in the selected map is drawn. The selected outline is highlighted brighter.",
    "Выберите место на карте или в поиске": "Select a place on the map or via search",
    "Обозначения": "Legend",
    "Прототип проекта": "Project prototype",
    "Возможности ГИС-атласа": "GIS Atlas features",
    "Источники": "Sources",
    "Исторический ГИС-атлас": "Historical GIS Atlas",
    "Новгородской губернии и области": "of Novgorod Governorate and Oblast",
    "XVIII-XXI веков": "18th–21st centuries",
    "Исторический ГИС-атлас позволяет собрать в одном месте старые карты с административно-территориальным делением Новгородской губернии и области, проследить изменения границ и получить сведения об относящихся населённых пунктах. Сайт позволяет посмотреть карту за нужный год, найти искомый уезд или деревню и установить к какой области или району они относились в разные периоды исторического времени относительно современного административно-территориального деления Новгорода XVIII-XXI веков.": "The Historical GIS Atlas brings together old maps of the administrative-territorial division of Novgorod Governorate and Oblast, traces border changes and provides information about the settlements concerned. The site lets you view the map for a chosen year, find a district or village and see which oblast or district it belonged to in different historical periods, compared with the modern administrative-territorial division of Novgorod in the 18th–21st centuries.",
    "Сайт Государственного архива Новгородской области": "Website of the State Archive of Novgorod Oblast",
    "Что уже работает": "What already works",
    "В основу проекта положены 7 исторических карт Новгородской области и губернии, отображающих изменения в административно-территориальных границах за период XVIII-XXI веков.": "The project is based on 7 historical maps of Novgorod Oblast and Governorate showing changes in administrative-territorial borders from the 18th to the 21st century.",
    "Карта 1789–1919": "Map 1789–1919",
    "Десять уездов Новгородского наместничества и линии границ показываются одними контурами для всего периода.": "Ten districts of the Novgorod Viceroyalty and border lines are shown with the same outlines for the entire period.",
    "Поиск по местам": "Search by place",
    "Система находит область, район, уезд, сельсовет или населённый пункт. Маркер ставится для любого найденного места, а исторический контур подсвечивается, если точка попала в загруженную карту.": "The system finds an oblast, district, county, selsoviet or settlement. A marker is placed for any found place, and the historical outline is highlighted if the point falls within the loaded map.",
    "Перейти в поисковую систему →": "Go to search →",
    "Редактирование карт": "Map editing",
    "Редактор открывается сразу, без пароля: можно редактировать границы, создавать слои и сохранять несколько карт прямо на сайте.": "The editor opens immediately, without a password: you can edit borders, create layers and save several maps directly on the site.",
    "Открыть редактор →": "Open editor →",
    "Откуда берутся данные": "Where the data comes from",
    "В качестве основных источников были использованы «Справочник административно-территориального деления Новгородской губернии и области» (2009 г.) и отсканированные исторические карты Новгородской губернии и области за период XVIII–XXI веков.": "The main sources were the “Reference Book on the Administrative-Territorial Division of Novgorod Governorate and Oblast” (2009) and scanned historical maps of Novgorod Governorate and Oblast from the 18th–21st centuries.",
    "Архивные файлы": "Archive files",
    "Геометрия уездов собрана из файлов MapInfo: точки переводятся в широту и долготу и сохраняются в формате сайта. Оригинальные координаты остаются в архиве.": "District geometry is assembled from MapInfo files: points are converted to latitude and longitude and saved in the site format. The original coordinates remain in the archive.",
    "Геометрия уездов собрана из файлов ГИС Аксиомы: точки переводятся в широту и долготу и сохраняются в формате сайта. Оригинальные координаты остаются в архиве.": "District geometry is assembled from GIS Axioma files: points are converted to latitude and longitude and saved in the site format. The original coordinates remain in the archive.",
    "Современная подложка": "Modern base map",
    "Карта EvaMaps служит фоном. Поверх неё отрисовываются границы исторических областей Новгорода XVIII-XX веков.": "The EvaMaps map serves as the background. Historical borders of Novgorod from the 18th–20th centuries are drawn on top.",
    "Хранилище карт": "Map storage",
    "В редакторе есть раздел «Карты»: в нем можно сохранить текущую карту, открыть любую копию для правки, сделать её активной или удалить.": "The editor has a “Maps” section where you can save the current map, open any copy for editing, make it active or delete it.",
    "Редактор карт": "Map editor",
    "Редактор доступен без входа. Ссылка «Редактировать карту» находится в шапке на всех страницах сайта.": "The editor is available without signing in. The “Edit map” link is in the header on every page of the site.",
    "Из истории изменений административно-территориальных границ Новгородской губернии и области в XVIII-XXI веках": "From the history of changes in the administrative-territorial borders of Novgorod Governorate and Oblast in the 18th–21st centuries",
    "Сканы исторических карт Новгородской губернии и области в хронологическом порядке.": "Scans of historical maps of Novgorod Governorate and Oblast in chronological order.",
    "Новгородское наместничество (1785 г.)": "Novgorod Viceroyalty (1785)",
    "Новгородское наместничество (1789 г.)": "Novgorod Viceroyalty (1789)",
    "Новгородская губерния (1850-1918 гг.)": "Novgorod Governorate (1850–1918)",
    "Новгородская губерния (1919 г.)": "Novgorod Governorate (1919)",
    "Новгородский и Боровичский округ Ленинградской области (1927 г.)": "Novgorod and Borovichi Okrugs of Leningrad Oblast (1927)",
    "Ленинградская область как часть Новгородской области (1935 г.)": "Leningrad Oblast as part of Novgorod Oblast (1935)",
    "Новгородская область (1945 г.)": "Novgorod Oblast (1945)",
    "Место для текстового описания": "Space for a text description",
    "Сканы пока не добавлены.": "Scans have not been added yet.",
    "Далее": "Next",
    "Что планируется": "What is planned",
    "Все исторические карты за период XVIII-XXI веков полностью отрисованы и подключены к поисковой системе.": "All historical maps from the 18th–21st centuries are fully drawn and connected to the search system.",
    "Вернуться к карте": "Back to map",
    "На главную": "Home",
    "Основная навигация": "Main navigation",
    "Ссылки подвала": "Footer links",
    "Скрыть поиск": "Hide search",
    "Скрыть сводку": "Hide summary",
    "Карта Новгородской области": "Map of Novgorod Oblast",
    "Свернуть обозначения": "Collapse legend",
    "Год и место на карте": "Year and place on the map",
    "Свернуть ползунок": "Collapse timeline",
    "Год показа границ": "Year shown on the map",
    "Показать поиск": "Show search",
    "Показать ползунок": "Show timeline",
    "Открыть сводку": "Open summary",
    "Закрыть сводку": "Close summary",
    "Например, Валдай, Мясной Бор или Белозерский уезд": "For example, Valday, Myasnoy Bor or Belozersky district",
    "Разделы страницы": "Page sections",
    "Населённый пункт утрачен": "The settlement has been lost",
    "Деревня утрачена": "The village has been lost",
    "Город утрачен": "The town has been lost",
    "Снят с учёта": "Decommissioned",
    "Снята с учёта": "Decommissioned",
    "Снята с регистрации": "Removed from registration",
    "Сельсовет": "Selsoviet",
    "Район": "District",
    "Страница": "Page",
    "стр.": "p.",
    "Справочник": "Reference book",
    "Закрыть": "Close",

    "Админ карт — ГИС Атлас Великого Новгорода": "Map admin — GIS Atlas of Veliky Novgorod",
    "Папка с файлами": "Folder with files",
    "Создать новую карту": "Create a new map",
    "Сохранить на сайте": "Save on the site",
    "Очистить карту": "Clear map",
    "Проверить": "Check",
    "Слои": "Layers",
    "+ Добавить слой": "+ Add layer",
    "Свойства слоя": "Layer properties",
    "Название": "Name",
    "Роль": "Role",
    "Граница (чёрная)": "Border (black)",
    "Уезд (заливка)": "District (fill)",
    "Правки пользователя": "User edits",
    "Не показывать": "Do not show",
    "Подпись на карте": "Label on map",
    "Цвет линии": "Line color",
    "Заливка": "Fill",
    "Удалить слой": "Delete layer",
    "Инструменты редактирования": "Editing tools",
    "Редактировать мышью": "Edit with mouse",
    "Добавлять точки кликом": "Add points by click",
    "Удалить вершину (Delete)": "Delete vertex (Delete)",
    "Привязка к точкам": "Snap to points",
    "Создать линию по точкам": "Create line from points",
    "Удалить линию по точкам": "Delete line by points",
    "Переместить все": "Move all",
    "Точки фигуры": "Shape points",
    "Все точки слоя": "All layer points",
    "Перетаскивание точек доступно после включения режима.": "Dragging points is available after enabling the mode.",
    "Удалить фигуру": "Delete shape",
    "Заменить точки фигуры": "Replace shape points",
    "Добавить точки в конец": "Add points to the end",
    "Проверка слоёв": "Layer check",
    "Нажмите «Проверить».": "Click “Check”.",
    "Несохранённые изменения": "Unsaved changes",
    "Вы переходите на другую страницу. Сохранить данные перед уходом?": "You are leaving the page. Save your data before leaving?",
    "Сохранить и перейти": "Save and continue",
    "Выйти без сохранения": "Leave without saving",
    "Отмена": "Cancel",
    "Карты сайта": "Site maps",
    "Название карты": "Map name",
    "Год от": "Year from",
    "Год до": "Year to",
    "Сохранить текущую как новую": "Save current as new",
    "Сохранить текущую карту": "Save current map",
    "Скачать карты для сайта": "Download maps for the site",
    "Изменить ширину панели слоёв": "Resize the layers panel",
    "Предпросмотр карты": "Map preview",
    "Изменить высоту карты": "Resize the map height",
    "Фигура": "Shape",
    "Каждая строка: долгота широта. Пустая строка — новая фигура": "Each line: longitude latitude. An empty line starts a new shape",
    "Закрыть уведомление": "Close notification",
    "Например, Карта 1785–1788": "For example, Map 1785–1788",

    "О проекте — ГИС-Атлас Великого Новгорода": "About — GIS Atlas of Veliky Novgorod",
    "ГИС-Атлас": "GIS Atlas",
    "Контакты": "Contacts",
    "Открыть карту": "Open map",
    "Возможности ГИС-Атласа": "GIS Atlas features",
    "Исторический ГИС-Атлас": "Historical GIS Atlas",
    "Исторический ГИС-Атлас позволяет собрать в одном месте старые карты с административно-территориальным делением Новгородской губернии и области, проследить изменения границ и получить сведения об относящихся населённых пунктах. Сайт позволяет посмотреть карту за нужный год, найти искомый уезд или деревню и установить к какой области или району они относились в разные периоды исторического времени относительно современного административно-территориального деления Новгорода XVIII-XXI веков.": "The Historical GIS Atlas brings together old maps of the administrative-territorial division of Novgorod Governorate and Oblast, traces border changes and provides information about the settlements concerned. The site lets you view the map for a chosen year, find a district or village and see which oblast or district it belonged to in different historical periods, compared with the modern administrative-territorial division of Novgorod in the 18th–21st centuries.",
    "О границах на картах": "Borders on the maps",
    "Общие границы административно-территориального деления Новгородской губернии и области и внутренние границы уездов отрисованы едиными контурами, наименования всех административно-территориальных единиц внесены.": "The common borders of the administrative-territorial division of Novgorod Governorate and Oblast and the internal borders of districts are drawn with unified outlines, and the names of all administrative-territorial units are included.",
    "Функционал поисковой системы": "Search system functionality",
    "Система позволяет найти необходимые область, район, уезд и сельсовет в исторический период Новгородской губернии/области строго в пределах загруженных исторических карт. Территориальные единицы вне старых границ не подсвечиваются.": "The system allows you to find the required oblast, district, county and selsoviet in the historical period of Novgorod Governorate/Oblast strictly within the loaded historical maps. Territorial units outside the old borders are not highlighted.",
    "Возможности редактора карт": "Map editor features",
    "Сотрудник архива может изменять границы территориальных единиц в исторических картах, создавать новые слои и сохранять несколько карт непосредственно на данном сайте.": "An archive employee can change the borders of territorial units on historical maps, create new layers and save several maps directly on this site.",
    "ГИС Аксиома": "GIS Axioma",
    "Карта EvaMaps служит фоном. Поверх неё отрисовываются границы исторических областей Новгорода XVIII-XXI веков.": "The EvaMaps map serves as the background. Historical borders of Novgorod from the 18th–21st centuries are drawn on top.",
    "Вход в редактор выполняется через демо-пароль, и после появления ссылки «Редактировать карту» остаётся в шапке на всех страницах до выхода.": "The editor is accessed with a demo password; after the “Edit map” link appears, it remains in the header on all pages until you sign out.",
    "Справочник по административно-территориальному делению Новгородской губернии и области 1727 - 1995 гг.": "Reference book on the administrative-territorial division of Novgorod Governorate and Oblast, 1727–1995.",
    "Из истории изменений административно-территориальных границ Новгородской губернии и области": "From the history of changes in the administrative-territorial borders of Novgorod Governorate and Oblast",
    "в XVIII-XXI веках": "in the 18th–21st centuries",
    "Исторические карты Новгорода в хронологическом порядке за искомый период.": "Historical maps of Novgorod in chronological order for the selected period.",
    "Административно-территориальное разделение Новгорода на наместничества было учреждено в 1776 г. по результатам проведения губернской реформы Российской императрицей Екатериной II. После отделения в 1781 г. Олонецкой области и Новоладожского уезда в наместничестве осталось 10 уездов — Новгородский, Боровицкий, Белозерский, Валдайский, Кирилловский, Крестецкий, Старорусский, Тихвинский, Устюжно-Железопольский и Череповецкий. Впоследствии еще продолжали уточняться границы Новгорода с Тверской, Ярославской и Вологодской губерниями.": "The administrative-territorial division of Novgorod into viceroyalties was established in 1776 as a result of the provincial reform of Empress Catherine II. After the separation of Olonets Oblast and Novaya Ladoga Uyezd in 1781, 10 uyezds remained in the viceroyalty — Novgorod, Borovichi, Belozersk, Valday, Kirillov, Kresttsy, Staraya Russa, Tikhvin, Ustyuzhna-Zhelezopolskaya and Cherepovets. Later the borders of Novgorod with Tver, Yaroslavl and Vologda governorates continued to be clarified.",
    "К 1789 году административно-территориальное устройство Новгорода на наместничества оставалось тем же, что и после реформы 1781 года: в его состав входило 10 уездов, а уездные центры располагались в Новгороде, Боровичах, Белозерске, Валдае, Кириллове, Крестцах, Старой Руссе, Тихвине, Устюжне-Железопольской и Череповце. Таковое деление сохранялось неизменным до 1796 года, до замены наместничеств на губернии. По сравнению с границами Новгородского наместничества за 1785 год небольшие территориальные изменения произошли во внешних границах с соседними губерниями и внутренним размежеванием.": "By 1789 the administrative-territorial structure of Novgorod as a viceroyalty remained the same as after the 1781 reform: it included 10 uyezds, and the uyezd centres were located in Novgorod, Borovichi, Belozersk, Valday, Kirillov, Kresttsy, Staraya Russa, Tikhvin, Ustyuzhna-Zhelezopolskaya and Cherepovets. This division remained unchanged until 1796, when viceroyalties were replaced by governorates. Compared with the borders of the Novgorod Viceroyalty in 1785, minor territorial changes occurred in the external borders with neighbouring governorates and in internal demarcation.",
    "К середине XIX века Новгородская губерния делилась на 11 уездов: Новгородский, Боровицкий, Белозерский, Валдайский, Кирилловский, Крестецкий, Старорусский, Тихвинский, Устюженский, Череповецкий и Демянский. Это деление в основном сложилось к 1802 году, когда были восстановлены уезды, существовавшие в 1781–1796 годах, с добавлением к их числу Демянского уезда.": "By the middle of the 19th century, Novgorod Governorate was divided into 11 uyezds: Novgorod, Borovichi, Belozersk, Valday, Kirillov, Kresttsy, Staraya Russa, Tikhvin, Ustyuzhensky, Cherepovets and Demyansk. This division mainly took shape by 1802, when the uyezds that existed in 1781–1796 were restored, with the addition of Demyansk Uyezd.",
    "К 1919 году территория Новгородской губернии заметно уменьшилась: в мае–июне 1918 года Белозерский, Кирилловский, Тихвинский, Устюженский и Череповецкий уезды отошли в новую Череповецкую губернию, составив около 47% площади прежней губернии. В 1918 году из семи волостей Крестецкого уезда был образован Маловишерский уезд; 14 февраля 1919 года Заручевская волость была возвращена Крестецкому уезду. В 1918 году из 11 волостей Валдайского уезда пытались создать Бологовский уезд, но уже 20 марта 1919 года его вновь объединили с Валдайским. На 1919 год Новгородская губерния включала семь уездов — Новгородский, Боровицкий, Валдайский, Демянский, Крестецкий, Старорусский и Маловишерский.": "By 1919 the territory of Novgorod Governorate had noticeably decreased: in May–June 1918 the Belozersk, Kirillov, Tikhvin, Ustyuzhensky and Cherepovets uyezds passed to the new Cherepovets Governorate, constituting about 47% of the former governorate's area. In 1918 the Malovishersky Uyezd was formed from seven volosts of Kresttsy Uyezd; on 14 February 1919 Zaruchevskaya Volost was returned to Kresttsy Uyezd. In 1918 an attempt was made to create Bologovsky Uyezd from 11 volosts of Valday Uyezd, but on 20 March 1919 it was merged back into Valday. By 1919 Novgorod Governorate included seven uyezds — Novgorod, Borovichi, Valday, Demyansk, Kresttsy, Staraya Russa and Malovishersky.",
    "В 1927 году на территории СССР прошла административная реформа: бывшая Новгородская губерния стала частью новообразованной Ленинградской области, переименованной из Северо-Западной области. На территории бывшей Новгородской губернии были созданы два округа — Новгородский и Боровичский, в их состав вошли 32 района. В состав Новгородского округа, помимо новгородских земель, был включен ряд сельсоветов Волховского уезда Ленинградской губернии и Солецкая волость с восемью селениями Городовицкой волости Порховского уезда Псковской губернии.": "In 1927 an administrative reform took place in the USSR: the former Novgorod Governorate became part of the newly formed Leningrad Oblast, renamed from the North-Western Oblast. Two okrugs were created on the territory of the former Novgorod Governorate — Novgorod and Borovichi — comprising 32 districts. In addition to Novgorod lands, Novgorod Okrug included several selsoviets of Volkhov Uyezd of Leningrad Governorate and Soletskaya Volost with eight settlements of Gorodovitskaya Volost of Porkhov Uyezd of Pskov Governorate.",
    "После ликвидации округов в 1930 году территория будущей Новгородской области вошла в состав Ленинградской области. Некоторые города, как Боровичи и Новгород, получили статус городов областного подчинения, а бывшие окружные центры стали самостоятельными административно-хозяйственными центрами. 15 февраля 1935 года в Ленинградской области были образованы 10 новых районов, в том числе Волотовский, Уторгошский и Шимский, они были созданы за счёт разукрупнения Старорусского, Дновского, Солецкого и Новгородского районов. К 1935 году продолжали уточняться внутренние границы районов — в частности, в Валдайский район передавалось селение и посёлок Выползово из Бологовского района Калининской области.": "After the abolition of okrugs in 1930, the territory of the future Novgorod Oblast became part of Leningrad Oblast. Some cities, such as Borovichi and Novgorod, received the status of cities of oblast subordination, and former okrug centres became independent administrative-economic centres. On 15 February 1935, 10 new districts were formed in Leningrad Oblast, including Volotovsky, Utorgoshsky and Shimsky, created by splitting up Starorussky, Dnovsky, Soletsky and Novgorodsky districts. By 1935 internal district borders continued to be clarified — in particular, the settlement and village of Vypolzovo was transferred from Bologovsky District of Kalinin Oblast to Valdaysky District.",
    "Новгородская область была образована 5 июля 1944 г., в её состав из Ленинградской области были переданы Боровичи, Новгород, Старая Русса и ещё 27 районов. Некоторые районы, как, например, Холмский, изначально были причислены к Новгородской области, а потом отошли к другим областям. К 1945 году территория области включала 27 районов и три города областного подчинения, западные и южные границы продолжали уточняться после освобождения территории от немецко-фашистской оккупации.": "Novgorod Oblast was formed on 5 July 1944; Borovichi, Novgorod, Staraya Russa and 27 more districts were transferred to it from Leningrad Oblast. Some districts, such as Kholmsky, were initially assigned to Novgorod Oblast and later passed to other oblasts. By 1945 the oblast territory included 27 districts and three cities of oblast subordination; the western and southern borders continued to be clarified after the liberation of the territory from German-fascist occupation.",
    "Зимний университет-2026": "Winter University 2026",
    "ГИС-Атлас создан в рамках международного проекта «Зимний университет-2026» в Великом Новгороде на площадке Новгородского государственного университета имени Ярослава Мудрого (НовГУ) совместно с Государственным архивом Новгородской области (ГАНО).": "The GIS Atlas was created within the international project “Winter University 2026” in Veliky Novgorod at Yaroslav-the-Wise Novgorod State University (NovSU) together with the State Archive of Novgorod Oblast (GANO).",
    "Представитель заказчика проекта:": "Customer representative:",
    "— заместитель директора ГАНО.": "— Deputy Director of GANO.",
    "Наставники и команда проекта": "Mentors and project team",
    "Наставники": "Mentors",
    "Проектный наставник:": "Project mentor:",
    "— Новгородский государственный университет им. Ярослава Мудрого, к.и.н., доцент КВИМО;": "— Yaroslav-the-Wise Novgorod State University, PhD in History, Associate Professor of the Department of World History and International Relations;",
    "Инженерный наставник:": "Engineering mentor:",
    "— Заведующий лабораторией ГИС КГиТДЗ ПТИ НовГУ.": "— Head of the GIS Laboratory of the Department of Geoinformatics and Digital Technologies, NovSU.",
    "Команда проекта": "Project team",
    ", студентка IV курса, ИСиТ, БарГУ (Беларусь);": ", 4th-year student, Information Systems and Technologies, BarSU (Belarus);",
    ", студент IV курса, КМиСА, БГУ (Беларусь);": ", 4th-year student, Computer Modelling and Software for Automated Systems, BSU (Belarus);",
    ", студентка III курса, ПМИ, РАУ (Армения);": ", 3rd-year student, Applied Mathematics and Informatics, RAU (Armenia);",
    ", студент II курса, АТП, ВКТУ (Казахстан);": ", 2nd-year student, Automation and Transport Processes, EKSTU (Kazakhstan);",
    ", студент III курса, АТП, ВКТУ (Казахстан);": ", 3rd-year student, Automation and Transport Processes, EKSTU (Kazakhstan);",
    ", студент IV курса, ИТ, МУИТ (Кыргызстан);": ", 4th-year student, IT, MIU (Kyrgyzstan);",
    ", студент III курса, ДжПИ, РУИС (Узбекистан);": ", 3rd-year student, JPI, RUIS (Uzbekistan);",
    ", магистрантка I курса, История, НовГУ (Великий Новгород);": ", 1st-year master's student, History, NovSU (Veliky Novgorod);",
    ", магистрант II курса, История, НовГУ (Великий Новгород).": ", 2nd-year master's student, History, NovSU (Veliky Novgorod).",
    "Открытие «Зимнего университета» в НовГУ": "Opening of the Winter University at NovSU",
    "Зимний университет НовГУ": "NovSU Winter University",
    "Возможные перспективы проекта": "Possible prospects for the project",
    "Все исторические карты за период XVIII-XXI веков полностью отрисованы и подключены к поисковой системе. В систему подключена возможность поиска населённых пунктов по их старым наименованиям, указаны названия тех архивов, где ориентировочно хранятся документы об истории искомых территориальных единиц. В дальнейшем на основании архивных материалов планируется внести информацию о конкретных годах существования отдельных населённых пунктов, указать причины их переименований и исчезновений, а также дополнить историческими сведениями справки о каждом пункте.": "All historical maps from the 18th–21st centuries are fully drawn and connected to the search system. The system now supports searching settlements by their old names and lists the archives where documents about the history of the relevant territorial units are tentatively held. In the future, based on archival materials, information about the specific years of existence of individual settlements, the reasons for their renaming and disappearance, and historical notes for each settlement are planned to be added.",
    "Новгородский государственный университет имени Ярослава Мудрого": "Yaroslav-the-Wise Novgorod State University",
    "Государственный архив Новгородской области": "State Archive of Novgorod Oblast",
    "2026 год": "2026",

    "Сначала создайте или откройте нужную карту и укажите её года, затем загружайте папку с файлами — данные попадут именно в неё. Карты хранятся в самом сайте и не зависят от папки на диске. «Сохранить текущую как новую» создаёт отдельную копию; остальные кнопки сохранения обновляют открытую карту, не создавая карту с чужими годами.": "First create or open the required map and set its years, then load a folder with files — the data will go into that map. Maps are stored on the site itself and do not depend on a folder on disk. “Save current as new” creates a separate copy; the other save buttons update the open map without creating a map with someone else's years.",
    "Файл shared-maps.js положите в папку data/ и сделайте git push — карты появятся у всех на сайте.": "Place the shared-maps.js file in the data/ folder and run git push — the maps will appear for everyone on the site.",
    "Каждая строка: долгота широта. Пустая строка — новая фигура 38.64101 59.37909": "Each line: longitude latitude. An empty line starts a new shape 38.64101 59.37909",
    "Карта не выбрана — импорт создаст слои, но сохранение потребует выбрать карту.": "No map selected — import will create layers, but saving will require selecting a map.",
    "Map не выбрана — импорт создаст слои, но сохранение потребует выбрать карту.": "No map selected — import will create layers, but saving will require selecting a map.",
    "Слоёв пока нет. Загрузите файлы или создайте слой.": "No layers yet. Load files or create a layer.",
    "Включите режим, чтобы создавать точки кликом и перетаскивать их мышью.": "Enable the mode to create points by clicking and drag them with the mouse.",
    "Показаны все точки выбранного слоя. Клик по точке выбирает фигуру.": "All points of the selected layer are shown. Click a point to select its shape.",
    "Показаны точки только выбранной фигуры.": "Only the points of the selected shape are shown.",
    "Нет загруженных слоёв.": "No layers loaded.",
    "Проверка пройдена: критичных замечаний нет.": "Check passed: no critical issues.",
    "Нет сохранённых карт для публикации.": "No saved maps to publish.",
    "Файл shared-maps.js скачан. Замените им data/shared-maps.js и сделайте git push.": "The shared-maps.js file has been downloaded. Replace data/shared-maps.js with it and run git push.",
    "100 км": "100 km",
    "Приблизить": "Zoom in",
    "Отдалить": "Zoom out",
    "Граница": "Border",
    "Уезд / район": "District / county",
    "Правка": "Edit",
    "Скрыт": "Hidden",
    "Сохранённая карта": "Saved map",
    "Открыть для правки": "Open for editing",
    "Показать на сайте": "Show on site",
    "Удалить": "Delete",
    "Создать новую карту": "Create a new map",
    "Файлы не распознаны.": "Files not recognized.",
    "Некорректный JSON": "Invalid JSON",
    "Уезд": "District",
    "Слой": "Layer",
    "Фигура": "Shape",
    "Линия": "Line",
    "Точка": "Point",
    "Подпись": "Label"
  };

  const PLACE_NAMES = {
    "Белозерский уезд": "Belozersky Uyezd",
    "Боровичский уезд": "Borovichsky Uyezd",
    "Боровический уезд": "Borovichsky Uyezd",
    "Боровичиский уезд": "Borovichsky Uyezd",
    "Валдайский уезд": "Valdaysky Uyezd",
    "Кирилловский уезд": "Kirillovsky Uyezd",
    "Крестецкий уезд": "Krestetsky Uyezd",
    "Ладожский уезд": "Ladoga Uyezd",
    "Новгородский уезд": "Novgorodsky Uyezd",
    "Новогородский уезд": "Novgorodsky Uyezd",
    "Старорусский уезд": "Starorussky Uyezd",
    "Тихвинский уезд": "Tikhvinsky Uyezd",
    "Устюжеский уезд": "Ustyuzhensky Uyezd",
    "Устюженский уезд": "Ustyuzhensky Uyezd",
    "Череповецкий уезд": "Cherepovetsky Uyezd",
    "Череповесцкий уезд": "Cherepovetsky Uyezd",
    "Демянский уезд": "Demyansky Uyezd",

    "Чудовский район": "Chudovsky District",
    "Черновской район": "Chernovsky District",
    "Медведский район": "Medvedsky District",
    "Новгородский район": "Novgorodsky District",
    "Бронницкий район": "Bronnitsky District",
    "Крестецкий район": "Krestetsky District",
    "Торбинский район": "Torbinsky District",
    "Угловский район": "Uglovsky District",
    "Боровичский район": "Borovichsky District",
    "Маловишерский район": "Malovishersky District",
    "Опеченский район": "Opechensky District",
    "Мошенский район": "Moshensky District",
    "Ореховский район": "Orekhovsky District",
    "Солецкий район": "Soletsky District",
    "Подгощский район": "Podgoshchsky District",
    "Волотовский район": "Volotovsky District",
    "Старорусский район": "Starorussky District",
    "Польский район": "Polsky District",
    "Лычковский район": "Lychkovsky District",
    "Валдайский район": "Valdaysky District",
    "Бологовский район": "Bologovsky District",
    "Белебелковский район": "Belebelkovsky District",
    "Поддорский район": "Poddorsky District",
    "Залучский район": "Zaluchsky District",
    "Молвотицкий район": "Molvotitsky District",
    "Демянский район": "Demyansky District",
    "Полновский район": "Polnovsky District",
    "Рождественский район": "Rozhdestvensky District",
    "Бельский район": "Belsky District",
    "Кончанский район": "Konchansky District",
    "Минецкий район": "Minetsky District",
    "Любытинский район": "Lyubytinsky District",
    "Дрегельский район": "Dregelsky District",
    "Окуловский район": "Okulovsky District",
    "Пестовский район": "Pestovsky District",
    "Батецкий район": "Batetsky District",
    "Уторгошский район": "Utorgoshsky District",
    "Хвойнинский район": "Khvoyninsky District",
    "Шимский район": "Shimsky District",
    "Мстинский район": "Mstinsky District",
    "Полавский район": "Polavsky District",
    "Солецкий муниципальный округ": "Soletsky District",
    "Парфинский район": "Parfinsky District",
    "Холмский район": "Kholmsky District",
    "Мошенской район": "Moshenskoy District",
    "Марёвский район": "Maryovsky District",
    "Боровичи": "Borovichi",

    "Борис Кириллович Зорин": "Boris Kirillovich Zorin",
    "Николай Вячеславович Салоников": "Nikolay Vyacheslavovich Salonikov",
    "Дмитрий Владимирович Семенов": "Dmitry Vladimirovich Semenov",
    "Анастасия Витальевна Ритус": "Anastasia Vitalievna Ritus",
    "Роман Алексеевич Клименков": "Roman Alekseevich Klimenkov",
    "Светлана Сергеевна Захарян": "Svetlana Sergeevna Zakharyan",
    "Роман Викторович Фёдоров": "Roman Viktorovich Fedorov",
    "Ян Игоревич Пепелышев": "Yan Igorevich Pepelyshev",
    "Михаил Артёмович Шестаков": "Mikhail Artemovich Shestakov",
    "Актан Бактыбекович Аджалбеков": "Aktan Baktybekovich Adzhalbekov",
    "Ильхом Радикович Исмаилов": "Ilkhom Radikovich Ismailov",
    "Анна Игоревна Тараненко": "Anna Igorevna Taranenko",
    "Трофим Сергеевич Миненко": "Trofim Sergeevich Minenko"
  };

  Object.assign(DICT, PLACE_NAMES);

  const PHRASES = [
    ["Сводка по справочнику", "Reference summary"],
    ["Ищу в справочнике административно-территориального деления…", "Searching the administrative-territorial reference…"],
    ["Модуль поиска по справочнику не загрузился.", "The reference search module failed to load."],
    ["В справочнике точных упоминаний не найдено.", "No exact mentions were found in the reference book."],
    ["Не удалось загрузить справочник. Проверьте подключение и обновите страницу.", "Could not load the reference. Check your connection and refresh the page."],
    ["Показана карта", "Map shown"],
    ["Карта за этот год пока не загружена", "The map for this year is not loaded yet"],
    ["доступные диапазоны", "available ranges"],
    ["Вернуться к Новгородской области", "Back to Novgorod Oblast"],
    ["Выберите место на карте или в поиске", "Select a place on the map or via search"],
    ["Населённый пункт утрачен", "The settlement has been lost"],
    ["Деревня утрачена", "The village has been lost"],
    ["Город утрачен", "The town has been lost"],
    ["решением облисполкома", "by decision of the regional executive committee"],
    ["Решением облисполкома", "By decision of the regional executive committee"],
    ["Снята с регистрации", "Removed from registration"],
    ["Снята с учёта", "Decommissioned"],
    ["Снят с учёта", "Decommissioned"],
    ["снята с регистрации", "removed from registration"],
    ["снята с учёта", "decommissioned"],
    ["снят с учёта", "decommissioned"],
    ["облисполкома", "regional executive committee"],
    ["сельсовет", "selsoviet"],
    ["район", "district"],
    ["стр.", "p."],
    ["№", "No."],
    ["Сельсовет", "Selsoviet"],
    ["Страница", "Page"],
    ["Справочник", "Reference book"],
    ["Новгородское наместничество", "Novgorod Viceroyalty"],
    ["Новгородская губерния", "Novgorod Governorate"],
    ["Новгородская область", "Novgorod Oblast"],
    ["Современная область/район", "Modern oblast/district"],
    ["Современная область", "Modern oblast"],
    ["Современный регион", "Modern region"],
    ["Исторический уезд", "Historical district"],
    ["Вне Новгородской области", "Outside Novgorod Oblast"],
    ["Новгородская область", "Novgorod Oblast"],
    ["Онлайн-проверка недоступна", "Online check unavailable"],
    ["Не удалось получить регион", "Could not determine the region"],
    ["Сервис Nominatim не ответил", "Nominatim did not respond"],
    ["Ищем современный регион через онлайн-справочник…", "Looking up the modern region online…"],
    ["Проверка", "Checking"],
    ["Найдено", "Found"],
    ["Не найдено", "Not found"],
    ["Другие варианты", "Other options"],
    ["Показать на карте", "Show on map"],
    ["Обозначения", "Legend"],
    ["Сводка", "Summary"],
    ["Закрыть", "Close"],
    ["Открыть карту", "Open map"],
    ["О проекте", "About the project"],
    ["Карта", "Map"],
    ["Не удалось", "Failed to"],
    ["Нечего сохранять", "Nothing to save"],
    ["Очистить текущую карту?", "Clear the current map?"],
    ["Текущая карта очищена", "The current map has been cleared"],
    ["Сохранённых карт пока нет", "No saved maps yet"],
    ["Открыть другую карту?", "Open another map?"],
    ["Удалить карту", "Delete map"],
    ["Укажите года", "Specify the years"],
    ["Года должны быть", "Years must be"],
    ["Нет открытой карты", "No map is open"],
    ["Создать новую карту?", "Create a new map?"],
    ["Карта с названием", "A map named"],
    ["Редактор карт ГИС Атласа", "GIS Atlas map editor"],
    ["Новая карта", "New map"],
    ["Текущая карта сохранена как", "The current map was saved as"],
    ["Открыта:", "Open:"],
    ["Не удалось подогнать карту", "Failed to fit the map"],
    ["Не удалось сохранить слои", "Failed to save layers"],
    ["Не удалось загрузить слои", "Failed to load layers"],
    ["Выбрано:", "Selected:"],
    ["В этой фигуре пока нет точек.", "This shape has no points yet."],
    ["В слое пока нет линий.", "The layer has no lines yet."],
    ["Выберите хотя бы две точки", "Select at least two points"],
    ["Линия из", "Line of"],
    ["Отметьте линии", "Mark the lines"],
    ["Удалено линий:", "Lines deleted:"],
    ["Перетащите, чтобы переместить весь слой", "Drag to move the entire layer"],
    ["Клик по карте добавляет точку", "Click on the map to add a point"],
    ["Клик по отрезку", "Click on a segment"],
    ["Показаны все точки", "All points are shown"],
    ["Показаны точки только", "Only points are shown"],
    ["Перетаскивайте маркеры", "Drag the markers"],
    ["Уезд «", "District “"],
    ["Слой «", "Layer “"],
    ["» не содержит фигур.", "” contains no shapes."],
    ["меньше двух точек.", "fewer than two points."],
    ["повторов подряд", "consecutive duplicates"],
    ["разрывов > 0.1°", "gaps > 0.1°"],
    ["кольцо не замкнуто.", "ring is not closed."],
    ["определён район", "county determined"],
    ["точек", "points"],
    ["фигур", "shapes"],
    ["линий", "lines"],
    ["уезд", "district"],
    ["граница", "border"],
    ["подпись", "label"],
    ["правка", "edit"],
    ["из data/shared-maps.js", "from data/shared-maps.js"],
    ["из файла", "from file"],
    ["открыта в редакторе", "open in editor"],
    ["на сайте", "on the site"],
    ["уездов", "districts"],
    ["районов", "districts"]
  ].sort((a, b) => b[0].length - a[0].length);

  const originalText = new WeakMap();
  const originalAttrs = new WeakMap();
  let currentLang = localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ru';
  let translating = false;
  let button = null;

  function normalize(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function translateString(value) {
    const text = String(value == null ? '' : value);
    const key = normalize(text);
    if (!key) return text;
    const districtNumber = key.match(/^Район\s+(\d+)$/i);
    if (districtNumber) return 'District ' + districtNumber[1];
    const mapYears = key.match(/^Карта\s+(\d{4})\s*[-–]\s*(\d{4})$/i);
    if (mapYears) return 'Map ' + mapYears[1] + '–' + mapYears[2];
    if (DICT[key]) return DICT[key];
    if (key.length > 220) return text;
    let result = text;
    PHRASES.forEach((pair) => {
      if (result.indexOf(pair[0]) !== -1) result = result.split(pair[0]).join(pair[1]);
    });
    return result;
  }

  function shouldSkip(element) {
    if (!element) return true;
    if (SKIP_TAGS.has(element.tagName)) return true;
    if (element.closest('[data-i18n-skip]')) return true;
    return false;
  }

  function shouldSkipAttributes(element) {
    if (!element || element.nodeType !== 1) return true;
    if (element.closest('[data-i18n-skip]')) return true;
    return element.tagName === 'SCRIPT' || element.tagName === 'STYLE' || element.tagName === 'NOSCRIPT';
  }

  function translateTextNode(node) {
    if (!node || !node.nodeValue || !/\S/.test(node.nodeValue)) return;
    if (shouldSkip(node.parentElement)) return;
    const current = node.nodeValue;
    if (currentLang === 'en') {
      let source = originalText.get(node);
      if (/[А-Яа-яЁё]/.test(current)) {
        source = current;
        originalText.set(node, source);
      }
      if (!source) return;
      const leading = source.match(/^\s*/)[0];
      const trailing = source.match(/\s*$/)[0];
      const core = source.trim();
      const translated = translateString(core);
      const next = leading + translated + trailing;
      if (next !== current) node.nodeValue = next;
    } else {
      const source = originalText.get(node);
      if (source && node.nodeValue !== source) node.nodeValue = source;
    }
  }

  function translateAttributes(element) {
    if (shouldSkipAttributes(element)) return;
    let saved = originalAttrs.get(element);
    ATTRS.forEach((attr) => {
      if (!element.hasAttribute(attr)) return;
      const current = element.getAttribute(attr);
      if (currentLang === 'en') {
        if (!saved) {
          saved = {};
          originalAttrs.set(element, saved);
        }
        if (/[А-Яа-яЁё]/.test(current)) saved[attr] = current;
        const source = saved[attr] || current;
        const translated = translateString(source);
        if (translated !== current) element.setAttribute(attr, translated);
      } else if (saved && saved[attr]) {
        element.setAttribute(attr, saved[attr]);
      }
    });
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    translateAttributes(root);
    if (shouldSkip(root)) return;
    Array.prototype.forEach.call(root.childNodes, walk);
  }

  function updateButton() {
    if (!button) return;
    const english = currentLang === 'en';
    button.classList.toggle('is-en', english);
    button.setAttribute('aria-checked', english ? 'true' : 'false');
    button.setAttribute('aria-label', english ? 'Switch to Russian' : 'Переключить на английский');
    button.setAttribute('title', english ? 'Switch to Russian' : 'Переключить на английский');
  }

  function apply(nextLang) {
    if (translating) return;
    translating = true;
    currentLang = nextLang === 'en' ? 'en' : 'ru';
    localStorage.setItem(STORAGE_KEY, currentLang);
    document.documentElement.lang = currentLang === 'en' ? 'en' : 'ru';
    walk(document.body);
    const title = document.querySelector('title');
    if (title) {
      const originalTitle = title.dataset.i18nOriginal || title.textContent;
      if (!title.dataset.i18nOriginal) title.dataset.i18nOriginal = originalTitle;
      title.textContent = currentLang === 'en' ? translateString(originalTitle) : originalTitle;
    }
    updateButton();
    translating = false;
    document.dispatchEvent(new CustomEvent('novgorod:langchange', { detail: { lang: currentLang } }));
  }

  function addButton() {
    const nav = document.querySelector('.site-nav');
    if (!nav) return;
    if (nav.querySelector('.lang-switch')) {
      button = nav.querySelector('.lang-switch');
      updateButton();
      return;
    }
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'lang-switch';
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', 'false');
    button.setAttribute('data-i18n-skip', '1');
    button.innerHTML =
      '<span class="lang-switch-side lang-switch-ru">RU</span>' +
      '<span class="lang-switch-track"><span class="lang-switch-knob"></span></span>' +
      '<span class="lang-switch-side lang-switch-en">EN</span>';
    button.addEventListener('click', () => {
      apply(currentLang === 'en' ? 'ru' : 'en');
    });
    nav.appendChild(button);
    updateButton();
  }

  function init() {
    addButton();
    if (currentLang === 'en') apply('en');
    const observer = new MutationObserver((mutations) => {
      if (currentLang !== 'en') return;
      mutations.forEach((mutation) => {
        if (mutation.type === 'characterData') {
          translateTextNode(mutation.target);
        } else if (mutation.type === 'childList') {
          Array.prototype.forEach.call(mutation.addedNodes, walk);
        } else if (mutation.type === 'attributes') {
          translateAttributes(mutation.target);
        }
      });
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  window.NovgorodI18n = {
    t: (text) => currentLang === 'en' ? translateString(text) : String(text || ''),
    apply: apply,
    get lang() { return currentLang; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
