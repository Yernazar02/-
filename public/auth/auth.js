const $ = (id) => document.getElementById(id);
let token = localStorage.getItem('token') || '';
let currentUser = JSON.parse(localStorage.getItem('user') || 'null');

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => element.classList.remove('show'), 2600);
}

async function api(method, url, body) {
  const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let data = null;
  try { data = await response.json(); } catch (_) {}
  $('output').textContent = method + ' ' + url + '\n--> ' + response.status + '\n\n' + JSON.stringify(data, null, 2);
  if (!response.ok) toast(data?.message || 'Ошибка запроса');
  return { status: response.status, data };
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}

function updateStatus() {
  if (token && currentUser) {
    $('status').textContent = currentUser.name + ' • ' + currentUser.role;
    $('usersNav').classList.toggle('hidden', currentUser.role !== 'admin');
    $('btnAdd').classList.toggle('hidden', currentUser.role !== 'admin');
  } else {
    $('status').textContent = 'Вы не вошли в систему';
    $('usersNav').classList.add('hidden');
    $('btnAdd').classList.add('hidden');
  }
}

const photoSlides = [
  { src: '/images/students-study.jpg', alt: 'Студенты вместе занимаются за ноутбуками', caption: 'Учимся и создаём проекты' },
  { src: '/images/team-collaboration.jpg', alt: 'Ноутбуки и учебные материалы на общем столе', caption: 'Идеи рождаются в команде' },
  { src: '/images/project-work.jpg', alt: 'Студенты работают над программным проектом', caption: 'Каждый проект — новый опыт' }
];
let currentPhoto = 0;
let photoTimer;

function showPhoto(index) {
  currentPhoto = (index + photoSlides.length) % photoSlides.length;
  const slide = photoSlides[currentPhoto];
  const image = $('photoImage');
  const carousel = $('photoCarousel');

  carousel.classList.add('is-changing');
  image.src = slide.src;
  image.alt = slide.alt;
  $('photoCaption').textContent = slide.caption;
  $('photoCount').textContent = String(currentPhoto + 1).padStart(2, '0') + ' / ' + String(photoSlides.length).padStart(2, '0');
  document.querySelectorAll('.photo-dot').forEach((dot, dotIndex) => {
    const active = dotIndex === currentPhoto;
    dot.classList.toggle('active', active);
    dot.setAttribute('aria-pressed', String(active));
  });
  window.setTimeout(() => carousel.classList.remove('is-changing'), 180);
}

function resetPhotoTimer() {
  clearInterval(photoTimer);
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    photoTimer = setInterval(() => showPhoto(currentPhoto + 1), 6000);
  }
}

$('photoPrev').addEventListener('click', () => {
  showPhoto(currentPhoto - 1);
  resetPhotoTimer();
});
$('photoNext').addEventListener('click', () => {
  showPhoto(currentPhoto + 1);
  resetPhotoTimer();
});
document.querySelectorAll('.photo-dot').forEach((dot) => {
  dot.addEventListener('click', () => {
    showPhoto(Number(dot.dataset.photoIndex));
    resetPhotoTimer();
  });
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInterval(photoTimer);
  } else {
    resetPhotoTimer();
  }
});
resetPhotoTimer();

async function loadStudents() {
  const result = await api('GET', '/api/students');
  if (result.status !== 200) return;
  const students = result.data;
  $('studentCount').textContent = students.length;
  $('viewTitle').textContent = 'Студенты';
  $('dataView').innerHTML = '<table><thead><tr><th>ID</th><th>Имя</th><th>Фамилия</th><th>Возраст</th><th>Email</th><th>Курс</th><th>Специальность</th></tr></thead><tbody>' +
    students.map((student) => '<tr><td>' + escapeHtml(student.id) + '</td><td>' + escapeHtml(student.name) + '</td><td>' + escapeHtml(student.surname || '—') + '</td><td>' + escapeHtml(student.age || '—') + '</td><td>' + escapeHtml(student.email) + '</td><td>' + escapeHtml(student.course || '—') + '</td><td>' + escapeHtml(student.specialty || '—') + '</td></tr>').join('') +
    '</tbody></table>';
}

