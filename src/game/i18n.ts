// ukrainian ui copy for chronograph steampunk qr arcade
// covers tv attract screen, phone controller, afk, and admin
import { Language } from './types';

export interface CopyDict {
appTitle: string;
appSubtitle: string;
fullscreen: string;
soundOn: string;
soundMuted: string;
top15Title: string;
rankCol: string;
playerCol: string;
scoreCol: string;
streakCol: string;
noRecordsYet: string;
soloCardTitle: string;
soloCardSub: string;
soloCardHint: string;
duelCardTitle: string;
duelCardSub: string;
duelCardHint: string;
scanToPlay: string;
waitingOpponentTitle: string;
waitingOpponentSub: string;
playerJoined: string;
scanForDuelP2: string;
cardProgress: string;
overtimePlus5: string;
suddenDeath: string;
roundBank: string;
safeScore: string;
precisionBonusTag: string;
beforeAll: string;
afterAll: string;
between: string;
slotLabel: string;
lockedIn: string;
choosing: string;
correctBadge: string;
missBadge: string;
noAnswerBadge: string;
timeExpiredSub: string;
turnTimerLabel: string;
autoBankTimerLabel: string;
autoNextTimerLabel: string;
bankBurned: string;
autoBanked: string;
newRecordBadge: string;
placedInTop: string;
duelWinnerTitle: string;
returningToMenu: string;
afkTitle: string;
afkSub: string;
afkStayBtn: string;
afkSecondsUnit: string;
joinTitleSolo: string;
joinTitleDuel: string;
yourNameLabel: string;
yourNamePlaceholder: string;
recentPlayersHint: string;
startSoloBtn: string;
joinDuelBtn: string;
confirmSlotBtn: string;
lockChoiceBtn: string;
waitingOtherPlayer: string;
bankNowBtn: string;
riskNextBtn: string;
nextCardBtn: string;
finishNowBtn: string;
sessionExpiredTitle: string;
sessionExpiredBody: string;
cabinetBusyTitle: string;
cabinetBusyBody: string;
rescanHint: string;
narrowGapHint: string;
anchorRefLabel: string;
adminTitle: string;
adminSetupTitle: string;
adminSetupDesc: string;
adminPinLabel: string;
adminPinConfirm: string;
adminSetPinBtn: string;
adminLoginTitle: string;
adminLoginBtn: string;
adminLogoutBtn: string;
adminResetArcadeBtn: string;
adminSettingsTab: string;
adminRecordsTab: string;
adminCardsTab: string;
adminSecurityTab: string;
adminPackLabel: string;
adminPacksHint: string;
adminAfkIdleLabel: string;
adminAfkWarnLabel: string;
adminResultsSecLabel: string;
adminPublicUrlLabel: string;
adminPublicUrlHint: string;
adminSaveSettings: string;
adminSavedOk: string;
adminClearRecords: string;
adminClearConfirmText: string;
adminClearConfirmYes: string;
adminCancelBtn: string;
adminEditBtn: string;
adminSaveBtn: string;
adminRestoreDemo: string;
adminChangePinTitle: string;
adminCurrentPin: string;
adminNewPin: string;
adminUpdatePinBtn: string;
adminAddCardBtn: string;
adminBulkImportBtn: string;
adminMuteAudio: string;
adminSyncTitle: string;
adminSyncDesc: string;
adminSyncUrlLabel: string;
adminSyncKeyLabel: string;
adminSyncKeyFromEnv: string;
adminSyncBtn: string;
adminSyncRunning: string;
top15Sub: string;
packPop: string;
packHistory: string;
packScience: string;
packCustom: string;
lookAtTv: string;
pickSlotOnTv: string;
resultsOnTv: string;
summaryBtn: string;
speedBonusTag: string;
duelLeadLabel: string;
adminWifiTab: string;
adminWifiTitle: string;
adminWifiDesc: string;
adminWifiSsidLabel: string;
adminWifiPassLabel: string;
adminWifiSaveBtn: string;
adminWifiClearBtn: string;
tvWifiHeading: string;
tvWifiNameLabel: string;
tvWifiPassLabel: string;
}

