// Experimind AI Learning Lab v5.0 (100/100 Edition) — Kid-Centric Controller, Confetti & Master-Detail Academy
window.ExperimindConfetti = (function() {
  var canvas = null;
  var ctx = null;
  var particles = [];
  var animFrameId = null;

  function initCanvas() {
    if (!canvas) {
      canvas = document.getElementById('exp-confetti-canvas');
      if (canvas) {
        ctx = canvas.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
      }
    }
  }

  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function burst(x, y, count) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    initCanvas();
    if (!canvas || !ctx) return;
    var num = count || 85;
    var originX = (typeof x === 'number') ? x : canvas.width / 2;
    var originY = (typeof y === 'number') ? y : canvas.height / 3;
    var colors = ['#facc15', '#38bdf8', '#ec4899', '#10b981', '#a855f7', '#f97316', '#e11d48', '#22c55e'];

    for (var i = 0; i < num; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 4 + Math.random() * 12;
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: 7 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 14,
        alpha: 1,
        shape: Math.random() > 0.35 ? 'rect' : 'circle',
        gravity: 0.28 + Math.random() * 0.15,
        drag: 0.982
      });
    }

    if (!animFrameId) {
      animFrameId = requestAnimationFrame(loop);
    }
  }

  function loop() {
    if (!canvas || !ctx) {
      animFrameId = null;
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.rotation += p.rotSpeed;
      p.alpha -= 0.009;

      if (p.alpha <= 0 || p.y > canvas.height + 20) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;

      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      animFrameId = requestAnimationFrame(loop);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      animFrameId = null;
    }
  }

  return {
    burst: burst
  };
})();

