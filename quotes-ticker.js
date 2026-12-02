/* Lecturer quotes ticker — שורה רצה עם ציטוט אחד של המרצה האחראי (פרופ' מתי וטרמן).
   ציטוט חדש בכל רענון, ומתחלף כל ~3 דקות (בסוף מעבר מלא של השורה, בלי קפיצה באמצע).
   הציטוטים עוברים בסבב מעורבב, כך שכולם יופיעו לפני שמשהו חוזר. */
(function () {
  'use strict';

  var ATTRIBUTION = '(מ. וטרמן)';
  var ROTATE_MS = 3 * 60 * 1000;
  var SPEED_PX_PER_SEC = 70;
  var QUEUE_KEY = 'lecturerQuotesQueue_v1';
  var PAUSE_KEY = 'lecturerQuotesPaused_v1';
  var FOLD_KEY = 'lecturerQuotesFolded_v1';

  var QUOTES = [
    // ── הקדמה למערכת העיכול ──
    ['על אונקולוגיה, נוירולוגיה וריאות', 'באונקולוגיה ונוירולוגיה, שזה באמת מקצועות משעממים, וריאות שרק התחלתם לדבר — ממליץ לכם לא ללכת לתחומים האלה ולא לעשות שטויות. גם אין בזה עבודה.'],
    ['מתקפה חזיתית על קרדיולוגיה', 'אני יודע שקרדיולוגיה נחשב מגניב, וכאילו עשו לכם יום במחלקה... אתה מסתכל על הטכנולוגיה שהם עובדים בה, כל מיני קפיצים שנתקעים בעורקים, ופשוט מעליב שאתם צריכים להידרדר לרמה כזאת. הלב אולי איבר חשוב, אבל הרופאים שם לא באמת משפיעים על תוחלת החיים... שיעור האנשים שמתים מדום לב לא ירד ב-60 השנה האחרונות במילימטר — זה סימן שזה מקצוע כישלון.'],
    ['קנאת מקצועות בקרדיולוגים', 'הם באים ושמים סטנט, ואומרים: \'כן, הקרדיולוג בא, הוא הציל אותי\'. אנחנו באים באמצע הלילה לבן אדם שמקיא דם עם המוגלובין 4... אבל זה לא יקבל את ההכרה הציבורית הזאת של \'פעולה מצילת חיים\'.'],
    ['עוד עקיצה לקרדיולוגים', 'בקרדיולוגיה, אנחנו צריכים לקחת סידן באאורטה, לפורר את הסידן הזה ולהעיף את זה למוח.'],
    ['על מחלקה פנימית', 'המקצוע הכי אטרקטיבי זה להיות גסטרואנטרולוג. הבעיה שהדרך עוברת פה במחלקה פנימית, אבל תהיו חזקים — מחלקה פנימית זה רק ארבע שנים, או שלוש שנים וחצי, ואחרי זה אתם מוכנים.'],
    ['על כירורגים', 'כל אחד רוצה לשאול כירורג: \'יש לך אבנים בכיס מרה, מה אתה יודע לעשות? להוציא את האבנים, לא?\' הוא אומר: \'אני לא יודע להוציא את האבנים. מה אני יודע לעשות? להוציא את כיס המרה.\''],
    ['על פסיכיאטרים', 'במחלות שאנחנו לא מבינים מה גורם להן, זה בסדר שהטיפול לא פותר. חוץ מפסיכיאטרים — הם יודעים לטפל גם בדברים שהם לא מבינים.'],
    ['פתיחה עם מודעות עצמית', 'אנחנו נעשה סקירה כזאתי בריצה, כלומר זה טעימה... אני יודע שעיכול וטעימה הם לא כל כך הולכים ביחד.'],
    ['על טבעונות וביסלי', 'אם אתם לא טבעונים, לא חייבים גם את הצמחים — החיה אוכלת לנו את זה... כל הקרטון שאכלתי בביסלי, לא צריך להשאיר את זה בגוף, כי הוא לא נספג.'],
    ['תפקיד המעי הגס', 'התפקיד של המעי הגס, בעיקר בקצה הדיסטלי שלו, הוא להחזיק את הקקי... נזהה פה גזים, פה נוזלים, נרוץ לשירותים, וקקי מתי שבא לנו.'],
    ['התיקון העצמי', 'כן, צואה. צואה, סליחה... בעברית צואה, תגידי לי צואה.'],
    ['היגיינה והמיקרוביום', 'הקשר להעברת חיידקים — מהטוסיק לאצבע ולתוך הפה שלנו — הוא קשר מבורך, אוקיי? לכן אנחנו כן ממליצים לשטוף ידיים לפני שעושים משהו בשירותים, ולא רק אחרי שעושים קקי.'],
    ['על הוושט', 'הוושט נראה צינור טיפשי... מה קורה בתוך הוושט? כלום. המים נכנסים, האוכל יורד, זהו. כלומר, אפשר לעשות את זה גם בעמידת ראש — לא, זה יותר קשה.'],
    ['על צרבת ובילויים', 'הבן אדם אומר: \'תשמע, אתמול בלילה נרדמתי, הרגשתי כאילו מישהו בא ומחנק אותי\', אבל הוא לא שוכח להגיד לי שהוא אתמול בשעה 11 בלילה עוד אכל בורקס, כן? עם המרגרינה שבתוכו.'],
    ['על חתונות וצרבת', 'אם חייבים לחגוג בחתונה או לשתות אלכוהול ושטויות, בסדר, אבל אל תבואו לבכות לי שיש לכם צרבת אחר כך.'],
    ['הטיול לתאילנד', 'היינו בתאילנד, אכלנו אצל מישהו שלא היינו צריכים לאכול, היה חום 40, שלשלנו דם והלכנו למות, אבל זה עבר... חזרנו כבר לארץ, חזרנו לאימא, אז גם האוכל של אימא לא אותו דבר — זה יכול להימשך שנתיים.'],
    ['קולונוסקופיה — הבדיקה הכי "כיפית"', 'בזמן הזה אנחנו יכולים לעשות לאנשים קולונוסקופיה — הבדיקה הכי כיפית! אני כבר נותן לכם לשלשל עם חומר משלשל, בינתיים קצת מיץ מלוח או ספרייט מרעיל, אתם שותים משלשלים את הנשמה שלכם...'],
    ['פתיחת השיעור', 'אני כמובן זוכר אתכם, וחלקכם מוכרים לי משנה שעברה, אבל אני מקווה שאתם שכחתם אותי, מה שיכול לתרום.'],
    ['לנמוכים בקהל', 'יש לנו גם אדם של מטר וחצי, בלי להעליב את כל המטר וחצי פה — יש לו ושט יותר קצר, כן?'],
    ['איומים קלים על הזיכרון', 'אתם חייבים לזכור משנה שעברה. אם לא תזכרו את זה אני אהרוג אתכם בידיים שלי — מה הגורם התורם לכיב?'],
    ['אחרי שלא עונים', 'זה סבל, כנראה... בגלל שלמדתם ריאות וקרדיולוגיה.'],
    ['על המבחנים והמעי הרגיש', 'ועכשיו נדבר על המחלה החביבה עליכם, שכולכם סובלים ממנה... היה מבחן אתמול, כאבה לכם הבטן, ורצתם יותר פעמים — זה המעי הרגיש.'],
    ['על קיצורים מבלבלים', 'שלושה סוגים של IBS, כאילו לבלבל אותנו: IBS-C, IBS-D ו-IBS-M. ויש לנו CD (צליאק) ו-CD (קרוהן) — מה דעתכם, למה זה נועד? כדי לבלבל במבחנים.'],
    ['על סטייק שנתקע בוושט', 'מה שאנחנו עושים — אנחנו פשוט דוחפים אותו לקיבה באלימות... שאלתי אותה מראש איזה בשר היא אכלה. היא אומרת: \'עם המרינדה של הדבש\'.'],
    ['על סטנט בוושט בסרטן', 'אם בא לך לאכול משהו מוצק, זה כיף לאכול משהו עם סטנט, ככה. אבל זה עד שיאכל אותך הסרטן גם ככה, נו.'],
    ['על סיבוכי ERCP', 'זה נכון שאנחנו יודעים לפעמים בטעות לחתוך את כלי הדם הגדולים באזור הזה, לעשות לבן אדם דלקת בלבלב כתוצאה מהפעולה שלנו, אבל אנחנו יודעים להתמודד.'],
    ['על פוליפים', 'כמה אנחנו אוהבים כשלאנשים יש פוליפים במעי!'],
    ['מטופל ותיק', 'ציטוט מהמרפאה: \'אני ארבעים שנה כואבת על זה\'. אז מה אני, דבר ראשון — מודאג? לא. אם הוא חולה ארבעים שנה, הוא לא ימות מחר בבוקר.'],
    ['הגולם של מערכת העיכול', 'כל העיכול, הייתי אומר, כמו גולם — תעשה מה שאתה עושה, תן לי עכשיו לקרוא ספר, תן לי לחפש חברה, תן לי לצוד חיה, להרוג, וכל הדברים האלה. תן לי לעשות עכשיו, אל תסבך אותי בעיכול.'],
    ['פרדוקס התרופות ל-IBS', 'בן אדם בא עם כאבי בטן ושלשול, אני נותן לו את התרופה — מה יהיה לו? עצירות. יש את זה עם העצירות — אני נותן לו תרופה נגד עצירות — מה יהיה לו? שלשול.'],
    ['עידוד מטופלים', 'להגיד: \'נכון, עכשיו תקופה לא טובה, אשתך במילואים, זו תקופה רעה, אבל היא תעבור, היא תחזור, ואז תמשיכו הלאה.\''],
    ['הפרדוקס של העישון וקוליטיס', '\'עישנתי כמו קטר, הפסקתי לעשן, חטפתי קוליטיס כיבית, שלשולים, דם\', ואני אומר לו: \'כן, בגלל שהפסקת לעשן. ומי אמר לך להפסיק לעשן? הרופא?\' לא! תאמינו לזה.'],

    // ── מחלת צליאק ──
    ['פתיחה מלאת מוטיבציה', 'עד עכשיו, היום, דיברנו על כל מיני בעיות שהן: א. מאוד מאוד חשובות, ב. שיש להן טיפולים מאוד פשוטים. עכשיו אנחנו נדבר על מחלה שהיא לא כל כך חשובה, ויש לה טיפול שהוא לא חשוב. ואנחנו נדבר על מחלת צליאק.'],
    ['הסטטוסקופ הוורוד', 'אפשר לשמוע אפילו בלי סטטוסקופ — אם יש למישהו כאן במקרה סטטוסקופ ורוד, משום מה. מה הבעיה? לא מבין למה שלא יהיה סטטוסקופ חום. אני מסופק אם האנשים עם סטטוסקופ שומעים שהמעיים שלהם מקרקרים. לא שומעים כלום, אבל עם סטטוסקופ ורוד...'],
    ['רמז עבה במיוחד לאבחנה', 'עכשיו, אם הייתם במקרה נמצאים באמצע ההרצאה על מחלת צליאק, אז יכול להיות שזה היה עוזר לכם להגיע לאבחנה שיש לה אולי מחלת צליאק.'],
    ['כאבי בטן ושלשול מלחץ', 'כאבי בטן, אמרנו, זה לא משהו ספציפי — יכול להיות כואב הבטן כשיש לי מבחן, נכון? או כי המרצה שואל אותי שאלה עכשיו, כן? שלשול... יכול להיות מלחץ, נכון? אני בעצמי משלשל כל פעם שאני בלחץ.'],
    ['מלכודת הכוסמין והכוסמת במבחן', 'שמעתם על כוסמין? זה סוג של חיטה, אתה יודע. אבל זה לא קיים בכוסמת. אז במבחן — בואו נתאמן: יש לנו בן אדם, יש לו עכשיו החמרה בשלשולים כי הבת אוכלת כוסמין. הוא אשם או אנחנו אשמים? הוא אשם, נכון? אנחנו אמרנו לו תאכל כוסמת, לא כוסמין.'],
    ['הסיבה האמיתית שעושים גסטרוסקופיה', 'הסיבה הכי חשובה, אני חושב — שעל כל גסטרוסקופיה שאנחנו עושים, אנחנו מרוויחים כסף. זה דבר ראשון. והסיכונים בבדיקה קטנים — רק אחד לחמשת אלפים בדיקות יכול להיות שיקרה לו משהו רע... אולי הוא לא יקום. ובאמת בילדים, שמשום מה אנחנו מרחמים עליהם יותר, אז שם לא חייבים לעשות את זה.'],
    ['הארוחה האחרונה לפני ההתבאסות', 'תמיד אני אומר לאנשים: תקשיבו, עכשיו זה הזמן שלכם לאכול גלוטן. עכשיו תאכלו הרבה גלוטן, עכשיו זה אולי הפעם האחרונה שתראו את הפיצה הזאת. תאכלו? כן. נעשה את האבחנה! ועכשיו נתחיל להתבאס.'],
    ['איך מאיימים על חולי צליאק שלא מקפידים', 'אחד מהסיבוכים שיכולים להיות זה לימפומה... זה נורא נדיר, כאילו, אני אולי אף פעם לא ראיתי עדיין. אבל זה אחד מהדברים שכך אנחנו מאיימים על חולי צליאק. הבן אדם אומר: \'אני מרגיש טוב, הכול בסדר, אבל אני אוכל גלוטן\'. אמרתי לו: \'חבר, אז T-cell lymphoma — שמעת? זה מחלה שמתים ממנה. יפה.\''],
    ['הבאסה של הקרואסון', 'כולם אוכלים את הקרואסון חמאה, רק אני צריכה לאכול את הקרואסון בלי גלוטן ולבאס את עצמי...'],
    ['פיצה וברזל', 'אנמיה מחוסר ברזל, אז מה אפשר לעשות? לקחת ברזל... אז אני אקח פיצה ואקח ברזל, מה הבעיה?'],
    ['מרידה בבדיקות', 'אולי יש לי צליאק, אבל... אני אסימפטומטי. אז בוחרים למרוד: אני לא אלך למעבדה, אני לא אעשה את הבדיקה. ולמה שאני אעשה בדיקה? אני מרגיש טוב, אני בסדר.'],
    ['הווידוי של הקולונוסקופיה', 'אבל כשאני עשיתי קולונוסקופיה לפני כמה שנים, אז אמרתי: יאללה, בוא נעשה גם גסטרוסקופיה, וניקח לי עוד שלוש ביופסיות... אין.'],
    ['הפילוסופיה של "עלול להכיל גלוטן"', 'אנחנו, למשל, במשפחת וטרמן, אנחנו בקטע שאנחנו קוראים את התווית — כתוב \'עלול להכיל גלוטן\'. אז מה אנחנו אומרים? \'עלול להכיל\' — כנראה אין גלוטן, הוא רק עלול להכיל את הגלוטן. ואנחנו אוכלים \'עלול להכיל גלוטן\'.'],
    ['דיאטנית הכשרות לפסח מול עוגת הגלוטן', 'אני זוכר שבאנו לדיאטנית — דיאטנית כשרות לפסח: \'התבלין — יכול להיות שבזווית של התא אולי נשאר, נדבקה שם טיפת גלוטן, ואתם צריכים עכשיו להחליף את כל התבלינים בבית\'. ואני אומר הפוך: נדבקה חתיכת גלוטן? אין בעיה, נעשה עוגה. הגלוטן דבוק שם בפינה, והכול בסדר, העוגה — אין בה גלוטן... היא אפילו איכשהו גדלה.'],
    ['בצלי צבעונים בהולנד', 'זה היה במלחמת העולם השנייה... נגמר הלחם בהולנד. ואז הפרופסור אמר: טוב, הילדים, שלא ימותו, בואו ניתן להם בצלים של צבעונים לאכול קצת. יאכלו אותם, והפלא ופלא — הבריאו, כל התת-תזונה נעלמה.'],
    ['הכאב על איטליה ופינלנד', 'זה כואב הלב, שבפינלנד יש להם את החיטה הכי טובה, לחמים הכי טובים. אותו דבר גם איטליה — מלא צליאק.'],
    ['הרביולי', 'מתי בפעם האחרונה אכלת רביולי בלי גלוטן? כן, וקשה למצוא. זה מבאס גם להכין, אני חייב להגיד.'],
    ['סיום בסגנון סיינפלד', 'עד אז — no gluten for you.']
  ];

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  function shuffled(n, avoidFirst) {
    var arr = [];
    for (var i = 0; i < n; i++) arr.push(i);
    for (var j = n - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var t = arr[j]; arr[j] = arr[k]; arr[k] = t;
    }
    if (n > 1 && arr[0] === avoidFirst) { arr.push(arr.shift()); }
    return arr;
  }

  // Persistent shuffled queue: every quote shows once before any repeats (across refreshes too).
  function nextIndex() {
    var state = readJSON(QUEUE_KEY);
    var queue = state && Array.isArray(state.queue) ? state.queue.filter(function (i) {
      return typeof i === 'number' && i >= 0 && i < QUOTES.length;
    }) : [];
    var last = state && typeof state.last === 'number' ? state.last : -1;
    if (!queue.length || (state && state.total !== QUOTES.length)) queue = shuffled(QUOTES.length, last);
    var idx = queue.shift();
    writeJSON(QUEUE_KEY, { queue: queue, last: idx, total: QUOTES.length });
    return idx;
  }

  function build() {
    var topbar = document.querySelector('header.topbar');
    if (!topbar || document.getElementById('lecturerTicker')) return;

    var bar = document.createElement('div');
    bar.className = 'lecturer-ticker';
    bar.id = 'lecturerTicker';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'ציטוט מהמרצה');

    var viewport = document.createElement('div');
    viewport.className = 'lecturer-ticker-viewport';

    var track = document.createElement('p');
    track.className = 'lecturer-ticker-track';
    track.setAttribute('dir', 'rtl');

    var titleEl = document.createElement('strong');
    titleEl.className = 'lecturer-ticker-title';
    var sepEl = document.createElement('span');
    sepEl.className = 'lecturer-ticker-sep';
    sepEl.textContent = ' – ';
    var quoteEl = document.createElement('span');
    quoteEl.className = 'lecturer-ticker-quote';
    var byEl = document.createElement('span');
    byEl.className = 'lecturer-ticker-by';
    byEl.textContent = ' ' + ATTRIBUTION;

    track.appendChild(titleEl);
    track.appendChild(sepEl);
    track.appendChild(quoteEl);
    track.appendChild(byEl);
    viewport.appendChild(track);

    function mkBtn(cls, label, svg) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lecturer-ticker-btn ' + cls;
      b.setAttribute('aria-label', label);
      b.title = label;
      b.innerHTML = svg;
      return b;
    }
    var pauseBtn = mkBtn('lecturer-ticker-pause', 'עצור את השורה הרצה',
      '<svg class="ico-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>' +
      '<svg class="ico-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>');
    var nextBtn = mkBtn('lecturer-ticker-next', 'ציטוט הבא',
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.5v13a1 1 0 0 0 1.5.86L16 14.2V18a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v3.8L7.5 4.64A1 1 0 0 0 6 5.5z" transform="translate(24 0) scale(-1 1)"/></svg>');
    var foldBtn = mkBtn('lecturer-ticker-fold', 'קפל את הציטוטים',
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ico-fold" d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path class="ico-unfold" d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>');

    bar.appendChild(viewport);
    bar.appendChild(pauseBtn);
    bar.appendChild(nextBtn);
    bar.appendChild(foldBtn);
    topbar.insertBefore(bar, topbar.firstChild);
    var shownAt = 0;

    function setPaused(paused) {
      bar.classList.toggle('is-paused', paused);
      pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      var label = paused ? 'הפעל את השורה הרצה' : 'עצור את השורה הרצה';
      pauseBtn.setAttribute('aria-label', label);
      pauseBtn.title = label;
      if (!paused && !bar.classList.contains('is-folded')) {
        layout();
        restartAnimation();
      }
    }

    function setFolded(folded) {
      bar.classList.toggle('is-folded', folded);
      foldBtn.setAttribute('aria-expanded', folded ? 'false' : 'true');
      var l = folded ? 'הצג את הציטוטים' : 'קפל את הציטוטים';
      foldBtn.setAttribute('aria-label', l);
      foldBtn.title = l;
      if (!folded) layout();
    }

    function layout() {
      var vw = viewport.clientWidth;
      var tw = track.scrollWidth;
      var dist = vw + tw;
      track.style.setProperty('--ticker-from', vw + 'px');
      track.style.setProperty('--ticker-to', (-tw) + 'px');
      track.style.animationDuration = Math.max(12, dist / SPEED_PX_PER_SEC) + 's';
    }

    function restartAnimation() {
      track.classList.remove('is-running');
      void track.offsetWidth; // reflow so the animation restarts from the beginning
      track.classList.add('is-running');
    }

    function show(idx) {
      var q = QUOTES[idx];
      titleEl.textContent = q[0];
      quoteEl.textContent = '"' + q[1] + '"';
      bar.title = q[0] + ' – "' + q[1] + '" ' + ATTRIBUTION;
      shownAt = Date.now();
      if (!bar.classList.contains('is-paused')) {
        layout();
        restartAnimation();
      }
    }

    // Swap only at the end of a full pass, so the text never jumps mid-scroll.
    track.addEventListener('animationiteration', function () {
      if (Date.now() - shownAt >= ROTATE_MS) show(nextIndex());
    });

    // Reduced-motion users get a static line, so rotate on a plain timer instead.
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    setInterval(function () {
      if (reduceMotion && reduceMotion.matches && !bar.classList.contains('is-paused') &&
          Date.now() - shownAt >= ROTATE_MS) {
        show(nextIndex());
      }
    }, 15000);

    pauseBtn.addEventListener('click', function () {
      var paused = !bar.classList.contains('is-paused');
      setPaused(paused);
      try { localStorage.setItem(PAUSE_KEY, paused ? '1' : '0'); } catch (e) { /* ignore */ }
    });

    nextBtn.addEventListener('click', function () { show(nextIndex()); });
    foldBtn.addEventListener('click', function () {
      var folded = !bar.classList.contains('is-folded');
      setFolded(folded);
      try { localStorage.setItem(FOLD_KEY, folded ? '1' : '0'); } catch (e) { /* ignore */ }
    });

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 150);
    });

    var storedPaused = true;
    try {
      var rawPaused = localStorage.getItem(PAUSE_KEY);
      if (rawPaused !== null) storedPaused = rawPaused === '1';
    } catch (e) { /* ignore */ }
    setPaused(storedPaused);
    var storedFolded = false;
    try { storedFolded = localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { /* ignore */ }
    show(nextIndex());
    setFolded(storedFolded);

    // Heebo may load after first layout; re-measure once fonts are ready.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
