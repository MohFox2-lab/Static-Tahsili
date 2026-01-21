(function() {
  'use strict';

  const State = {
    currentTab: 'builder',
    questions: [],
    skills: { subjects: [], general_scientific_skills: [] },
    testSession: null,
    testResults: [],
    lockNavigation: false,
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
      subjectPerformance: {},
      skillPerformance: {},
      weakSkills: [],
      domainPerformance: {},
      bloomPerformance: {},
      secondaryTagPerformance: {}
    },
    skillsMap: {}
  };

  // Tahsili-Shield v1.0: Loader States
  const LoaderState = {
    current: 'idle',
    states: ['idle', 'loading_catalog', 'loading_seed', 'engine_ready', 'error_fallback'],
    set(state) {
      if (this.states.includes(state)) {
        this.current = state;
        console.log(`[Tahsili-Loader] ${state}`);
        BrainBridge.dispatch('LOADER_STATE', { state });
      }
    },
    get() {
      return this.current;
    }
  };

  // Tahsili-Shield v1.0: BrainBridge Mock
  const BrainBridge = {
    dispatch(eventName, payload) {
      console.log(`[BrainBridge] ${eventName}`, payload || {});
      window.dispatchEvent(new CustomEvent('MUBDEA_BRAIN_EVENT', {
        detail: { event: eventName, payload: payload || {}, timestamp: Date.now() }
      }));
    }
  };

  window.BrainBridge = BrainBridge;
  window.LoaderState = LoaderState;

  function buildSkillsMap() {
    const map = {};
    if (State.skills && State.skills.subjects) {
      State.skills.subjects.forEach(subject => {
        if (subject.domains) {
          subject.domains.forEach(domain => {
            if (domain.skills) {
              domain.skills.forEach(skill => {
                map[skill.skill_id] = {
                  skill_id: skill.skill_id,
                  skill_name: skill.skill_name,
                  subject_id: subject.subject_id,
                  subject_name: subject.subject_name,
                  domain_id: domain.domain_id,
                  domain_name: domain.domain_name,
                  grades: skill.grades || [],
                  bloom_default: skill.bloom_default || [],
                  secondary_tags: skill.secondary_skill_tags || skill.bloom_default || []
                };
              });
            }
          });
        }
      });
    }
    State.skillsMap = map;
    window.MUBDEA_TAHSILI_SKILLS_CATALOG = map;
    return map;
  }

  function computeAggregate(correct, total) {
    return total > 0 ? Math.round((correct / total) * 100) : 0;
  }

  function buildSkillAnalytics(answers, questions) {
    const skillPerformance = {};
    const domainPerformance = {};
    const bloomPerformance = {};
    const secondaryTagPerformance = {};
    const skillTagTracker = {};
    const now = Date.now();

    answers.forEach((answer, idx) => {
      const question = questions[idx];
      if (!question) return;

      const skillId = question.skill_id || 'UNKNOWN';
      const skillName = question.skill || 'مهارة غير محددة';
      const subject = question.subject || 'غير محدد';
      const bloom = question.bloom_level || 'غير محدد';
      const difficulty = question.difficulty || 'متوسط';
      const isCorrect = answer.isCorrect;
      const catalogInfo = State.skillsMap[skillId] || {};

      if (!skillPerformance[skillId]) {
        skillPerformance[skillId] = {
          skill_id: skillId,
          skill_name: catalogInfo.skill_name || skillName,
          subject: catalogInfo.subject_name || subject,
          domain_id: catalogInfo.domain_id || '',
          domain_name: catalogInfo.domain_name || '',
          grades: catalogInfo.grades || [],
          secondary_tags: catalogInfo.secondary_tags || [],
          correct: 0,
          total: 0,
          mastery: 0,
          last_seen: now,
          blooms: {},
          difficulties: { easy: 0, medium: 0, hard: 0 }
        };
      }

      const sp = skillPerformance[skillId];
      sp.total++;
      if (isCorrect) sp.correct++;
      sp.last_seen = now;
      sp.mastery = computeAggregate(sp.correct, sp.total);

      sp.blooms[bloom] = (sp.blooms[bloom] || 0) + 1;

      if (difficulty === 'سهل') sp.difficulties.easy++;
      else if (difficulty === 'صعب') sp.difficulties.hard++;
      else sp.difficulties.medium++;

      if (bloom && bloom !== 'غير محدد') {
        if (!bloomPerformance[bloom]) {
          bloomPerformance[bloom] = {
            bloom_level: bloom,
            correct: 0,
            total: 0,
            mastery: 0,
            top_skills: []
          };
        }
        bloomPerformance[bloom].total++;
        if (isCorrect) bloomPerformance[bloom].correct++;
        bloomPerformance[bloom].mastery = computeAggregate(
          bloomPerformance[bloom].correct,
          bloomPerformance[bloom].total
        );
      }

      const domainName = catalogInfo.domain_name || question.skill_path?.split(' > ')[1] || 'غير محدد';
      if (domainName && domainName !== 'غير محدد') {
        if (!domainPerformance[domainName]) {
          domainPerformance[domainName] = {
            domain_name: domainName,
            domain_id: catalogInfo.domain_id || '',
            subject: catalogInfo.subject_name || subject,
            correct: 0,
            total: 0,
            mastery: 0,
            skills: {}
          };
        }
        domainPerformance[domainName].total++;
        if (isCorrect) domainPerformance[domainName].correct++;
        domainPerformance[domainName].mastery = computeAggregate(
          domainPerformance[domainName].correct,
          domainPerformance[domainName].total
        );
        domainPerformance[domainName].skills[skillId] = sp.mastery;
      }

      const tags = catalogInfo.secondary_tags || [];
      tags.forEach(tag => {
        if (!tag) return;
        if (!secondaryTagPerformance[tag]) {
          secondaryTagPerformance[tag] = {
            tag: tag,
            correct: 0,
            total: 0,
            mastery: 0,
            top_skills: []
          };
        }
        secondaryTagPerformance[tag].total++;
        if (isCorrect) secondaryTagPerformance[tag].correct++;
        secondaryTagPerformance[tag].mastery = computeAggregate(
          secondaryTagPerformance[tag].correct,
          secondaryTagPerformance[tag].total
        );

        if (!skillTagTracker[tag]) skillTagTracker[tag] = {};
        if (!skillTagTracker[tag][skillId]) {
          skillTagTracker[tag][skillId] = { correct: 0, total: 0 };
        }
        skillTagTracker[tag][skillId].total++;
        if (isCorrect) skillTagTracker[tag][skillId].correct++;
      });
    });

    Object.keys(secondaryTagPerformance).forEach(tag => {
      const tagData = secondaryTagPerformance[tag];
      const skillsForTag = skillTagTracker[tag] || {};
      const relatedSkills = Object.entries(skillsForTag)
        .map(([skillId, data]) => {
          const skillInfo = skillPerformance[skillId] || {};
          return {
            skill_id: skillId,
            skill_name: skillInfo.skill_name || skillId,
            mastery: computeAggregate(data.correct, data.total),
            total: data.total
          };
        })
        .sort((a, b) => {
          if (a.mastery !== b.mastery) return a.mastery - b.mastery;
          return b.total - a.total;
        })
        .slice(0, 5);
      tagData.top_skills = relatedSkills;
    });

    Object.keys(bloomPerformance).forEach(bloom => {
      const bloomData = bloomPerformance[bloom];
      const relatedSkills = Object.values(skillPerformance)
        .filter(s => s.blooms && s.blooms[bloom])
        .sort((a, b) => a.mastery - b.mastery)
        .slice(0, 3)
        .map(s => ({ skill_id: s.skill_id, skill_name: s.skill_name, mastery: s.mastery }));
      bloomData.top_skills = relatedSkills;
    });

    const weakSkills = Object.values(skillPerformance)
      .filter(s => s.mastery < 70 || s.total < 2)
      .sort((a, b) => {
        if (a.total < 2 && b.total >= 2) return 1;
        if (b.total < 2 && a.total >= 2) return -1;
        if (a.mastery !== b.mastery) return a.mastery - b.mastery;
        return b.total - a.total;
      })
      .slice(0, 10);

    return { skillPerformance, weakSkills, domainPerformance, bloomPerformance, secondaryTagPerformance };
  }

  function rebuildSkillAnalyticsFromResults() {
    const allAnswers = [];
    const allQuestions = [];

    State.testResults.forEach(result => {
      if (result.answers && result.questions) {
        result.answers.forEach((ans, idx) => {
          allAnswers.push(ans);
          allQuestions.push(result.questions[idx]);
        });
      }
    });

    const { skillPerformance, weakSkills, domainPerformance, bloomPerformance, secondaryTagPerformance } = 
      buildSkillAnalytics(allAnswers, allQuestions);
    State.analytics.skillPerformance = skillPerformance;
    State.analytics.weakSkills = weakSkills;
    State.analytics.domainPerformance = domainPerformance;
    State.analytics.bloomPerformance = bloomPerformance;
    State.analytics.secondaryTagPerformance = secondaryTagPerformance;
  }

  function generateStudentReport() {
    const { skillPerformance, weakSkills, domainPerformance, bloomPerformance, secondaryTagPerformance, subjectPerformance } = State.analytics;
    const results = State.testResults || [];

    const weakSecondaryTags = Object.values(secondaryTagPerformance || {})
      .filter(t => t.mastery < 70)
      .sort((a, b) => {
        if (a.mastery !== b.mastery) return a.mastery - b.mastery;
        return b.total - a.total;
      });

    const weakBloomLevels = Object.values(bloomPerformance || {})
      .filter(b => b.mastery < 70)
      .sort((a, b) => {
        if (a.mastery !== b.mastery) return a.mastery - b.mastery;
        return b.total - a.total;
      });

    const subjectDomainSkillTree = {};
    Object.values(skillPerformance).forEach(skill => {
      const subj = skill.subject || 'غير محدد';
      const domain = skill.domain_name || 'غير محدد';
      if (!subjectDomainSkillTree[subj]) subjectDomainSkillTree[subj] = {};
      if (!subjectDomainSkillTree[subj][domain]) subjectDomainSkillTree[subj][domain] = [];
      subjectDomainSkillTree[subj][domain].push({
        skill_id: skill.skill_id,
        skill_name: skill.skill_name,
        mastery: skill.mastery,
        total: skill.total
      });
    });

    return {
      report_type: 'student_report',
      generated_at: new Date().toISOString(),
      summary: {
        total_tests: results.length,
        total_questions_answered: State.analytics.totalQuestions,
        total_correct: State.analytics.totalCorrect,
        average_score: results.length > 0 
          ? Math.round(results.reduce((a, r) => a + r.score, 0) / results.length) 
          : 0
      },
      weak_skills: weakSkills.map(s => ({
        skill_id: s.skill_id,
        skill_name: s.skill_name,
        subject: s.subject,
        domain: s.domain_name,
        mastery: s.mastery,
        attempts: s.total
      })),
      bloomPerformance: Object.values(bloomPerformance || {}).map(b => ({
        bloom_level: b.bloom_level,
        correct: b.correct,
        total: b.total,
        mastery: b.mastery,
        top_skills: b.top_skills
      })),
      weak_bloom_levels: weakBloomLevels.map(b => ({
        bloom_level: b.bloom_level,
        mastery: b.mastery,
        attempts: b.total,
        related_skills: b.top_skills
      })),
      secondaryTagPerformance: Object.values(secondaryTagPerformance || {}).map(t => ({
        tag: t.tag,
        correct: t.correct,
        total: t.total,
        mastery: t.mastery,
        top_skills: t.top_skills
      })),
      weak_secondary_tags: weakSecondaryTags.map(t => ({
        tag: t.tag,
        mastery: t.mastery,
        attempts: t.total,
        related_skills: t.top_skills
      })),
      subject_domain_skill_tree: subjectDomainSkillTree,
      domain_performance: Object.values(domainPerformance).map(d => ({
        domain_name: d.domain_name,
        subject: d.subject,
        mastery: d.mastery,
        total: d.total
      }))
    };
  }

  function generateClassReportPlaceholder() {
    return {
      report_type: 'class_report',
      generated_at: new Date().toISOString(),
      note: 'هذا قالب تقرير الفصل - يتطلب بيانات متعددة الطلاب',
      structure: {
        class_summary: { total_students: 0, average_score: 0 },
        weak_skills_class: [],
        weak_secondary_tags_class: [],
        students: []
      }
    };
  }

  function exportReportAsJSON() {
    const report = generateStudentReport();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `mubdea_tahsili_report_${timestamp}.json`;
    
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    BrainBridge.dispatch('EXPORT_READY', { filename, timestamp });
  }

  function triggerMiniTutor(weakSkillsList) {
    const payload = {
      type: 'MINI_PAYLOAD',
      weak_skills: weakSkillsList.map(s => ({
        skill_id: s.skill_id,
        skill_name: s.skill_name
      })),
      source: 'TAHSILI_REMEDY'
    };
    window.postMessage(payload, '*');
    console.log('Mini Tutor Payload:', payload);
    BrainBridge.dispatch('MINI_PAYLOAD', payload);
  }

  async function loadData() {
    try {
      LoaderState.set('loading_catalog');
      const skillsRes = await fetch('data/skills_catalog_tahsili_unified.json');
      if (skillsRes.ok) {
        State.skills = await skillsRes.json();
        BrainBridge.dispatch('CATALOG_LOADED', { count: State.skills.subjects?.length || 0 });
      } else {
        LoaderState.set('error_fallback');
        return;
      }

      LoaderState.set('loading_seed');
      const questionsRes = await fetch('data/seed_questions.json');
      if (questionsRes.ok) {
        State.questions = await questionsRes.json();
        BrainBridge.dispatch('SEED_LOADED', { count: State.questions.length });
      } else {
        LoaderState.set('error_fallback');
        return;
      }

      loadFromLocalStorage();
      buildSkillsMap();
      rebuildSkillAnalyticsFromResults();
      updateStatsSummary();
      renderSkillsCatalog();
      renderQuestionBank();
      updateAnalytics();
      updateReports();

      LoaderState.set('engine_ready');
      BrainBridge.dispatch('BRAIN_READY', { 
        questionsCount: State.questions.length,
        skillsCount: Object.keys(State.skillsMap).length
      });
    } catch (error) {
      console.error('Error loading data:', error);
      LoaderState.set('error_fallback');
      BrainBridge.dispatch('ERROR', { message: error.message });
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

    State.lockNavigation = false;
    State.testSession = {
      mode: mode,
      questions: questions,
      currentIndex: 0,
      answers: {},
      flagged: new Set(),
      finished: false,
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

    // Bind end test button (ensure it works after CBT renders)
    const cbtEndTestBtn = document.getElementById('cbt-end-test');
    if (cbtEndTestBtn) {
      cbtEndTestBtn.onclick = function(e) {
        e.preventDefault();
        e.stopPropagation();
        console.log('[DEBUG] cbt-end-test clicked via onclick');
        showEndTestModal();
      };
    } else {
      console.warn('[DEBUG] cbt-end-test button NOT FOUND in renderCBTPlayer');
    }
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
        if (State.testSession?.finished || State.lockNavigation) return;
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
    if (State.testSession.finished || State.lockNavigation) return;

    const newIndex = State.testSession.currentIndex + direction;
    if (newIndex >= 0 && newIndex < State.testSession.questions.length) {
      State.testSession.currentIndex = newIndex;
      renderCBTPlayer();
    }
  }

  function forceEndTest() {
    console.log('[DEBUG] forceEndTest called');
    if (!State.testSession) return;
    if (State.testSession.finished) return;
    State.testSession.finished = true;
    State.lockNavigation = true;
    submitTest();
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
    console.log('[DEBUG] submitTest called, timeUp:', timeUp);
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }

    if (!State.testSession) {
      console.warn('[DEBUG] submitTest: No testSession!');
      return;
    }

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
    BrainBridge.dispatch('RESULT_SUBMITTED', { 
      testId: testResult.id, 
      score: testResult.score,
      correct: testResult.correct,
      total: testResult.totalQuestions
    });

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

    renderDomainAnalytics();
    renderBloomAnalytics();
    renderSecondaryTagAnalytics();

    BrainBridge.dispatch('ANALYTICS_READY', {
      totalTests,
      avgScore,
      subjects: Object.keys(subjectPerformance)
    });
  }

  function renderDomainAnalytics() {
    const container = document.getElementById('domain-analytics');
    if (!container) return;

    const { domainPerformance } = State.analytics;
    const domains = Object.values(domainPerformance)
      .sort((a, b) => a.mastery - b.mastery);

    if (domains.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 2rem;">
          <p style="color: var(--gray-500);">أكمل اختبارات لعرض تحليل الدومين</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="table-container">
        <table style="width: 100%;">
          <thead>
            <tr>
              <th>الدومين</th>
              <th>المادة</th>
              <th>الإتقان</th>
              <th>المحاولات</th>
            </tr>
          </thead>
          <tbody>
            ${domains.map(d => {
              const masteryClass = d.mastery >= 70 ? 'badge-green' : (d.mastery >= 40 ? 'badge-orange' : 'badge-red');
              return `
                <tr>
                  <td>${d.domain_name}</td>
                  <td>${d.subject}</td>
                  <td><span class="badge ${masteryClass}">${d.mastery}%</span></td>
                  <td>${d.total}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderBloomAnalytics() {
    const container = document.getElementById('bloom-analytics');
    if (!container) return;

    const { bloomPerformance } = State.analytics;
    const blooms = Object.values(bloomPerformance || {})
      .sort((a, b) => {
        if (a.mastery !== b.mastery) return a.mastery - b.mastery;
        return b.total - a.total;
      });

    if (blooms.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 2rem;">
          <p style="color: var(--gray-500);">أكمل اختبارات لعرض تحليل مستويات بلوم</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div style="display: grid; gap: 0.75rem;">
        ${blooms.map(b => {
          const masteryClass = b.mastery >= 70 ? 'badge-green' : (b.mastery >= 40 ? 'badge-orange' : 'badge-red');
          return `
            <div style="padding: 1rem; background: var(--gray-50); border-radius: 8px; border-right: 3px solid ${b.mastery >= 70 ? 'var(--success)' : b.mastery >= 40 ? 'var(--warning)' : 'var(--danger)'};">
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
                <strong>${b.bloom_level}</strong>
                <span class="badge ${masteryClass}">${b.mastery}%</span>
              </div>
              <div style="font-size: 0.85rem; color: var(--gray-500); margin-top: 0.5rem;">
                ${b.correct}/${b.total} صحيح${b.top_skills && b.top_skills.length > 0 ? ` | أضعف المهارات: ${b.top_skills.map(s => s.skill_name).slice(0, 2).join('، ')}` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderSecondaryTagAnalytics() {
    const container = document.getElementById('secondary-tag-analytics');
    if (!container) return;

    const { secondaryTagPerformance } = State.analytics;
    const tags = Object.values(secondaryTagPerformance || {})
      .sort((a, b) => {
        if (a.mastery !== b.mastery) return a.mastery - b.mastery;
        return b.total - a.total;
      });

    if (tags.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 2rem;">
          <p style="color: var(--gray-500);">أكمل اختبارات لعرض تحليل المهارات الثانوية</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div style="display: grid; gap: 0.75rem;">
        ${tags.slice(0, 8).map(t => {
          const masteryClass = t.mastery >= 70 ? 'badge-green' : (t.mastery >= 40 ? 'badge-orange' : 'badge-red');
          return `
            <div style="padding: 1rem; background: var(--gray-50); border-radius: 8px; border-right: 3px solid ${t.mastery >= 70 ? 'var(--success)' : t.mastery >= 40 ? 'var(--warning)' : 'var(--danger)'};">
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
                <strong>${t.tag}</strong>
                <span class="badge ${masteryClass}">${t.mastery}%</span>
              </div>
              <div style="font-size: 0.85rem; color: var(--gray-500); margin-top: 0.5rem;">
                ${t.correct}/${t.total} صحيح${t.top_skills && t.top_skills.length > 0 ? ` | أضعف المهارات: ${t.top_skills.map(s => s.skill_name).slice(0, 2).join('، ')}` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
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

    rebuildSkillAnalyticsFromResults();
    const { weakSkills } = State.analytics;

    if (!weakSkills || weakSkills.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <h4>أداء ممتاز!</h4>
          <p>لا توجد مهارات تحتاج تعزيز حالياً</p>
        </div>
      `;
      return;
    }

    const getTopBlooms = (blooms) => {
      return Object.entries(blooms)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([name, count]) => `${name} (${count})`)
        .join('، ');
    };

    const getDifficultyMix = (diff) => {
      const parts = [];
      if (diff.easy > 0) parts.push(`سهل: ${diff.easy}`);
      if (diff.medium > 0) parts.push(`متوسط: ${diff.medium}`);
      if (diff.hard > 0) parts.push(`صعب: ${diff.hard}`);
      return parts.join(' | ') || 'لا بيانات';
    };

    container.innerHTML = weakSkills.map((skill, idx) => {
      const insufficientData = skill.total < 2;
      const borderColor = insufficientData ? 'var(--warning)' : 'var(--danger)';
      const badgeClass = insufficientData ? 'badge-orange' : (skill.mastery < 40 ? 'badge-red' : 'badge-orange');
      
      return `
        <div class="question-card" style="border-right: 4px solid ${borderColor};" data-testid="weak-skill-${skill.skill_id}">
          <div class="question-header" style="flex-wrap: wrap; gap: 0.5rem;">
            <h4 style="font-size: 1rem; flex: 1;">${skill.skill_name}</h4>
            <span class="badge ${badgeClass}">${skill.mastery}%</span>
            ${insufficientData ? '<span class="badge badge-gray" style="font-size: 0.75rem;">بيانات غير كافية</span>' : ''}
          </div>
          <div style="margin-top: 0.75rem; font-size: 0.9rem; color: var(--gray-600);">
            <p><strong>المادة:</strong> ${skill.subject} ${skill.domain_name ? `| <strong>المجال:</strong> ${skill.domain_name}` : ''}</p>
            <p><strong>المحاولات:</strong> ${skill.correct} صحيحة من ${skill.total}</p>
            <p><strong>مستويات بلوم:</strong> ${getTopBlooms(skill.blooms) || 'لا بيانات'}</p>
            <p><strong>الصعوبة:</strong> ${getDifficultyMix(skill.difficulties)}</p>
          </div>
          <div style="margin-top: 1rem; display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button class="btn btn-sm btn-primary" 
                    onclick="window.TahsiliApp.startPracticeForSkill('${skill.skill_id}')">
              تدريب على المهارة
            </button>
            <button class="btn btn-sm btn-secondary" 
                    onclick="window.TahsiliApp.triggerMiniTutor('${skill.skill_id}')">
              تدريب مع ميني
            </button>
          </div>
        </div>
      `;
    }).join('');

    BrainBridge.dispatch('REMEDY_PLAN_READY', { 
      weakSkillsCount: weakSkills.length,
      skillIds: weakSkills.map(s => s.skill_id)
    });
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
        console.log('[DEBUG] btn-confirm-end clicked');
        hideEndTestModal();
        forceEndTest();
      });
    } else {
      console.warn('[DEBUG] btn-confirm-end NOT FOUND');
    }

    const endTestModalOverlay = document.getElementById('end-test-modal-overlay');
    if (endTestModalOverlay) {
      endTestModalOverlay.addEventListener('click', (e) => {
        if (e.target === endTestModalOverlay) hideEndTestModal();
      });
    }
  }

  function showEndTestModal() {
    console.log('[DEBUG] showEndTestModal called');
    if (!State.testSession) {
      console.warn('[DEBUG] showEndTestModal: No testSession!');
      return;
    }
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
    console.log('[DEBUG] overlay element:', overlay);
    if (overlay) {
      overlay.classList.remove('hidden');
      console.log('[DEBUG] Modal should be visible now');
    } else {
      console.error('[DEBUG] end-test-modal-overlay NOT FOUND!');
    }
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

    const { skillPerformance, weakSkills } = State.analytics;
    const skillsList = Object.values(skillPerformance);

    if (skillsList.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M23 6l-9.5 9.5-5-5L1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          <h4>لا توجد بيانات كافية</h4>
          <p>أكمل اختبارات لتتبع تقدمك في المهارات</p>
        </div>
      `;
      return;
    }

    const sortedSkills = skillsList.sort((a, b) => a.mastery - b.mastery).slice(0, 10);

    container.innerHTML = `
      <div class="table-container">
        <table style="width: 100%;">
          <thead>
            <tr>
              <th>المهارة</th>
              <th>المادة</th>
              <th>الإتقان</th>
              <th>المحاولات</th>
              <th>آخر تدريب</th>
            </tr>
          </thead>
          <tbody>
            ${sortedSkills.map(skill => {
              const lastSeen = new Date(skill.last_seen).toLocaleDateString('ar-SA');
              const masteryClass = skill.mastery >= 70 ? 'badge-green' : (skill.mastery >= 40 ? 'badge-orange' : 'badge-red');
              return `
                <tr>
                  <td>${skill.skill_name}</td>
                  <td>${skill.subject}</td>
                  <td><span class="badge ${masteryClass}">${skill.mastery}%</span></td>
                  <td>${skill.total}</td>
                  <td>${lastSeen}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="progress-summary" style="margin-top: 1.5rem; padding: 1rem; background: var(--gray-50); border-radius: 8px;">
        <p><strong>إجمالي المهارات المُتَتَبَّعة:</strong> ${skillsList.length}</p>
        <p><strong>المهارات الضعيفة:</strong> ${weakSkills.length}</p>
        <p><strong>المهارات المتقنة (≥70%):</strong> ${skillsList.filter(s => s.mastery >= 70).length}</p>
      </div>
    `;
  }

  function updateWeeklyPlan() {
    const container = document.getElementById('weekly-plan-content');
    if (!container) return;

    const { weakSkills } = State.analytics;

    if (!weakSkills || weakSkills.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <h4>لا توجد خطة مطلوبة</h4>
          <p>أداؤك ممتاز في جميع المهارات</p>
        </div>
      `;
      return;
    }

    const top6 = weakSkills.slice(0, 6);
    const top3 = top6.slice(0, 3);
    const next3 = top6.slice(3, 6);

    const planDays = [
      { day: 'السبت', type: 'focus', skills: top3.slice(0, 2), desc: 'تركيز على أضعف 2 مهارات (سؤالين لكل مهارة)', color: 'var(--danger)' },
      { day: 'الأحد', type: 'focus', skills: top3.slice(0, 3), desc: 'تركيز على أضعف 3 مهارات (سؤالين لكل مهارة)', color: 'var(--danger)' },
      { day: 'الإثنين', type: 'practice', skills: next3.slice(0, 2), desc: 'تدريب على المهارات التالية (سؤالين لكل مهارة)', color: 'var(--warning)' },
      { day: 'الثلاثاء', type: 'practice', skills: next3, desc: 'تدريب على المهارات التالية (سؤالين لكل مهارة)', color: 'var(--warning)' },
      { day: 'الأربعاء', type: 'review', skills: top6, desc: 'مراجعة شاملة (سؤال واحد من كل مهارة)', color: 'var(--info)' },
      { day: 'الخميس', type: 'test', skills: top6, desc: 'اختبار قصير (10 أسئلة من المهارات الضعيفة)', color: 'var(--primary)' },
      { day: 'الجمعة', type: 'rest', skills: [], desc: 'راحة ومراجعة سريعة', color: 'var(--success)' }
    ];
    
    container.innerHTML = `
      <div class="weekly-schedule">
        ${planDays.map(plan => `
          <div class="schedule-day" style="padding: 1rem; border-bottom: 1px solid var(--gray-200); border-right: 4px solid ${plan.color};">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
              <strong style="font-size: 1.1rem;">${plan.day}</strong>
              <span class="badge" style="background: ${plan.color}; color: white; padding: 0.25rem 0.75rem; border-radius: 4px;">
                ${plan.type === 'focus' ? 'تأسيس' : plan.type === 'practice' ? 'تدريب' : plan.type === 'review' ? 'مراجعة' : plan.type === 'test' ? 'اختبار' : 'راحة'}
              </span>
            </div>
            <p style="margin-top: 0.5rem; font-size: 0.9rem; color: var(--gray-600);">${plan.desc}</p>
            ${plan.skills.length > 0 ? `
              <div style="margin-top: 0.5rem; display: flex; flex-wrap: wrap; gap: 0.25rem;">
                ${plan.skills.map(s => `<span class="badge badge-gray" style="font-size: 0.75rem;">${s.skill_name}</span>`).join('')}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  function updateSuggestedActivities() {
    const container = document.getElementById('suggested-activities-content');
    if (!container) return;

    const { weakSkills } = State.analytics;

    if (!weakSkills || weakSkills.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <h4>أداء ممتاز!</h4>
          <p>استمر في التدريب للحفاظ على مستواك</p>
        </div>
      `;
      return;
    }

    const getActivities = (skill) => [
      { type: 'فيديو شرح', icon: 'V', desc: `شاهد فيديو شرح مهارة "${skill.skill_name}"`, color: 'var(--info)' },
      { type: 'ورقة عمل', icon: 'W', desc: 'حل ورقة عمل تطبيقية (5 أسئلة)', color: 'var(--success)' },
      { type: 'تدريب سريع', icon: 'Q', desc: 'اختبار قصير 3 أسئلة', color: 'var(--warning)' }
    ];

    container.innerHTML = weakSkills.slice(0, 5).map(skill => `
      <div class="card" style="margin-bottom: 1rem;">
        <div class="card-header" style="background: linear-gradient(135deg, var(--primary) 0%, var(--info) 100%); color: white;">
          <h4 style="font-size: 1rem;">${skill.skill_name}</h4>
          <div style="font-size: 0.85rem;">
            <span>${skill.subject}</span> | <span>الإتقان: ${skill.mastery}%</span>
          </div>
        </div>
        <div class="card-body">
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.75rem;">
            ${getActivities(skill).map(act => `
              <div style="padding: 0.75rem; background: var(--gray-50); border-radius: 8px; cursor: pointer; text-align: center; border: 2px solid transparent; transition: all 0.2s;" 
                   onmouseover="this.style.borderColor='${act.color}'" 
                   onmouseout="this.style.borderColor='transparent'">
                <div style="width: 36px; height: 36px; background: ${act.color}; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 0.5rem; font-weight: bold;">${act.icon}</div>
                <strong style="font-size: 0.85rem; display: block;">${act.type}</strong>
                <p style="font-size: 0.7rem; color: var(--gray-500); margin-top: 0.25rem;">${act.desc}</p>
              </div>
            `).join('')}
          </div>
          <div style="margin-top: 1rem; text-align: center;">
            <button class="btn btn-sm btn-secondary" onclick="window.TahsiliApp.triggerMiniTutor('${skill.skill_id}')" style="font-size: 0.85rem;">
              <span style="margin-left: 0.25rem;">&#9654;</span> تدريب مع ميني تيوتور
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  function updateAdaptiveDecisions() {
    const container = document.getElementById('adaptive-decisions-content');
    if (!container) return;

    const { skillPerformance, weakSkills } = State.analytics;
    const skillsList = Object.values(skillPerformance);

    if (skillsList.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <h4>لا توجد بيانات</h4>
          <p>أكمل اختبارات لتلقي توصيات مخصصة</p>
        </div>
      `;
      return;
    }

    const getDecision = (skill) => {
      if (skill.mastery < 40) {
        return { level: 'تأسيس', color: 'var(--danger)', recommendation: 'مراجعة الأساسيات + ميني تيوتور', questionsPerWeek: 'غير محدد (حتى الفهم)' };
      } else if (skill.mastery < 70) {
        return { level: 'تدريب مركز', color: 'var(--warning)', recommendation: 'تكثيف التدريب على هذه المهارة', questionsPerWeek: '6 أسئلة/أسبوع' };
      } else {
        return { level: 'صيانة', color: 'var(--success)', recommendation: 'الحفاظ على المستوى', questionsPerWeek: '2 أسئلة/أسبوع' };
      }
    };

    const foundationSkills = weakSkills.filter(s => s.mastery < 40);
    const practiceSkills = weakSkills.filter(s => s.mastery >= 40 && s.mastery < 70);
    const masteredSkills = skillsList.filter(s => s.mastery >= 70);

    container.innerHTML = `
      <div style="display: grid; gap: 1rem;">
        <!-- Summary Cards -->
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem;">
          <div class="card" style="text-align: center; border-top: 4px solid var(--danger);">
            <div class="card-body">
              <div style="font-size: 2rem; font-weight: bold; color: var(--danger);">${foundationSkills.length}</div>
              <div style="font-size: 0.9rem; color: var(--gray-600);">تحتاج تأسيس</div>
              <div style="font-size: 0.75rem; color: var(--gray-400);">أقل من 40%</div>
            </div>
          </div>
          <div class="card" style="text-align: center; border-top: 4px solid var(--warning);">
            <div class="card-body">
              <div style="font-size: 2rem; font-weight: bold; color: var(--warning);">${practiceSkills.length}</div>
              <div style="font-size: 0.9rem; color: var(--gray-600);">تدريب مركز</div>
              <div style="font-size: 0.75rem; color: var(--gray-400);">40% - 69%</div>
            </div>
          </div>
          <div class="card" style="text-align: center; border-top: 4px solid var(--success);">
            <div class="card-body">
              <div style="font-size: 2rem; font-weight: bold; color: var(--success);">${masteredSkills.length}</div>
              <div style="font-size: 0.9rem; color: var(--gray-600);">متقنة</div>
              <div style="font-size: 0.75rem; color: var(--gray-400);">70% فأكثر</div>
            </div>
          </div>
        </div>

        <!-- Detailed Decisions -->
        <div class="card">
          <div class="card-header">
            <h4>القرارات التفصيلية للمهارات الضعيفة</h4>
          </div>
          <div class="card-body">
            ${weakSkills.length === 0 ? '<p style="color: var(--gray-500);">لا توجد مهارات ضعيفة - أداء ممتاز!</p>' : 
              weakSkills.slice(0, 6).map(skill => {
                const decision = getDecision(skill);
                return `
                  <div style="padding: 1rem; margin-bottom: 0.75rem; background: var(--gray-50); border-radius: 8px; border-right: 4px solid ${decision.color};">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
                      <strong>${skill.skill_name}</strong>
                      <span class="badge" style="background: ${decision.color}; color: white;">${decision.level}</span>
                    </div>
                    <div style="margin-top: 0.5rem; font-size: 0.85rem; color: var(--gray-600);">
                      <p><strong>الإتقان:</strong> ${skill.mastery}% | <strong>المحاولات:</strong> ${skill.total}</p>
                      <p><strong>التوصية:</strong> ${decision.recommendation}</p>
                      <p><strong>الجرعة:</strong> ${decision.questionsPerWeek}</p>
                    </div>
                    ${skill.mastery < 40 ? `
                      <button class="btn btn-sm btn-primary" style="margin-top: 0.5rem;" onclick="window.TahsiliApp.triggerMiniTutor('${skill.skill_id}')">
                        بدء ميني تيوتور
                      </button>
                    ` : ''}
                  </div>
                `;
              }).join('')
            }
          </div>
        </div>
      </div>
    `;
  }

  function startPracticeForSkill(skillId) {
    const skillQuestions = State.questions.filter(q => q.skill_id === skillId);
    if (skillQuestions.length === 0) {
      alert('لا توجد أسئلة متاحة لهذه المهارة');
      return;
    }
    
    const count = Math.min(skillQuestions.length, 5);
    const selected = shuffleArray(skillQuestions).slice(0, count);
    
    startTestWithQuestions(selected, 'practice', false, null);
  }

  function startTestWithQuestions(questions, mode, timed, timeLimit) {
    State.lockNavigation = false;
    State.testSession = {
      mode: mode,
      questions: questions,
      currentIndex: 0,
      answers: new Array(questions.length).fill(null),
      flagged: new Array(questions.length).fill(false),
      finished: false,
      startTime: Date.now(),
      timed: timed,
      timeLimit: timeLimit,
      timeRemaining: timeLimit ? timeLimit * 60 : null
    };

    switchTab('cbt');
    renderCBTQuestion();
    if (timed && timeLimit) {
      startTimer();
    }
  }

  let parsedOwnerQuestions = [];

  function isOwnerMode() {
    return localStorage.getItem('MUBDEA_OWNER_MODE') === '1';
  }

  function checkOwnerMode() {
    const btn = document.getElementById('owner-import-btn');
    if (btn) {
      btn.style.display = isOwnerMode() ? 'inline-flex' : 'none';
    }
  }

  function openOwnerImportModal() {
    if (!isOwnerMode()) return;
    const modal = document.getElementById('owner-import-modal');
    if (modal) {
      modal.style.display = 'flex';
      document.getElementById('owner-import-text').value = '';
      document.getElementById('owner-import-errors').innerHTML = '';
      document.getElementById('owner-import-preview').innerHTML = '';
      document.getElementById('btn-add-to-bank').disabled = true;
      parsedOwnerQuestions = [];
    }
  }

  function closeOwnerImportModal() {
    const modal = document.getElementById('owner-import-modal');
    if (modal) {
      modal.style.display = 'none';
    }
  }

  function parseOwnerTextQuestions(text) {
    const items = [];
    const errors = [];
    const blocks = text.split(/\n\s*\n/).filter(b => b.trim());
    const answerMap = { 'A': 0, 'B': 1, 'C': 2, 'D': 3 };
    const subjectMap = {
      'MATH': 'رياضيات',
      'BIO': 'أحياء',
      'CHEM': 'كيمياء',
      'PHYS': 'فيزياء',
      'PHY': 'فيزياء'
    };

    blocks.forEach((block, idx) => {
      const lines = block.split('\n').map(l => l.trim()).filter(l => l);
      const data = {};

      lines.forEach(line => {
        if (line.startsWith('Q:')) data.question = line.slice(2).trim();
        else if (line.startsWith('A)')) data.optA = line.slice(2).trim();
        else if (line.startsWith('B)')) data.optB = line.slice(2).trim();
        else if (line.startsWith('C)')) data.optC = line.slice(2).trim();
        else if (line.startsWith('D)')) data.optD = line.slice(2).trim();
        else if (line.startsWith('ANS:')) data.ans = line.slice(4).trim().toUpperCase();
        else if (line.startsWith('SKILL_ID:')) data.skillId = line.slice(9).trim();
        else if (line.startsWith('SUBJECT:')) data.subject = line.slice(8).trim();
        else if (line.startsWith('BLOOM:')) data.bloom = line.slice(6).trim();
        else if (line.startsWith('DIFF:')) data.diff = line.slice(5).trim();
        else if (line.startsWith('EXPLAIN:')) data.explain = line.slice(8).trim();
      });

      const blockErrors = [];
      if (!data.question) blockErrors.push('Q مفقود');
      if (!data.optA) blockErrors.push('A مفقود');
      if (!data.optB) blockErrors.push('B مفقود');
      if (!data.optC) blockErrors.push('C مفقود');
      if (!data.optD) blockErrors.push('D مفقود');
      if (!data.ans || !['A', 'B', 'C', 'D'].includes(data.ans)) blockErrors.push('ANS غير صالح');
      if (!data.skillId) blockErrors.push('SKILL_ID مفقود');

      if (blockErrors.length > 0) {
        errors.push(`سؤال ${idx + 1}: ${blockErrors.join('، ')}`);
        return;
      }

      const skillInfo = State.skillsMap[data.skillId] || {};
      const subjectPrefix = data.skillId.split('-')[0];
      let subject = data.subject ? subjectMap[data.subject.toUpperCase()] || data.subject : 
                    skillInfo.subject_name || subjectMap[subjectPrefix] || 'غير محدد';

      const bloom = data.bloom || (skillInfo.bloom_default && skillInfo.bloom_default[0]) || 'فهم';
      const difficulty = data.diff || 'متوسط';
      const timestamp = Date.now();
      const customId = `CQ-${timestamp}-${idx + 1}`;

      items.push({
        id: customId,
        subject: subject,
        track: 'علمي',
        grade: skillInfo.grades && skillInfo.grades[0] ? skillInfo.grades[0] : 'ثالث ثانوي',
        year_weight_tag: '50%',
        question_text: data.question,
        question_type: 'اختيار من متعدد',
        options: [data.optA, data.optB, data.optC, data.optD],
        correct_answer: [data.optA, data.optB, data.optC, data.optD][answerMap[data.ans]],
        difficulty: difficulty,
        bloom_level: bloom,
        skill: skillInfo.skill_name || data.skillId,
        skill_id: data.skillId,
        skill_path: skillInfo.subject_name && skillInfo.domain_name 
          ? `${skillInfo.subject_name} > ${skillInfo.domain_name} > ${skillInfo.skill_name || data.skillId}`
          : `${subject} > ${data.skillId}`,
        tags: ['تحصيلي', 'مخصص'],
        explanation: data.explain || '',
        why_correct: '',
        why_wrong: {},
        secondary_skill_tags: skillInfo.secondary_tags || skillInfo.bloom_default || [],
        domain_name: skillInfo.domain_name || '',
        svg_drawing: null,
        image_url: null,
        is_seed: false,
        is_custom: true
      });
    });

    return { items, errors };
  }

  function parseOwnerImport() {
    const text = document.getElementById('owner-import-text').value;
    const errorsDiv = document.getElementById('owner-import-errors');
    const previewDiv = document.getElementById('owner-import-preview');
    const addBtn = document.getElementById('btn-add-to-bank');

    if (!text.trim()) {
      errorsDiv.innerHTML = 'أدخل نص الأسئلة أولاً';
      previewDiv.innerHTML = '';
      addBtn.disabled = true;
      parsedOwnerQuestions = [];
      return;
    }

    const { items, errors } = parseOwnerTextQuestions(text);
    parsedOwnerQuestions = items;

    if (errors.length > 0) {
      errorsDiv.innerHTML = errors.map(e => `<div>${e}</div>`).join('');
    } else {
      errorsDiv.innerHTML = '';
    }

    if (items.length > 0) {
      addBtn.disabled = false;
      previewDiv.innerHTML = `
        <div style="background: var(--gray-100); padding: 1rem; border-radius: 8px;">
          <h4 style="margin-bottom: 0.75rem; color: var(--success);">تم تحويل ${items.length} سؤال بنجاح</h4>
          ${items.slice(0, 3).map((q, i) => `
            <div style="padding: 0.75rem; background: white; border-radius: 6px; margin-bottom: 0.5rem; border-right: 3px solid var(--primary);">
              <strong>${i + 1}. ${q.question_text.slice(0, 80)}${q.question_text.length > 80 ? '...' : ''}</strong>
              <div style="font-size: 0.85rem; color: var(--gray-500); margin-top: 0.5rem;">
                <span class="badge badge-blue">${q.subject}</span>
                <span class="badge badge-purple">${q.bloom_level}</span>
                <span class="badge badge-gray">${q.skill_id}</span>
              </div>
            </div>
          `).join('')}
          ${items.length > 3 ? `<p style="color: var(--gray-500); font-size: 0.85rem;">... و ${items.length - 3} أسئلة أخرى</p>` : ''}
        </div>
      `;
    } else {
      addBtn.disabled = true;
      previewDiv.innerHTML = '';
    }
  }

  function addParsedToBank() {
    if (parsedOwnerQuestions.length === 0) return;

    let customQuestions = [];
    try {
      const stored = localStorage.getItem('MUBDEA_TAHSILI_CUSTOM_QUESTIONS');
      if (stored) customQuestions = JSON.parse(stored);
    } catch (e) {}

    customQuestions = customQuestions.concat(parsedOwnerQuestions);
    localStorage.setItem('MUBDEA_TAHSILI_CUSTOM_QUESTIONS', JSON.stringify(customQuestions));

    State.questions = State.questions.concat(parsedOwnerQuestions);
    renderQuestionBank();

    alert(`تمت إضافة ${parsedOwnerQuestions.length} سؤال إلى البنك`);
    closeOwnerImportModal();
    parsedOwnerQuestions = [];
  }

  function loadCustomQuestions() {
    try {
      const stored = localStorage.getItem('MUBDEA_TAHSILI_CUSTOM_QUESTIONS');
      if (stored) {
        const custom = JSON.parse(stored);
        if (Array.isArray(custom) && custom.length > 0) {
          State.questions = State.questions.concat(custom);
        }
      }
    } catch (e) {}
  }

  function exportCustomQuestions() {
    let customQuestions = [];
    try {
      const stored = localStorage.getItem('MUBDEA_TAHSILI_CUSTOM_QUESTIONS');
      if (stored) customQuestions = JSON.parse(stored);
    } catch (e) {}

    if (customQuestions.length === 0) {
      alert('لا توجد أسئلة مخصصة للتصدير');
      return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `mubdea_tahsili_seed_questions_custom_${timestamp}.json`;

    const blob = new Blob([JSON.stringify(customQuestions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.TahsiliApp = {
    showReview: (index) => {
      if (State.testResults[index]) {
        showReview(State.testResults[index]);
      }
    },
    startPracticeForSubject: startPracticeForSubject,
    startPracticeForSkill: startPracticeForSkill,
    triggerMiniTutor: (skillId) => {
      const skill = State.analytics.skillPerformance[skillId];
      if (skill) {
        triggerMiniTutor([skill]);
      } else {
        const weakSkill = State.analytics.weakSkills.find(s => s.skill_id === skillId);
        if (weakSkill) {
          triggerMiniTutor([weakSkill]);
        }
      }
    },
    exportReportAsJSON: exportReportAsJSON,
    generateStudentReport: generateStudentReport,
    generateClassReportPlaceholder: generateClassReportPlaceholder,
    openOwnerImportModal: openOwnerImportModal,
    closeOwnerImportModal: closeOwnerImportModal,
    parseOwnerImport: parseOwnerImport,
    addParsedToBank: addParsedToBank,
    exportCustomQuestions: exportCustomQuestions
  };

  document.addEventListener('DOMContentLoaded', () => {
    loadData();
    initEventListeners();
    setTimeout(() => {
      loadCustomQuestions();
      checkOwnerMode();
      renderQuestionBank();
    }, 500);
  });
})();
