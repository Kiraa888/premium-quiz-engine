// --- 1. DATA BANK ---
const quizBank = [
  {
    id: 1,
    type: "multiple-choice",
    category: "Mathematics",
    question: "What is the derivative of x^2 with respect to x?",
    options: ["x", "2x", "x^2", "2"],
    correctAnswer: "2x",
    hint: "Use the power rule: multiply by the exponent and decrease the exponent by 1.",
    points: 10
  },
  {
    id: 2,
    type: "true-false",
    category: "Web Development",
    question: "In CSS, Flexbox is primarily designed for two-dimensional layouts.",
    options: ["True", "False"],
    correctAnswer: "False",
    hint: "Grid is 2D, Flexbox is primarily 1D.",
    points: 5
  },
  {
    id: 3,
    type: "fill-in-the-blank",
    category: "HTML",
    question: "The HTML tag used to create a hyperlink is the '___' tag.",
    correctAnswer: "a", 
    hint: "It stands for 'anchor'.",
    points: 15
  }
];

// --- 2. CORE ENGINE (State Management) ---
class QuizController {
  constructor(questions) {
    this.questions = []; 
    this.currentIndex = 0;
    this.score = 0;
    this.userAnswers = [];
    this.timerInterval = null;
    this.timeLeft = 30; 
    this.hintUsedThisQuestion = false;
    this.hasAnsweredCurrent = false;
    
    // Load state or initialize fresh
    if (!this.loadState()) {
        this.questions = this.shuffleArray([...questions]);
        this.saveState();
    }
  }

  saveState() {
    const state = {
      questions: this.questions,
      currentIndex: this.currentIndex,
      score: this.score,
      userAnswers: this.userAnswers
    };
    localStorage.setItem("quizState", JSON.stringify(state));
  }

  loadState() {
    const saved = localStorage.getItem("quizState");
    if (saved) {
      const state = JSON.parse(saved);
      if (state.currentIndex < state.questions.length) {
        this.questions = state.questions;
        this.currentIndex = state.currentIndex;
        this.score = state.score;
        this.userAnswers = state.userAnswers;
        return true;
      } else {
        localStorage.removeItem("quizState");
      }
    }
    return false;
  }

  shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  getCurrentQuestion() {
    if (this.currentIndex >= this.questions.length) return null;
    return this.questions[this.currentIndex]; 
  }

  useHint() {
    this.hintUsedThisQuestion = true;
  }

  submitAnswer(selectedAnswer) {
    // GUARD: Flawless lock against double submissions/race conditions
    if (this.hasAnsweredCurrent) return false;
    this.hasAnsweredCurrent = true;
    
    clearInterval(this.timerInterval);
    const currentQ = this.questions[this.currentIndex];
    
    let isCorrect = false;
    if (currentQ.type === 'fill-in-the-blank') {
        isCorrect = selectedAnswer.toString().trim().toLowerCase() === currentQ.correctAnswer.toLowerCase();
    } else {
        isCorrect = selectedAnswer === currentQ.correctAnswer;
    }

    // Analytics Depth 
    this.userAnswers[this.currentIndex] = {
      questionId: currentQ.id,
      questionText: currentQ.question,
      selected: selectedAnswer,
      correctAnswer: currentQ.correctAnswer,
      isCorrect: isCorrect,
      timeTaken: 30 - this.timeLeft,
      usedHint: this.hintUsedThisQuestion
    };

    if (isCorrect) {
      const earnedPoints = this.hintUsedThisQuestion ? Math.max(0, currentQ.points - 2) : currentQ.points;
      this.score += earnedPoints;
    }

    this.saveState();
    return isCorrect;
  }

  nextQuestion() {
    this.currentIndex++;
    this.resetQuestionState();
  }