const UK: CopyDict = {
appTitle: 'ХРОНОГРАФ',
appSubtitle: 'ДО ЧИ ПІСЛЯ?',
fullscreen: 'На весь екран',
soundOn: 'Звук увімк.',
soundMuted: 'Увімкнути звук',
top15Title: 'ТАБЛИЦЯ РЕКОРДІВ · ТОП 15',
rankCol: '#',
playerCol: 'ГРАВЕЦЬ',
scoreCol: 'ОЧКИ',
streakCol: 'СЕРІЯ',
noRecordsYet: 'Поки немає рекордів — стань першим!',
soloCardTitle: 'ГРА ПРОТИ РЕКОРДУ',
soloCardSub: '1 гравець · 15 карт · Банк і ризик',
soloCardHint: 'Скануй камерою смартфона',
duelCardTitle: 'ЗМАГАННЯ 1 НА 1',
duelCardSub: '2 гравці · 10 карт · Синхронна дуель',
duelCardHint: 'Обидва гравці сканують цей код',
scanToPlay: 'СКАНУЙ QR-КОД',
waitingOpponentTitle: 'ОЧІКУВАННЯ СУПЕРНИКА',
waitingOpponentSub:
'Другий гравець має відсканувати QR-код для старту дуелі',
playerJoined: 'У грі',
scanForDuelP2: 'ГРАВЕЦЬ 2 · СКАНУЙ ДЛЯ СТАРТУ',
cardProgress: 'Карта',
overtimePlus5: 'ОВЕРТАЙМ +5 КАРТ',
suddenDeath: 'РАПТОВА СМЕРТЬ',
roundBank: 'Банк ланцюжка',
safeScore: 'Рахунок',
precisionBonusTag: 'Вузький слот',
beforeAll: 'Раніше',
afterAll: 'Пізніше',
between: 'Між',
slotLabel: 'СЛОТ',
lockedIn: 'Готовий',
choosing: 'Обирає...',
correctBadge: 'ВІРНО!',
missBadge: 'ПРОМАХ!',
noAnswerBadge: 'НЕМАЄ ВІДПОВІДІ!',
timeExpiredSub: 'Час на хід вичерпано',
turnTimerLabel: 'Час на вибір',
autoBankTimerLabel: 'Автобанк',
autoNextTimerLabel: 'Далі через',
bankBurned: 'Банк ланцюжка згорів',
autoBanked: 'Серія з 5! Банк зафіксовано!',
newRecordBadge: 'НОВИЙ РЕКОРД АВТОМАТА!',
placedInTop: 'Місце в ТОП-15:',
duelWinnerTitle: 'ПЕРЕМОЖЕЦЬ ДУЕЛІ',
returningToMenu: 'Повернення в меню через',
afkTitle: 'ВИ ЩЕ ТУТ?',
afkSub: 'Натисніть на телефоні, щоб продовжити гру',
afkStayBtn: 'ТАК, Я ТУТ!',
afkSecondsUnit: 'с',
joinTitleSolo: 'Гра проти рекорда',
joinTitleDuel: 'Синхронне змагання 1 на 1',
yourNameLabel: 'Ваше ім’я для таблиці рекордів',
yourNamePlaceholder: '',
recentPlayersHint: 'Або оберіть своє ім’я:',
startSoloBtn: 'Почати гру (15 карт)',
joinDuelBtn: 'Увійти в змагання',
confirmSlotBtn: 'Підтвердити вибір',
lockChoiceBtn: 'Зафіксувати відповідь',
waitingOtherPlayer: 'Відповідь прийнято! Чекаємо суперника...',
bankNowBtn: 'Забрати банк',
riskNextBtn: 'Ризикнути далі',
nextCardBtn: 'Наступна карта',
finishNowBtn: 'Завершити зараз',
sessionExpiredTitle: 'Сесію завершено',
sessionExpiredBody:
'Час очікування вичерпано або гра вже закінчилась. Відскануйте новий QR-код на екрані телевізора.',
cabinetBusyTitle: 'Автомат зараз зайнятий',
cabinetBusyBody:
'Зараз триває інша партія. Дочекайтеся завершення і відскануйте новий QR-код на екрані.',
rescanHint: 'Для нової гри потрібен свіжий QR-код із ТВ',
narrowGapHint: 'Снайпер',
anchorRefLabel: 'Опорна дата',
adminTitle: 'Панель адміністратора',
adminSetupTitle: 'Перше налаштування PIN-коду',
adminSetupDesc:
'Придумайте PIN-код (4–8 цифр) для захисту налаштувань автомата.',
adminPinLabel: 'PIN-код',
adminPinConfirm: 'Повторіть PIN-код',
adminSetPinBtn: 'Зберегти PIN і увійти',
adminLoginTitle: 'Вхід адміністратора',
adminLoginBtn: 'Увійти',
adminLogoutBtn: 'Вийти',
adminResetArcadeBtn: 'Скинути гру в меню (нові QR)',
adminSettingsTab: 'Автомат',
adminRecordsTab: 'ТОП-15',
adminCardsTab: 'Картки',
adminSecurityTab: 'PIN',
adminPackLabel: 'Активні пакети карток',
adminPacksHint: 'Позначте один або кілька пакетів для колоди',
adminAfkIdleLabel: 'Очікування до «Ви ще тут?» (сек)',
adminAfkWarnLabel: 'Відлік «Ви ще тут?» (сек)',
adminResultsSecLabel: 'Екран результатів (сек)',
adminPublicUrlLabel: 'Адреса ТВ для QR (необов’язково)',
adminPublicUrlHint:
'Наприклад, http://chronograph.local:3000 — якщо порожньо, береться автоматично',
adminSaveSettings: 'Зберегти налаштування',
adminSavedOk: 'Збережено',
adminClearRecords: 'Очистити таблицю',
adminClearConfirmText: 'Точно видалити всі рекорди з ТОП-15?',
adminClearConfirmYes: 'Так, очистити',
adminCancelBtn: 'Скасувати',
adminEditBtn: 'Ред.',
adminSaveBtn: 'Зберегти',
adminRestoreDemo: 'Демо-рекорди',
adminChangePinTitle: 'Зміна PIN-коду',
adminCurrentPin: 'Поточний PIN',
adminNewPin: 'Новий PIN (4–8 цифр)',
adminUpdatePinBtn: 'Оновити PIN',
adminAddCardBtn: 'Додати подію',
adminBulkImportBtn: 'Імпортувати список',
adminMuteAudio: 'Вимкнути звук ТВ',
adminSyncTitle: 'Оновлення пакетів карток',
adminSyncDesc:
'Підтягує нові та оновлені зашифровані картки з репозиторію одним натисканням, зберігаючи ручні картки.',
adminSyncUrlLabel: 'HTTPS-посилання на файл .cfpx',
adminSyncKeyLabel: 'Ключ розшифровки',
adminSyncKeyFromEnv:
'Ключ заданий у змінній PACK_SYNC_KEY (поле можна залишити порожнім)',
adminSyncBtn: 'Синхронізувати пакети',
adminSyncRunning: 'Синхронізація...',
top15Sub: '15 карт · Найкращі результати',
packPop: 'Історія міста Дніпро',
packHistory: 'Історія пива та пивоваріння',
packScience: 'Винаходи, відкриття та факти',
packCustom: 'Власні картки',
lookAtTv: 'Дивіться на екран ТВ',
pickSlotOnTv: 'Оберіть номер слоту на ТВ',
resultsOnTv: 'Результат на екрані ТВ',
summaryBtn: 'Підсумки',
speedBonusTag: 'Швидкість',
duelLeadLabel: 'Швидше на',
adminWifiTab: 'Wi-Fi',
adminWifiTitle: 'Wi-Fi для гостей на екрані ТВ',
adminWifiDesc:
'Показується поруч із QR-кодами на головному екрані. Якщо поля порожні — на екрані просто залишається вільне місце.',
adminWifiSsidLabel: 'Назва мережі Wi-Fi',
adminWifiPassLabel: 'Пароль Wi-Fi',
adminWifiSaveBtn: 'Зберегти Wi-Fi',
adminWifiClearBtn: 'Прибрати з екрана',
tvWifiHeading: 'ПІДКЛЮЧІТЬСЯ ДО WI-FI ДЛЯ ГРИ',
tvWifiNameLabel: 'МЕРЕЖА',
tvWifiPassLabel: 'ПАРОЛЬ'
};

export function getCopy(_lang?: Language): CopyDict {
return UK;
}
