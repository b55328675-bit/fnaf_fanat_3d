export const TEXTS = {
  ru: {
    titleSub: 'Трёхмерный хоррор на выживание • Свободное перемещение в реальном времени',
    newGame: 'Новая игра (Ночь 1)',
    continueGame: 'Продолжить',
    selectNight: 'Выбор ночи / Своя ночь',
    controlsBtn: 'Управление и механики',
    secretsBtn: 'Пасхалки и секреты',
    nightLabel: 'НОЧЬ',
    customNight: 'Своя ночь',
    startCustom: 'Начать смену',
    back: 'Назад',
    powerLeft: 'Энергия:',
    usage: 'Расход:',
    flashlight: 'Фонарик:',
    stamina: 'Выносливость',
    crouching: 'СКРЫТНОСТЬ (ПРИСЕД)',
    camOpenBtn: 'МОНИТОР КАМЕР [TAB]',
    camCloseBtn: 'ЗАКРЫТЬ МОНИТОР [TAB]',
    camAudioOnly: '- КАМЕРА ОТКЛЮЧЕНА -\nТОЛЬКО АУДИО',
    camSignalLost: 'ПОТЕРЯ СИГНАЛА...',
    muteCall: 'ПРОПУСТИТЬ ЗВОНОК',
    hourPrefix: ':00',
    am: 'AM',
    pauseTitle: 'ПАУЗА',
    resume: 'Продолжить',
    restartNight: 'Перезапустить ночь',
    mainMenu: 'Главное меню',
    controlsHint: 'WASD — ходьба | Shift — бег | C/Ctrl — присед | F — фонарик | E — действие | Q/R — двери | Z/X — свет | TAB — камеры',
    gameOverTitle: 'ИГРА ОКОНЧЕНА',
    gameOverSub: 'Вас засунули в запасной костюм аниматроника...',
    retryNight: 'Повторить ночь',
    winSub: 'Смена завершена! Вы пережили эту ночь.',
    nextNight: 'Следующая ночь',
    paycheckTitle: 'ЧЕК ФАЗБЕР ЭНТЕРТЕЙНМЕНТ',
    paycheckText: 'Поздравляем! Вы отработали все 5 ночей. $120.00 за 30 часов ужаса.',
    clickToLock: 'Нажмите на экран для управления мышью (ESC — курсор)',
    phoneLines: {
      1: [
        'Алло? Алло-алло! Эй, поздравляю с новой работой в пиццерии Фредди Фазбера!',
        'У тебя есть планшет камер [TAB], стальные двери [Q/R] и свет в коридорах [Z/X].',
        'Но учти — в этой смене двери в коридоры не заперты. Ты можешь свободно ходить по всей пиццерии с фонариком [F].',
        'Аниматроники бродят в реальном времени. Если услышишь тяжёлые шаги — присядь [Ctrl/C] в тени или беги в офис и захлопни дверь!',
        'И проверяй Пиратскую бухту (CAM 1C)... Фокси не любит, когда о нём забывают. Удачи дожить до 6 утра!',
      ],
      2: [
        'Алло? Ого, ты продержался первую ночь! Вторая обычно активнее.',
        'Бонни и Чика теперь чаще заглядывают в окна офиса. Фокси стал нетерпеливее.',
        'Если будешь исследовать Закулисье или Кухню — помни, что свет фонарика [F] может на секунду ослепить их, дав шанс убежать.',
      ],
      3: [
        'Алло, эй! Отличная работа. Сегодня ночью активируется сам Фредди.',
        'Фредди держится в темноте и почти не двигается, пока ты смотришь на него через камеры. Слушай его глубокий смех!',
      ],
      4: [
        'Алло?.. Слушай, четвёртая ночь... они становятся быстрее и агрессивнее.',
        'Экономь заряд! Не оставляй двери закрытыми без нужды, иначе в 0% энергии придёт Фредди...',
      ],
      5: [
        '...*помехи*... ПЯТАЯ НОЧЬ... ОНИ ПОВСЮДУ. СЛЕДИ ЗА КАМЕРАМИ И ДВЕРЯМИ. ЖДИ 6:00 AM!',
      ],
    },
    tapes: {
      tape1: 'ЗАПИСЬ #1 (Закулисье): «Вчера в комнату за сценой завели пятерых детей... Костюмы начали источать странный запах. Эндо-01 сам поворачивает голову...»',
      tape2: 'ЗАПИСЬ #2 (Пиратская бухта): «Фокси снова сломан. Табличка OUT OF ORDER иногда меняется сама по себе на IT\'S ME... Охранник уволился.»',
      tape3: 'ЗАПИСЬ #3 (Кухня): «Камера 6 отключена намеренно. Ночью Чика гремит кастрюлями на кухне, будто пытается что-то приготовить...»',
    },
    lore: {
      rules: 'ПРАВИЛА БЕЗОПАСНОСТИ ФРЕДДИ ФАЗБЕРА:\n1. Не бегать.\n2. Не кричать.\n3. Не прикасаться к Фредди.\n4. Покинуть зал до наступления темноты.\n(На обратной стороне нацарапано: «ОНИ ЖИВЫЕ»)',
      newspaper: 'ВЫРЕЗКА ИЗ ГАЗЕТЫ:\n«Местной пиццерии грозит закрытие. Пятеро детей пропали после того, как человек в костюме маскота заманил их в служебную комнату...»',
    },
    secretsList: [
      { id: 'noseHonk', title: 'Классический гудок', desc: 'Нажать на нос Фредди на постере CELEBRATE! в офисе.' },
      { id: 'goldenFreddy', title: 'IT\'S ME (Золотой Фредди)', desc: 'Увидеть мутировавший постер на CAM 2B и встретить Золотого Фредди в офисе.' },
      { id: 'pirateSign', title: 'Призрачная табличка', desc: 'Поймать момент, когда табличка Пиратской бухты гласит «IT\'S ME».' },
      { id: 'endoStare', title: 'Живой эндоскелет', desc: 'Зайти в Закулисье (CAM 5) и увидеть, как Эндо-01 и запасные головы следят за вами.' },
      { id: 'tapesAll', title: 'Архивариус Фазбера', desc: 'Найти все 3 секретные кассеты, исследуя пиццерию (Закулисье, Бухта, Кухня).' },
      { id: 'cupcake', title: 'Карл наблюдает', desc: 'Потрогать кексик Карла на столе в офисе.' },
      { id: '1987', title: 'Укус \'87 (1/9/8/7)', desc: 'Выставить интеллект 1-9-8-7 в меню «Своя ночь» и нажать «Начать смену».' },
    ],
    guideHtml: `
      <ul>
        <li><b>Свободный 3D-мир:</b> Вы можете оставаться в офисе ИЛИ свободно ходить по всей пиццерии (Сцена, Обеденный зал, Пиратская бухта, Закулисье, Кладовка, Туалеты, Кухня).</li>
        <li><b>Управление:</b> <code>WASD</code> — движение, <code>Shift</code> — бег, <code>Ctrl</code> или <code>C</code> — присед (скрытность!), <code>F</code> — фонарик, <code>E</code> — взаимодействие, <code>TAB</code> — монитор камер.</li>
        <li><b>Быстрые кнопки в офисе:</b> <code>Q</code> / <code>R</code> (или клик по красной кнопке) — левая/правая дверь, <code>Z</code> / <code>X</code> (или клик по белой кнопке) — свет в коридорах.</li>
        <li><b>Поведение врагов:</b> Бонни (левый коридор), Чика (правый коридор и кухня), Фредди (держится тени, замирает под камерой), Фокси (спринт из Пиратской бухты — следите за CAM 1C!).</li>
        <li><b>Совет для вылазок:</b> Если аниматроник заметит вас в коридоре, посветите фонариком прямо ему в лицо — это ошеломит его на мгновение, чтобы вы успели убежать! А если заряд падает к нулю, в <b>Закулисье (CAM 5)</b> есть <b>резервный генератор (+18% энергии раз за ночь)</b>.</li>
      </ul>
    `,
  },
  en: {
    titleSub: '3D Survival Horror • Real-Time Free-Roam Recreation',
    newGame: 'New Game (Night 1)',
    continueGame: 'Continue',
    selectNight: 'Night Select / Custom Night',
    controlsBtn: 'Controls & Mechanics',
    secretsBtn: 'Easter Eggs & Secrets',
    nightLabel: 'NIGHT',
    customNight: 'Custom Night',
    startCustom: 'Start Shift',
    back: 'Back',
    powerLeft: 'Power left:',
    usage: 'Usage:',
    flashlight: 'Flashlight:',
    stamina: 'Stamina',
    crouching: 'STEALTH (CROUCHED)',
    camOpenBtn: 'CAMERA MONITOR [TAB]',
    camCloseBtn: 'CLOSE MONITOR [TAB]',
    camAudioOnly: '- CAMERA DISABLED -\nAUDIO ONLY',
    camSignalLost: 'SIGNAL LOST...',
    muteCall: 'MUTE CALL',
    hourPrefix: ':00',
    am: 'AM',
    pauseTitle: 'PAUSED',
    resume: 'Resume',
    restartNight: 'Restart Night',
    mainMenu: 'Main Menu',
    controlsHint: 'WASD Move | Shift Sprint | Ctrl/C Crouch | F Flashlight | E Interact | Q/R Doors | Z/X Lights | TAB Cameras',
    gameOverTitle: 'GAME OVER',
    gameOverSub: 'You were stuffed into a spare Freddy Fazbear suit...',
    retryNight: 'Retry Night',
    winSub: 'Shift complete! You survived until 6 AM.',
    nextNight: 'Next Night',
    paycheckTitle: 'FAZBEAR ENTERTAINMENT PAYCHECK',
    paycheckText: 'Congratulations! You survived all 5 nights. $120.00 for 30 hours of terror.',
    clickToLock: 'Click viewport to lock mouse (ESC for cursor)',
    phoneLines: {
      1: [
        "Uh, hello? Hello, hello! Welcome to your new summer job at Freddy Fazbear's Pizza!",
        'You have your security camera tablet [TAB], steel blast doors [Q/R], and hall lights [Z/X].',
        'Notice the doors out of the office are open — you can freely walk anywhere in the pizzeria with your flashlight [F].',
        'The animatronics roam in real time. If you hear heavy footsteps, crouch [Ctrl] in the shadows or sprint back and slam the door!',
        "And check Pirate Cove (CAM 1C)... Foxy doesn't like being forgotten. Good luck!",
      ],
      2: [
        'Hello? Hey, you made it to Night 2! Things get more active tonight.',
        'Bonnie and Chica linger at the office windows, and Foxy is getting restless.',
        'If you explore the halls, shining your flashlight directly in their face can briefly stun them!',
      ],
      3: [
        'Hey there! Night 3 is where Freddy himself becomes active.',
        'Freddy sticks to the dark and slows down when watched on cameras. Listen for his deep laugh!',
      ],
      4: [
        'Hello?.. Night 4 is brutal. Keep track of power usage — if you hit 0%, Freddy comes with his music box...',
      ],
      5: [
        '...*static*... NIGHT 5... THEY ARE EVERYWHERE. WATCH THE CAMERAS AND SURVIVE UNTIL 6 AM!',
      ],
    },
    tapes: {
      tape1: 'TAPE #1 (Backstage): "Five kids were lured behind the stage yesterday... A foul odor is coming from the suits. Endo-01 keeps turning its head..."',
      tape2: 'TAPE #2 (Pirate Cove): "Foxy is out of order again. Sometimes the sign flickers to IT\'S ME on its own. Previous guard quit."',
      tape3: 'TAPE #3 (Kitchen): "Camera 6 was disabled intentionally. At night Chica bangs pots and pans in the dark..."',
    },
    lore: {
      rules: "FREDDY FAZBEAR'S RULES FOR SAFETY:\n1. Do not run.\n2. Do not yell.\n3. Do not touch Freddy.\n4. Leave before dark.\n(Scratched on the back: 'THEY ARE ALIVE')",
      newspaper: 'NEWSPAPER CLIPPING:\n"Local pizzeria threatened with shutdown. Five children reported missing after a mascot lured them into a back room..."',
    },
    secretsList: [
      { id: 'noseHonk', title: 'Classic Nose Honk', desc: "Click Freddy's nose on the CELEBRATE! poster in the office." },
      { id: 'goldenFreddy', title: "IT'S ME (Golden Freddy)", desc: 'Spot the mutated poster on CAM 2B and face Golden Freddy in the office.' },
      { id: 'pirateSign', title: 'Haunted Cove Sign', desc: "Witness Pirate Cove's sign mutate into 'IT'S ME'." },
      { id: 'endoStare', title: 'Watching Endoskeleton', desc: 'Enter Backstage (CAM 5) and watch Endo-01 and spare heads track you.' },
      { id: 'tapesAll', title: 'Fazbear Archivist', desc: 'Collect all 3 hidden cassette tapes (Backstage, Pirate Cove, Kitchen).' },
      { id: 'cupcake', title: 'Carl Watches', desc: 'Interact with Carl the Cupcake on the office desk.' },
      { id: '1987', title: "Bite of '87 (1/9/8/7)", desc: 'Set AI to 1-9-8-7 in Custom Night and click Start Shift.' },
    ],
    guideHtml: `
      <ul>
        <li><b>Full 3D Free-Roam:</b> Stay in the Security Office OR explore the entire pizzeria (Show Stage, Dining Area, Pirate Cove, Backstage, Supply Closet, Restrooms, Kitchen).</li>
        <li><b>Controls:</b> <code>WASD</code> Move, <code>Shift</code> Sprint, <code>Ctrl/C</code> Crouch (stealth!), <code>F</code> Flashlight, <code>E</code> Interact, <code>TAB</code> Camera Monitor.</li>
        <li><b>Office Shortcuts:</b> <code>Q</code> / <code>R</code> (or click red buttons) toggle Left/Right Doors, <code>Z</code> / <code>X</code> toggle Hall Lights.</li>
        <li><b>Animatronic AI:</b> Bonnie (West Hall), Chica (East Hall & Kitchen), Freddy (shadows, stalled by camera gaze), Foxy (sprints from Pirate Cove — check CAM 1C!).</li>
        <li><b>Stealth & Counterplay:</b> Crouch behind tables to reduce detection, flash your light directly into Bonnie/Chica's eyes to briefly stagger them, or brave <b>Backstage (CAM 5)</b> to flip the <b>Auxiliary Breaker (+18% Power once per night)</b>!</li>
      </ul>
    `,
  },
};
