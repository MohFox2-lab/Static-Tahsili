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
          if (tab === 'remedy') {
            updateRemedy();
            initRemedySubTabs();
          }
          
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

  function initRemedySubTabs() {
    const subTabBtns = document.querySelectorAll('.sub-tab-btn');
    subTabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const subtab = btn.dataset.subtab;
        if (!subtab) return;

        subTabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.sub-tab-content').forEach(content => {
          content.classList.remove('active');
        });

        const targetContent = document.getElementById('subtab-' + subtab);
        if (targetContent) {
          targetContent.classList.add('active');
        }

        if (subtab === 'weak-skills') updateRemedy();
        if (subtab === 'progress-tracking') updateProgressTracking();
        if (subtab === 'weekly-plan') updateWeeklyPlan();
        if (subtab === 'suggested-activities') updateSuggestedActivities();
        if (subtab === 'adaptive-decisions') updateAdaptiveDecisions();
      });
    });
  }

  function updateProgressTracking() {
    const container = document.getElementById('progress-tracking-content');
    if (!container) return;

    const results = State.testResults || [];
    if (results.length < 2) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M23 6l-9.5 9.5-5-5L1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          <h4>لا توجد بيانات كافية</h4>
          <p>أكمل اختبارين على الأقل لتتبع تقدمك</p>
        </div>
      `;
      return;
    }

    const progressData = results.slice(-5).map((r, i) => ({
      index: i + 1,
      score: r.score,
      date: r.date
    }));

    container.innerHTML = `
      <div class="progress-chart">
        ${progressData.map((d, i) => `
          <div class="progress-item">
            <div class="progress-bar-vertical" style="height: ${d.score}%;">
              <span class="progress-value">${d.score}%</span>
            </div>
            <span class="progress-label">اختبار ${d.index}</span>
          </div>
        `).join('')}
      </div>
      <div class="progress-summary" style="margin-top: 1.5rem; padding: 1rem; background: var(--gray-50); border-radius: 8px;">
        <p><strong>متوسط الأداء:</strong> ${Math.round(progressData.reduce((a, b) => a + b.score, 0) / progressData.length)}%</p>
        <p><strong>أعلى درجة:</strong> ${Math.max(...progressData.map(d => d.score))}%</p>
        <p><strong>عدد الاختبارات:</strong> ${results.length}</p>
      </div>
    `;
  }

  function updateWeeklyPlan() {
    const container = document.getElementById('weekly-plan-content');
    if (!container) return;

    const { subjectPerformance } = State.analytics;
    const weakSubjects = Object.entries(subjectPerformance)
      .filter(([_, data]) => data.total > 0 && (data.correct / data.total) * 100 < 70)
      .sort((a, b) => (a[1].correct / a[1].total) - (b[1].correct / b[1].total));

    if (weakSubjects.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <h4>لا توجد خطة مطلوبة</h4>
          <p>أداؤك ممتاز في جميع المواد</p>
        </div>
      `;
      return;
    }

    const days = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    
    container.innerHTML = `
      <div class="weekly-schedule">
        ${days.map((day, i) => {
          const subject = weakSubjects[i % weakSubjects.length];
          return `
            <div class="schedule-day" style="padding: 1rem; border-bottom: 1px solid var(--gray-200);">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <strong>${day}</strong>
                <span class="badge" style="background: var(--primary); color: white; padding: 0.25rem 0.75rem; border-radius: 4px;">${subject[0]}</span>
              </div>
              <p style="margin-top: 0.5rem; font-size: 0.9rem; color: var(--gray-600);">
                مراجعة وتدريب - 30 دقيقة
              </p>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function updateSuggestedActivities() {
    const container = document.getElementById('suggested-activities-content');
    if (!container) return;

    const { subjectPerformance } = State.analytics;
    const weakSubjects = Object.entries(subjectPerformance)
      .filter(([_, data]) => data.total > 0 && (data.correct / data.total) * 100 < 70);

    if (weakSubjects.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <h4>أداء ممتاز!</h4>
          <p>استمر في التدريب للحفاظ على مستواك</p>
        </div>
      `;
      return;
    }

    const activities = [
      { type: 'فيديو', icon: '📺', desc: 'شاهد فيديو شرح المفاهيم الأساسية' },
      { type: 'ورقة عمل', icon: '📝', desc: 'حل ورقة عمل تطبيقية' },
      { type: 'اختبار قصير', icon: '✓', desc: 'اختبار قصير 10 أسئلة' },
      { type: 'مراجعة', icon: '📖', desc: 'مراجعة الملخصات والقوانين' }
    ];

    container.innerHTML = weakSubjects.map(([subject, data]) => `
      <div class="card" style="margin-bottom: 1rem;">
        <div class="card-header" style="background: linear-gradient(135deg, var(--primary) 0%, var(--info) 100%); color: white;">
          <h4>${subject}</h4>
          <span style="font-size: 0.9rem;">الأداء: ${Math.round((data.correct / data.total) * 100)}%</span>
        </div>
        <div class="card-body">
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem;">
            ${activities.map(act => `
              <div style="padding: 0.75rem; background: var(--gray-50); border-radius: 8px; cursor: pointer;" class="hover-card">
                <div style="font-size: 1.5rem; margin-bottom: 0.25rem;">${act.icon}</div>
                <strong style="font-size: 0.85rem;">${act.type}</strong>
                <p style="font-size: 0.75rem; color: var(--gray-500); margin-top: 0.25rem;">${act.desc}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `).join('');
  }

  function updateAdaptiveDecisions() {
    const container = document.getElementById('adaptive-decisions-content');
    if (!container) return;

    const results = State.testResults || [];
    const { subjectPerformance } = State.analytics;

    if (results.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <h4>لا توجد بيانات</h4>
          <p>أكمل اختبارات لتلقي توصيات مخصصة</p>
        </div>
      `;
      return;
    }

    const avgScore = results.reduce((a, r) => a + r.score, 0) / results.length;
    let recommendation = '';
    let priorityLevel = '';
    let priorityColor = '';

    if (avgScore >= 80) {
      recommendation = 'أداؤك ممتاز! ركز على الأسئلة الصعبة والتحليلية لرفع مستواك أكثر.';
      priorityLevel = 'منخفضة';
      priorityColor = 'var(--success)';
    } else if (avgScore >= 60) {
      recommendation = 'أداء جيد. ننصح بزيادة التدريب على المواد الضعيفة وحل أسئلة متنوعة.';
      priorityLevel = 'متوسطة';
      priorityColor = 'var(--warning)';
    } else {
      recommendation = 'يحتاج تحسين. ننصح بمراجعة الأساسيات والتركيز على الفهم قبل التطبيق.';
      priorityLevel = 'عالية';
      priorityColor = 'var(--danger)';
    }

    container.innerHTML = `
      <div class="decision-card" style="background: white; padding: 1.5rem; border-radius: 12px; border-right: 4px solid ${priorityColor};">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h4>التوصية الرئيسية</h4>
          <span style="background: ${priorityColor}; color: white; padding: 0.25rem 0.75rem; border-radius: 4px; font-size: 0.85rem;">
            أولوية ${priorityLevel}
          </span>
        </div>
        <p style="color: var(--gray-700); line-height: 1.6;">${recommendation}</p>
        
        <div style="margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid var(--gray-200);">
          <h5 style="margin-bottom: 0.75rem;">إحصائيات سريعة</h5>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; text-align: center;">
            <div>
              <div style="font-size: 1.5rem; font-weight: bold; color: var(--primary);">${Math.round(avgScore)}%</div>
              <div style="font-size: 0.8rem; color: var(--gray-500);">متوسط الأداء</div>
            </div>
            <div>
              <div style="font-size: 1.5rem; font-weight: bold; color: var(--info);">${results.length}</div>
              <div style="font-size: 0.8rem; color: var(--gray-500);">اختبارات مكتملة</div>
            </div>
            <div>
              <div style="font-size: 1.5rem; font-weight: bold; color: var(--success);">${Object.values(subjectPerformance).filter(d => d.total > 0 && (d.correct / d.total) >= 0.7).length}</div>
              <div style="font-size: 0.8rem; color: var(--gray-500);">مواد متقنة</div>
            </div>
          </div>
        </div>
      </div>
    `;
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