  prevQuestion() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.resetQuestionState();
    }
  }

  resetQuestionState() {
    this.hintUsedThisQuestion = false;
    this.hasAnsweredCurrent = !!this.userAnswers[this.currentIndex]; 
    
    // THE FIX: Only reset the timer if we are on a fresh question
    if (!this.hasAnsweredCurrent) {
        this.resetTimer();
    }
    this.saveState();
  }

  startTimer(onTick, onTimeUp) {
    if (this.hasAnsweredCurrent) return; 
    
    this.timerInterval = setInterval(() => {
      this.timeLeft--;
      onTick(this.timeLeft);
      
      if (this.timeLeft <= 0) {
        clearInterval(this.timerInterval);
        onTimeUp();
      }
    }, 1000);
  }

  resetTimer() {
    clearInterval(this.timerInterval);
    this.timeLeft = 30;
  }

  saveScoreToLeaderboard() {
    let scores = JSON.parse(localStorage.getItem("quizScores")) || [];
    scores.push({
        date: new Date().toLocaleDateString(),
        score: this.score
    });
    scores.sort((a, b) => b.score - a.score);
    scores = scores.slice(0, 5);
    localStorage.setItem("quizScores", JSON.stringify(scores));
    return scores;
  }
}

// --- 3. UI DOM CONTROLLER ---
const elements = {
  screenQuiz: document.getElementById('quiz-screen'),
  screenResults: document.getElementById('results-screen'),
  screenReview: document.getElementById('review-screen'),
  scoreDisplay: document.getElementById('score-display'),
  timerDisplay: document.getElementById('timer-display'),
  counterDisplay: document.getElementById('question-counter'),
  progressBar: document.getElementById('progress-bar'),
  categoryBadge: document.getElementById('category-badge'),
  questionText: document.getElementById('question-text'),
  inputContainer: document.getElementById('dynamic-input-container'),
  submitBtn: document.getElementById('submit-btn'),
  nextBtn: document.getElementById('next-btn'),
  prevBtn: document.getElementById('prev-btn'),
  hintBtn: document.getElementById('hint-btn'),
  hintText: document.getElementById('hint-text'),
  finalScore: document.getElementById('final-score'),
  restartBtn: document.getElementById('restart-btn'),
  leaderboardList: document.getElementById('leaderboard-list'),
  reviewBtn: document.getElementById('review-btn'),
  reviewList: document.getElementById('review-list'),
  backToResultsBtn: document.getElementById('back-to-results-btn')
};

let quiz = new QuizController(quizBank);
let currentSelectedValue = null;

function loadQuestion() {
  const currentQ = quiz.getCurrentQuestion();
  if (!currentQ) {
    showResults();
    return;
  }

  const pastAnswer = quiz.userAnswers[quiz.currentIndex];
  currentSelectedValue = pastAnswer ? pastAnswer.selected : null;

  // UI Reset
  elements.submitBtn.disabled = true;
  elements.submitBtn.classList.remove('hidden');
  elements.nextBtn.classList.add('hidden');
  elements.hintText.classList.add('hidden');
  elements.timerDisplay.classList.remove('warning');
  
  // Navigation State
  elements.prevBtn.classList.toggle('hidden', quiz.currentIndex === 0);
  elements.counterDisplay.textContent = `Question ${quiz.currentIndex + 1} / ${quiz.questions.length}`;
  elements.scoreDisplay.textContent = `Score: ${quiz.score}`;
  elements.progressBar.style.width = `${(quiz.currentIndex / quiz.questions.length) * 100}%`;
  
  // Populate Text
  elements.categoryBadge.textContent = currentQ.category;
  elements.questionText.textContent = currentQ.question;
  elements.hintText.textContent = currentQ.hint;
  
  // DYNAMIC RENDER
  elements.inputContainer.innerHTML = '';
  
  if (currentQ.type === 'multiple-choice' || currentQ.type === 'true-false') {
      currentQ.options.forEach(option => {
        const btn = document.createElement('button');
        btn.classList.add('option-btn');
        btn.textContent = option;
        
        // Restore past state if answered
        if (pastAnswer) {
            btn.disabled = true;
            if (option === pastAnswer.correctAnswer) btn.classList.add('correct');
            else if (option === pastAnswer.selected && !pastAnswer.isCorrect) btn.classList.add('wrong');
        } else {
            btn.onclick = () => {
                if (elements.submitBtn.classList.contains('hidden')) return;
                document.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                currentSelectedValue = option;
                elements.submitBtn.disabled = false;
            };
        }
        elements.inputContainer.appendChild(btn);
      });
  } else if (currentQ.type === 'fill-in-the-blank') {
      const input = document.createElement('input');
      input.type = 'text';
      input.classList.add('text-input');
      
      if (pastAnswer) {
          input.value = pastAnswer.selected;
          input.disabled = true;
          input.classList.add(pastAnswer.isCorrect ? 'correct-input' : 'wrong-input');
          if (!pastAnswer.isCorrect) {
              const corrMsg = document.createElement('p');
              corrMsg.classList.add('correct-text');
              corrMsg.textContent = `Correct answer: ${pastAnswer.correctAnswer}`;
              elements.inputContainer.appendChild(corrMsg);
          }
      } else {
          input.placeholder = "Type your answer here...";
          input.oninput = (e) => {
              currentSelectedValue = e.target.value;
              elements.submitBtn.disabled = currentSelectedValue.trim() === '';
          };
      }
      elements.inputContainer.appendChild(input);
  }

  // Timer rendering
  if (pastAnswer) {
      elements.submitBtn.classList.add('hidden');
      elements.nextBtn.classList.remove('hidden');
      elements.timerDisplay.textContent = `${30 - pastAnswer.timeTaken}s`;
  } else {
      elements.timerDisplay.textContent = `${quiz.timeLeft}s`;
      quiz.startTimer(
        (time) => {
            elements.timerDisplay.textContent = `${time}s`;
            if (time <= 5) elements.timerDisplay.classList.add('warning');
        },
        () => handleTimeout()
      );
  }
}

