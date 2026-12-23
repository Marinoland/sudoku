var sudoku = new function() {
  var SIZE = 81;
  var puzzle = blank();
  var solution = null;
  var given = blank();
  var selected = -1;
  var conflicts = {};
  var playing = null;
  var applyingDifficulty = false;
  var notes = blankNotes();
  var notesMode = false;
  var undoStack = [];
  var elapsed = 0;
  var timerId = 0;
  var finished = false;
  var assisted = false;
  var scores = [];

  function blank() {
    var board = [];
    var i;
    for (i = 0; i < SIZE; i++) board[i] = 0;
    return board;
  }

  function blankNotes() {
    var board = [];
    var i;
    for (i = 0; i < SIZE; i++) board[i] = "";
    return board;
  }

  function copyBoard(source) {
    var board = [];
    var i;
    for (i = 0; i < SIZE; i++) board[i] = source[i];
    return board;
  }

  function shuffle(items) {
    var i, j, swap;
    for (i = items.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      swap = items[i];
      items[i] = items[j];
      items[j] = swap;
    }
    return items;
  }

  function rowOf(index) {
    return (index / 9) | 0;
  }

  function colOf(index) {
    return index % 9;
  }

  function boxOf(row, col) {
    return ((row / 3) | 0) * 3 + ((col / 3) | 0);
  }

  // Searching for a unique puzzle blocks the UI thread on Android.
  // A new game relabels one of these unique grids and shuffles rows
  // and columns inside their bands, which keeps the clue count.
  var EASY_SEEDS = [
    "004038901309020804050194000700810000590043008430006000005080002027001006183900000274638951319725864856194723762819435591243678438576219645387192927451386183962547",
    "036800150000700000870010009900350001082000593000900670007000840198204035603008002436829157219735468875416329964357281782641593351982674527193846198264735643578912",
    "370080052601320070209076030000800000002090080045003090426708910010000007003500240374189652681325479259476831967854123132697584845213796426738915518942367793561248",
    "009561000070048006046000001700030054003870902410005000835610749000009230000300005389561427571248396246793581792136854653874912418925673835612749167459238924387165",
    "000610003002058001841907000213009560080000107007001002038095700076100200005064000759612483362458971841937625213879564584326197697541832138295746476183259925764318",
    "010005080924000000080200704040050000001829040060340152400076900100902460796000020317495286924768531685213794243651879571829643869347152432576918158932467796184325",
    "050000000100206890308005600000021060004860013801090002579640301006000409403070006652984137147236895398715624735421968924867513861593742579642381216358479483179256",
    "107609000950308107430001000091025306075000090042003010000102080500030260080060001127659438956348127438271659891725346375416892642983715764192583519837264283564971",
  ];
  var MEDIUM_SEEDS = [
    "041000007002460350070890000000008000086500000037040600005026030028000010300100704641352897892467351573891462954618273286573149137249685415726938728934516369185724",
    "230004070009008102001205006003007000000009600908040005080500900020000800605403200236914578759638142841275396513867429472359681968142735387521964124796853695483217",
    "050002100000001058904000306300100860400008000020530409000010007200000015790005080857362194632941758914857326375194862469278531128536479583619247246783915791425683",
    "800907000000000507050200000010005948405300000002400010500102060000003000364090251841957632236814597957236184713625948495381726682479315579142863128563479364798251",
    "000001000000650300208300009072090010014000003080030275003020400007408902000003007935281746741659328268347159372596814514872693689134275893725461157468932426913587",
    "102806000040900000000000107900005018060100072000027903430009080870050009000000640192876354745931826683542197927365418364198572518427963436219785871654239259783641",
    "069002010007000030030070568014000025903200400500710090600000380000000002200180000869532714457861239132479568714398625983256471526714893641925387398647152275183946",
    "503029000080500000000100000035000718008410009000000364907001600350040907000090100543629871186574293792138456435962718678413529219857364927381645351246987864795132",
  ];
  var HARD_SEEDS = [
    "000470510010000000600000009000300720800000103150000000300004000000930006701200800938476512215893647647152389469318725872549163153627498326784951584931276791265834",
    "504008090010003000700000200380000005000870600000400000005006100900001407000000930564728391218963574793154268382619745149875623657432819475396182936281457821547936",
    "000790005679500200000000073004000020503008000000200007200003009850000001000060000382794615679531284415682973794316528523978146168245397247153869856429731931867452",
    "000060704100000080007000120501080000003000000000007300000006030008720050362004000835261794124975683697438125541389267973642518286157349759816432418723956362594871",
    "802000560000005230000040070080000609000001800500090100001300000900800000070402000892173564764985231315246978187534629439621857526798143241359786953867412678412395",
    "000000300628000000045000020000059000000120000003400001000005890100000003409302060971246385628537419345891726814759632567123948293468571732615894186974253459382167",
    "905000300400000097000000000003000500502004070000097030700000000050783000104020006925471368468352197317869425673218549592634871841597632789146253256783914134925786",
    "030702600028040030001000070000050000000400000056100400100300800409006005000200000935782614728641539641539278214953786397468152856127493162395847479816325583274961",
  ];

  function clueTarget() {
    var name = dom.getValue("difficulty");
    if (name === "Medium") return 30;
    if (name === "Hard") return 24;
    return 36;
  }

  function difficultyName() {
    var name = dom.getValue("difficulty");
    if (name === "Medium" || name === "Hard") return name;
    return "Easy";
  }

  function digitMap() {
    var map = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    var i, j, swap;
    for (i = 9; i > 1; i--) {
      j = 1 + Math.floor(Math.random() * i);
      swap = map[i];
      map[i] = map[j];
      map[j] = swap;
    }
    return map;
  }

  function unitMap() {
    var bands = shuffle([0, 1, 2]);
    var map = [];
    var band, inner, offset;
    for (band = 0; band < 3; band++) {
      inner = shuffle([0, 1, 2]);
      for (offset = 0; offset < 3; offset++) {
        map[band * 3 + offset] = bands[band] * 3 + inner[offset];
      }
    }
    return map;
  }

  function morphSeed(seed) {
    var digits = digitMap();
    var rows = unitMap();
    var cols = unitMap();
    var transpose = Math.random() < 0.5;
    var nextPuzzle = blank();
    var nextSolution = blank();
    var nextGiven = [];
    var index, row, col, destRow, destCol, dest, value, i;
    for (i = 0; i < SIZE; i++) nextGiven[i] = false;
    for (row = 0; row < 9; row++) {
      for (col = 0; col < 9; col++) {
        index = row * 9 + col;
        destRow = rows[row];
        destCol = cols[col];
        dest = transpose ? destCol * 9 + destRow : destRow * 9 + destCol;
        value = seed.charCodeAt(SIZE + index) - 48;
        nextSolution[dest] = digits[value];
        value = seed.charCodeAt(index) - 48;
        if (value === 0) {
          nextPuzzle[dest] = 0;
          nextGiven[dest] = false;
        } else {
          nextPuzzle[dest] = digits[value];
          nextGiven[dest] = true;
        }
      }
    }
    return { puzzle: nextPuzzle, solution: nextSolution, given: nextGiven };
  }

  function generate() {
    var target, bank, seed, dealt, clues, i;
    target = clueTarget();
    if (target === 30) bank = MEDIUM_SEEDS;
    else if (target === 24) bank = HARD_SEEDS;
    else bank = EASY_SEEDS;
    seed = bank[Math.floor(Math.random() * bank.length)];
    dealt = morphSeed(seed);
    puzzle = dealt.puzzle;
    solution = dealt.solution;
    given = dealt.given;
    selected = -1;
    conflicts = {};
    clues = 0;
    for (i = 0; i < SIZE; i++) if (given[i]) clues++;
    return clues;
  }

  function cellId(index) {
    return "cell-" + rowOf(index) + "-" + colOf(index);
  }

  function parseCell(id) {
    var parts, row, col;
    if (!id || id.indexOf("cell-") !== 0) return -1;
    parts = id.split("-");
    if (parts.length !== 3) return -1;
    row = parseInt(parts[1], 10);
    col = parseInt(parts[2], 10);
    if (isNaN(row) || isNaN(col) || row < 0 || row > 8 || col < 0 || col > 8) return -1;
    return row * 9 + col;
  }

  function setMessage(text) {
    dom.setText("status-line", text);
  }

  function play(name) {
    if (typeof api !== "undefined" && api.sound && typeof api.sound.play === "function") {
      api.sound.play(name);
    }
  }

  function colorsFor(index) {
    var digit = puzzle[index];
    var selectedDigit = selected >= 0 ? puzzle[selected] : 0;
    var peer = false;
    var sameDigit = selectedDigit > 0 && digit === selectedDigit;
    if (selected >= 0 && index !== selected) {
      peer = rowOf(index) === rowOf(selected) ||
        colOf(index) === colOf(selected) ||
        boxOf(rowOf(index), colOf(index)) === boxOf(rowOf(selected), colOf(selected));
    }
    if (conflicts[index] === true && index === selected) {
      return { background: "#f4b4b4", foreground: "#6e1212" };
    }
    if (conflicts[index] === true) {
      return { background: "#f8d0d0", foreground: "#8d1d1d" };
    }
    if (index === selected) {
      return { background: "#d9e8f8", foreground: "#10243f" };
    }
    if (sameDigit) {
      return { background: "#e5f0c4", foreground: "#1a1a1a" };
    }
    if (peer) {
      return { background: "#f4f0e8", foreground: "#1a1a1a" };
    }
    if (given[index]) {
      return { background: "#e4ddd2", foreground: "#1a1a1a" };
    }
    if (digit !== 0) {
      return { background: "#fffefb", foreground: "#1d4e89" };
    }
    return { background: "#fffefb", foreground: "#1a1a1a" };
  }

  function noteText(index) {
    var text = notes[index] || "";
    var seen = {};
    var out = "";
    var i, ch, digit;
    for (i = 0; i < text.length; i++) {
      ch = text.charAt(i);
      if (ch >= "1" && ch <= "9") seen[ch] = true;
    }
    for (digit = 1; digit <= 9; digit++) {
      ch = String(digit);
      if (seen[ch]) out += ch;
    }
    return out;
  }

  function labelFor(index) {
    var digit = puzzle[index];
    var marks;
    if (digit === 0) {
      marks = noteText(index);
      if (index === selected) return marks ? "[" + marks + "]" : "_";
      return marks ? marks : " ";
    }
    if (index === selected) return "[" + digit + "]";
    if (conflicts[index] === true) return digit + "*";
    if (given[index]) return String(digit);
    return "(" + digit + ")";
  }

  function paintIndex(index) {
    var colors;
    dom.setText(cellId(index), labelFor(index));
    if (typeof dom.setBackground === "function" && typeof dom.setForeground === "function") {
      colors = colorsFor(index);
      dom.setBackground(cellId(index), colors.background);
      dom.setForeground(cellId(index), colors.foreground);
    }
  }

  function paintAll() {
    var i;
    for (i = 0; i < SIZE; i++) paintIndex(i);
    paintTime();
  }

  function refreshConflicts() {
    var marked = {};
    var count = 0;
    function mark(index) {
      if (marked[index] === true) return;
      marked[index] = true;
      count++;
    }
    function addUnit(indexes) {
      var map = {};
      var j, value, key;
      for (j = 0; j < indexes.length; j++) {
        value = puzzle[indexes[j]];
        if (value === 0) continue;
        key = String(value);
        if (!map[key]) map[key] = [];
        map[key].push(indexes[j]);
      }
      for (key in map) {
        if (map.hasOwnProperty(key) && map[key].length > 1) {
          for (j = 0; j < map[key].length; j++) mark(map[key][j]);
        }
      }
    }
    var row, col, boxRow, boxCol, indexes, rr, cc;
    for (row = 0; row < 9; row++) {
      indexes = [];
      for (col = 0; col < 9; col++) indexes.push(row * 9 + col);
      addUnit(indexes);
    }
    for (col = 0; col < 9; col++) {
      indexes = [];
      for (row = 0; row < 9; row++) indexes.push(row * 9 + col);
      addUnit(indexes);
    }
    for (boxRow = 0; boxRow < 3; boxRow++) {
      for (boxCol = 0; boxCol < 3; boxCol++) {
        indexes = [];
        for (rr = 0; rr < 3; rr++) {
          for (cc = 0; cc < 3; cc++) {
            indexes.push((boxRow * 3 + rr) * 9 + (boxCol * 3 + cc));
          }
        }
        addUnit(indexes);
      }
    }
    conflicts = marked;
    return count;
  }

  function isComplete() {
    var i;
    for (i = 0; i < SIZE; i++) {
      if (puzzle[i] === 0) return false;
    }
    return true;
  }

  function formatDuration(total) {
    var seconds = total | 0;
    var hours, minutes, remain, minuteText, secondText;
    if (seconds < 0) seconds = 0;
    hours = (seconds / 3600) | 0;
    minutes = ((seconds % 3600) / 60) | 0;
    remain = seconds % 60;
    secondText = remain < 10 ? "0" + remain : String(remain);
    if (hours > 0) {
      minuteText = minutes < 10 ? "0" + minutes : String(minutes);
      return hours + ":" + minuteText + ":" + secondText;
    }
    return minutes + ":" + secondText;
  }

  function paintTime() {
    if (typeof dom !== "undefined" && typeof dom.setText === "function") {
      dom.setText("elapsed-time", formatDuration(elapsed));
    }
  }

  function displayStamp(at) {
    var text = String(at || "");
    var split = text.indexOf("T");
    var date, clock, end, second;
    if (split < 0) return text;
    date = text.substring(0, split);
    clock = text.substring(split + 1);
    end = clock.indexOf(".");
    if (end < 0) end = clock.indexOf("Z");
    if (end >= 0) clock = clock.substring(0, end);
    if (clock.charAt(clock.length - 1) === "Z") clock = clock.substring(0, clock.length - 1);
    second = clock.indexOf(":");
    if (second >= 0) second = clock.indexOf(":", second + 1);
    if (second > 0) clock = clock.substring(0, second);
    return date + " " + clock;
  }

  function paintScores() {
    var lines = [];
    var i, game;
    if (typeof dom === "undefined" || typeof dom.setOptions !== "function") return;
    if (!scores.length) {
      dom.setOptions("best-times", ["No finished games yet"], 0);
      return;
    }
    for (i = 0; i < scores.length; i++) {
      game = scores[i];
      lines.push((i + 1) + ". " + formatDuration(game.seconds) + "  " + game.difficulty + "  " + displayStamp(game.at));
    }
    dom.setOptions("best-times", lines, 0);
  }

  function paintNotesButton() {
    if (typeof dom !== "undefined" && typeof dom.setText === "function") {
      dom.setText("notes-mode", notesMode ? "Notes on" : "Notes");
    }
  }

  function stamp() {
    var now = new Date();
    if (typeof now.toISOString === "function") return now.toISOString();
    return String(now.getTime());
  }

  function writeFile(name, text) {
    var pending;
    if (typeof api === "undefined" || !api.file || typeof api.file.write !== "function") return;
    pending = api.file.write(name, text);
    if (pending && typeof pending.then === "function") pending.then(function() {}, function() {});
  }

  function saveGame() {
    var doc, flags, i;
    if (!solution) return;
    flags = [];
    for (i = 0; i < SIZE; i++) flags[i] = given[i] === true;
    doc = {
      puzzle: copyBoard(puzzle),
      solution: copyBoard(solution),
      given: flags,
      notes: copyBoard(notes),
      difficulty: playing || "Easy",
      elapsed: elapsed | 0,
      finished: finished === true,
      assisted: assisted === true,
      selected: selected
    };
    writeFile("sudoku-save", JSON.stringify(doc));
  }

  function saveScores() {
    writeFile("sudoku-scores", JSON.stringify({ games: scores }));
  }

  function stopTimer() {
    if (!timerId) return;
    if (typeof api !== "undefined" && typeof api.clearInterval === "function") {
      try { api.clearInterval(timerId); } catch (error) {}
    }
    timerId = 0;
  }

  function startTimer() {
    stopTimer();
    if (finished || assisted) return;
    if (typeof api === "undefined" || typeof api.setInterval !== "function") return;
    try {
      timerId = api.setInterval(function() {
        elapsed = (elapsed | 0) + 1;
        paintTime();
        saveGame();
      }, 1000);
    } catch (error) {
      timerId = 0;
    }
  }

  function snapshot() {
    return {
      puzzle: copyBoard(puzzle),
      notes: copyBoard(notes),
      selected: selected,
      finished: finished === true,
      assisted: assisted === true
    };
  }

  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 200) undoStack.shift();
  }

  function recordScore() {
    var next = scores.slice(0);
    next.push({
      at: stamp(),
      seconds: elapsed < 0 ? 0 : (elapsed | 0),
      difficulty: playing || difficultyName()
    });
    next.sort(function(a, b) {
      if (a.seconds !== b.seconds) return a.seconds - b.seconds;
      if (a.at < b.at) return -1;
      if (a.at > b.at) return 1;
      return 0;
    });
    if (next.length > 10) next.length = 10;
    scores = next;
    paintScores();
    saveScores();
  }

  function noteCompletion() {
    if (finished || assisted) return;
    finished = true;
    stopTimer();
    setMessage("Solved.");
    recordScore();
    saveGame();
    play("solved");
  }

  function digitsOk(list, allowZero) {
    var i, value, lowest;
    if (!list || list.length !== SIZE) return false;
    lowest = allowZero ? 0 : 1;
    for (i = 0; i < SIZE; i++) {
      value = list[i];
      if (typeof value !== "number" || value !== (value | 0) || value < lowest || value > 9) return false;
    }
    return true;
  }

  function applySave(doc) {
    var i, j, text, ch;
    if (!doc || typeof doc !== "object") return false;
    if (!digitsOk(doc.puzzle, true) || !digitsOk(doc.solution, false)) return false;
    if (!doc.given || doc.given.length !== SIZE || !doc.notes || doc.notes.length !== SIZE) return false;
    if (doc.difficulty !== "Easy" && doc.difficulty !== "Medium" && doc.difficulty !== "Hard") return false;
    if (typeof doc.elapsed !== "number" || !isFinite(doc.elapsed) || doc.elapsed < 0) return false;
    if (typeof doc.finished !== "boolean" || typeof doc.assisted !== "boolean") return false;
    if (typeof doc.selected !== "number" || doc.selected !== (doc.selected | 0) || doc.selected < -1 || doc.selected >= SIZE) return false;
    for (i = 0; i < SIZE; i++) {
      if (typeof doc.given[i] !== "boolean") return false;
      if (doc.given[i] && doc.puzzle[i] !== doc.solution[i]) return false;
      text = doc.notes[i];
      if (typeof text !== "string") return false;
      for (j = 0; j < text.length; j++) {
        ch = text.charAt(j);
        if (ch < "1" || ch > "9") return false;
      }
    }
    puzzle = copyBoard(doc.puzzle);
    solution = copyBoard(doc.solution);
    given = [];
    notes = blankNotes();
    for (i = 0; i < SIZE; i++) {
      given[i] = doc.given[i];
      notes[i] = doc.notes[i];
      if (given[i]) notes[i] = "";
      else notes[i] = noteText(i);
    }
    playing = doc.difficulty;
    elapsed = doc.elapsed | 0;
    finished = doc.finished;
    assisted = doc.assisted;
    selected = doc.selected;
    undoStack = [];
    conflicts = {};
    return true;
  }

  function applyScores(doc) {
    var games, next, i, game;
    if (!doc || Object.prototype.toString.call(doc.games) !== "[object Array]") return false;
    games = doc.games;
    next = [];
    for (i = 0; i < games.length; i++) {
      game = games[i];
      if (!game || typeof game.at !== "string" || game.at === "") continue;
      if (typeof game.seconds !== "number" || !isFinite(game.seconds) || game.seconds < 0) continue;
      if (game.difficulty !== "Easy" && game.difficulty !== "Medium" && game.difficulty !== "Hard") continue;
      next.push({ at: game.at, seconds: game.seconds | 0, difficulty: game.difficulty });
    }
    next.sort(function(a, b) {
      if (a.seconds !== b.seconds) return a.seconds - b.seconds;
      if (a.at < b.at) return -1;
      if (a.at > b.at) return 1;
      return 0;
    });
    if (next.length > 10) next.length = 10;
    scores = next;
    return true;
  }

  function showRestored() {
    var clues = 0;
    var i;
    restoreDifficulty(playing);
    refreshConflicts();
    paintAll();
    paintNotesButton();
    paintScores();
    if (finished || assisted) stopTimer();
    else startTimer();
    for (i = 0; i < SIZE; i++) if (given[i]) clues++;
    if (finished) setMessage("Solved.");
    else setMessage(playing + " puzzle, " + clues + " clues.");
  }

  function boot() {
    var pending, restored, platform;
    showScreen(false);
    paintTime();
    paintScores();
    paintNotesButton();
    if (typeof api.platform === "function") {
      platform = api.platform();
      if ((platform === "android" || platform === "web") && api.ads && typeof api.ads.banner === "function") {
        api.ads.banner("top");
      }
    }
    if (!api.file || typeof api.file.read !== "function") {
      sudoku.newGame();
      return;
    }
    pending = 2;
    restored = false;
    function settle() {
      pending--;
      if (pending > 0) return;
      paintScores();
      if (restored) showRestored();
      else sudoku.newGame();
    }
    function readInto(name, accept) {
      var pendingRead;
      try {
        pendingRead = api.file.read(name);
      } catch (error) {
        settle();
        return;
      }
      if (!pendingRead || typeof pendingRead.then !== "function") {
        settle();
        return;
      }
      pendingRead.then(function(text) { accept(text); settle(); }, function() { settle(); });
    }
    readInto("sudoku-save", function(text) {
      var doc = null;
      try { doc = JSON.parse(text); } catch (error) { doc = null; }
      restored = applySave(doc);
    });
    readInto("sudoku-scores", function(text) {
      var doc = null;
      try { doc = JSON.parse(text); } catch (error) { doc = null; }
      applyScores(doc);
    });
  }

  function reportProgress() {
    var count = refreshConflicts();
    if (isComplete() && count === 0) setMessage("Solved.");
    else if (conflicts[selected] === true) setMessage("That number conflicts.");
    else setMessage("Keep going.");
    return count;
  }

  function startGame() {
    var clues = generate();
    if (clues < 0) {
      setMessage("Could not build a puzzle. Try New game again.");
      play("denied");
      return false;
    }
    notes = blankNotes();
    undoStack = [];
    elapsed = 0;
    finished = false;
    assisted = false;
    playing = difficultyName();
    paintAll();
    paintNotesButton();
    startTimer();
    saveGame();
    setMessage(playing + " puzzle, " + clues + " clues.");
    play("new");
    return true;
  }

  function restoreDifficulty(name) {
    applyingDifficulty = true;
    dom.setValue("difficulty", name);
    applyingDifficulty = false;
  }

  function requestNewGame() {
    if (playing === null) {
      startGame();
      return;
    }
    var next = difficultyName();
    api.confirm(
      "New game",
      "Abandon this game and start a new " + next + " puzzle?",
      "New game",
      "Cancel"
    ).then(function(confirmed) {
      if (!confirmed) {
        if (next !== playing) restoreDifficulty(playing);
        return;
      }
      if (!startGame() && difficultyName() !== playing) restoreDifficulty(playing);
    });
  }

  this.newGame = function() {
    requestNewGame();
  };

  this.begin = boot;

  this.difficultyChanged = function() {
    if (applyingDifficulty || playing === null) return;
    if (difficultyName() === playing) return;
    requestNewGame();
  };

  this.selectCell = function(ev) {
    var index;
    if (!ev || !ev.targetId) return;
    index = parseCell(ev.targetId);
    if (index < 0) return;
    selected = index;
    paintAll();
    if (given[index]) {
      setMessage("That number is given.");
      play("denied");
      return;
    }
    if (finished) {
      setMessage("This puzzle is finished.");
      play("tap");
      return;
    }
    setMessage(notesMode ? "Toggle a note, or Clear." : "Enter a number, or Clear.");
    play("tap");
  };

  function toggleNote(digit) {
    var current, next, ch, i, found;
    if (selected < 0) {
      setMessage("Select a cell.");
      play("denied");
      return;
    }
    if (given[selected]) {
      setMessage("That number is given.");
      play("denied");
      return;
    }
    if (finished) {
      setMessage("This puzzle is finished.");
      play("denied");
      return;
    }
    ch = String(digit);
    current = noteText(selected);
    next = "";
    found = false;
    for (i = 0; i < current.length; i++) {
      if (current.charAt(i) === ch) found = true;
      else next += current.charAt(i);
    }
    if (!found) next += ch;
    pushUndo();
    if (puzzle[selected] !== 0) puzzle[selected] = 0;
    notes[selected] = noteTextValue(next);
    reportProgress();
    paintAll();
    saveGame();
    setMessage(notes[selected] ? "Note " + notes[selected] + "." : "Note cleared.");
    play("tap");
  }

  function noteTextValue(text) {
    var saved = notes[selected];
    var sorted;
    notes[selected] = text;
    sorted = noteText(selected);
    notes[selected] = saved;
    return sorted;
  }

  this.place = function(digit) {
    var count;
    digit = parseInt(digit, 10);
    if (selected < 0) {
      setMessage("Select a cell.");
      play("denied");
      return;
    }
    if (given[selected]) {
      setMessage("That number is given.");
      paintAll();
      play("denied");
      return;
    }
    if (isNaN(digit) || digit < 1 || digit > 9) return;
    if (finished) {
      setMessage("This puzzle is finished.");
      play("denied");
      return;
    }
    if (notesMode) {
      toggleNote(digit);
      return;
    }
    pushUndo();
    puzzle[selected] = digit;
    notes[selected] = "";
    count = reportProgress();
    paintAll();
    if (isComplete() && count === 0) {
      if (!assisted) noteCompletion();
      else {
        finished = true;
        stopTimer();
        saveGame();
        play("solved");
      }
    } else {
      saveGame();
      if (conflicts[selected] === true) play("conflict");
      else play("place");
    }
  };

  this.clearCell = function() {
    if (selected < 0) {
      setMessage("Select a cell.");
      play("denied");
      return;
    }
    if (given[selected]) {
      setMessage("That number is given.");
      paintAll();
      play("denied");
      return;
    }
    if (finished) {
      setMessage("This puzzle is finished.");
      play("denied");
      return;
    }
    if (puzzle[selected] === 0 && noteText(selected) === "") {
      setMessage("Cleared.");
      play("clear");
      return;
    }
    pushUndo();
    puzzle[selected] = 0;
    notes[selected] = "";
    reportProgress();
    paintAll();
    if (!isComplete()) setMessage("Cleared.");
    play("clear");
    saveGame();
  };

  this.check = function() {
    var count = refreshConflicts();
    paintAll();
    if (isComplete() && count === 0) {
      if (!assisted && !finished) noteCompletion();
      else {
        setMessage("Solved.");
        play("solved");
      }
    } else if (count === 0) {
      setMessage("No conflicts so far.");
      play("tap");
    } else {
      setMessage(count + " cells conflict.");
      play("conflict");
    }
  };

  function showScreen(menu) {
    dom.suspendLayout();
    try {
      dom.setVisible("play", !menu);
      dom.setVisible("menu-screen", !!menu);
    } finally {
      dom.resumeLayout();
    }
  }

  this.showMenu = function() {
    showScreen(true);
  };

  this.showBoard = function() {
    showScreen(false);
  };

  this.solve = function() {
    var i;
    if (!solution) {
      setMessage("Start a game first.");
      play("denied");
      return;
    }
    if (finished) {
      setMessage("Solved.");
      play("solved");
      return;
    }
    pushUndo();
    for (i = 0; i < SIZE; i++) {
      puzzle[i] = solution[i];
      notes[i] = "";
    }
    selected = -1;
    conflicts = {};
    assisted = true;
    finished = true;
    stopTimer();
    paintAll();
    saveGame();
    setMessage("Solved.");
    play("solved");
  };

  this.toggleNotes = function() {
    notesMode = !notesMode;
    paintNotesButton();
    setMessage(notesMode ? "Notes on. A digit toggles a candidate." : "Notes off.");
    play("tap");
  };

  this.undo = function() {
    var snap;
    if (!undoStack.length) {
      setMessage("Nothing to undo.");
      play("denied");
      return;
    }
    snap = undoStack.pop();
    puzzle = snap.puzzle;
    notes = snap.notes;
    selected = snap.selected;
    finished = snap.finished;
    assisted = snap.assisted;
    conflicts = {};
    refreshConflicts();
    paintAll();
    paintNotesButton();
    if (finished || assisted) stopTimer();
    else startTimer();
    saveGame();
    setMessage("Undid the last edit.");
    play("tap");
  };

  function moveSelection(rowStep, colStep) {
    var row, col;
    if (selected < 0) {
      selected = 0;
    } else {
      row = rowOf(selected);
      col = colOf(selected);
      row = (row + rowStep + 9) % 9;
      col = (col + colStep + 9) % 9;
      selected = row * 9 + col;
    }
    paintAll();
    if (given[selected]) {
      setMessage("That number is given.");
      play("denied");
    } else if (finished) {
      setMessage("This puzzle is finished.");
      play("tap");
    } else {
      setMessage(notesMode ? "Toggle a note, or Clear." : "Enter a number, or Clear.");
      play("tap");
    }
  }

  this.onKey = function(event) {
    var key, digit;
    if (!event || event.type !== "key") return false;
    key = event.key;
    if (key === "Escape") {
      if (selected < 0) return false;
      selected = -1;
      paintAll();
      setMessage("Select a cell.");
      return true;
    }
    if (key === "ArrowLeft") {
      moveSelection(0, -1);
      return true;
    }
    if (key === "ArrowRight") {
      moveSelection(0, 1);
      return true;
    }
    if (key === "ArrowUp") {
      moveSelection(-1, 0);
      return true;
    }
    if (key === "ArrowDown") {
      moveSelection(1, 0);
      return true;
    }
    if (key === "n" || key === "N") {
      sudoku.toggleNotes();
      return true;
    }
    if (key === "u" || key === "U") {
      sudoku.undo();
      return true;
    }
    if (key === "Backspace" || key === "Delete" || key === "0") {
      sudoku.clearCell();
      return true;
    }
    digit = parseInt(key, 10);
    if (!isNaN(digit) && digit >= 1 && digit <= 9) {
      sudoku.place(digit);
      return true;
    }
    return false;
  };
};

if (typeof api !== "undefined" && typeof api.onReady === "function") {
  api.onReady(function() {
    sudoku.begin();
  });
}

if (typeof api !== "undefined" && typeof api.onKey === "function") {
  api.onKey(function(event) {
    return sudoku.onKey(event);
  });
}