async function loadProfile() {
  if (!token) {
    toast('Сначала войдите в систему');
    return;
  }
  const result = await api('GET', '/api/profile');
  if (result.status === 200) {
    $('viewTitle').textContent = 'Профиль';
    $('dataView').innerHTML = '<table><tbody><tr><th>ID</th><td>' + escapeHtml(result.data.id) + '</td></tr><tr><th>Имя</th><td>' + escapeHtml(result.data.name) + '</td></tr><tr><th>Email</th><td>' + escapeHtml(result.data.email) + '</td></tr><tr><th>Роль</th><td><span class="badge ' + (result.data.role === 'admin' ? 'admin' : '') + '">' + escapeHtml(result.data.role) + '</span></td></tr></tbody></table>';
  }
}

async function loadUsers() {
  const result = await api('GET', '/api/users');
  if (result.status !== 200) return;
  $('viewTitle').textContent = 'Пользователи';
  $('dataView').innerHTML = '<table><thead><tr><th>ID</th><th>Имя</th><th>Email</th><th>Роль</th></tr></thead><tbody>' +
    result.data.map((user) => '<tr><td>' + escapeHtml(user.id) + '</td><td>' + escapeHtml(user.name) + '</td><td>' + escapeHtml(user.email) + '</td><td><span class="badge ' + (user.role === 'admin' ? 'admin' : '') + '">' + escapeHtml(user.role) + '</span></td></tr>').join('') +
    '</tbody></table>';
}

function addAssistantMessage(type, text) {
  const message = document.createElement('article');
  message.className = 'chat-message' + (type === 'user' ? ' user' : '');

  const author = document.createElement('span');
  author.className = 'chat-author';
  author.textContent = type === 'user' ? 'ВЫ' : 'AI-ПОМОЩНИК';

  const content = document.createElement('p');
  content.className = 'chat-text';
  content.textContent = text;

  message.append(author, content);
  $('assistantMessages').appendChild(message);
  $('assistantMessages').scrollTop = $('assistantMessages').scrollHeight;
  return message;
}

async function askAssistant(question) {
  const input = $('assistantInput');
  const button = $('assistantSend');
  const message = question.trim();
  if (!message || button.disabled) return;

  addAssistantMessage('user', message);
  input.value = '';
  button.disabled = true;
  const pending = addAssistantMessage('assistant', 'Подбираю ответ…');

  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Сервер не смог обработать вопрос');
    }
    pending.querySelector('.chat-text').textContent = data.reply;
  } catch (error) {
    pending.querySelector('.chat-text').textContent = 'Не удалось получить ответ: ' + error.message;
  } finally {
    button.disabled = false;
    input.focus();
  }
}

$('assistantForm').addEventListener('submit', (event) => {
  event.preventDefault();
  askAssistant($('assistantInput').value);
});

document.querySelectorAll('[data-assistant-question]').forEach((button) => {
  button.addEventListener('click', () => {
    const question = button.dataset.assistantQuestion;
    $('assistantInput').value = question;
    askAssistant(question);
  });
});

document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
  tab.classList.add('active');
  $('loginForm').classList.toggle('active', tab.dataset.tab === 'login');
  $('registerForm').classList.toggle('active', tab.dataset.tab === 'register');
}));

document.querySelectorAll('.nav-button[data-view]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('.nav-button').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  if (button.dataset.view === 'profile') loadProfile();
  if (button.dataset.view === 'users') loadUsers();
  if (button.dataset.view === 'students') loadStudents();
}));

$('btnRegister').onclick = async () => {
  const result = await api('POST', '/api/register', { name: $('regName').value.trim(), email: $('regEmail').value.trim(), password: $('regPassword').value });
  if (result.status === 201) {
    toast('Аккаунт создан');
    document.querySelector('.tab[data-tab="login"]').click();
  }
};

$('btnLogin').onclick = async () => {
  const result = await api('POST', '/api/login', { email: $('loginEmail').value.trim(), password: $('loginPassword').value });
  if (result.status === 200) {
    token = result.data.token;
    currentUser = result.data.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(currentUser));
    updateStatus();
    toast('Добро пожаловать, ' + currentUser.name);
    loadProfile();
  }
};

$('btnLogout').onclick = () => {
  token = '';
  currentUser = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  updateStatus();
  $('dataView').innerHTML = '';
  $('output').textContent = 'Вы вышли из системы';
  toast('Сеанс завершён');
};

$('btnAdd').onclick = async () => {
  const name = prompt('Имя студента');
  const email = prompt('Email студента');
  if (!name || !email) return;
  const result = await api('POST', '/api/students', { name, surname: '', age: 18, course: 1, specialty: 'Computer Science', email, gpa: 0, subjects: [], skills: [] });
  if (result.status === 201) {
    toast('Студент добавлен');
    loadStudents();
  }
};

updateStatus();
loadStudents();
