(function() {
  'use strict';

  const State = {
    currentTab: 'builder',
    questions: [],
    skills: { subjects: [], general_scientific_skills: [] },
    testSession: null,
    testResults: [],
    settings: {
      defaultTime: 90,
      defaultQuestions: 30,
      autoExplain: true,
      darkMode: false
    },
    analytics: {
      totalTests: 0,
      totalCorrect: 0,
      totalQuestions: 0,
      totalTime: 0,
      subjectPerformance: {}
    }
  };

  async function loadData() {
    try {
      const [questionsRes, skillsRes] = await Promise.all([
        fetch('data/seed_questions.json'),
        fetch('data/skills_catalog_tahsili_unified.json')
      ]);
      
      if (questionsRes.ok) {
        State.questions = await questionsRes.json();
      }
      if (skillsRes.ok) {
        State.skills = await skillsRes.json();
      }
      
      loadFromLocalStorage();
      updateStatsSummary();
      renderSkillsCatalog();
      renderQuestionBank();
      updateAnalytics();
      updateReports();
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }

  function loadFromLocalStorage() {
    const saved = localStorage.getItem('tahsili_state');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.testResults) State.testResults = parsed.testResults;
        if (parsed.settings) State.settings = { ...State.settings, ...parsed.settings };
        if (parsed.analytics) State.analytics = { ...State.analytics, ...parsed.analytics };
      } catch (e) {
        console.error('Error parsing saved state:', e);
      }
    }
  }

  function saveToLocalStorage() {
    const toSave = {
      testResults: State.testResults,
      settings: State.settings,
      analytics: State.analytics
    };
    localStorage.setItem('tahsili_state', JSON.stringify(toSave));
  }

  function updateStatsSummary() {
    const summary = document.getElementById('stats-summary');
    if (summary) {
      summary.innerHTML = `الأسئلة: <strong>${State.questions.length}</strong>`;
    }
  }

  function switchTab(tabId) {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.remove('active');
      if (item.dataset.tab === tabId) {
        item.classList.add('active');
      }
    });

    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.remove('active');
    });
    
    const targetTab = document.getElementById(`tab-${tabId}`);
    if (targetTab) {
      targetTab.classList.add('active');
    }

    const titles = {
      builder: 'بناء الاختبار',
      questions: 'بنك الأسئلة',
      skills: 'كتالوج المهارات',
      review: 'التصحيح',
      analytics: 'التحليلات',
      remedy: 'العلاج',
      reports: 'التقارير',
      settings: 'الإعدادات',
      cbt: 'جلسة الاختبار'
    };
    
    const pageTitle = document.getElementById('page-title');
    if (pageTitle && titles[tabId]) {
      pageTitle.textContent = titles[tabId];
    }

    State.currentTab = tabId;
  }

  function renderSkillsCatalog() {
    const container = document.getElementById('skills-tree');
    if (!container) return;

    let totalSkills = 0;
    let html = '';

    const subjectClasses = {
      'الرياضيات': 'math',
      'رياضيات': 'math',
      'الفيزياء': 'physics',
      'فيزياء': 'physics',
      'الكيمياء': 'chemistry',
      'كيمياء': 'chemistry',
      'الأحياء': 'biology',
      'أحياء': 'biology'
    };

    const subjects = State.skills.subjects || [];
    
    subjects.forEach(subject => {
      let subjectSkillCount = 0;
      let domainsHtml = '';
      const subjectName = subject.subject_name || subject.subject || '';

      const domains = subject.domains || [];
      domains.forEach(domain => {
        const skills = domain.skills || [];
        const skillCount = skills.length;
        subjectSkillCount += skillCount;
        totalSkills += skillCount;

        const domainName = domain.domain_name || domain.domain || '';
        const domainId = domain.domain_id || domain.domain || '';

        let skillsHtml = skills.map(skill => {
          const grades = skill.grades ? skill.grades.join(', ') : '';
          const bloom = skill.bloom_default ? skill.bloom_default.join(', ') : '';
          return `
            <div class="skill-item" data-skill-id="${skill.skill_id}" data-testid="skill-item-${skill.skill_id}">
              <span class="skill-id">${skill.skill_id}</span>
              <span class="skill-name">${skill.skill_name}</span>
              <div class="skill-meta">
                ${grades ? `<span class="skill-grade">${grades}</span>` : ''}
                ${bloom ? `<span class="skill-bloom">${bloom}</span>` : ''}
              </div>
              <span class="skill-count">${getQuestionCountForSkill(skill.skill_id)} أسئلة</span>
            </div>
          `;
        }).join('');

        domainsHtml += `
          <div class="domain-item">
            <div class="domain-header" data-testid="domain-${domainId}">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
              <h5>${domainName}</h5>
              <span class="badge badge-gray">${skillCount}</span>
            </div>
            <div class="skill-list">
              ${skillsHtml}
            </div>
          </div>
        `;
      });

      const subjectClass = subjectClasses[subjectName] || '';
      html += `
        <div class="subject-group" data-testid="subject-group-${subjectName}">
          <div class="subject-header ${subjectClass}">
            <h4>${subjectName}</h4>
            <span class="subject-count">${subjectSkillCount} مهارة</span>
          </div>
          <div class="domain-list">
            ${domainsHtml}
          </div>
        </div>
      `;
    });

    if (State.skills.general_scientific_skills && State.skills.general_scientific_skills.length > 0) {
      const generalSkillsHtml = State.skills.general_scientific_skills.map(skill => `
        <div class="skill-item" data-skill-id="${skill.skill_id}">
          <span class="skill-id">${skill.skill_id}</span>
          <span class="skill-name">${skill.skill_name}</span>
          <span class="skill-count">${getQuestionCountForSkill(skill.skill_id)} أسئلة</span>
        </div>
      `).join('');

      totalSkills += State.skills.general_scientific_skills.length;

      html += `
        <div class="subject-group">
          <div class="subject-header" style="background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);">
            <h4>مهارات علمية عامة</h4>
            <span class="subject-count">${State.skills.general_scientific_skills.length} مهارة</span>
          </div>
          <div class="domain-list">
            <div class="skill-list">
              ${generalSkillsHtml}
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = html;

    const skillsCount = document.getElementById('skills-count');
    if (skillsCount) {
      skillsCount.textContent = `${totalSkills} مهارة`;
    }
  }

  function getQuestionCountForSkill(skillId) {
    return State.questions.filter(q => q.skill_id === skillId).length;
  }

  function renderQuestionBank() {
    const container = document.getElementById('questions-list');
    if (!container) return;

    const searchInput = document.getElementById('search-questions');
    const subjectFilter = document.getElementById('qb-filter-subject');
    
    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const subjectValue = subjectFilter ? subjectFilter.value : '';

    let filtered = State.questions.filter(q => {
      const matchesSearch = !searchTerm || 
        q.question_text.toLowerCase().includes(searchTerm) ||
        q.skill.toLowerCase().includes(searchTerm);
      const matchesSubject = !subjectValue || q.subject === subjectValue;
      return matchesSearch && matchesSubject;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <h4>لا توجد أسئلة</h4>
          <p>لم يتم العثور على أسئلة مطابقة للبحث</p>
        </div>
      `;
      return;
    }

    const difficultyBadge = {
      'سهل': 'badge-green',
      'متوسط': 'badge-orange',
      'صعب': 'badge-red'
    };

    const subjectBadge = {
      'رياضيات': 'badge-blue',
      'فيزياء': 'badge-purple',
      'كيمياء': 'badge-green',
      'أحياء': 'badge-orange'
    };

    container.innerHTML = filtered.map(q => `
      <div class="question-card" data-question-id="${q.id}" data-testid="question-card-${q.id}">
        <div class="question-header">
          <div class="question-meta">
            <span class="badge ${subjectBadge[q.subject] || 'badge-gray'}">${q.subject}</span>
            <span class="badge ${difficultyBadge[q.difficulty] || 'badge-gray'}">${q.difficulty}</span>
            <span class="badge badge-gray">${q.bloom_level}</span>
            <span class="badge badge-gray">${q.skill_id}</span>
          </div>
          <span style="font-size: 0.75rem; color: var(--gray-400);">${q.id}</span>
        </div>
        <p class="question-text">${q.question_text}</p>
        <div class="question-options">
          ${q.options.map((opt, i) => `
            <div class="option-item ${opt === q.correct_answer ? 'correct' : ''}">
              <span class="option-letter">${['أ', 'ب', 'ج', 'د'][i]}</span>
              <span class="option-text">${opt}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  }

  function populateSkillFilter() {
    const subjectFilter = document.getElementById('filter-subject');
    const skillFilter = document.getElementById('filter-skill');
    
    if (!subjectFilter || !skillFilter) return;

    const selectedSubject = subjectFilter.value;
    let skills = [];

    if (selectedSubject) {
      const subject = State.skills.subjects.find(s => s.subject === selectedSubject);
      if (subject) {
        subject.domains.forEach(domain => {
          skills = skills.concat(domain.skills);
        });
      }
    } else {
      State.skills.subjects.forEach(subject => {
        subject.domains.forEach(domain => {
          skills = skills.concat(domain.skills);
        });
      });
    }

    skillFilter.innerHTML = '<option value="">جميع المهارات</option>' +
      skills.map(s => `<option value="${s.skill_id}">${s.skill_name}</option>`).join('');

    updateAvailableCount();
  }

  function updateAvailableCount() {
    const subjectFilter = document.getElementById('filter-subject');
    const skillFilter = document.getElementById('filter-skill');
    const difficultyFilter = document.getElementById('filter-difficulty');
    const countDisplay = document.getElementById('available-count');

    if (!countDisplay) return;

    const subject = subjectFilter ? subjectFilter.value : '';
    const skill = skillFilter ? skillFilter.value : '';
    const difficulty = difficultyFilter ? difficultyFilter.value : '';

    const filtered = filterQuestions(subject, skill, difficulty);
    countDisplay.textContent = filtered.length;
  }

  function filterQuestions(subject, skillId, difficulty) {
    return State.questions.filter(q => {
      const matchSubject = !subject || q.subject === subject;
      const matchSkill = !skillId || q.skill_id === skillId;
      const matchDifficulty = !difficulty || q.difficulty === difficulty;
      return matchSubject && matchSkill && matchDifficulty;
    });
  }

  function startTest(mode) {
    let questions = [];
    
    if (mode === 'simulation') {
      questions = shuffleArray([...State.questions]).slice(0, State.settings.defaultQuestions);
    } else {
      const subject = document.getElementById('filter-subject')?.value || '';
      const skill = document.getElementById('filter-skill')?.value || '';
      const difficulty = document.getElementById('filter-difficulty')?.value || '';
      const count = parseInt(document.getElementById('filter-count')?.value || '10');

      const filtered = filterQuestions(subject, skill, difficulty);
      questions = shuffleArray(filtered).slice(0, count);
    }

    if (questions.length === 0) {
      showModal('تنبيه', '<p>لا توجد أسئلة متاحة بالفلاتر المحددة</p>', [
        { text: 'حسناً', class: 'btn-primary', action: closeModal }
      ]);
      return;
    }

    State.testSession = {
      mode: mode,
      questions: questions,
      currentIndex: 0,
      answers: {},
      flagged: new Set(),
      startTime: Date.now(),
      timeLimit: mode === 'simulation' ? State.settings.defaultTime * 60 * 1000 : null
    };

    switchTab('cbt');
    renderCBTPlayer();
    
    if (State.testSession.timeLimit) {
      startTimer();
    }
  }

  function renderCBTPlayer() {
    if (!State.testSession) return;

    const { questions, currentIndex, answers, flagged } = State.testSession;
    const question = questions[currentIndex];

    document.getElementById('cbt-progress-fill').style.width = 
      `${((currentIndex + 1) / questions.length) * 100}%`;
    
    document.getElementById('cbt-question-num').textContent = 
      `السؤال ${currentIndex + 1} من ${questions.length}`;

    const subjectBadge = {
      'رياضيات': 'badge-blue',
      'فيزياء': 'badge-purple',
      'كيمياء': 'badge-green',
      'أحياء': 'badge-orange'
    };

    const difficultyBadge = {
      'سهل': 'badge-green',
      'متوسط': 'badge-orange',
      'صعب': 'badge-red'
    };

    document.getElementById('cbt-question-meta').innerHTML = `
      <span class="badge ${subjectBadge[question.subject] || 'badge-gray'}">${question.subject}</span>
      <span class="badge ${difficultyBadge[question.difficulty] || 'badge-gray'}">${question.difficulty}</span>
      <span class="badge badge-gray">${question.bloom_level}</span>
    `;

    document.getElementById('cbt-question-text').textContent = question.question_text;

    const svgContainer = document.getElementById('cbt-svg-container');
    if (question.svg_drawing) {
      svgContainer.innerHTML = question.svg_drawing;
      svgContainer.classList.remove('hidden');
    } else {
      svgContainer.classList.add('hidden');
    }

    const optionsContainer = document.getElementById('cbt-options');
    const letters = ['أ', 'ب', 'ج', 'د'];
    const selectedAnswer = answers[question.id];

    optionsContainer.innerHTML = question.options.map((opt, i) => `
      <div class="option-item ${selectedAnswer === opt ? 'selected' : ''}" 
           data-option="${opt}" 
           data-testid="option-${i}">
        <span class="option-letter">${letters[i]}</span>
        <span class="option-text">${opt}</span>
      </div>
    `).join('');

    optionsContainer.querySelectorAll('.option-item').forEach(item => {
      item.addEventListener('click', () => selectAnswer(item.dataset.option));
    });

    const flagBtn = document.getElementById('cbt-flag');
    if (flagBtn) {
      if (flagged.has(question.id)) {
        flagBtn.classList.add('btn-warning');
        flagBtn.style.background = 'var(--warning)';
        flagBtn.style.color = 'var(--white)';
      } else {
        flagBtn.classList.remove('btn-warning');
        flagBtn.style.background = '';
        flagBtn.style.color = '';
      }
    }

    renderQuestionNav();

    const prevBtn = document.getElementById('cbt-prev');
    if (prevBtn) prevBtn.disabled = currentIndex === 0;
    
    const isSimulation = State.testSession.mode === 'simulation';
    const endText = document.getElementById('cbt-end-text');
    if (endText) endText.textContent = isSimulation ? 'إنهاء الاختبار' : 'إنهاء التدريب';
  }

  function renderQuestionNav() {
    const container = document.getElementById('cbt-question-nav');
    if (!container || !State.testSession) return;

    const { questions, currentIndex, answers, flagged } = State.testSession;

    container.innerHTML = questions.map((q, i) => {
      let classes = 'cbt-q-btn';
      if (i === currentIndex) classes += ' current';
      else if (flagged.has(q.id)) classes += ' flagged';
      else if (answers[q.id]) classes += ' answered';
      
      return `<div class="${classes}" data-index="${i}" data-testid="nav-q-${i}">${i + 1}</div>`;
    }).join('');

    container.querySelectorAll('.cbt-q-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        State.testSession.currentIndex = parseInt(btn.dataset.index);
        renderCBTPlayer();
      });
    });
  }

  function selectAnswer(answer) {
    if (!State.testSession) return;
    
    const question = State.testSession.questions[State.testSession.currentIndex];
    State.testSession.answers[question.id] = answer;
    
    renderCBTPlayer();
  }

  function toggleFlag() {
    if (!State.testSession) return;

    const question = State.testSession.questions[State.testSession.currentIndex];
    
    if (State.testSession.flagged.has(question.id)) {
      State.testSession.flagged.delete(question.id);
    } else {
      State.testSession.flagged.add(question.id);
    }
    
    renderCBTPlayer();
  }

  function navigateQuestion(direction) {
    if (!State.testSession) return;

    const newIndex = State.testSession.currentIndex + direction;
    if (newIndex >= 0 && newIndex < State.testSession.questions.length) {
      State.testSession.currentIndex = newIndex;
      renderCBTPlayer();
    }
  }

  let timerInterval = null;

  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);

    timerInterval = setInterval(() => {
      if (!State.testSession) {
        clearInterval(timerInterval);
        return;
      }

      const elapsed = Date.now() - State.testSession.startTime;
      const remaining = State.testSession.timeLimit - elapsed;

      if (remaining <= 0) {
        clearInterval(timerInterval);
        submitTest(true);
        return;
      }

      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      const timerEl = document.getElementById('cbt-timer');
      
      if (timerEl) {
        timerEl.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}
        `;

        if (remaining < 60000) {
          timerEl.classList.add('danger');
          timerEl.classList.remove('warning');
        } else if (remaining < 300000) {
          timerEl.classList.add('warning');
          timerEl.classList.remove('danger');
        }
      }
    }, 1000);
  }

  function submitTest(timeUp = false) {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }

    if (!State.testSession) return;

    const { questions, answers, startTime, mode } = State.testSession;
    const endTime = Date.now();
    const duration = Math.floor((endTime - startTime) / 1000);

    let correct = 0;
    const results = questions.map(q => {
      const userAnswer = answers[q.id] || null;
      const isCorrect = userAnswer === q.correct_answer;
      if (isCorrect) correct++;
      
      return {
        question: q,
        userAnswer,
        isCorrect
      };
    });

    const score = Math.round((correct / questions.length) * 100);

    const testResult = {
      id: 'TR-' + Date.now(),
      date: new Date().toISOString(),
      mode: mode,
      totalQuestions: questions.length,
      correct: correct,
      score: score,
      duration: duration,
      results: results,
      timeUp: timeUp
    };

    State.testResults.unshift(testResult);

    State.analytics.totalTests++;
    State.analytics.totalCorrect += correct;
    State.analytics.totalQuestions += questions.length;
    State.analytics.totalTime += duration;

    results.forEach(r => {
      const subject = r.question.subject;
      if (!State.analytics.subjectPerformance[subject]) {
        State.analytics.subjectPerformance[subject] = { correct: 0, total: 0 };
      }
      State.analytics.subjectPerformance[subject].total++;
      if (r.isCorrect) {
        State.analytics.subjectPerformance[subject].correct++;
      }
    });

    saveToLocalStorage();

    State.testSession = null;

    showResultsModal(testResult);
  }

  function showResultsModal(result) {
    let scoreClass = 'weak';
    if (result.score >= 85) scoreClass = 'excellent';
    else if (result.score >= 70) scoreClass = 'good';
    else if (result.score >= 50) scoreClass = 'average';

    const minutes = Math.floor(result.duration / 60);
    const seconds = result.duration % 60;

    const body = `
      <div style="text-align: center; padding: 1rem;">
        <div class="score-circle ${scoreClass}">
          <span class="score-value">${result.score}%</span>
          <span class="score-label">درجتك</span>
        </div>
        <div style="margin-top: 1.5rem;">
          <p style="font-size: 1.1rem; margin-bottom: 0.5rem;">
            <strong>${result.correct}</strong> إجابة صحيحة من <strong>${result.totalQuestions}</strong>
          </p>
          <p style="color: var(--gray-500);">
            الوقت: ${minutes}:${String(seconds).padStart(2, '0')}
            ${result.timeUp ? ' (انتهى الوقت)' : ''}
          </p>
        </div>
      </div>
    `;

    showModal('نتيجة الاختبار', body, [
      { text: 'مراجعة الإجابات', class: 'btn-primary', action: () => { closeModal(); showReview(result); } },
      { text: 'إغلاق', class: 'btn-secondary', action: () => { closeModal(); switchTab('builder'); showBuilderModes(); } }
    ]);
  }

  function showReview(result) {
    switchTab('review');
    
    const container = document.getElementById('review-content');
    const emptyState = document.getElementById('review-empty');
    
    if (!container || !result) return;

    emptyState.classList.add('hidden');
    container.classList.remove('hidden');

    const letters = ['أ', 'ب', 'ج', 'د'];

    container.innerHTML = result.results.map((r, index) => {
      const q = r.question;
      const userAnswer = r.userAnswer;
      const isCorrect = r.isCorrect;

      const wrongReasons = q.why_wrong ? Object.entries(q.why_wrong)
        .filter(([opt]) => opt !== q.correct_answer)
        .map(([opt, reason]) => {
          const optIndex = q.options.indexOf(opt);
          return `
            <li>
              <span class="option-label">${letters[optIndex] || '?'}</span>
              <span class="reason"><strong>${opt}:</strong> ${reason}</span>
            </li>
          `;
        }).join('') : '';

      return `
        <div class="review-contract" style="margin-bottom: 1.5rem;" data-testid="review-question-${index}">
          <div class="contract-header" style="background: ${isCorrect ? 'linear-gradient(135deg, var(--success) 0%, #16a34a 100%)' : 'linear-gradient(135deg, var(--danger) 0%, #dc2626 100%)'};">
            <h3>السؤال ${index + 1}</h3>
            <span style="font-size: 0.875rem; opacity: 0.9;">${isCorrect ? '✓ إجابة صحيحة' : '✗ إجابة خاطئة'}</span>
          </div>

          <div class="contract-section">
            <h4>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
              نص السؤال
            </h4>
            <p>${q.question_text}</p>
            ${q.svg_drawing ? `<div class="svg-diagram">${q.svg_drawing}</div>` : ''}
          </div>

          <div class="contract-section">
            <h4>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
              الإجابة الصحيحة
            </h4>
            <p style="font-weight: 700; color: var(--success);">${q.correct_answer}</p>
            ${userAnswer && userAnswer !== q.correct_answer ? `<p style="color: var(--danger); margin-top: 0.5rem;">إجابتك: ${userAnswer}</p>` : ''}
            ${!userAnswer ? `<p style="color: var(--gray-400); margin-top: 0.5rem;">لم تجب على هذا السؤال</p>` : ''}
          </div>

          <div class="contract-section">
            <h4>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              الشرح
            </h4>
            <p>${q.explanation}</p>
          </div>

          <div class="contract-section">
            <h4>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              لماذا هذه الإجابة صحيحة؟
            </h4>
            <p>${q.why_correct}</p>
          </div>

          ${wrongReasons ? `
          <div class="contract-section">
            <h4>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
              لماذا الخيارات الأخرى خاطئة؟
            </h4>
            <ul class="wrong-reasons">
              ${wrongReasons}
            </ul>
          </div>
          ` : ''}

          <div class="contract-section" style="background: var(--gray-100);">
            <div style="display: flex; flex-wrap: wrap; gap: 0.75rem;">
              <span class="badge badge-blue">المهارة: ${q.skill}</span>
              <span class="badge badge-purple">بلوم: ${q.bloom_level}</span>
              <span class="badge ${q.difficulty === 'سهل' ? 'badge-green' : q.difficulty === 'متوسط' ? 'badge-orange' : 'badge-red'}">
                الصعوبة: ${q.difficulty}
              </span>
              <span class="badge badge-gray">${q.skill_id}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateAnalytics() {
    const { totalTests, totalCorrect, totalQuestions, totalTime, subjectPerformance } = State.analytics;

    document.getElementById('total-tests').textContent = totalTests;
    document.getElementById('total-correct').textContent = totalCorrect;
    
    const avgScore = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    document.getElementById('avg-score').textContent = avgScore + '%';
    
    const totalMinutes = Math.floor(totalTime / 60);
    document.getElementById('total-time').textContent = totalMinutes + ' د';

    const perfContainer = document.getElementById('subject-performance');
    if (!perfContainer) return;

    const subjects = ['رياضيات', 'فيزياء', 'كيمياء', 'أحياء'];
    const colors = {
      'رياضيات': 'blue',
      'فيزياء': 'purple', 
      'كيمياء': 'green',
      'أحياء': 'orange'
    };

    perfContainer.innerHTML = subjects.map(subject => {
      const data = subjectPerformance[subject] || { correct: 0, total: 0 };
      const percent = data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
      const color = colors[subject];

      return `
        <div class="stat-card">
          <div class="stat-icon ${color}">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
          </div>
          <div class="stat-info">
            <h4>${subject}</h4>
            <span class="value">${percent}%</span>
            <span style="font-size: 0.75rem; color: var(--gray-500);">${data.correct}/${data.total}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateReports() {
    const tbody = document.getElementById('reports-body');
    const emptyState = document.getElementById('reports-empty');
    const table = document.getElementById('reports-table');

    if (!tbody) return;

    if (State.testResults.length === 0) {
      table.classList.add('hidden');
      emptyState.classList.remove('hidden');
      return;
    }

    table.classList.remove('hidden');
    emptyState.classList.add('hidden');

    tbody.innerHTML = State.testResults.map((result, index) => {
      const date = new Date(result.date);
      const dateStr = date.toLocaleDateString('ar-SA');
      const timeStr = date.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
      const minutes = Math.floor(result.duration / 60);
      const seconds = result.duration % 60;

      return `
        <tr data-testid="report-row-${index}">
          <td>${dateStr} ${timeStr}</td>
          <td>${result.mode === 'simulation' ? 'محاكاة' : 'تدريب'}</td>
          <td>${result.totalQuestions}</td>
          <td>${result.correct}</td>
          <td>
            <span class="badge ${result.score >= 70 ? 'badge-green' : result.score >= 50 ? 'badge-orange' : 'badge-red'}">
              ${result.score}%
            </span>
          </td>
          <td>${minutes}:${String(seconds).padStart(2, '0')}</td>
          <td>
            <button class="btn btn-sm btn-secondary" onclick="window.TahsiliApp.showReview(${index})" data-testid="button-view-report-${index}">
              عرض
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function updateRemedy() {
    const container = document.getElementById('remedy-list');
    if (!container) return;

    const { subjectPerformance } = State.analytics;
    const weakSkills = [];

    Object.entries(subjectPerformance).forEach(([subject, data]) => {
      if (data.total > 0) {
        const percent = (data.correct / data.total) * 100;
        if (percent < 70) {
          weakSkills.push({ subject, ...data, percent: Math.round(percent) });
        }
      }
    });

    if (weakSkills.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <h4>أداء ممتاز!</h4>
          <p>لا توجد مهارات تحتاج تعزيز حالياً</p>
        </div>
      `;
      return;
    }

    container.innerHTML = weakSkills.map(skill => `
      <div class="question-card" style="border-right: 4px solid var(--danger);">
        <div class="question-header">
          <h4 style="font-size: 1rem;">${skill.subject}</h4>
          <span class="badge badge-red">${skill.percent}%</span>
        </div>
        <p style="color: var(--gray-600); margin-top: 0.5rem;">
          ${skill.correct} صحيحة من ${skill.total} - يحتاج مزيد من التدريب
        </p>
        <button class="btn btn-sm btn-primary" style="margin-top: 1rem;" 
                onclick="window.TahsiliApp.startPracticeForSubject('${skill.subject}')">
          تدريب على ${skill.subject}
        </button>
      </div>
    `).join('');
  }

  function showModal(title, body, buttons) {
    const overlay = document.getElementById('modal-overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const modalFooter = document.getElementById('modal-footer');

    modalTitle.textContent = title;
    modalBody.innerHTML = body;
    
    modalFooter.innerHTML = buttons.map(btn => 
      `<button class="btn ${btn.class}" data-action="${btn.text}">${btn.text}</button>`
    ).join('');

    modalFooter.querySelectorAll('button').forEach((btnEl, i) => {
      btnEl.addEventListener('click', buttons[i].action);
    });

    overlay.classList.add('active');
  }

  function closeModal() {
    document.getElementById('modal-overlay').classList.remove('active');
  }

  function showBuilderModes() {
    document.getElementById('builder-modes').classList.remove('hidden');
    document.getElementById('practice-config').classList.add('hidden');
  }

  function showPracticeConfig() {
    document.getElementById('builder-modes').classList.add('hidden');
    document.getElementById('practice-config').classList.remove('hidden');
    populateSkillFilter();
    updateAvailableCount();
  }

  function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function saveSettings() {
    State.settings.defaultTime = parseInt(document.getElementById('setting-time').value) || 90;
    State.settings.defaultQuestions = parseInt(document.getElementById('setting-questions').value) || 30;
    State.settings.autoExplain = document.getElementById('setting-auto-explain').value === 'true';
    State.settings.darkMode = document.getElementById('setting-dark-mode').value === 'true';
    
    saveToLocalStorage();
    
    showModal('تم الحفظ', '<p>تم حفظ الإعدادات بنجاح</p>', [
      { text: 'حسناً', class: 'btn-primary', action: closeModal }
    ]);
  }

  function resetData() {
    showModal('تأكيد', '<p>هل أنت متأكد من حذف جميع البيانات؟ لا يمكن التراجع عن هذا الإجراء.</p>', [
      { 
        text: 'حذف', 
        class: 'btn-danger', 
        action: () => {
          State.testResults = [];
          State.analytics = {
            totalTests: 0,
            totalCorrect: 0,
            totalQuestions: 0,
            totalTime: 0,
            subjectPerformance: {}
          };
          saveToLocalStorage();
          updateAnalytics();
          updateReports();
          updateRemedy();
          closeModal();
          showModal('تم', '<p>تم حذف جميع البيانات</p>', [
            { text: 'حسناً', class: 'btn-primary', action: closeModal }
          ]);
        }
      },
      { text: 'إلغاء', class: 'btn-secondary', action: closeModal }
    ]);
  }

  function startPracticeForSubject(subject) {
    document.getElementById('filter-subject').value = subject;
    populateSkillFilter();
    updateAvailableCount();
    switchTab('builder');
    showPracticeConfig();
  }

  function initEventListeners() {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const tab = item.dataset.tab;
        if (tab) {
          switchTab(tab);
          if (tab === 'builder') showBuilderModes();
          if (tab === 'analytics') updateAnalytics();
          if (tab === 'reports') updateReports();
          if (tab === 'remedy') updateRemedy();
          
          const sidebar = document.getElementById('sidebar');
          if (sidebar) {
            sidebar.classList.remove('open');
          }
        }
      });
    });

    document.querySelectorAll('.mode-card').forEach(card => {
      card.addEventListener('click', () => {
        const mode = card.dataset.mode;
        if (mode === 'simulation') {
          startTest('simulation');
        } else if (mode === 'practice') {
          showPracticeConfig();
        }
      });
    });

    const backToModes = document.getElementById('back-to-modes');
    if (backToModes) {
      backToModes.addEventListener('click', showBuilderModes);
    }

    const filterSubject = document.getElementById('filter-subject');
    if (filterSubject) {
      filterSubject.addEventListener('change', () => {
        populateSkillFilter();
        updateAvailableCount();
      });
    }

    const filterSkill = document.getElementById('filter-skill');
    if (filterSkill) {
      filterSkill.addEventListener('change', updateAvailableCount);
    }

    const filterDifficulty = document.getElementById('filter-difficulty');
    if (filterDifficulty) {
      filterDifficulty.addEventListener('change', updateAvailableCount);
    }

    const startPractice = document.getElementById('start-practice');
    if (startPractice) {
      startPractice.addEventListener('click', () => startTest('practice'));
    }

    const searchQuestions = document.getElementById('search-questions');
    if (searchQuestions) {
      searchQuestions.addEventListener('input', renderQuestionBank);
    }

    const qbFilterSubject = document.getElementById('qb-filter-subject');
    if (qbFilterSubject) {
      qbFilterSubject.addEventListener('change', renderQuestionBank);
    }

    const cbtPrev = document.getElementById('cbt-prev');
    if (cbtPrev) {
      cbtPrev.addEventListener('click', () => navigateQuestion(-1));
    }

    const cbtNext = document.getElementById('cbt-next');
    if (cbtNext) {
      cbtNext.addEventListener('click', () => navigateQuestion(1));
    }

    const cbtFlag = document.getElementById('cbt-flag');
    if (cbtFlag) {
      cbtFlag.addEventListener('click', toggleFlag);
    }

    const cbtSubmit = document.getElementById('cbt-submit');
    if (cbtSubmit) {
      cbtSubmit.addEventListener('click', () => {
        const unanswered = State.testSession.questions.filter(q => !State.testSession.answers[q.id]).length;
        
        if (unanswered > 0) {
          showModal('تأكيد', `<p>لديك ${unanswered} سؤال بدون إجابة. هل تريد إنهاء الاختبار؟</p>`, [
            { text: 'إنهاء', class: 'btn-primary', action: () => { closeModal(); submitTest(); } },
            { text: 'متابعة', class: 'btn-secondary', action: closeModal }
          ]);
        } else {
          submitTest();
        }
      });
    }

    const saveSettingsBtn = document.getElementById('save-settings');
    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener('click', saveSettings);
    }

    const resetDataBtn = document.getElementById('reset-data');
    if (resetDataBtn) {
      resetDataBtn.addEventListener('click', resetData);
    }

    const modalClose = document.getElementById('modal-close');
    if (modalClose) {
      modalClose.addEventListener('click', closeModal);
    }

    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) {
      modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
      });
    }

    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.getElementById('sidebar');
    if (menuToggle && sidebar) {
      menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
      });
    }

    const cbtEndTest = document.getElementById('cbt-end-test');
    if (cbtEndTest) {
      cbtEndTest.addEventListener('click', showEndTestModal);
    }

    const btnContinueTest = document.getElementById('btn-continue-test');
    if (btnContinueTest) {
      btnContinueTest.addEventListener('click', hideEndTestModal);
    }

    const btnConfirmEnd = document.getElementById('btn-confirm-end');
    if (btnConfirmEnd) {
      btnConfirmEnd.addEventListener('click', () => {
        hideEndTestModal();
        submitTest();
      });
    }

    const endTestModalOverlay = document.getElementById('end-test-modal-overlay');
    if (endTestModalOverlay) {
      endTestModalOverlay.addEventListener('click', (e) => {
        if (e.target === endTestModalOverlay) hideEndTestModal();
      });
    }
  }

  function showEndTestModal() {
    const unanswered = State.testSession.questions.filter(q => !State.testSession.answers[q.id]).length;
    const isSimulation = State.testSession.mode === 'simulation';
    const typeText = isSimulation ? 'الاختبار' : 'التدريب';
    
    const modalTitle = document.getElementById('end-test-modal-title');
    const typeTextSpan = document.getElementById('end-test-type-text');
    const warningEl = document.getElementById('end-test-warning');
    const unansweredEl = document.getElementById('end-test-unanswered');
    const unansweredCount = document.getElementById('unanswered-count');
    const btnContinue = document.getElementById('btn-continue-test');
    const btnConfirm = document.getElementById('btn-confirm-end');
    const cbtEndText = document.getElementById('cbt-end-text');
    
    if (modalTitle) modalTitle.textContent = `إنهاء ${typeText}`;
    if (typeTextSpan) typeTextSpan.textContent = typeText;
    if (btnContinue) btnContinue.textContent = `استكمال ${typeText}`;
    if (btnConfirm) btnConfirm.textContent = `إنهاء ${typeText}`;
    if (cbtEndText) cbtEndText.textContent = `إنهاء ${typeText}`;
    
    if (unanswered > 0) {
      if (warningEl) warningEl.classList.remove('hidden');
      if (unansweredEl) {
        unansweredEl.classList.remove('hidden');
        if (unansweredCount) unansweredCount.textContent = unanswered;
      }
    } else {
      if (warningEl) warningEl.classList.add('hidden');
      if (unansweredEl) unansweredEl.classList.add('hidden');
    }
    
    const overlay = document.getElementById('end-test-modal-overlay');
    if (overlay) overlay.classList.remove('hidden');
  }

  function hideEndTestModal() {
    const overlay = document.getElementById('end-test-modal-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  window.TahsiliApp = {
    showReview: (index) => {
      if (State.testResults[index]) {
        showReview(State.testResults[index]);
      }
    },
    startPracticeForSubject: startPracticeForSubject
  };

  document.addEventListener('DOMContentLoaded', () => {
    loadData();
    initEventListeners();
  });
})();