// Event Listeners
elements.hintBtn.addEventListener('click', () => {
  elements.hintText.classList.remove('hidden');
  quiz.useHint(); 
});

elements.submitBtn.addEventListener('click', () => {
  if (currentSelectedValue === null) return;
  quiz.submitAnswer(currentSelectedValue);
  loadQuestion(); // Reloads UI to show locked/correct state
});

function handleTimeout() {
  if (quiz.hasAnsweredCurrent) return;
  quiz.submitAnswer(""); 
  loadQuestion(); 
}

function showResults() {
  elements.screenQuiz.classList.remove('active');
  elements.screenQuiz.classList.add('hidden');
  elements.screenResults.classList.remove('hidden');
  elements.screenResults.classList.add('active');

  const topScores = quiz.saveScoreToLeaderboard();
  elements.finalScore.textContent = quiz.score;
  
  elements.leaderboardList.innerHTML = '';
  if (topScores.length === 0) {
      elements.leaderboardList.innerHTML = "<li>No scores yet</li>";
  } else {
      topScores.forEach((entry, index) => {
          const li = document.createElement('li');
          li.innerHTML = `<span>#${index + 1} - ${entry.date}</span> <strong>${entry.score} pts</strong>`;
          elements.leaderboardList.appendChild(li);
      });
  }
  
  localStorage.removeItem("quizState"); 
}

// Navigation & Meta Listeners
elements.nextBtn.addEventListener('click', () => {
  quiz.nextQuestion();
  loadQuestion();
});

elements.prevBtn.addEventListener('click', () => {
  quiz.prevQuestion();
  loadQuestion();
});

elements.restartBtn.addEventListener('click', () => {
    quiz = new QuizController(quizBank); 
    elements.screenResults.classList.remove('active');
    elements.screenResults.classList.add('hidden');
    elements.screenQuiz.classList.remove('hidden');
    elements.screenQuiz.classList.add('active');
    loadQuestion();
});

elements.reviewBtn.addEventListener('click', () => {
    elements.screenResults.classList.remove('active');
    elements.screenResults.classList.add('hidden');
    elements.screenReview.classList.remove('hidden');
    elements.screenReview.classList.add('active');
    
    elements.reviewList.innerHTML = quiz.userAnswers.map((ans, i) => `
        <div class="review-item">
            <h4>Q${i + 1}: ${ans.questionText}</h4>
            <p>Your Answer: <span class="${ans.isCorrect ? 'correct-text' : 'wrong-text'}">${ans.selected || 'No Answer'}</span></p>
            ${!ans.isCorrect ? `<p>Correct Answer: <span class="correct-text">${ans.correctAnswer}</span></p>` : ''}
            <div class="review-meta">
                <span>⏱ ${ans.timeTaken}s taken</span>
                <span>💡 Hint used: ${ans.usedHint ? 'Yes' : 'No'}</span>
            </div>
        </div>
    `).join('');
});

elements.backToResultsBtn.addEventListener('click', () => {
    elements.screenReview.classList.remove('active');
    elements.screenReview.classList.add('hidden');
    elements.screenResults.classList.remove('hidden');
    elements.screenResults.classList.add('active');
});

// Start App
loadQuestion(); 