window.ExperimindApp = (function() {
  var state = {
    route: 'home',       // 'home' | 'grade' | 'lesson' | 'game' | 'vision' | 'external' | 'videos' | 'books' | 'simulators'
    param: '',
    bandFilter: 'all',
    searchQuery: '',
    quizAnswers: {},     // lessonId -> { qIdx: selectedIdx }
    // Video & Digital Learning Resources Academy State (Khan Academy / BrainPOP style)
    selectedVideoId: 'vid-01',
    videoBandFilter: 'all',
    videoPlayerMode: 'animated', // 'animated' (100% offline canvas) | 'youtube' (youtube-nocookie embed)
    videoSubTab: 'guide',        // 'guide' | 'flashcards' | 'quiz' | 'worksheet'
    flippedCards: {},            // key -> bool
    checkpointAnswers: {},       // vidId -> optIdx
    selectedBookId: 'cbse-ai-class6'
  };

  function lessonText(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>');
  }

  function getCurriculum() {
    return window.EXPERIMIND_CURRICULUM || { grades: [], lessons: [] };
  }

  function findLesson(lessonId) {
    var lessons = getCurriculum().lessons || [];
    return lessons.find(function(l) { return l.id === lessonId; }) || lessons[0];
  }

  function updateHeaderBadges() {
    var soundBtn = document.getElementById('header-sound-btn');
    if (soundBtn && window.ExperimindAudio) {
      var on = window.ExperimindAudio.isEnabled();
      soundBtn.textContent = on ? '🔊 Sound: ON' : '🔇 Sound: Off';
      soundBtn.className = 'exp-TogglePill' + (on ? ' exp-TogglePill--on' : '');
    }
  }

  function navigate(route, param) {
    if (window.ExperimindSimulators) window.ExperimindSimulators.cleanup();
    if (window.ExperimindVisionLab) window.ExperimindVisionLab.stopHardwareCamera();
    if (window.ExperimindVideoPlayer) window.ExperimindVideoPlayer.stopAll();
    if (route === 'videos') state.videoPlayerMode = 'animated';
    state.route = route || 'home';
    state.param = param || '';
    var newHash = '#' + state.route + (state.param ? '/' + encodeURIComponent(state.param) : '');
    if (window.location.hash !== newHash) {
      try { history.pushState(null, '', newHash); } catch (e) {}
    }
    renderApp();
    window.scrollTo(0, 0);
  }

  let homeGrade = 'All', homeQuery = '';
  let report = {};
  let learners = [];
  let learner = '';
  try {
    learners = JSON.parse(localStorage.getItem('lab-learners-v1') || '[]')
      .filter(item => /^[a-f0-9-]{36}$/.test(item.id) && typeof item.name === 'string');
    learner = learners.find(item => item.id === localStorage.getItem('lab-active-learner'))?.id || '';
  } catch (_) {}

  function selectLearner(id) {
    learner = id;
    report = {};
    state.quizAnswers = {};
    try {
      localStorage.setItem('lab-learners-v1', JSON.stringify(learners));
      localStorage.setItem('lab-active-learner', learner);
    } catch (_) {}
  }

  async function loadReport() {
    await writes;
    const response = await fetch('/api/v1/progress/report?' + new URLSearchParams(learner ? {learner} : {}));
    if (!response.ok) throw Error('Progress unavailable');
    return response.json();
  }

  function currentLearnerName() {
    return learners.find(item => item.id === learner)?.name || 'Shared device';
  }

  function renderProgress(mainEl) {
    mainEl.innerHTML = '<section class="class-progress"><header class="class-intro"><h1>Classroom progress</h1>' +
      '<p>Use a team name or bench number. Anyone using this browser can switch profiles.</p></header>' +
      '<div class="profile-controls"><label>View progress for<select id="learner-switch"></select></label>' +
      '<form id="learner-add"><label>New bench name<input maxlength="32" required></label>' +
      '<button class="btn-Primary">Add bench</button><p role="status"></p></form></div>' +
      '<p id="report-status" role="status">Loading progress…</p><div class="report-table"></div>' +
      '<button class="btn-Secondary" data-nav="home">Back to classes</button>' +
      '<button class="btn-Secondary" type="button" id="print-progress" disabled>Print progress</button></section>';
    bindNavButtons(mainEl);
    const select = mainEl.querySelector('#learner-switch');
    select.add(new Option('Shared device', ''));
    learners.forEach(item => select.add(new Option(item.name, item.id)));
    select.value = learner;
    const status = mainEl.querySelector('#report-status');
    const table = mainEl.querySelector('.report-table');
    const print = mainEl.querySelector('#print-progress');
    async function refresh() {
      const requested = learner;
      table.replaceChildren();
      print.disabled = true;
      status.textContent = 'Loading progress…';
      try {
        const data = await loadReport();
        if (!table.isConnected || requested !== learner) return;
        const rows = getCurriculum().lessons.filter(l => data[l.id]);
        status.textContent = currentLearnerName() + ' · ' + rows.length + ' lessons started';
        if (!rows.length) return;
        table.innerHTML = '<table><caption>Latest results by lesson</caption><thead><tr><th scope="col">Lesson</th>' +
          '<th scope="col">Lab</th><th scope="col">Quiz</th></tr></thead><tbody>' +
          rows.map(l => {
            const row = data[l.id];
            return '<tr><th scope="row">' + lessonText(l.title) + '</th><td>' +
              (row.practiced ? 'Practiced' : 'Not recorded') + '</td><td>' +
              row.correct + ' / ' + l.quiz.length + ' correct · ' + row.answered + ' answered</td></tr>';
          }).join('') + '</tbody></table>';
        print.disabled = false;
      } catch (_) {
        if (status.isConnected && requested === learner) status.textContent = 'Saved progress unavailable.';
      }
    }
    select.onchange = () => {selectLearner(select.value); refresh();};
    const form = mainEl.querySelector('#learner-add');
    form.onsubmit = event => {
      event.preventDefault();
      const input = form.querySelector('input');
      const name = input.value.trim();
      const result = form.querySelector('p');
      if (!name || ['Shared device', ...learners.map(item => item.name)].some(value => value.toLowerCase() === name.toLowerCase())) {
        result.textContent = 'Enter a unique bench name.';
        input.focus();
        return;
      }
      const id = crypto.randomUUID();
      learners.push({id, name});
      selectLearner(id);
      select.add(new Option(name, id));
      select.value = id;
      form.reset();
      result.textContent = 'Bench added.';
      refresh();
    };
    print.onclick = () => window.print();
    refresh();
  }
  function renderHome(mainEl) {
    const {grades, lessons} = getCurriculum();
    mainEl.innerHTML = '<header class="class-intro"><h1>Experimind AI Learning Lab</h1><p>Find your next classroom experiment.</p></header>' +
      '<div class="catalog-controls"><label>Search lessons<input type="search" id="lesson-search" placeholder="Lesson, topic or activity"></label><strong id="progress-count" role="status"></strong><button class="btn-Secondary" data-nav="progress">Progress &amp; benches</button></div>' +
      '<div class="class-links" aria-label="Filter by class">' + ['All', ...grades.map(g=>g.id)].map(id=>'<button class="btn-Secondary" data-grade="'+id+'">'+id+'</button>').join('') +
      '</div><div class="browse-grid"></div>';
    const grid = mainEl.querySelector('.browse-grid'), search = mainEl.querySelector('input');
    search.value = homeQuery;
    bindNavButtons(mainEl);
    function draw() {
      const focused = grid.contains(document.activeElement) ? document.activeElement.dataset.param : null;
      const query = homeQuery.trim().toLowerCase();
      const matches = lessons.filter(l=>(homeGrade==='All'||l.gradeId===homeGrade) &&
        [l.id,l.title,l.subtitle,l.gradeId,l.simConfig.title].join(' ').toLowerCase().includes(query));
      grid.innerHTML = matches.map(renderLessonCardHtml).join('') || '<p>No matching lessons. Try another topic or class.</p>';
      bindNavButtons(grid);
      if (focused) grid.querySelector('[data-param="'+focused+'"]')?.focus({preventScroll:true});
      mainEl.querySelectorAll('[data-grade]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.grade===homeGrade)));
    }
    search.oninput = ()=>{homeQuery=search.value; draw();};
    mainEl.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>{homeGrade=b.dataset.grade;draw();});
    draw();
    const count=mainEl.querySelector('#progress-count');
    count.textContent='Loading saved progress…';
    loadReport().then(data=>{
      if(!grid.isConnected)return;
      report = data;
      const values = Object.values(data);
      count.textContent = currentLearnerName() + ' · ' + values.filter(row=>row.practiced).length +
        ' labs practiced · ' + values.filter(row=>row.quiz_passed).length + ' quizzes passed';
      draw();
    }).catch(()=>{count.textContent='Saved progress unavailable';});
  }

  function renderLessonCardHtml(l) {
    return '<button class="exp-LessonCard lesson-link" style="--grade:'+l.gradeAccent+'" data-nav="lesson" data-param="'+l.id+'"><small>'+l.gradeId+
      (report[l.id]?.practiced?' · Lab practiced':'') + (report[l.id]?.quiz_passed?' · Quiz passed':'')+'</small><strong>'+l.icon+' '+lessonText(l.title)+'</strong><span>'+lessonText(l.subtitle)+'</span><em>'+lessonText(l.simConfig.title || l.simConfig.mode || 'Interactive lab')+'</em></button>';
  }

  function renderGradeView(mainEl) {
    var curr = getCurriculum();
    var g = (curr.grades || []).find(function(gr) { return gr.id === state.param; }) || curr.grades[0];
    var gLessons = (curr.lessons || []).filter(function(l) { return l.gradeId === g.id; });

    var html = '<div style="margin-bottom:22px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">';
    html += '<button type="button" class="btn-Secondary" data-nav="home" data-param="">← Back to All 10 Classes</button>';
    html += '<div style="display:flex;gap:10px;flex-wrap:wrap;">';
    html += '<button type="button" class="btn-Primary" data-nav="vision" data-param="' + g.id + '">📷 Open ' + g.shortName + ' Webcam Lab</button>';
    html += '<button type="button" class="btn-Secondary" data-nav="videos" data-param="">🎥 AI Tutorial Videos & Resources</button>';
    html += '</div></div>';

    html += '<div class="vision-HeaderCard" style="border-left: 8px solid ' + g.accent + ';">';
    html += '<div><span class="sim-EngineBadge">' + g.band + ' • ' + g.ageRange + '</span>';
    html += '<h2 style="font-size:2.1rem;font-weight:900;margin:8px 0;">' + g.icon + ' ' + g.name + ' — 8 AI Educational Games</h2>';
    html += '<p style="color:#e2e8f0;font-size:1.08rem;">' + g.summary + '</p></div></div>';

    html += '<div class="exp-LessonGrid">';
    gLessons.forEach(function(l) {
      html += renderLessonCardHtml(l);
    });
    html += '</div>';

    mainEl.innerHTML = html;
    bindNavButtons(mainEl);
  }

  function renderAllSimulators(mainEl) {
    var curr = getCurriculum();
    var lessons = curr.lessons || [];
    var filtered = lessons.filter(function(l) {
      return state.bandFilter === 'all' || l.bandCode === state.bandFilter;
    });

    var html = '<div class="vision-HeaderCard">';
    html += '<div><span class="sim-EngineBadge">PILLAR 1 • 80 INTERACTIVE HANDS-ON LABS</span>';
    html += '<h2 style="font-size:2rem;font-weight:900;margin:6px 0;">🎮 AI Educational Games (LKG to Class 8)</h2>';
    html += '<p style="color:#e2e8f0;">Filter by grade band below and click any game card to launch its interactive simulator!</p></div></div>';

    html += '<div class="exp-FilterRow">';
    html += '<div class="exp-BandTabs">';
    [
      ['all', '🌈 All 80 Games'],
      ['pre-primary', '🐣 LKG & UKG (16 Games)'],
      ['primary', '🚀 Classes 1 & 2 (16 Games)'],
      ['preparatory', '🧩 Classes 3–5 (24 Games)'],
      ['middle', '🧠 Classes 6–8 (24 Games)']
    ].forEach(function(b) {
      html += '<button type="button" class="exp-BandTab' + (state.bandFilter === b[0] ? ' exp-BandTab--active' : '') + '" data-sim-band="' + b[0] + '">' + b[1] + '</button>';
    });
    html += '</div></div>';

    html += '<div class="exp-LessonGrid">';
    filtered.forEach(function(l) {
      html += renderLessonCardHtml(l);
    });
    html += '</div>';
    mainEl.innerHTML = html;

    mainEl.querySelectorAll('[data-sim-band]').forEach(function(b) {
      b.addEventListener('click', function() {
        state.bandFilter = b.getAttribute('data-sim-band');
        renderAllSimulators(mainEl);
      });
    });
    bindNavButtons(mainEl);
  }

  function renderLessonView(mainEl, isFullscreenGame) {
    var curr = getCurriculum();
    var lessons = curr.lessons || [];
    var lesson = findLesson(state.param);
    var lIdx = lessons.indexOf(lesson);
    var prevLesson = lIdx > 0 ? lessons[lIdx - 1] : null;
    var nextLesson = lIdx + 1 < lessons.length ? lessons[lIdx + 1] : null;

    if (isFullscreenGame) {
      var gHtml = '<div style="margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">';
      gHtml += '<button type="button" class="btn-Secondary" data-nav="lesson" data-param="' + lesson.id + '">← Back to Split Lesson View (' + lesson.id + ')</button>';
      gHtml += '<div style="font-weight:900;font-size:1.15rem;color:#1e40af;">🎯 Your Mission: ' + lessonText(lesson.handsOnChallenge) + '</div>';
      if (nextLesson) gHtml += '<button type="button" class="btn-Primary" data-nav="game" data-param="' + nextLesson.id + '">Next Game (' + nextLesson.id + ') ▶</button>';
      gHtml += '</div>';
      gHtml += '<div class="exp-SimPane" id="fullscreen-sim-mount"></div>';
      mainEl.innerHTML = gHtml;
      bindNavButtons(mainEl);
      window.ExperimindSimulators.mount(document.getElementById('fullscreen-sim-mount'), lesson);
      return;
    }

    var html = '<div style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">';
    html += '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">';
    html += '<button type="button" class="btn-Secondary" data-nav="grade" data-param="' + lesson.gradeId + '">← ' + lesson.gradeId + ' Games</button>';
    html += '</div>';
    html += '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">';
    html += '<button type="button" class="btn-Primary" data-nav="game" data-param="' + lesson.id + '">⛶ Make Game Giant Fullscreen!</button>';
    html += '</div></div>';

    const senior = /^C[3-8]-/.test(lesson.id);
    if (senior) html += '<nav class="lesson-steps" aria-label="Lesson steps">' +
      ['1. Read &amp; Explore','2. Try the Interactive Lab','3. Quick Check Quiz'].map((label,i)=>
        '<button type="button" data-lesson-step="'+i+'">'+label+'</button>').join('')+'</nav>';
    // SIMULATOR-FIRST LAYOUT: Left 7 cols = Interactive Game Arena; Right 5 cols = Mission, Story & Quiz
    html += '<div class="exp-LessonSplit">';
    html += '<div class="exp-SimPane">';
    html += '<div class="exp-ChallengeBox" style="margin-top:0;margin-bottom:18px;">';
    html += '<div style="font-weight:900;font-size:1.1rem;color:#854d0e;margin-bottom:4px;">🎯 YOUR HANDS-ON MISSION:</div>';
    html += '<p style="font-size:1.05rem;font-weight:700;color:#713f12;">' + lessonText(lesson.handsOnChallenge) + '</p>';
    html += '</div>';
    html += '<div id="lesson-sim-mount"></div>';
    html += '</div>';

    // Right Column: Kid-Friendly Story Steps, Sparky's Brain Boost & 3-Question Quiz
    html += '<div class="exp-TheoryPane">';
    html += '<span class="sim-EngineBadge">' + lesson.gradeId + ' • Game #' + lesson.lessonNumber + '</span>';
    html += '<h2 style="font-size:1.75rem;font-weight:900;margin:6px 0 4px;">' + lesson.icon + ' ' + lesson.title + '</h2>';
    html += '<div style="font-weight:800;color:#4f46e5;margin-bottom:12px;">' + lesson.subtitle + '</div>';
    html += '<p style="color:#1e293b;font-size:1.05rem;margin-bottom:16px;">' + lessonText(lesson.overview) + '</p>';

    html += '<h4 style="font-size:1rem;font-weight:900;text-transform:uppercase;color:#1e40af;">🚀 How It Works (3 Easy Steps):</h4>';
    html += '<div class="exp-ConceptList">';
    (lesson.concepts || []).forEach(function(c, idx) {
      html += '<div class="exp-ConceptItem"><strong>' + (idx + 1) + '.</strong> ' + lessonText(c) + '</div>';
    });
    html += '</div>';

    html += '<div style="margin:18px 0;">';
    html += '<button type="button" class="btn-Secondary" id="reveal-insight-btn" style="width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;">';
    html += '<span>🤖 Click for Sparky\'s Secret Brain Boost! 💡</span><span>▼</span></button>';
    html += '<div id="insight-drawer" class="exp-InsightBox" style="display:none;">';
    html += '<strong>🤖 Sparky\'s Fun Fact:</strong><br>' + lessonText(lesson.studentHint || lesson.handsOnChallenge);
    html += '</div></div>';

    if (lesson.study) html += '<section class="study-card"><h3>Worked example</h3><p>' +
      lessonText(lesson.study.example) + '</p><h4>Try it yourself</h4><p>' + lessonText(lesson.study.try) +
      '</p><details><summary>Show a hint</summary><p>' + lessonText(lesson.study.hint) + '</p></details></section>';
    if (senior) html += '</div></div><section class="senior-quiz">';
    html += '<div style="margin-top:22px;padding-top:18px;border-top:3px dashed #cbd5e1;">';
    html += '<h3 style="font-size:1.3rem;font-weight:900;margin-bottom:14px;">🧠 Quick 3-Question Brain Check!</h3>';
    html += '<div id="lesson-quiz-mount"></div>';
    html += senior ? '</div></section>' : '</div></div></div>';

    html += '<nav class="lesson-pager" aria-label="Lesson navigation">'+
      (prevLesson?'<button class="btn-Secondary" data-nav="lesson" data-param="'+prevLesson.id+'">← Previous Lesson</button>':'')+
      (nextLesson?'<button class="btn-Primary" data-nav="lesson" data-param="'+nextLesson.id+'">Next Lesson →</button>':'')+'</nav>';
    mainEl.innerHTML = html;
    bindNavButtons(mainEl);

    mainEl.querySelectorAll('[data-lesson-step]').forEach((button,i,buttons)=>{
      button.onclick=()=>{
        buttons.forEach(b=>b.removeAttribute('aria-current'));
        button.setAttribute('aria-current','step');
        const section=mainEl.querySelector(['.exp-TheoryPane','.exp-SimPane','.senior-quiz'][i]);
        section.tabIndex=-1;
        section.focus({preventScroll:true});
        section.scrollIntoView({block:'start'});
      };
    });
    var revBtn = document.getElementById('reveal-insight-btn');
    var drawer = document.getElementById('insight-drawer');
    if (revBtn && drawer) {
      revBtn.addEventListener('click', function() {
        drawer.style.display = (drawer.style.display === 'none') ? 'block' : 'none';
        if (window.ExperimindAudio) window.ExperimindAudio.pop();
      });
    }

    window.ExperimindSimulators.mount(document.getElementById('lesson-sim-mount'), lesson);
    const quiz = mainEl.querySelector('#lesson-quiz-mount');
    quiz.insertAdjacentHTML('beforebegin', '<p id="progress-status" role="status"></p>');
    const theory = mainEl.querySelector('.exp-TheoryPane');
    theory.insertAdjacentHTML('beforeend', '<details class="lesson-coach"><summary>Offline lesson coach</summary>' +
      '<p>Get an explanation from this lesson, a hint, or another example to work through.</p>' +
      '<form id="ask-lesson"><label>Ask about this lesson<input required maxlength="500"></label>' +
      '<button class="btn-Primary">Find explanation</button><button type="button" data-coach="hint" class="btn-Secondary">Hint</button>' +
      '<button type="button" data-coach="practice" class="btn-Secondary">Practice</button></form>' +
      '<div id="coach-response" role="status" aria-atomic="true"></div></details>');
    const form = mainEl.querySelector('#ask-lesson');
    const resultBox = mainEl.querySelector('#coach-response');
    let requestId = 0;
    async function ask(mode, question) {
      const request = ++requestId;
      resultBox.textContent = 'Looking in this lesson…';
      try {
        const result = await post('tutor', {lesson:lesson.id, question, mode});
        if (request === requestId) resultBox.innerHTML = lessonText(result.answer);
      } catch (_) {
        if (request === requestId) resultBox.textContent = 'Lesson coach unavailable.';
      }
    }
    form.onsubmit = event => {
      event.preventDefault();
      const input = form.querySelector('input');
      if (input.value.trim()) ask('explain', input.value.trim());
    };
    form.querySelectorAll('[data-coach]').forEach(button => {
      button.onclick = () => ask(button.dataset.coach, button.dataset.coach);
    });
    writes.then(async () => {
      const params = new URLSearchParams({lesson: lesson.id});
      if (learner) params.set('learner', learner);
      const response = await fetch('/api/v1/progress?' + params);
      if (!response.ok) throw Error();
      const record = await response.json();
      if (!quiz.isConnected) return;
      state.quizAnswers[lesson.id] = Object.fromEntries(Object.entries(record.answers).map(([i,a])=>[i,a.choice]));
      mainEl.querySelector('#progress-status').textContent = currentLearnerName() + (record.completed ? ' · Lab practiced' : '');
      renderQuiz(quiz,lesson);
    }).catch(() => { if(quiz.isConnected) quiz.textContent='Saved progress unavailable. Reload to try again.'; });
  }

  let writes = Promise.resolve();
  async function post(path, data) {
    const response = await fetch('/api/v1/'+path,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if (!response.ok) throw Error('Classroom service unavailable');
    return response.json();
  }
  function save(data) {
    const payload = learner ? {...data, learner} : data;
    writes = writes.then(() => post('progress',payload)).catch(() => {
      const status = document.getElementById('progress-status');
      if (status) status.textContent = 'Progress could not be saved on this computer.';
    });
  }
  window.addEventListener('sim-complete', event => save({lesson:event.detail,completed:true}));

  function renderQuiz(quizEl, lesson) {
    if (!quizEl) return;
    if (!state.quizAnswers[lesson.id]) state.quizAnswers[lesson.id] = {};
    var ansMap = state.quizAnswers[lesson.id];
    var questions = lesson.quiz || [];

    var correctCount = 0;
    var html = '';
    questions.forEach(function(q, qIdx) {
      var chosen = ansMap[qIdx];
      var isCorrect = (chosen === q.correctIndex);
      if (isCorrect) correctCount++;

      html += '<div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:14px;padding:16px;margin-bottom:14px;">';
      html += '<div style="font-weight:800;font-size:1.05rem;margin-bottom:10px;">Q' + (qIdx + 1) + '. ' + lessonText(q.question) + '</div>';
      html += '<div class="lesson-options'+(/^C[3-8]-/.test(lesson.id)?' senior-options':'')+'">';
      (q.options || []).forEach(function(opt, oIdx) {
        var btnStyle = 'padding:12px 16px;border-radius:12px;border:2px solid #cbd5e1;border-bottom:4px solid #94a3b8;background:#ffffff;text-align:left;cursor:pointer;font-weight:700;font-size:1rem;';
        if (chosen === oIdx) {
          if (oIdx === q.correctIndex) {
            btnStyle = 'padding:12px 16px;border-radius:12px;border:2px solid #10b981;border-bottom:4px solid #059669;background:#dcfce7;color:#065f46;text-align:left;cursor:pointer;font-weight:900;font-size:1rem;';
          } else {
            btnStyle = 'padding:12px 16px;border-radius:12px;border:2px solid #f59e0b;border-bottom:4px solid #d97706;background:#fef3c7;color:#92400e;text-align:left;cursor:pointer;font-weight:800;font-size:1rem;';
          }
        }
        html += '<button type="button" style="' + btnStyle + '" aria-pressed="' + (chosen === oIdx) + '" data-q-idx="' + qIdx + '" data-o-idx="' + oIdx + '">' + lessonText(opt) + '</button>';
      });
      html += '</div>';
      if (chosen !== undefined) {
        html += '<div class="quiz-feedback" role="status">' + lessonText(q.feedback[chosen]) + '</div>';
      }
      html += '</div>';
    });

    if (correctCount === questions.length && questions.length > 0) {
      html += '<div class="sim-Banner sim-Banner--success">🎉 <strong>All 3 answers correct!</strong> Great job understanding ' + lesson.title + '!</div>';
    }

    quizEl.innerHTML = html;

    quizEl.querySelectorAll('[data-q-idx]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var qi = parseInt(btn.getAttribute('data-q-idx'), 10);
        var oi = parseInt(btn.getAttribute('data-o-idx'), 10);
        state.quizAnswers[lesson.id][qi] = oi;
        save({lesson:lesson.id,question:qi,choice:oi});
        if (oi === questions[qi].correctIndex) {
          if (window.ExperimindAudio) window.ExperimindAudio.pop();
          var allRight = questions.every(function(qq, idx) { return state.quizAnswers[lesson.id][idx] === qq.correctIndex; });
          if (allRight) {
            if (window.ExperimindAudio) window.ExperimindAudio.fanfare();
            if (window.ExperimindConfetti) window.ExperimindConfetti.burst();
          }
        } else {
          if (window.ExperimindAudio) window.ExperimindAudio.retry();
        }
        renderQuiz(quizEl, lesson);
        quizEl.querySelector('[data-q-idx="' + qi + '"][data-o-idx="' + oi + '"]').focus({preventScroll:true});
      });
    });
  }

  function renderExternalPlatforms(mainEl) {
    var platforms = window.EXPERIMIND_EXTERNAL_PLATFORMS || [];
    var html = '<div class="vision-HeaderCard">';
    html += '<div><span class="sim-EngineBadge">PILLAR 2 • FREE AI-RELATED SOFTWARE (SCRATCH & SUITABLE TOOLS)</span>';
    html += '<h2 style="font-size:2rem;font-weight:900;margin:6px 0;">💻 Free AI-Related Software (Scratch & Suitable Tools)</h2>';
    html += '<p style="color:#e2e8f0;">Step-by-step student guides for Scratch 3.0 Desktop, GCompris, Google Teachable Machine, Blockly Games, and Code.org Hour of AI!</p></div></div>';

    const labels=['Block Studio / Scratch','Logic Sorter','AI Vision Trainer','Robo-Maze','Ocean ML Lab','Discovery Tools'];
    html += '<div class="tool-switch">'+labels.map((label,i)=>'<button class="btn-Secondary" data-tool="'+i+'">'+label+'</button>').join('')+'</div>';
    platforms.forEach(function(p) {
      html += '<div class="exp-ExtCard" style="border-left: 8px solid ' + p.accentColor + ';">';
      html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;margin-bottom:16px;">';
      html += '<div><span class="sim-EngineBadge">' + p.grades + ' • ' + p.badge + '</span>';
      html += '<h3 style="font-size:1.5rem;font-weight:900;margin-top:4px;">' + p.icon + ' ' + p.name + '</h3></div>';
      var offlineRoute = {
        'ext-scratch': { nav: 'lesson', param: 'C3-05', label: '⚡ Play Built-In Offline Block Studio ➔', file: 'Scratch 3 Desktop Setup (.exe)' },
        'ext-gcompris': { nav: 'lesson', param: 'LKG-02', label: '⚡ Play Built-In Offline Logic Sorter ➔', file: 'GCompris Educational Suite Setup (.exe)' },
        'ext-teachable': { nav: 'vision', param: 'Class 6', label: '⚡ Open Built-In Offline AI Vision Trainer ➔', file: 'Teachable_Machine_Offline/index.html' },
        'ext-blockly': { nav: 'lesson', param: 'C3-03', label: '⚡ Play Built-In Offline Robo-Maze ➔', file: 'Blockly_Games/index.html' },
        'ext-codeorg': { nav: 'ocean', param: '', label: '⚡ Play Built-In Offline Ocean ML Lab ➔', file: 'CodeOrg_AI_For_Oceans/index.html' }
      }[p.id];

      html += '<div style="display:flex;gap:10px;flex-wrap:wrap;">';
      if (offlineRoute) {
        html += '<button type="button" class="btn-Primary" style="background:#10b981;border-color:#059669;border-bottom-color:#047857;" data-nav="' + offlineRoute.nav + '" data-param="' + offlineRoute.param + '">' + offlineRoute.label + '</button>';
      }
      html += '<a href="' + p.webLaunchUrl + '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" class="btn-Secondary" style="text-decoration:none;">🌐 Launch ' + p.name + ' (Requires Internet) ↗</a>';
      html += '</div></div>';

      html += '<div class="exp-ConceptItem" style="margin-bottom:16px;"><strong>🎯 What You Will Build:</strong> ' + p.learningObjective + '</div>';

      html += '<div style="background:#f8fafc;padding:18px;border-radius:14px;border:2px solid #cbd5e1;margin-bottom:14px;">';
      html += '<strong style="font-size:1.05rem;">🖱️ Easy Step-by-Step Guide:</strong><ol style="padding-left:22px;margin-top:8px;font-size:1.02rem;">';
      (p.gameplaySteps || []).forEach(function(st) { html += '<li style="margin-bottom:6px;">' + st + '</li>'; });
      html += '</ol></div>';

      html += '<div style="background:#eff6ff;border:2px solid #93c5fd;padding:14px 16px;border-radius:12px;font-size:1rem;margin-bottom:12px;line-height:1.6;">';
      html += '<strong>💻 How to Open Offline on School Lab PCs:</strong><br>';
      html += '<strong>1. Instant Built-In Simulator:</strong> Click the green button above to play 100% offline inside Experimind.<br>';
      if (offlineRoute && offlineRoute.file.endsWith('.exe)')) html += '<strong>Desktop installer: Not Bundled Offline</strong>';
      else if (offlineRoute && offlineRoute.file) {
        html += '<strong>2. Local classroom tool:</strong> <a href="Offline_AI_Software_Installers/' + offlineRoute.file + '">Open the offline tool in this browser</a>.';
      }
      html += '</div>';

      html += '<div class="exp-OfflineBox"><strong>🎮 Fun Unplugged Game With Friends:</strong> ' + p.offlineClassroomAlternative + '</div>';
      html += '</div>';
    });

    html += '<section class="discovery-panel"><h3>Discovery Tools</h3><button class="btn-Secondary" data-nav="simulators">Explore lesson simulators</button> <button class="btn-Secondary" data-nav="books">Browse chapter labs</button></section>';
    mainEl.innerHTML = html;
    const panels=mainEl.querySelectorAll('.exp-ExtCard,.discovery-panel');
    const tabs=mainEl.querySelectorAll('[data-tool]');
    function select(i){panels.forEach((p,n)=>p.hidden=n!==i);tabs.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));}
    tabs.forEach((b,i)=>b.onclick=()=>select(i)); select(0);
    bindNavButtons(mainEl);
  }

  // =========================================================================
  // REDESIGNED PILLAR 3: AI TUTORIAL VIDEOS & DIGITAL LEARNING RESOURCES
  // Master-Detail Cinema Academy Layout (Like Khan Academy, BrainPOP & Code.org)
  // =========================================================================
  function renderVideoHub(mainEl) {
    if (window.ExperimindVideoPlayer) window.ExperimindVideoPlayer.stopAll();
    var allVideos = window.EXPERIMIND_VIDEOS || [];
    var curBand = state.videoBandFilter || 'all';

    var filtered = allVideos.filter(function(v) {
      if (curBand === 'all') return true;
      return v.gradeBand === curBand;
    });

    var activeVid = filtered.find(function(v) { return v.id === state.selectedVideoId; }) || filtered[0] || allVideos[0];
    if (activeVid) state.selectedVideoId = activeVid.id;

    var html = '<div class="vision-HeaderCard" style="background:linear-gradient(135deg,#1e3a8a,#3b82f6,#6d28d9);">';
    html += '<div><span class="sim-EngineBadge">PILLAR 3 • INTERACTIVE VIDEO THEATER & DIGITAL STUDY ACADEMY</span>';
    html += '<h2 style="font-size:2rem;font-weight:900;margin:6px 0;">🎥 AI Tutorial Videos & Digital Learning Resources</h2>';
    html += '<p style="color:#e2e8f0;">Pick any topic from the playlist on the left to watch the widescreen animated lesson, explore digital study cards, flip interactive flashcards, and take the Brain Quiz!</p></div></div>';

    html += '<div class="exp-VideoAcademySplit">';

    // LEFT COLUMN: Course Playlist Sidebar
    html += '<aside class="exp-PlaylistSidebar">';
    html += '<div style="font-weight:900;font-size:1.1rem;margin-bottom:10px;color:#0f172a;">📚 Course Playlist (' + filtered.length + ' Modules)</div>';
    html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">';
    [
      ['all', 'All (' + allVideos.length + ')'],
      ['primary', 'LKG–Class 3'],
      ['prep', 'Classes 4–5'],
      ['middle', 'Classes 6–8']
    ].forEach(function(tb) {
      var act = (curBand === tb[0]) ? ' sim-TabBtn--active' : '';
      html += '<button type="button" class="sim-TabBtn' + act + '" style="padding:6px 10px;font-size:0.82rem;" data-video-filter="' + tb[0] + '">' + tb[1] + '</button>';
    });
    html += '</div>';

    filtered.forEach(function(v, idx) {
      var isSel = activeVid && v.id === activeVid.id;
      var quizDone = state.checkpointAnswers[v.id] !== undefined && v.checkpoint && state.checkpointAnswers[v.id] === v.checkpoint.correct;
      html += '<button type="button" class="exp-PlaylistItem' + (isSel ? ' exp-PlaylistItem--active' : '') + '" data-select-vid="' + v.id + '">';
      html += '<div style="font-size:1.75rem;">' + v.icon + '</div>';
      html += '<div style="flex:1;min-width:0;">';
      html += '<div style="font-size:0.76rem;font-weight:800;color:#2563eb;">' + v.grades + ' • ' + 'External video: ' + v.duration + (quizDone ? ' • ✅ Done' : '') + '</div>';
      html += '<div style="font-size:0.95rem;font-weight:800;color:#0f172a;white-space:normal;overflow-wrap:anywhere;">' + v.title.replace(/^Tutorial \d+:\s*/, '') + '</div>';
      html += '</div></button>';
    });
    html += '</aside>';

    // RIGHT COLUMN: Main Cinema Theater + 4 Interactive Digital Learning Resource Tabs
    html += '<section class="exp-AcademyStage">';
    if (activeVid) {
      html += '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">';
      html += '<div><span class="exp-LessonNumBadge">' + activeVid.grades + ' • ' + 'External video: ' + activeVid.duration + ' • ' + activeVid.source + '</span>';
      html += '<h3 style="font-size:1.65rem;font-weight:900;margin-top:6px;color:#0f172a;">' + activeVid.icon + ' ' + activeVid.title + '</h3></div>';
      html += '<div style="display:flex;gap:8px;flex-wrap:wrap;">';
      html += '<button type="button" class="sim-TabBtn' + (state.videoPlayerMode === 'animated' ? ' sim-TabBtn--active' : '') + '" id="vmode-animated">Offline Interactive Scene Player (' + window.ExperimindVideoPlayer.sceneCount(activeVid.id) + ' scenes · ' + (6 * window.ExperimindVideoPlayer.sceneCount(activeVid.id)) + ' s)</button>';
      html += '<button type="button" class="sim-TabBtn' + (state.videoPlayerMode === 'youtube' ? ' sim-TabBtn--active' : '') + '" id="vmode-youtube">Optional External YouTube Video</button>';
      html += '<a href="' + activeVid.youtubeUrl + '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" class="btn-Secondary" style="text-decoration:none;padding:8px 14px;font-size:0.9rem;">🌐 Open YouTube ↗</a>';
      html += '</div></div>';

      // Widescreen Player Stage
      if (state.videoPlayerMode === 'youtube') {
        html += '<p>YouTube requires internet access. If the video is blocked, choose the Offline Interactive Scene Player.</p>';
        html += '<div style="position:relative;padding-bottom:52%;height:0;overflow:hidden;border-radius:16px;background:#0f172a;margin-bottom:18px;border:3px solid #334155;">';
        html += '<iframe src="https://www.youtube-nocookie.com/embed/' + activeVid.youtubeId + '?rel=0&modestbranding=1" title="' + activeVid.title.replace(/"/g, '') + '" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
        html += '</div>';
      } else {
        html += '<div id="academy-vplayer-mount" style="margin-bottom:18px;"></div>';
      }

      // 4 Interactive Digital Resource Tabs (BrainPOP / Khan Academy Style)
      html += '<div class="sim-TabRow" style="border-bottom:2px solid #e2e8f0;padding-bottom:12px;margin-bottom:18px;">';
      [
        ['guide', '📘 1. Digital Study Guide & Notes'],
        ['flashcards', '🃏 2. Interactive Flip Flashcards'],
        ['quiz', '🧠 3. Interactive Brain Quiz'],
        ['worksheet', '🎮 4. Hands-On Game & Printable Sheet']
      ].forEach(function(st) {
        var act = (state.videoSubTab === st[0]) ? ' sim-TabBtn--active' : '';
        html += '<button type="button" class="sim-TabBtn' + act + '" data-vsubtab="' + st[0] + '">' + st[1] + '</button>';
      });
      html += '<button type="button" class="btn-Primary" style="margin-left:auto;" data-nav="lesson" data-param="' + activeVid.mappedLessonId + '">🎮 Play Matching Simulator (' + activeVid.mappedLessonId + ') ➔</button>';
      html += '</div>';

      // TAB 1: DIGITAL STUDY GUIDE & VISUAL NOTES
      if (state.videoSubTab === 'guide') {
        html += '<div style="display:grid;grid-template-columns:1.2fr 1fr;gap:18px;">';
        html += '<div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:16px;padding:18px;">';
        html += '<h4 style="font-size:1.15rem;font-weight:900;color:#1e3a8a;margin-bottom:12px;">📌 Key Learning Takeaways</h4>';
        (activeVid.keyConcepts || []).forEach(function(kc, kIdx) {
          html += '<div class="exp-ConceptItem" style="margin-bottom:10px;"><strong>' + (kIdx + 1) + '.</strong> ' + kc + '</div>';
        });
        html += '</div>';

        html += '<div style="background:#fffbeb;border:2px solid #fde047;border-radius:16px;padding:18px;">';
        html += '<h4 style="font-size:1.15rem;font-weight:900;color:#854d0e;margin-bottom:12px;">📝 Student Notebook Cheat-Sheet</h4>';
        if (activeVid.learningResource && activeVid.learningResource.notebookNotes) {
          activeVid.learningResource.notebookNotes.forEach(function(nt) {
            html += '<div style="padding:10px 12px;background:#ffffff;border-radius:10px;border:1px solid #fde68a;margin-bottom:8px;font-weight:700;font-size:0.96rem;">✨ ' + nt + '</div>';
          });
        }
        html += '<div style="margin-top:12px;padding:12px;background:#fef3c7;border-radius:10px;font-size:0.94rem;"><strong>🔬 Lab Challenge Link:</strong> ' + (activeVid.learningResource ? activeVid.learningResource.labExperiment : 'Try the interactive simulator!') + '</div>';
        html += '</div></div>';
      }

      // TAB 2: INTERACTIVE FLIP FLASHCARDS
      else if (state.videoSubTab === 'flashcards') {
        html += '<div><h4 style="font-size:1.15rem;font-weight:900;color:#1e3a8a;">🃏 Click Any Flashcard Below to Flip Between Question & Answer!</h4>';
        html += '<div class="exp-FlashcardGrid">';
        (activeVid.keyConcepts || []).forEach(function(kc, cIdx) {
          var cardKey = activeVid.id + '_' + cIdx;
          var isFlipped = !!state.flippedCards[cardKey];
          var parts = kc.split(':');
          var term = parts.length > 1 ? parts[0] : 'Concept Card #' + (cIdx + 1);
          var def = parts.length > 1 ? parts.slice(1).join(':').trim() : kc;
          html += '<div class="exp-Flashcard' + (isFlipped ? ' exp-Flashcard--flipped' : '') + '" data-flip-card="' + cardKey + '">';
          html += '<div style="font-size:0.82rem;font-weight:900;text-transform:uppercase;color:' + (isFlipped ? '#065f46' : '#1e40af') + ';">' + (isFlipped ? '✅ Answer / Definition (Click to Flip)' : '❓ Key Term #' + (cIdx + 1) + ' (Click to Reveal)') + '</div>';
          html += '<div style="font-size:1.15rem;font-weight:900;color:#0f172a;margin:12px 0;">' + (isFlipped ? def : term) + '</div>';
          html += '<div style="font-size:0.84rem;font-weight:700;color:#475569;">🔄 Tap card to flip</div>';
          html += '</div>';
        });
        html += '</div></div>';
      }

      // TAB 3: INTERACTIVE BRAIN CHECKPOINT QUIZ
      else if (state.videoSubTab === 'quiz') {
        var ans = state.checkpointAnswers[activeVid.id];
        var isAnswered = ans !== undefined && ans !== null;
        var isCorrect = isAnswered && activeVid.checkpoint && ans === activeVid.checkpoint.correct;
        html += '<div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:18px;padding:22px;">';
        html += '<h4 style="font-size:1.25rem;font-weight:900;color:#1e3a8a;margin-bottom:10px;">🧠 Interactive Video Comprehension Check</h4>';
        if (activeVid.checkpoint) {
          html += '<div style="font-size:1.12rem;font-weight:800;margin-bottom:14px;">' + activeVid.checkpoint.q + '</div>';
          html += '<div style="display:flex;flex-direction:column;gap:10px;">';
          activeVid.checkpoint.options.forEach(function(opt, oIdx) {
            var style = 'padding:14px 18px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;text-align:left;font-weight:800;font-size:1.02rem;cursor:pointer;';
            if (isAnswered) {
              if (oIdx === activeVid.checkpoint.correct) style = 'padding:14px 18px;border-radius:12px;border:2px solid #10b981;background:#dcfce7;color:#065f46;text-align:left;font-weight:900;font-size:1.02rem;cursor:pointer;';
              else if (oIdx === ans) style = 'padding:14px 18px;border-radius:12px;border:2px solid #f59e0b;background:#fef3c7;color:#92400e;text-align:left;font-weight:800;font-size:1.02rem;cursor:pointer;';
            }
            html += '<button type="button" style="' + style + '" data-chk-vid="' + activeVid.id + '" data-chk-opt="' + oIdx + '">' + lessonText(opt) + '</button>';
          });
          html += '</div>';
          if (isAnswered) {
            html += '<div class="sim-Banner ' + (isCorrect ? 'sim-Banner--success' : 'sim-Banner--warn') + '" style="margin-top:14px;">' +
              (isCorrect ? activeVid.checkpoint.feedback : '🤔 Almost! Read the Digital Study Guide tab or try another option above!') + '</div>';
          }
        }
        html += '</div>';
      }

      // TAB 4: HANDS-ON UNPLUGGED GAME & PRINTABLE STUDY WORKSHEET
      else {
        html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;">';
        html += '<div class="exp-OfflineBox" style="margin:0;">';
        html += '<h4 style="font-size:1.15rem;font-weight:900;color:#065f46;margin-bottom:8px;">🎮 Unplugged Classroom Game With Friends</h4>';
        html += '<p style="font-size:1.02rem;line-height:1.6;">' + activeVid.offlineAlternative + '</p></div>';

        html += '<div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:16px;padding:18px;">';
        html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">';
        html += '<h4 style="font-size:1.15rem;font-weight:900;color:#1e3a8a;">📄 Printable Digital Worksheet</h4>';
        html += '<button type="button" class="btn-Secondary" onclick="window.print()">🖨️ Print Sheet</button></div>';
        html += '<p style="font-size:0.98rem;margin-bottom:12px;"><strong>Hands-On Simulator Task:</strong> ' + (activeVid.learningResource ? activeVid.learningResource.labExperiment : 'Complete the matching simulator.') + '</p>';
        html += '<button type="button" class="btn-Primary" style="width:100%;" data-nav="lesson" data-param="' + activeVid.mappedLessonId + '">🚀 Launch Matching Simulator (' + activeVid.mappedLessonId + ')</button>';
        html += '</div></div>';
      }
    }
    html += '</section></div>';

    mainEl.innerHTML = html;
    bindNavButtons(mainEl);

    if (activeVid && state.videoPlayerMode === 'animated') {
      var mountEl = document.getElementById('academy-vplayer-mount');
      if (mountEl && window.ExperimindVideoPlayer) {
        window.ExperimindVideoPlayer.mountPlayer(mountEl, activeVid);
      }
    }

    mainEl.querySelectorAll('[data-video-filter]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        state.videoBandFilter = btn.getAttribute('data-video-filter');
        if (window.ExperimindAudio) window.ExperimindAudio.click();
        renderVideoHub(mainEl);
      });
    });

    mainEl.querySelectorAll('[data-select-vid]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        state.selectedVideoId = btn.getAttribute('data-select-vid');
        if (window.ExperimindAudio) window.ExperimindAudio.pop();
        renderVideoHub(mainEl);
      });
    });

    var modeAnimBtn = document.getElementById('vmode-animated');
    var modeYtBtn = document.getElementById('vmode-youtube');
    if (modeAnimBtn) {
      modeAnimBtn.addEventListener('click', function() {
        state.videoPlayerMode = 'animated';
        renderVideoHub(mainEl);
      });
    }
    if (modeYtBtn) {
      modeYtBtn.addEventListener('click', function() {
        state.videoPlayerMode = 'youtube';
        renderVideoHub(mainEl);
      });
    }

    mainEl.querySelectorAll('[data-vsubtab]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        state.videoSubTab = btn.getAttribute('data-vsubtab');
        if (window.ExperimindAudio) window.ExperimindAudio.click();
        renderVideoHub(mainEl);
      });
    });

    mainEl.querySelectorAll('[data-flip-card]').forEach(function(card) {
      card.addEventListener('click', function() {
        var k = card.getAttribute('data-flip-card');
        state.flippedCards[k] = !state.flippedCards[k];
        if (window.ExperimindAudio) window.ExperimindAudio.pop();
        renderVideoHub(mainEl);
      });
    });

    mainEl.querySelectorAll('[data-chk-vid]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var vid = btn.getAttribute('data-chk-vid');
        var opt = parseInt(btn.getAttribute('data-chk-opt'), 10);
        state.checkpointAnswers[vid] = opt;
        var vObj = allVideos.find(function(item) { return item.id === vid; });
        if (vObj && vObj.checkpoint && opt === vObj.checkpoint.correct) {
          if (window.ExperimindAudio) window.ExperimindAudio.fanfare();
          if (window.ExperimindConfetti) window.ExperimindConfetti.burst();
        } else if (window.ExperimindAudio) {
          window.ExperimindAudio.retry();
        }
        renderVideoHub(mainEl);
      });
    });
  }

  function renderBooksHub(mainEl) {
    var books = window.EXPERIMIND_REFERENCE_BOOKS || [];
    var selId = state.selectedBookId || (books[0] ? books[0].id : '');
    var currentBook = books.find(function(b) { return b.id === selId; }) || books[0];

    var html = '<div class="vision-HeaderCard" style="background:linear-gradient(135deg,#1e3a8a,#2563eb,#059669);">';
    html += '<div><span class="sim-EngineBadge">PILLAR 4 • 100% OFFLINE DIGITAL AI TEXTBOOK & PROJECT LIBRARY</span>';
    html += '<h2 style="font-size:2rem;font-weight:900;margin:6px 0;">📖 CBSE Artificial Intelligence Reference Book</h2>';
    html += '<p style="color:#e2e8f0;">Read complete official CBSE AI Student Handbooks (Classes 6, 7, 8), Curriculum Frameworks, and Student Capstone Project Guides right here 100% offline!</p></div></div>';

    html += '<div class="sim-TabRow" style="margin-bottom:18px;overflow-x:auto;padding-bottom:6px;">';
    books.forEach(function(b) {
      var act = (b.id === currentBook.id) ? ' sim-TabBtn--active' : '';
      html += '<button type="button" class="sim-TabBtn' + act + '" data-select-book="' + b.id + '">' + b.icon + ' ' + b.grade + '</button>';
    });
    html += '</div>';

    if (currentBook) {
      html += '<div class="exp-VidCard" style="margin-bottom:20px;border-left:8px solid ' + currentBook.color + ';">';
      html += '<div class="exp-LessonMetaRow"><span class="exp-LessonNumBadge" style="background:' + currentBook.color + ';color:#fff;">' + currentBook.code + '</span><span style="font-weight:900;color:' + currentBook.color + ';">' + currentBook.grade + '</span></div>';
      html += '<h2 style="font-size:1.8rem;font-weight:900;margin:10px 0;">' + currentBook.icon + ' ' + currentBook.title + '</h2>';
      html += '<p style="font-size:1.05rem;color:#475569;margin-bottom:14px;">' + currentBook.description + '</p>';
      html += '<div style="display:flex;gap:12px;flex-wrap:wrap;">';
      html += '<button type="button" class="btn-Primary" style="background:' + currentBook.color + ';border-color:' + currentBook.color + ';" onclick="window.print()">🖨️ Print / Save Study Guide</button>';
      html += '<a href="' + currentBook.officialPdfUrl + '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" class="btn-Secondary" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;">🌐 Official CBSE PDF (Online Only) ↗</a>';
      html += '</div></div>';

      html += '<h3 style="font-size:1.4rem;font-weight:900;margin:24px 0 16px 0;color:#0f172a;">📚 Complete Offline Chapters & Interactive Lab Links (' + currentBook.units.length + ' Units):</h3>';
      html += '<div style="display:flex;flex-direction:column;gap:18px;">';
      currentBook.units.forEach(function(u) {
        html += '<div class="exp-VidCard" style="border-top:4px solid ' + currentBook.color + ';">';
        html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">';
        html += '<span class="exp-LessonNumBadge" style="background:' + currentBook.color + ';color:#fff;">' + u.unitNumber + '</span>';
        html += '<span style="font-size:0.88rem;font-weight:800;color:' + currentBook.color + ';">CBSE Official Student Competency</span>';
        html += '</div>';

        html += '<h3 style="font-size:1.35rem;font-weight:900;margin-bottom:10px;color:#1e3a8a;">' + u.title + '</h3>';
        html += '<p style="font-size:1rem;color:#334155;margin-bottom:12px;line-height:1.6;">' + u.summary + '</p>';

        html += '<div style="background:#f1f5f9;border-left:4px solid ' + currentBook.color + ';border-radius:8px;padding:12px 14px;margin-bottom:14px;">';
        html += '<div style="font-weight:800;font-size:0.88rem;color:#475569;margin-bottom:4px;">🎯 What You Will Master:</div>';
        html += '<div style="font-size:0.95rem;color:#0f172a;font-weight:700;">' + u.competencies + '</div>';
        html += '</div>';

        if (u.keyConcepts && u.keyConcepts.length > 0) {
          html += '<div style="background:linear-gradient(135deg,#0f172a,#1e3a8a);border-radius:14px;padding:16px;margin-bottom:14px;color:#fff;">';
          html += '<div style="font-size:0.8rem;font-weight:900;color:#facc15;letter-spacing:0.05em;text-transform:uppercase;margin-bottom:10px;">🗺️ Visual Concept Blueprint & Architecture Flow</div>';
          html += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">';
          u.keyConcepts.forEach(function(kc, kIdx) {
            html += '<div style="flex:1;min-width:150px;background:rgba(255,255,255,0.12);border:1.5px solid rgba(255,255,255,0.28);border-radius:10px;padding:10px 12px;font-weight:800;font-size:0.9rem;">';
            html += '<span style="color:#38bdf8;margin-right:4px;">0' + (kIdx + 1) + '.</span> ' + kc + '</div>';
            if (kIdx < u.keyConcepts.length - 1) {
              html += '<span style="font-size:1.3rem;color:#facc15;font-weight:900;">➔</span>';
            }
          });
          html += '</div></div>';
        }

        if (u.chapterContent && u.chapterContent.length > 0) {
          html += '<div class="exp-BookChapterBox">';
          html += '<div style="font-weight:900;font-size:1.05rem;color:#1e3a8a;margin-bottom:10px;display:flex;align-items:center;gap:6px;">📖 Complete Textbook Chapter Reading:</div>';
          u.chapterContent.forEach(function(para) {
            html += '<p style="margin-bottom:8px;">' + para + '</p>';
          });
          html += '</div>';
        }

        if (u.reviewQuestions && u.reviewQuestions.length > 0) {
          html += '<div style="margin:14px 0;background:#f8fafc;padding:12px 14px;border-radius:10px;border:1.5px solid #e2e8f0;">';
          html += '<div style="font-weight:900;font-size:0.92rem;color:#1e3a8a;margin-bottom:8px;">💡 Self-Check Chapter Review Questions (Click to reveal answers):</div>';
          u.reviewQuestions.forEach(function(rq, qIdx) {
            html += '<details class="exp-ReviewQBox" style="margin-bottom:6px;cursor:pointer;">';
            html += '<summary style="font-weight:800;">Q' + (qIdx + 1) + ': ' + rq.q + '</summary>';
            html += '<p style="padding:8px;background:#ecfdf5;border-radius:6px;margin-top:4px;"><strong>Ans:</strong> ' + rq.a + '</p>';
            html += '</details>';
          });
          html += '</div>';
        }

        if (u.matchingLessonId) {
          html += '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:14px;padding-top:12px;border-top:1px dashed #cbd5e1;">';
          html += '<button type="button" class="btn-Primary" style="font-size:0.98rem;" data-nav="lesson" data-param="' + u.matchingLessonId + '">🎮 Play Matching AI Game Simulator (' + u.matchingLessonId + ')</button>';
          html += '</div>';
        }
        html += '</div>';
      });
      html += '</div>';
    }

    mainEl.innerHTML = html;
    bindNavButtons(mainEl);

    mainEl.querySelectorAll('[data-select-book]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        state.selectedBookId = btn.getAttribute('data-select-book');
        if (window.ExperimindAudio) window.ExperimindAudio.click();
        renderBooksHub(mainEl);
      });
    });
  }

  function bindNavButtons(root) {
    root.querySelectorAll('[data-nav]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var r = btn.getAttribute('data-nav');
        var p = btn.getAttribute('data-param');
        if (window.ExperimindAudio) window.ExperimindAudio.click();
        navigate(r, p);
      });
    });
  }

  function renderApp() {
    updateHeaderBadges();
    document.querySelectorAll('[data-top-route]').forEach(function(b) {
      var r = b.getAttribute('data-top-route');
      var active = (state.route === r) || (r === 'home' && (state.route === 'grade' || state.route === 'lesson' || state.route === 'game'));
      b.className = 'exp-NavBtn' + (active ? ' exp-NavBtn--active' : '');
    });

    var mainEl = document.getElementById('exp-main-view');
    if (!mainEl) return;

    if (state.route === 'progress') renderProgress(mainEl);
    else if (state.route === 'grade') renderGradeView(mainEl);
    else if (state.route === 'lesson') renderLessonView(mainEl, false);
    else if (state.route === 'game') renderLessonView(mainEl, true);
    else if (state.route === 'simulators') renderAllSimulators(mainEl);
    else if (state.route === 'vision') window.ExperimindVisionLab.mount(mainEl, state.param || 'Class 6');
    else if (state.route === 'ocean') mainEl.innerHTML = '<iframe title="Ocean ML Lab" style="width:100%;height:80vh;border:0" src="/Offline_AI_Software_Installers/CodeOrg_AI_For_Oceans/index.html"></iframe>';
    else if (state.route === 'external') renderExternalPlatforms(mainEl);
    else if (state.route === 'videos') renderVideoHub(mainEl);
    else if (state.route === 'books') renderBooksHub(mainEl);
    else renderHome(mainEl);
  }

  function init() {
    var brand = window.EXPERIMIND_BRAND || {};
    var logoImg = document.getElementById('brand-logo-img');
    if (logoImg && brand.logoDataUri) {
      logoImg.onerror = function() {
        logoImg.onerror = null;
        logoImg.src = brand.logoDataUri;
      };
    }

    document.querySelectorAll('[data-top-route]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var r = btn.getAttribute('data-top-route');
        if (window.ExperimindAudio) window.ExperimindAudio.click();
        navigate(r, r === 'vision' ? 'Class 6' : '');
      });
    });

    var homeLogoBtn = document.getElementById('brand-home-btn');
    if (homeLogoBtn) {
      homeLogoBtn.addEventListener('click', function() {
        navigate('home', '');
      });
    }

    var soundBtn = document.getElementById('header-sound-btn');
    if (soundBtn) {
      soundBtn.addEventListener('click', function() {
        if (window.ExperimindAudio) window.ExperimindAudio.toggle();
        updateHeaderBadges();
      });
    }

    function restoreLocation() {
      var parts = location.hash.slice(1).split('/');
      var route = parts[0];
      var routes = ['home','grade','lesson','game','vision','external','ocean','videos','books','simulators','progress'];
      var param = '';
      try { param = decodeURIComponent(parts[1] || ''); } catch (_) {}
      navigate(routes.indexOf(route) >= 0 ? route : 'home', param);
    }
    document.querySelector('.skip-link').onclick = event => {
      event.preventDefault();
      const main = document.getElementById('exp-main-view');
      main.focus();
      main.scrollIntoView();
    };
    initZoom();
    window.addEventListener('hashchange', restoreLocation);
    restoreLocation();
  }

  var ZOOM_LEVELS = [0.75, 0.80, 0.88, 0.95, 1.00, 1.10];
  var currentZoomIndex = ZOOM_LEVELS.indexOf(1);

  function applyZoom(zoom) {
    document.body.style.zoom = zoom;
    var label = document.getElementById('zoom-level-label');
    if (label) {
      label.textContent = '🔍 ' + Math.round(zoom * 100) + '%';
    }
    try {
      localStorage.setItem('experimind_zoom_v2', zoom.toString());
    } catch(e) {}
  }

  function initZoom() {
    var saved = null;
    try {
      saved = parseFloat(localStorage.getItem('experimind_zoom_v2'));
    } catch(e) {}
    if (!isNaN(saved) && saved >= 0.70 && saved <= 1.25) {
      for (var i = 0; i < ZOOM_LEVELS.length; i++) {
        if (Math.abs(ZOOM_LEVELS[i] - saved) < 0.03) {
          currentZoomIndex = i;
          break;
        }
      }
      applyZoom(ZOOM_LEVELS[currentZoomIndex]);
    } else {
      applyZoom(ZOOM_LEVELS[currentZoomIndex]);
    }

    var btnOut = document.getElementById('zoom-out-btn');
    var btnIn = document.getElementById('zoom-in-btn');
    var btnReset = document.getElementById('zoom-level-label');

    if (btnOut) {
      btnOut.addEventListener('click', function() {
        if (currentZoomIndex > 0) {
          currentZoomIndex--;
          applyZoom(ZOOM_LEVELS[currentZoomIndex]);
          if (window.ExperimindAudio) window.ExperimindAudio.click();
        }
      });
    }

    if (btnIn) {
      btnIn.addEventListener('click', function() {
        if (currentZoomIndex < ZOOM_LEVELS.length - 1) {
          currentZoomIndex++;
          applyZoom(ZOOM_LEVELS[currentZoomIndex]);
          if (window.ExperimindAudio) window.ExperimindAudio.click();
        }
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', function() {
        currentZoomIndex = ZOOM_LEVELS.indexOf(1);
        applyZoom(ZOOM_LEVELS[currentZoomIndex]);
        if (window.ExperimindAudio) window.ExperimindAudio.click();
      });
    }

    window.addEventListener('keydown', function(e) {
      if (e.ctrlKey && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        if (currentZoomIndex > 0) {
          currentZoomIndex--;
          applyZoom(ZOOM_LEVELS[currentZoomIndex]);
        }
      } else if (e.ctrlKey && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        if (currentZoomIndex < ZOOM_LEVELS.length - 1) {
          currentZoomIndex++;
          applyZoom(ZOOM_LEVELS[currentZoomIndex]);
        }
      } else if (e.ctrlKey && e.key === '0') {
        e.preventDefault();
        currentZoomIndex = ZOOM_LEVELS.indexOf(1);
        applyZoom(ZOOM_LEVELS[currentZoomIndex]);
      }
    });
  }

  return {
    init: init,
    navigate: navigate
  };
})();

window.addEventListener('DOMContentLoaded', function() {
  window.ExperimindApp.init();
});
