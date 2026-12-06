// bilingual uk and en copy for qr steampunk arcade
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
adminLangLabel: string;
adminPackLabel: string;
adminAfkIdleLabel: string;
adminAfkWarnLabel: string;
adminResultsSecLabel: string;
adminPublicUrlLabel: string;
adminPublicUrlHint: string;
adminSaveSettings: string;
adminSavedOk: string;
adminClearRecords: string;
adminRestoreDemo: string;
adminChangePinTitle: string;
adminCurrentPin: string;
adminNewPin: string;
adminUpdatePinBtn: string;
adminAddCardBtn: string;
adminBulkImportBtn: string;
adminMuteAudio: string;
adminPrioritizeCustom: string;
top15Sub: string;
packAll: string;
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
waitingOpponentSub: 'Другий гравець має відсканувати QR-код для старту дуелі',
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
yourNamePlaceholder: 'Наприклад, Олексій',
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
sessionExpiredBody: 'Час очікування вичерпано або гра вже закінчилась. Відскануйте новий QR-код на екрані телевізора.',
cabinetBusyTitle: 'Автомат зараз зайнятий',
cabinetBusyBody: 'Зараз триває інша партія. Дочекайтеся завершення і відскануйте новий QR-код на екрані.',
rescanHint: 'Для нової гри потрібен свіжий QR-код із ТВ',
narrowGapHint: 'Снайпер',
anchorRefLabel: 'Опорна дата',
adminTitle: 'Панель адміністратора',
adminSetupTitle: 'Перше налаштування PIN-коду',
adminSetupDesc: 'Придумайте PIN-код (4–8 цифр) для захисту налаштувань автомата.',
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
adminLangLabel: 'Мова інтерфейсу',
adminPackLabel: 'Пакет подій',
adminAfkIdleLabel: 'Очікування до «Ви ще тут?» (сек)',
adminAfkWarnLabel: 'Відлік «Ви ще тут?» (сек)',
adminResultsSecLabel: 'Екран результатів (сек)',
adminPublicUrlLabel: 'Адреса ТВ для QR (необов’язково)',
adminPublicUrlHint: 'Наприклад, http://chronograph.local:3000 — якщо порожньо, береться автоматично',
adminSaveSettings: 'Зберегти налаштування',
adminSavedOk: 'Збережено',
adminClearRecords: 'Очистити таблицю',
adminRestoreDemo: 'Демо-рекорди',
adminChangePinTitle: 'Зміна PIN-коду',
adminCurrentPin: 'Поточний PIN',
adminNewPin: 'Новий PIN (4–8 цифр)',
adminUpdatePinBtn: 'Оновити PIN',
adminAddCardBtn: 'Додати подію',
adminBulkImportBtn: 'Імпортувати список',
adminMuteAudio: 'Вимкнути звук ТВ',
adminPrioritizeCustom: 'Пріоритет власних карток',
top15Sub: '15 карт · Найкращі результати',
packAll: 'Усі картки (800–2026)',
packPop: 'Історія міста Дніпро',
packHistory: 'Історія пива та пивоваріння',
packScience: 'Винаходи, відкриття та факти',
packCustom: 'Тільки власні',
lookAtTv: 'Дивіться на екран ТВ',
pickSlotOnTv: 'Оберіть номер слоту на ТВ',
resultsOnTv: 'Результат на екрані ТВ',
summaryBtn: 'Підсумки',
speedBonusTag: 'Швидкість',
duelLeadLabel: 'Швидше на'
};

