"""Builds en/ from the Ukrainian app by replacing its texts. Fails if any Ukrainian text is left."""
import os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'en')
T = {
 "['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']": "['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']",
 "['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота', 'Неділя']": "['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']",
 "['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня']": "['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']",
 "`${String(Math.round(n)).replace(/\\B(?=(\\d{3})+$)/g, '\\u00a0')}\\u00a0грн`": "`$${String(Math.round(n)).replace(/\\B(?=(\\d{3})+$)/g, ',')}`",
 "'запис', 'записи', 'записів'": "'booking', 'bookings', 'bookings'", "'uk'": "'en'", 'lang="uk"': 'lang="en"', '"lang":"uk"': '"lang":"en"',
 'Впишіть ім’я клієнта': 'Enter the client name', 'Виберіть дату': 'Choose a date', 'Виберіть час': 'Choose a time', 'Виберіть тривалість': 'Choose a duration', 'Ціна має бути числом': 'The price must be a number',
 'Це не файл копії блокнота': 'This is not a notebook backup file', 'У файлі немає записів, які можна прочитати': 'No readable bookings in this file',
 'Олена Приклад': 'Olivia Sample', 'Ірина Зразок': 'Irene Example', 'Марія Тест': 'Mary Test', 'Світлана Зразок': 'Sophie Example', 'Юлія Приклад': 'Julia Sample', 'Анна Тест': 'Anna Test',
 'Манікюр': 'Manicure', 'Педикюр': 'Pedicure', 'Нарощування': 'Extensions', 'Просила тихішу музику': 'Prefers quiet music', '+38000000000': '+1 555 010 000',
 'Записи клієнтів у телефоні. Працює без інтернету.': 'Client bookings on your phone. Works offline.', 'Блокнот записів': 'Client notebook', '"Записи"': '"Bookings"',
 'Записати клієнта': 'New booking', 'aria-label="Розділи"': 'aria-label="Sections"', '>День<': '>Day<', '>Тиждень<': '>Week<', '>Клієнти<': '>Clients<', '>Копія<': '>Backup<',
 'Закрити': 'Close', "'Запис' : 'Новий запис'": "'Booking' : 'New booking'", 'Новий запис': 'New booking', 'Зберегти копію': 'Save a backup', '>Зберегти<': '>Save<', 'Клієнт<input': 'Client<input', 'Телефон<input': 'Phone<input', 'Необов’язково': 'Optional',
 'Процедура<input': 'Service<input', 'Дата<input': 'Date<input', 'Час<input': 'Time<input', 'Тривалість<select': 'Duration<select', 'Ціна, грн': 'Price, $', 'Нотатка': 'Note', 'Записати знову на той самий час': 'Book again at the same time',
 'Через 2 тижні': 'In 2 weeks', 'Через 3 тижні': 'In 3 weeks', 'Через 4 тижні': 'In 4 weeks', 'Видалити запис': 'Delete booking',
 'Не вдалося зберегти: у телефоні немає місця або сховище вимкнене': 'Not saved: the phone is out of space or storage is turned off', 'Попередній тиждень': 'Previous week', 'Наступний тиждень': 'Next week', ", разом ": ", total ", ', сьогодні': ', today', "'Сьогодні'": "'Today'",
 'Блокнот порожній': 'The notebook is empty', 'Натисніть на потрібну годину або на кнопку внизу. Щоб спершу роздивитися, додайте вигадані записи, потім їх можна прибрати одним натисканням.': 'Tap an hour or the button below. To look around first, add made-up bookings. You can remove them later with one tap.',
 'Показати приклад': 'Show an example', "'зайнято'": "'busy'", 'Записати на ${t}': 'Book at ${t}', "'Записати'": "'Book'", "'Тиждень'": "'Week'", "'Вільно'": "'Free'", 'Наступний: ': 'Next: ', 'Останній: ': 'Last: ',
 'Нікого не знайдено. Перевірте ім’я, процедуру або номер.': 'Nobody found. Check the name, service or number.', 'Клієнти з’являться тут після першого запису.': 'Clients appear here after the first booking.', 'Ім’я, телефон або процедура': 'Name, phone or service', 'Пошук клієнта': 'Find a client', "'Клієнти'": "'Clients'",
 'Остання копія: ': 'Last backup: ', 'Копії ще немає.': 'No backup yet.', "'Копія'": "'Backup'", ' у блокноті': ' in the notebook', 'Записи є лише на цьому телефоні': 'Bookings are only on this phone', 'Раз на тиждень зберігайте копію у «Файли». З неї можна відновити блокнот на новому телефоні. ': 'Save a backup to Files once a week. You can restore the notebook from it on a new phone. ',
 'Відновити з копії': 'Restore from a backup', 'Приклади прибрано': 'Examples removed', "'Повернути'": "'Undo'", 'Прибрати приклади': 'Remove examples', 'Як поставити на iPhone': 'How to install on iPhone', 'Відкрийте сторінку в Safari, натисніть «Поділитися», потім «На початковий екран». Зробіть це до перших записів: у значка на екрані свій окремий блокнот.': 'Open this page in Safari, tap Share, then Add to Home Screen. Do this before your first booking: the Home Screen icon keeps its own separate notebook.',
 'На цей час уже є: ': 'Already booked at this time: ', '. Зберегти все одно можна.': '. You can still save.', ' хв': ' min', ' год': ' h', 'Зміни збережено': 'Changes saved', 'Записано: ': 'Booked: ', 'Запис видалено': 'Booking deleted', 'Подзвонити ': 'Call ', 'Записати знову': 'Book again', ', разом ${': ', total ${',
 'Це вигадані записи. Прибрати їх можна в розділі «Копія»': 'These bookings are made up. Remove them in Backup', 'Копію передано. Перевірте, що файл зберігся': 'Backup handed over. Check that the file was saved', 'Не вдалося зберегти копію, спробуйте ще раз': 'The backup was not saved, please try again', 'Відновлено: ': 'Restored: ', "'Скасувати'": "'Undo'", 'zapysy-': 'bookings-',
 "'client-notebook'": "'client-notebook-en'", "'client-notebook-meta'": "'client-notebook-en-meta'", "'notebook-": "'notebooken-",
}
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT); shutil.copytree(os.path.join(ROOT, 'icons'), os.path.join(OUT, 'icons')); shutil.copy(os.path.join(ROOT, 'style.css'), OUT)
bad = []
for f in ['index.html', 'app.js', 'logic.js', 'sw.js', 'manifest.webmanifest']:
    s = open(os.path.join(ROOT, f), encoding='utf-8').read()
    for k in sorted(T, key=len, reverse=True): s = s.replace(k, T[k])
    if f == 'logic.js': s = re.sub(r"(row\(.*?, )(\d+)0(, '[^']*')?\)", lambda m: f"{m[1]}{m[2]}{m[3] or ''})", s)  # sample prices in dollars
    bad += [f + ': ' + l.strip()[:120] for l in s.split('\n') if re.search('[А-Яа-яЇїІіЄєҐґ]', l)]
    open(os.path.join(OUT, f), 'w', encoding='utf-8').write(s)
if bad: sys.exit('Untranslated:\n' + '\n'.join(bad))
print('en/ built')