const EN: CopyDict = {
appTitle: 'CHRONOGRAPH',
appSubtitle: 'BEFORE OR AFTER?',
fullscreen: 'Fullscreen',
soundOn: 'Sound On',
soundMuted: 'Enable Sound',
top15Title: 'HIGH SCORES · TOP 15',
rankCol: '#',
playerCol: 'PLAYER',
scoreCol: 'SCORE',
streakCol: 'STREAK',
noRecordsYet: 'No records yet — claim #1!',
soloCardTitle: 'BEAT THE RECORD',
soloCardSub: '1 player · 15 cards · Bank & risk',
soloCardHint: 'Scan with phone camera',
duelCardTitle: '1v1 COMPETITION',
duelCardSub: '2 players · 10 cards · Sync duel',
duelCardHint: 'Both players scan this code',
scanToPlay: 'SCAN QR CODE',
waitingOpponentTitle: 'WAITING FOR OPPONENT',
waitingOpponentSub: 'Player 2 must scan the QR code to start the duel',
playerJoined: 'Joined',
scanForDuelP2: 'PLAYER 2 · SCAN TO JOIN',
cardProgress: 'Card',
overtimePlus5: 'OVERTIME +5 CARDS',
suddenDeath: 'SUDDEN DEATH',
roundBank: 'Chain Bank',
safeScore: 'Score',
precisionBonusTag: 'Narrow slot',
beforeAll: 'Before',
afterAll: 'After',
between: 'Between',
slotLabel: 'SLOT',
lockedIn: 'Ready',
choosing: 'Picking...',
correctBadge: 'CORRECT!',
missBadge: 'MISS!',
noAnswerBadge: 'NO ANSWER!',
timeExpiredSub: 'Decision timer expired',
turnTimerLabel: 'Time left',
bankBurned: 'Chain bank burned',
autoBanked: '5-card streak! Bank locked!',
newRecordBadge: 'NEW ARCADE RECORD!',
placedInTop: 'Top-15 Rank:',
duelWinnerTitle: 'DUEL WINNER',
returningToMenu: 'Returning to attract in',
afkTitle: 'ARE YOU STILL THERE?',
afkSub: 'Tap on your phone to keep playing',
afkStayBtn: 'YES, I AM HERE!',
afkSecondsUnit: 's',
joinTitleSolo: 'Beat the Record',
joinTitleDuel: 'Synchronous 1v1 Duel',
yourNameLabel: 'Your name for the leaderboard',
yourNamePlaceholder: 'e.g. Alex',
recentPlayersHint: 'Or pick your recent name:',
startSoloBtn: 'Start Game (15 cards)',
joinDuelBtn: 'Join Duel',
confirmSlotBtn: 'Confirm Slot',
lockChoiceBtn: 'Lock Choice',
waitingOtherPlayer: 'Locked in! Waiting for opponent...',
bankNowBtn: 'Bank Points',
riskNextBtn: 'Risk Next',
nextCardBtn: 'Next Card',
finishNowBtn: 'Finish Now',
sessionExpiredTitle: 'Session Expired',
sessionExpiredBody: 'Your session timed out or ended. Please scan the fresh QR code on the TV screen.',
cabinetBusyTitle: 'Cabinet Is Busy',
cabinetBusyBody: 'Another match is in progress. Please wait for it to finish and scan the new QR code.',
rescanHint: 'A fresh QR scan from the TV is required',
narrowGapHint: 'Sniper',
anchorRefLabel: 'Anchor',
adminTitle: 'Admin Panel',
adminSetupTitle: 'First-Time PIN Setup',
adminSetupDesc: 'Choose a 4–8 digit PIN to protect cabinet settings.',
adminPinLabel: 'PIN Code',
adminPinConfirm: 'Confirm PIN',
adminSetPinBtn: 'Save PIN & Enter',
adminLoginTitle: 'Admin Sign In',
adminLoginBtn: 'Sign In',
adminLogoutBtn: 'Log Out',
adminResetArcadeBtn: 'Reset to Attract (Rotate QR)',
adminSettingsTab: 'Cabinet',
adminRecordsTab: 'Top 15',
adminCardsTab: 'Cards',
adminSecurityTab: 'PIN',
adminLangLabel: 'Language',
adminPackLabel: 'Event Pack',
adminAfkIdleLabel: 'Idle before "Still there?" (sec)',
adminAfkWarnLabel: '"Still there?" countdown (sec)',
adminResultsSecLabel: 'Results screen auto-return (sec)',
adminPublicUrlLabel: 'Custom TV URL for QR (optional)',
adminPublicUrlHint: 'e.g. http://chronograph.local:3000 — auto-detected when empty',
adminSaveSettings: 'Save Settings',
adminSavedOk: 'Saved',
adminClearRecords: 'Clear Leaderboard',
adminRestoreDemo: 'Demo Records',
adminChangePinTitle: 'Change Admin PIN',
adminCurrentPin: 'Current PIN',
adminNewPin: 'New PIN (4–8 digits)',
adminUpdatePinBtn: 'Update PIN',
adminAddCardBtn: 'Add Event',
adminBulkImportBtn: 'Bulk Import',
adminMuteAudio: 'Mute TV Audio',
adminPrioritizeCustom: 'Prioritize Custom Cards',
top15Sub: '15 cards · Best Runs',
packAll: 'All Cards (800–2026)',
packPop: 'History of Dnipro',
packHistory: 'Beer & Brewing History',
packScience: 'Inventions & Facts',
packCustom: 'Custom Only',
lookAtTv: 'Look at the TV screen',
pickSlotOnTv: 'Pick the slot number from the TV',
resultsOnTv: 'Check the TV screen',
summaryBtn: 'Summary',
speedBonusTag: 'Speed',
duelLeadLabel: 'Faster by'
};

export function getCopy(lang: Language): CopyDict {
return lang === 'en' ? EN : UK;
}
