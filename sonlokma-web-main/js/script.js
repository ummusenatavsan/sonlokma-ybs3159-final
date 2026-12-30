// Geniş ekranda bağlantılar görünür, dar ekranda Menü düğmesi açar.
const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.getElementById(menuToggle.getAttribute('aria-controls'));
const desktopNavigation = window.matchMedia('(min-width: 1024px)');
const siteHeader = document.querySelector('.site-header');
const mobileControls = document.querySelector('.mobile-header-controls');
const businessAccountUrl = 'index.html?panel=isletme';
const businessTemplate = document.getElementById('business-account-template');
const isBusinessAccount = businessTemplate && new URLSearchParams(location.search).get('panel') === 'isletme';

if (isBusinessAccount) {
  document.getElementById('ana-icerik').replaceWith(businessTemplate.content.cloneNode(true));
  document.body.classList.add('student-dashboard');
  document.title = 'İşletme Hesabım | SonLokma';
  siteNav.querySelector('[aria-current="page"]')?.removeAttribute('aria-current');
  for (const href of ['css/student-dashboard.css', 'css/business-dashboard.css']) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = href;
    document.head.append(stylesheet);
  }
  import('./business-dashboard.js').then(({ initBusinessDashboard }) => initBusinessDashboard())
    .catch(() => {
      document.getElementById('business-gate-status').textContent = 'İşletme hesabı şu anda açılamıyor.';
      document.getElementById('business-home').hidden = false;
    });
}

function isMenuOpen() {
  return menuToggle.getAttribute('aria-expanded') === 'true';
}

function setOpen(open) {
  const expanded = open && !desktopNavigation.matches;
  menuToggle.setAttribute('aria-expanded', String(expanded));
  siteNav.inert = !desktopNavigation.matches && !expanded;
}

function syncNavigation() {
  const focused = document.activeElement;
  setOpen(false);
  if (!desktopNavigation.matches && siteNav.contains(focused)) {
    menuToggle.focus();
  } else if (desktopNavigation.matches && mobileControls.contains(focused)) {
    const replacement = focused.matches('[data-account-open]')
      ? siteNav.querySelector('[data-account-open]')
      : siteNav.querySelector('[aria-current="page"]');
    (replacement ?? siteHeader.querySelector('.brand'))?.focus();
  }
}

menuToggle.hidden = false;
syncNavigation();
siteHeader.setAttribute('data-menu-ready', '');
desktopNavigation.addEventListener('change', syncNavigation);

menuToggle.addEventListener('click', () => {
  setOpen(!isMenuOpen());
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isMenuOpen()) {
    event.preventDefault();
    setOpen(false);
    menuToggle.focus();
  }
});

// Odak veya işaretçi menünün dışına çıktığında taramayı engellemeden kapat.
function closeOutsideMenu(event) {
  if (isMenuOpen() && !siteNav.contains(event.target) && !menuToggle.contains(event.target)) {
    const focusWasInMenu = siteNav.contains(document.activeElement);
    setOpen(false);
    if (focusWasInMenu) {
      menuToggle.focus();
    }
  }
}

document.addEventListener('click', closeOutsideMenu);
document.addEventListener('focusin', closeOutsideMenu);
siteNav.addEventListener('click', (event) => {
  if (isMenuOpen() && event.target.closest('a')) {
    setOpen(false);
  }
});

// Bölüm bağlantıları için üst başlığın ölçülen yüksekliği kadar boşluk bırak.
const headerSize = new ResizeObserver(() => {
  const height = Math.ceil(siteHeader.getBoundingClientRect().height);
  document.documentElement.style.scrollPaddingTop = `calc(${height}px + var(--space-2))`;
});
headerSize.observe(siteHeader);

// Üyelik formları bütün sayfalarda aynı yerel pencereyi kullanır.
function renderHeaderMember(member) {
  for (const button of document.querySelectorAll('[data-account-open]')) {
    const label = member ? 'Hesabım' : 'Giriş Yap / Kaydol';
    if (button.classList.contains('header-account')) button.textContent = label;
    button.setAttribute('aria-label', label);
    if (member) {
      button.removeAttribute('aria-haspopup');
      button.removeAttribute('aria-controls');
    } else {
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', 'hesap');
    }
  }
}

const accountDialog = document.getElementById('hesap');
if (accountDialog) {
  const field = (id, label, input, extra = '') => `
    <div class="account-field">
      <label for="${id}">${label}</label>
      ${input}
      ${extra}
      <p class="account-field__error" id="${id}-hata" hidden></p>
    </div>`;
  const textField = (id, label, type = 'text') => field(id, label,
    '<input id="' + id + '" type="' + type + '" required aria-describedby="' + id + '-hata">');
  const passwordField = (id, label, { autocomplete = 'off', extra = '' } = {}) => field(id, label, `
    <div class="account-password">
      <input id="${id}" type="password" autocomplete="${autocomplete}" spellcheck="false" required aria-describedby="${id}-hata">
      <button class="button" type="button" data-show-password="${id}" aria-controls="${id}">Göster</button>
    </div>`, extra);

  const criteria = [
    ['En Az 8 Karakter', (value) => value.length >= 8],
    ['Büyük Harf', (value) => /\p{Lu}/u.test(value)],
    ['Küçük Harf', (value) => /\p{Ll}/u.test(value)],
    ['Rakam', (value) => /[0-9]/.test(value)],
    ['Özel Karakter', (value) => /[\p{P}\p{S}]/u.test(value)],
  ];
  const content = accountDialog.querySelector('[data-account-content]');
  content.innerHTML = `
    <div class="account-tabs" role="tablist" aria-label="Üyelik İşlemi">
      <button class="button" type="button" id="hesap-sekme-giris" role="tab" aria-controls="hesap-giris" aria-selected="true">Giriş Yap</button>
      <button class="button" type="button" id="hesap-sekme-kayit" role="tab" aria-controls="hesap-kayit" aria-selected="false" tabindex="-1">Kaydol</button>
    </div>
    <fieldset class="account-role">
      <legend>Kullanıcı Türü</legend>
      <label><input type="radio" name="hesap-rol" value="student" checked> Öğrenci</label>
      <label><input type="radio" name="hesap-rol" value="business"> İşletme</label>
    </fieldset>
    <section id="hesap-giris" role="tabpanel" aria-labelledby="hesap-sekme-giris">
      <form class="account-form" method="dialog" autocomplete="off" novalidate>
        ${textField('hesap-giris-eposta', 'E-Posta Adresi', 'email')}
        ${passwordField('hesap-giris-sifre', 'Şifre', { extra:
          '<a class="account-recovery__link" href="#hesap-sifre-yardim" data-password-forgot hidden>Şifremi Unuttum</a>' })}
        <button class="button button--primary" type="submit">Giriş Yap</button>
      </form>
    </section>
    <section id="hesap-kayit" role="tabpanel" aria-labelledby="hesap-sekme-kayit" hidden>
      <ol class="account-steps" aria-label="Öğrenci Kayıt Aşamaları">
        <li aria-current="step">1. Hesap Bilgileri</li>
        <li>2. Üniversite ve Belge</li>
      </ol>
      <form class="account-form" method="dialog" autocomplete="off" novalidate>
        <fieldset class="account-form__stage" data-account-stage="profile">
          <legend>Hesap Bilgileri</legend>
          <div data-account-business hidden>
            ${textField('hesap-isletme-adi', 'İşletme Adı')}
          </div>
          ${textField('hesap-kayit-ad', 'Ad ve Soyad')}
          <div data-account-business hidden>
            ${field('hesap-kategori', 'İşletme Kategorisi', `<select id="hesap-kategori" required aria-describedby="hesap-kategori-hata">
              <option value="">Kategori Seçin</option><option>Fırın</option><option>Öğün</option><option>Tatlı</option>
            </select>`)}
          </div>
          ${textField('hesap-kayit-eposta', 'Okul E-Posta Adresi', 'email')}
          ${passwordField('hesap-kayit-sifre', 'Şifre')}
          <ul class="account-criteria" id="hesap-sifre-kriterleri" aria-label="Şifre Koşulları">
            ${criteria.map(([label]) => `<li><span aria-hidden="true">○</span> ${label}</li>`).join('')}
          </ul>
          ${passwordField('hesap-sifre-tekrar', 'Şifre Tekrarı')}
        </fieldset>
        <fieldset class="account-form__stage" data-account-stage="verification" hidden disabled>
          <legend>Üniversite ve Belge</legend>
          ${field('hesap-universite', 'Üniversite', `<select id="hesap-universite" required aria-describedby="hesap-universite-hata">
            <option value="">Üniversite Seçin</option><option>Bandırma Onyedi Eylül Üniversitesi</option>
          </select>`)}
          <div class="account-document" data-account-drop>
            <input id="hesap-belge" type="file" accept="application/pdf,.pdf" hidden disabled>
            <div data-account-file-empty>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/></svg>
              <p><strong>Öğrenci Belgenizi Sürükleyip Bırakın</strong></p>
              <p>veya</p>
              <button class="button" type="button" data-account-file-pick aria-describedby="hesap-belge-notu hesap-belge-hata" disabled>Dosya Seç</button>
              <p id="hesap-belge-notu">Belge alanı hazırlanıyor…</p>
            </div>
            <div data-account-file-selected hidden>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M13 3H5v18h14V9zm0 0v6h6M8 13h8m-8 4h8"/></svg>
              <p data-account-file-description></p>
              <button class="button" type="button" data-account-file-change>Dosyayı Değiştir</button>
              <button class="button" type="button" data-account-file-remove aria-label="Dosyayı Kaldır">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 7h14M9 7V4h6v3m2 0-1 13H8L7 7m4 4v5m2-5v5"/></svg>
              </button>
            </div>
            <p data-account-file-status role="status"></p>
            <progress aria-label="Belge Yükleme İlerlemesi" data-account-file-progress hidden></progress>
            <p class="account-field__error" id="hesap-belge-hata" role="alert" hidden></p>
          </div>
        </fieldset>
        <div class="account-legal" data-member-terms hidden>
          <div class="account-legal__row">
            <input id="hesap-kosullar" type="checkbox" disabled aria-labelledby="hesap-kosullar-metin" aria-describedby="hesap-kosullar-hata">
            <span id="hesap-kosullar-metin"><a href="#politika-penceresi" data-policy="kosullar" aria-controls="politika-penceresi" aria-haspopup="dialog">Kullanım Koşulları</a><label for="hesap-kosullar">'nı kabul ediyorum.</label></span>
          </div>
          <p class="account-field__error" id="hesap-kosullar-hata" hidden></p>
          <div class="account-legal__row">
            <input id="hesap-kvkk-okudum" type="checkbox" disabled aria-labelledby="hesap-kvkk-metin" aria-describedby="hesap-kvkk-okudum-hata">
            <span id="hesap-kvkk-metin"><a href="#politika-penceresi" data-policy="gizlilik" aria-controls="politika-penceresi" aria-haspopup="dialog">KVKK Aydınlatma Metni</a><label for="hesap-kvkk-okudum">'ni okudum.</label></span>
          </div>
          <p class="account-field__error" id="hesap-kvkk-okudum-hata" hidden></p>
        </div>
        <div class="account-form__actions">
          <button class="button" type="button" data-account-back hidden>Geri</button>
          <button class="button button--primary" type="submit" data-account-next>İleri</button>
        </div>
      </form>
    </section>
    <section class="account-recovery" id="hesap-sifre-yardim" aria-labelledby="hesap-sifre-baslik" hidden>
      <h3 id="hesap-sifre-baslik" tabindex="-1"></h3>
      <form class="account-form" method="dialog" data-recovery-request novalidate>
        <p>Şifre sıfırlama bağlantısı için hesabındaki e-posta adresini gir.</p>
        ${textField('hesap-sifre-eposta', 'E-posta adresi', 'email')}
        <button class="button button--primary" type="submit">Sıfırlama Bağlantısı İste</button>
      </form>
      <form class="account-form" method="dialog" data-recovery-update hidden novalidate>
        ${passwordField('hesap-yeni-sifre', 'Yeni şifre', { autocomplete: 'new-password' })}
        <p id="hesap-yeni-sifre-kural">En az 8 karakter, büyük ve küçük harf, rakam ve özel karakter kullan.</p>
        ${passwordField('hesap-yeni-sifre-tekrar', 'Yeni şifre tekrarı', { autocomplete: 'new-password' })}
        <button class="button button--primary" type="submit">Yeni Şifreyi Kaydet</button>
      </form>
      <button class="button account-form__switch" type="button" data-recovery-back>Girişe Dön</button>
    </section>
    <section class="account-result" aria-labelledby="hesap-sonuc-baslik" hidden>
      <h3 id="hesap-sonuc-baslik" tabindex="-1"></h3>
      <p></p>
    </section>
    <button class="button" type="button" data-member-logout hidden>Oturumu Kapat</button>`;

  const get = (selector) => accountDialog.querySelector(selector);
  const scrollArea = get('[data-account-scroll]');
  const university = get('#hesap-universite');
  const tabs = [...content.querySelectorAll('[role="tab"]')];
  const roles = [...content.querySelectorAll('input[name="hesap-rol"]')];
  const login = get('#hesap-giris form');
  const register = get('#hesap-kayit form');
  const profile = get('[data-account-stage="profile"]');
  const verification = get('[data-account-stage="verification"]');
  const steps = get('.account-steps');
  const next = get('[data-account-next]');
  const back = get('[data-account-back]');
  const close = get('[data-account-close]');
  const result = get('.account-result');
  const fileInput = get('#hesap-belge');
  const dropZone = get('[data-account-drop]');
  const fileStatus = get('[data-account-file-status]');
  const filePick = get('[data-account-file-pick]');
  const fileChange = get('[data-account-file-change]');
  const fileEmpty = get('[data-account-file-empty]');
  const fileSelected = get('[data-account-file-selected]');
  const fileDescription = get('[data-account-file-description]');
  const fileRemove = get('[data-account-file-remove]');
  const fileProgress = get('[data-account-file-progress]');
  const primaryPassword = get('#hesap-kayit-sifre');
  const recoveryPanel = get('#hesap-sifre-yardim');
  const recoveryTitle = get('#hesap-sifre-baslik');
  const recoveryRequest = get('[data-recovery-request]');
  const recoveryUpdate = get('[data-recovery-update]');
  const forgot = get('[data-password-forgot]');
  const newPassword = get('#hesap-yeni-sifre');
  newPassword.setAttribute('aria-describedby', 'hesap-yeni-sifre-hata hesap-yeni-sifre-kural');
  get('#hesap-sifre-eposta').autocomplete = 'email';
  let recoverySession;
  let opener;
  let pressedOutside = false;
  let backend;
  let account;
  let selectedRequestId;
  let busy = false;
  let membershipVersion = 0;
  let fileVersion = 0;
  let selectedFile;
  let checkingFile = false;
  let universityPicker;
  let documentSubmission;
  let presentation = false;
  let documentOwner;
  const optionalDocument = () => presentation && (!account || account.id !== documentOwner) && signupAvailable();
  const formatFileSize = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });

  const isStudent = () => roles[0].checked;
  const verifying = () => !verification.hidden;
  const clearResult = () => { result.hidden = true; };
  const signupAvailable = () => backend?.directSignup === true;
  const visualViewport = window.visualViewport;
  primaryPassword.setAttribute('aria-describedby', 'hesap-sifre-kriterleri hesap-kayit-sifre-hata');

  function syncAccountViewport() {
    if (!accountDialog.open || !visualViewport) return;
    if (visualViewport.scale !== 1) {
      accountDialog.style.removeProperty('--account-viewport-height');
      accountDialog.style.removeProperty('--account-viewport-top');
      return;
    }
    accountDialog.style.setProperty('--account-viewport-height', visualViewport.height + 'px');
    accountDialog.style.setProperty('--account-viewport-top', visualViewport.offsetTop + 'px');
  }

  visualViewport?.addEventListener('resize', syncAccountViewport);
  visualViewport?.addEventListener('scroll', syncAccountViewport);

  function showTab(index, focus = false) {
    recoveryPanel.hidden = true;
    get('.account-tabs').hidden = get('.account-role').hidden = false;
    get('[data-member-logout]').hidden = !account;
    for (const [i, tab] of tabs.entries()) {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
    clearResult();
    scrollArea.scrollTop = 0;
    if (focus) tabs[index].focus();
  }

  function showRecovery(update = false) {
    get('.account-tabs').hidden = get('.account-role').hidden = true;
    get('#hesap-giris').hidden = get('#hesap-kayit').hidden = true;
    get('[data-member-logout]').hidden = true;
    recoveryPanel.hidden = false;
    recoveryRequest.hidden = update;
    recoveryUpdate.hidden = !update;
    recoveryTitle.textContent = update ? 'Yeni Şifre Belirle' : 'Şifremi Unuttum';
    clearResult();
    scrollArea.scrollTop = 0;
    recoveryTitle.focus();
  }

  function discardRecoverySession() {
    const current = recoverySession;
    recoverySession = undefined;
    if (current) void current.closeSession().catch(() => {});
    recoveryRequest.reset();
    recoveryUpdate.reset();
    for (const input of recoveryPanel.querySelectorAll('input[aria-invalid]')) setError(input, '');
    for (const button of recoveryPanel.querySelectorAll('[data-show-password]')) showPassword(button, false);
  }

  function showStage(second, focus = false) {
    profile.hidden = profile.disabled = second;
    verification.hidden = verification.disabled = !second;
    steps.hidden = !isStudent();
    for (const [i, step] of Array.from(steps.children).entries()) {
      if (i === Number(second)) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    }
    back.hidden = !second;
    if (presentation) fileEmpty.querySelector('strong').textContent = optionalDocument()
      ? 'Belge isteğe bağlı. Şimdi sürükleyip bırakabilir veya daha sonra Hesabım bölümünden ekleyebilirsin.'
      : 'Öğrenci belgeni sürükleyip bırak.';
    const completeLabel = isStudent() ? 'Başvuruyu Tamamla' : 'Kaydı Tamamla';
    next.textContent = second || !isStudent() ? (account ? completeLabel : 'Hesap Oluştur') : 'İleri';
    next.disabled = second && !documentSubmission && (!signupAvailable() || Boolean(account));
    const legal = get('[data-member-terms]');
    legal.hidden = isStudent() && !second;
    for (const checkbox of legal.querySelectorAll('input')) checkbox.disabled = legal.hidden;
    for (const id of ['hesap-kayit-sifre', 'hesap-sifre-tekrar']) get('#' + id).disabled = Boolean(account);
    get('#hesap-kayit-eposta').readOnly = Boolean(account);
    clearResult();
    if (focus) (second ? universityPicker?.input ?? university : get('#hesap-kayit-ad')).focus();
  }

  function updateCriteria() {
    const entries = [...get('.account-criteria').children];
    criteria.forEach(([, test], index) => {
      const passes = test(primaryPassword.value);
      entries[index].dataset.met = String(passes);
      entries[index].firstElementChild.textContent = passes ? '✓' : '○';
    });
  }

  function showPassword(button, visible) {
    const input = document.getElementById(button.dataset.showPassword);
    input.type = visible ? 'text' : 'password';
    button.textContent = visible ? 'Gizle' : 'Göster';
    button.setAttribute('aria-label', input.labels[0].textContent + (visible ? ' alanını gizle' : ' alanını göster'));
  }

  function setError(input, message) {
    const error = document.getElementById(input.id + '-hata');
    error.textContent = message;
    error.hidden = !message;
    const control = input === fileInput ? filePick
      : input === university ? universityPicker?.input ?? university : input;
    if (message) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }

  function resetForms() {
    login.reset();
    register.reset();
    universityPicker?.choose('');
    clearSelectedFile();
    for (const input of content.querySelectorAll('input[aria-invalid], select[aria-invalid]')) setError(input, '');
    for (const button of content.querySelectorAll('[data-show-password]')) showPassword(button, false);
    updateCriteria();
  }

  function syncRole() {
    resetForms();
    for (const group of content.querySelectorAll('[data-account-business]')) {
      group.hidden = isStudent();
      group.querySelector('input, select').disabled = isStudent();
    }
    get('label[for="hesap-kayit-ad"]').textContent = isStudent()
      ? 'Ad ve Soyad' : 'Yetkili Adı ve Soyadı';
    get('label[for="hesap-kayit-eposta"]').textContent = isStudent()
      ? 'Okul E-Posta Adresi' : 'E-Posta Adresi';
    if (account) get('#hesap-kayit-eposta').value = account.email;
    showStage(false);
  }

  function validationMessage(input) {
    const value = input.value;
    const connected = backend;
    if (input.type === 'file') {
      if (checkingFile) return 'Dosya kontrol ediliyor. Lütfen bekle.';
      return selectedFile || optionalDocument() ? '' : 'Devam etmek için öğrenci belgeni seç.';
    }
    if (input.id === 'hesap-kosullar') return input.checked ? '' : 'Devam etmek için Kullanım Koşullarını kabul et.';
    if (input.id === 'hesap-kvkk-okudum') return input.checked ? '' : 'Aydınlatma metnini okuyup işaretle.';
    if (!value.trim()) {
      return input.tagName === 'SELECT' ? 'Listeden bir seçenek belirle.' : 'Bu alanı doldur.';
    }
    if (input.type === 'email') {
      if (input.validity.typeMismatch) return 'E-posta biçimini kontrol et.';
      if (!connected && !/@(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:example|test)|example\.(?:com|net|org))$/i.test(value)) {
        return 'Bu işlem şu anda kullanılamıyor.';
      }
    }
    if ((!connected && input.id === 'hesap-giris-sifre' || input === primaryPassword || input === newPassword)
      && !criteria.every(([, test]) => test(value))) {
      return 'En az 8 karakter, büyük ve küçük harf, rakam ve özel karakter kullan.';
    }
    if (input.id === 'hesap-sifre-tekrar' && value !== primaryPassword.value) return 'İki şifre aynı olmalı.';
    if (input.id === 'hesap-yeni-sifre-tekrar' && value !== newPassword.value) return 'İki şifre aynı olmalı.';
    return '';
  }

  function validate(form) {
    let first;
    for (const input of form.querySelectorAll('input:enabled, select:enabled')) {
      if (input === universityPicker?.input) continue;
      const message = validationMessage(input);
      setError(input, message);
      if (message && !first) first = input;
    }
    (first === fileInput ? filePick : first === university ? universityPicker?.input ?? university : first)?.focus();
    return !first;
  }

  function showResult(heading, message) {
    const title = result.querySelector('h3');
    title.textContent = heading;
    result.querySelector('p').textContent = message;
    result.hidden = false;
    title.focus();
  }

  function clearSelectedFile() {
    ++fileVersion;
    checkingFile = false;
    selectedFile = undefined;
    fileInput.value = '';
    fileStatus.textContent = '';
    fileDescription.textContent = '';
    fileEmpty.hidden = false;
    fileSelected.hidden = true;
    fileProgress.hidden = true;
    fileProgress.removeAttribute('value');
    dropZone.removeAttribute('data-dragging');
    setError(fileInput, '');
  }

  async function inspectSelectedFile(files) {
    if (!documentSubmission) return;
    const entries = [...files];
    clearSelectedFile();
    const version = fileVersion;
    if (entries.length !== 1) {
      setError(fileInput, 'Yalnızca bir dosya seç.');
      return;
    }
    const [file] = entries;
    if (!/\.pdf$/i.test(file.name)) {
      setError(fileInput, 'PDF biçiminde bir dosya seç.');
      return;
    }
    if (file.size > 5_000_000) {
      setError(fileInput, 'Dosya en fazla 5 MB olabilir.');
      return;
    }
    let accepted = false;
    checkingFile = true;
    try {
      accepted = await documentSubmission.accepts(file);
    } catch { /* Belgenin doğrulanamadığı durumda alan hatası gösterilir. */ }
    if (version !== fileVersion) return;
    checkingFile = false;
    setError(fileInput, '');
    if (!accepted) {
      setError(fileInput, 'Bu belge şu anda kabul edilemiyor.');
      return;
    }
    selectedFile = file;
    fileDescription.textContent = selectedFile.name + ' · ' + formatFileSize.format(selectedFile.size / 1000) + ' KB';
    fileStatus.textContent = 'Dosya Seçildi';
    fileEmpty.hidden = true;
    fileSelected.hidden = false;
  }

  filePick.addEventListener('click', () => fileInput.click());
  fileChange.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    await inspectSelectedFile(fileInput.files);
    if (accountDialog.open && verifying()) (selectedFile ? fileChange : filePick).focus();
  });
  fileRemove.addEventListener('click', () => { clearSelectedFile(); filePick.focus(); });
  dropZone.addEventListener('dragover', (event) => {
    if (!documentSubmission || !verifying() || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dropZone.setAttribute('data-dragging', '');
  });
  dropZone.addEventListener('dragleave', (event) => {
    if (!dropZone.contains(event.relatedTarget)) dropZone.removeAttribute('data-dragging');
  });
  dropZone.addEventListener('drop', (event) => {
    if (!documentSubmission || !verifying() || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    void inspectSelectedFile(event.dataTransfer.files);
  });
  accountDialog.addEventListener('dragover', (event) => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
  accountDialog.addEventListener('drop', (event) => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });

  async function runMemberAction(form, callback) {
    if (busy) return;
    busy = true;
    const started = membershipVersion;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await callback(() => started === membershipVersion);
    } catch (error) {
      if (started === membershipVersion) showResult('İşlem Tamamlanamadı',
        error?.message === 'student_email_domain_mismatch'
          ? 'Doğrulanmış okul adresi seçilen üniversiteyle eşleşmiyor.'
          : 'Bilgilerini ve oturumunu kontrol edip yeniden dene.');
    } finally {
      button.disabled = false;
      busy = false;
    }
  }

  async function openMemberProfile(active) {
    const { data, error } = await backend.client.from('profiles').select('role,display_name')
      .eq('id', account.id).maybeSingle();
    if (error) throw error;
    if (!active()) return;
    if (!data) {
      documentOwner = undefined;
      showTab(1);
      syncRole();
      showResult('Kayıt Bilgilerini Tamamla', 'Oturumun açık. Hesap türünü seçip kaydına devam edebilirsin.');
      return;
    }
    if (data.role === 'business') {
      location.assign(businessAccountUrl);
      return;
    }
    if (data.role !== 'student') {
      await backend.client.auth.signOut({ scope: 'local' });
      account = undefined;
      if (!active()) return;
      showTab(0);
      showResult('Giriş Yapılamadı', 'Öğrenci veya işletme hesabınla giriş yap.');
      return;
    }
    if (location.hash !== '#ogrenci-belgesi') {
      location.assign('hesabim.html');
      return;
    }
    const { data: student, error: studentError } = await backend.client.from('student_profiles')
      .select('institution_name,verification_status').eq('profile_id', account.id).single();
    if (studentError) throw studentError;
    if (!active()) return;
    if (['not_submitted', 'rejected', 'resubmit_required'].includes(student.verification_status)) {
      documentOwner = account.id;
      roles[0].checked = true;
      showTab(1);
      syncRole();
      get('#hesap-kayit-ad').value = data.display_name ?? '';
      if (universityPicker) universityPicker.choose(student.institution_name);
      else university.value = student.institution_name;
      showStage(true, true);
      return;
    }
    showResult('Üyelik onaylandı', 'Öğrenci belgen alındı. Paket ayırtabilirsin.');
  }

  const memberReady = /^https?:$/.test(location.protocol)
    ? Promise.all([import('./config.js'), import('./supabase-client.js'), import('./member-registration.js')])
      .then(async ([{ supabaseConfig }, { getMembershipClient, getPasswordRecoveryClient }, membership]) => {
        presentation = supabaseConfig.projectRef === 'noadlfacwtrboclbwtil' && supabaseConfig.presentation === true;
        if (presentation && supabaseConfig.studentPdfEnabled && !Array.isArray(supabaseConfig.testStudents)) {
          documentSubmission = await import('./student-pdf.js');
          fileInput.disabled = filePick.disabled = false;
          get('#hesap-belge-notu').textContent = 'PDF · En fazla 5 MB. Belgen özel depoda saklanır. Üyelik için gerekli değildir. Gereksiz kişisel bilgileri kapat.';
        }
        const isDev = location.hostname === '127.0.0.1' && location.port === '5500';
        if (!isDev && supabaseConfig.membershipEnabled !== true) return;
        const client = await getMembershipClient();
        const { data, error } = await client.from('student_email_domains').select('domain,institution_name').order('institution_name');
        if (error) return;
        backend = { client, membership, domains: data, getPasswordRecoveryClient,
          directSignup: supabaseConfig.membershipSignupEnabled === true };
        forgot.hidden = Array.isArray(supabaseConfig.testStudents);
        university.replaceChildren(new Option('Üniversite Seçin', ''));
        for (const institution of new Set(data.map((item) => item.institution_name))) {
          university.add(new Option(institution, institution));
        }
        for (const button of content.querySelectorAll('[data-show-password]')) showPassword(button, false);
        showStage(false);
      }).catch(() => {})
    : Promise.resolve();

  const directoryReady = /^https?:$/.test(location.protocol)
    ? Promise.all([import('./university-picker.js'), fetch('data/universiteler.json')])
      .then(async ([{ createUniversityPicker }, response]) => {
        if (!response.ok) return;
        const directory = (await response.json()).universities;
        if (!Array.isArray(directory) || !directory.length) return;
        await memberReady;
        universityPicker = createUniversityPicker(university, directory, (name) => {
          if (!backend) return '';
          return backend.domains.some((item) => item.institution_name === name) ? ''
            : 'Bu üniversitenin öğrenci e-posta alan adı henüz doğrulanmadı. Bu kurum için okul e-postasıyla kaydı tamamlayamazsın.';
        });
        university.addEventListener('change', () => setError(university, ''));
      }).catch(() => {})
    : Promise.resolve();

  tabs.forEach((tab, index) => tab.addEventListener('click', () => showTab(index)));
  get('[role="tablist"]').addEventListener('keydown', (event) => {
    const current = tabs.indexOf(event.target);
    const index = { ArrowLeft: 1 - current, ArrowRight: 1 - current, Home: 0, End: 1 }[event.key];
    if (current < 0 || index === undefined) return;
    event.preventDefault();
    showTab(index, true);
  });
  roles.forEach((role) => role.addEventListener('change', syncRole));
  back.addEventListener('click', () => showStage(false, true));

  content.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-show-password]');
    if (toggle) showPassword(toggle, document.getElementById(toggle.dataset.showPassword).type === 'password');
  });

  content.addEventListener('input', (event) => {
    const input = event.target;
    if (!input.matches('.account-form input, .account-form select')) return;
    if (input === universityPicker?.input) {
      setError(university, '');
      clearResult();
      return;
    }
    if (input.hasAttribute('aria-invalid')) setError(input, validationMessage(input));
    if (input === primaryPassword) {
      updateCriteria();
      const confirmation = get('#hesap-sifre-tekrar');
      if (confirmation.hasAttribute('aria-invalid')) setError(confirmation, validationMessage(confirmation));
    }
    clearResult();
  });

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validate(login)) return;
    if (!backend) {
      showResult('Giriş Yapılamadı', 'Giriş şu anda kullanılamıyor. Daha sonra tekrar dene.');
      return;
    }
    void runMemberAction(login, async (active) => {
      const password = get('#hesap-giris-sifre');
      const credentials = { email: get('#hesap-giris-eposta').value.trim(), password: password.value };
      password.value = '';
      const { data, error } = await backend.client.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (!active() || !data.user?.email_confirmed_at) {
        await backend.client.auth.signOut({ scope: 'local' });
        if (active()) showResult('E-Posta Doğrulaması Gerekli', 'Doğrulama tamamlandıktan sonra yeniden giriş yap.');
        return;
      }
      account = data.user;
      get('[data-member-logout]').hidden = false;
      await openMemberProfile(active);
    });
  });
  register.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isStudent() && verifying() && !documentSubmission && (!signupAvailable() || account)) {
      showResult('Belge Yükleme Kapalı', 'Öğrenci belgesi şu anda gönderilemiyor.');
      return;
    }
    if (backend && !account && !signupAvailable()) {
      showResult('Yeni Kayıt E-Postası Kapalı', isStudent()
        ? 'Doğrulanmış bir hesabın varsa Giriş Yap sekmesinden başvurunu tamamlayabilirsin.'
        : 'Doğrulanmış bir hesabın varsa Giriş Yap sekmesinden işletme kaydını tamamlayabilirsin.');
      return;
    }
    if (!validate(register)) return;
    if (isStudent() && !verifying()) {
      showStage(true, true);
      return;
    }
    if (backend) {
      const student = isStudent();
      const skipDocument = student && optionalDocument() && !selectedFile;
      const email = account?.email ?? get('#hesap-kayit-eposta').value.trim();
      const institution = university.value;
      if (student && !backend.domains.some((item) => item.institution_name === institution
          && item.domain === email.split('@').at(-1)?.toLowerCase())) {
        showResult('Okul E-Postası Eşleşmiyor', 'Seçtiğin üniversiteye ait öğrenci e-posta adresini kullan.');
        return;
      }
      const profileDetails = {
        role: student ? 'student' : 'business', name: get('#hesap-kayit-ad').value.trim(), institution,
        businessName: get('#hesap-isletme-adi').value.trim(),
        category: { Fırın: 'firin', Öğün: 'ogun', Tatlı: 'tatli' }[get('#hesap-kategori').value],
      };
      void runMemberAction(register, async (active) => {
        if (!account) {
          const password = primaryPassword.value;
          primaryPassword.value = get('#hesap-sifre-tekrar').value = '';
          const { data, error } = await backend.client.auth.signUp({ email, password });
          if (error && ['user_already_exists', 'email_exists'].includes(error.code)) {
            if (!active()) return;
            showTab(0);
            get('#hesap-giris-eposta').value = email;
            showResult('Giriş Yaparak Devam Et', 'Bu adresle hesabın varsa giriş yapıp eksik kayıt bilgilerini tamamlayabilirsin. Şifreni hatırlamıyorsan Şifremi Unuttum seçeneğini kullan.');
            return;
          }
          if (error) throw error;
          if (!active() || !data.session || !data.user || data.session.user.id !== data.user.id) {
            if (data.session) await backend.client.auth.signOut({ scope: 'local' });
            if (active()) showResult('Kayıt Tamamlanamadı', 'Hesabın varsa giriş yaparak devam edebilirsin.');
            return;
          }
          account = data.user;
          get('[data-member-logout]').hidden = false;
        }
        const { data: current, error } = await backend.client.auth.getUser();
        if (error || current.user?.id !== account.id || !current.user.email_confirmed_at) throw new Error('verified_session_required');
        if (!active()) return;
        const role = student && documentOwner === account.id
          ? 'student' : await backend.membership.completeMemberProfile(backend.client, profileDetails);
        if (!student) {
          if (role !== 'business') throw new Error('business_registration_incomplete');
          if (active()) location.assign(businessAccountUrl);
          return;
        }
        if (student && role !== 'student') throw new Error('student_registration_incomplete');
        if (student && !skipDocument && active()) {
          if (!documentSubmission) {
            showResult('Hesabın Oluşturuldu', 'Üyeliğin onaylandı. Belge yükleme şu anda kullanılamıyor.');
            return;
          }
          selectedRequestId ??= crypto.randomUUID();
          fileProgress.hidden = false;
          fileProgress.removeAttribute('value');
          fileStatus.textContent = 'Belge gönderiliyor…';
          try {
            await documentSubmission.submit(backend.client, selectedRequestId, selectedFile);
            selectedRequestId = undefined;
            if (active()) {
              fileProgress.max = 1;
              fileProgress.value = 1;
              fileStatus.textContent = 'Belgen alındı.';
            }
          } catch (error) {
            if (active()) {
              fileProgress.hidden = true;
              fileStatus.textContent = 'Belge gönderilemedi. Yeniden deneyebilirsin.';
              showResult('Oturumun Açık', 'Hesabın oluşturuldu. Belgeni yeniden gönderebilirsin.');
              return;
            }
            throw error;
          }
        }
        if (active() && role === 'student') location.assign('hesabim.html');
      });
      return;
    }
    showResult('Kayıt Tamamlanamadı', 'Kayıt şu anda kullanılamıyor. Daha sonra tekrar dene.');
  });

  // Kayıtlı oturum yalnızca ilk etiket için ipucudur. Yönlendirmeyi Auth ve profil belirler.
  try {
    if (sessionStorage.getItem('sonlokma-membership')) {
      for (const button of document.querySelectorAll('.header-account')) button.textContent = 'Hesabım';
    }
  } catch { /* Depolama kapalıysa normal oturum denetimi devam eder. */ }
  if (/^https?:$/.test(location.protocol)) {
    import('./supabase-client.js').then(module => module.observeMember(renderHeaderMember))
      .catch(() => renderHeaderMember(null));
  }
  for (const button of document.querySelectorAll('[data-account-open]')) {
    button.hidden = false;
    import('./config.js').then(({supabaseConfig}) => {
      if (supabaseConfig.publicCatalogOnly) button.hidden = true;
    }).catch(() => {});
    button.setAttribute('aria-controls', accountDialog.id);
    button.addEventListener('click', async () => {
      if ((await import('./config.js').catch(() => null))?.supabaseConfig.publicCatalogOnly) return;
      if (button.hasAttribute('data-student-account-current')) {
        setOpen(false);
        document.getElementById('student-page-title')?.focus();
        return;
      }
      if (button.hasAttribute('data-business-account-current')) {
        setOpen(false);
        document.getElementById('business-page-title').focus();
        return;
      }
      opener = button;
      if (accountDialog.open) return;
      if (location.hash !== '#ogrenci-belgesi' && /^https?:$/.test(location.protocol)) {
        const member = await import('./supabase-client.js').then(module => module.currentMember()).catch(() => null);
        if (member) {
          location.assign(member.page);
          return;
        }
      }
      await Promise.all([memberReady, directoryReady]);
      if (accountDialog.open) return;
      accountDialog.showModal();
      syncAccountViewport();
      scrollArea.scrollTop = 0;
      if (presentation && backend && !account) {
        const session = await backend.client.auth.getSession();
        if (!session.data?.session || !accountDialog.open) return;
        await runMemberAction(login, async active => {
          const { data, error } = await backend.client.auth.getUser();
          if (error || !data.user || !active()) return;
          account = data.user;
          await openMemberProfile(active);
        });
      }
    });
  }

  if (location.hash === '#ogrenci-belgesi') {
    void Promise.all([memberReady, directoryReady]).then(async () => {
      if (!backend || accountDialog.open) return;
      accountDialog.showModal();
      syncAccountViewport();
      await runMemberAction(login, async (active) => {
        const { data, error } = await backend.client.auth.getUser();
        if (error || !data?.user?.email_confirmed_at || !active()) return;
        account = data.user;
        get('[data-member-logout]').hidden = false;
        await openMemberProfile(active);
      });
    });
  }

  function outsideAccount(event) {
    const bounds = accountDialog.getBoundingClientRect();
    return event.target === accountDialog && (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom);
  }

  close.addEventListener('click', () => accountDialog.close());
  accountDialog.addEventListener('pointerdown', (event) => { pressedOutside = outsideAccount(event); });
  accountDialog.addEventListener('click', (event) => {
    if (pressedOutside && outsideAccount(event)) accountDialog.close();
    pressedOutside = false;
  });
  accountDialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const tabbable = [...accountDialog.querySelectorAll('a[href], button:enabled, input:enabled, select:enabled')]
      .filter((el) => el.tabIndex >= 0 && el.getClientRects().length
        && (el.type !== 'radio' || el.checked));
    const first = tabbable[0];
    const last = tabbable.at(-1);
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
  accountDialog.addEventListener('close', () => {
    ++membershipVersion;
    discardRecoverySession();
    roles[0].checked = true;
    syncRole();
    showTab(0);
    pressedOutside = false;
    const fallback = desktopNavigation.matches ? siteNav : mobileControls;
    const target = opener?.getClientRects().length ? opener : fallback.querySelector('[data-account-open]');
    target?.focus({ preventScroll: true });
  });

  function showInvalidRecovery() {
    showRecovery();
    showResult('Bağlantı Kullanılamıyor', 'Bağlantı geçersiz, süresi dolmuş veya başka bir tarayıcıda açılmış olabilir. Yeni bağlantı iste.');
  }

  forgot.addEventListener('click', (event) => {
    event.preventDefault();
    if (!backend || busy) return;
    get('#hesap-giris-sifre').value = '';
    get('#hesap-sifre-eposta').value = get('#hesap-giris-eposta').value;
    showRecovery();
  });
  get('[data-recovery-back]').addEventListener('click', () => {
    ++membershipVersion;
    discardRecoverySession();
    showTab(0);
    (forgot.hidden ? tabs[0] : forgot).focus();
  });

  recoveryRequest.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!backend || busy || !validate(recoveryRequest)) return;
    const email = get('#hesap-sifre-eposta').value.trim();
    void runMemberAction(recoveryRequest, async (active) => {
      const client = await backend.getPasswordRecoveryClient();
      // Keep the response identical for existing, unknown and restricted addresses.
      await client.auth.resetPasswordForEmail(email, { redirectTo: new URL('/', location.origin).href })
        .catch(() => {});
      if (active()) showResult('E-posta Kutunu Kontrol Et',
        'Bu adres için şifre sıfırlama mümkünse bir bağlantı gönderilir. Bağlantıyı aynı tarayıcıda aç.');
    });
  });
  recoveryUpdate.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!recoverySession || busy || !validate(recoveryUpdate)) return;
    const current = recoverySession;
    const password = newPassword.value;
    recoveryUpdate.reset();
    for (const button of recoveryUpdate.querySelectorAll('[data-show-password]')) showPassword(button, false);
    void runMemberAction(recoveryUpdate, async (active) => {
      const { data, error } = await current.auth.updateUser({ password });
      if (!active()) return;
      if (error || !data?.user) {
        if (['session_not_found', 'session_expired', 'bad_jwt'].includes(error?.code) || error?.name === 'AuthSessionMissingError') {
          discardRecoverySession();
          showInvalidRecovery();
        } else {
          showResult('Şifre Güncellenemedi', error?.code === 'same_password'
            ? 'Önceki şifrenden farklı bir şifre belirle.' : 'Yeni şifreni kontrol edip yeniden dene.');
        }
        return;
      }
      discardRecoverySession();
      showTab(0);
      showResult('Şifre Güncellendi', 'Yeni şifrenle giriş yapabilirsin.');
    });
  });

  async function openRecoveryReturn() {
    if (location.pathname !== '/') return;
    const url = new URL(location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (fragment.has('uyelik')) {
      history.replaceState(null, '', '/');
      const token = fragment.get('uyelik');
      await memberReady;
      if (!backend || !token) return;
      const result = await backend.client.auth.verifyOtp({ type: 'email', token_hash: token }).catch(() => null);
      if (!accountDialog.open) accountDialog.showModal();
      showTab(0);
      if (result?.data?.user?.email_confirmed_at && result.data.session && !result.error) {
        account = result.data.user;
        get('[data-member-logout]').hidden = false;
        await openMemberProfile(() => accountDialog.open);
      } else {
        showResult('Bağlantı Kullanılamıyor', 'Bağlantının süresi dolmuş veya adresin daha önce doğrulanmış olabilir.');
      }
      return;
    }
    const code = url.searchParams.get('code');
    const flowId = url.searchParams.get('sb_flow_id');
    const failed = url.searchParams.has('error_code') || url.searchParams.has('error')
      || fragment.has('error_code') || fragment.has('error');
    const request = url.hash === '#hesap-sifre-yardim';
    if (!url.searchParams.has('code') && !failed && !request && !fragment.has('access_token')) return;
    // Remove one-time Auth data before any asynchronous work.
    history.replaceState(null, '', '/');
    const started = ++membershipVersion;
    await memberReady;
    if (started !== membershipVersion) return;
    if (accountDialog.open) discardRecoverySession();
    else accountDialog.showModal();
    syncAccountViewport();
    showRecovery();
    if (request && backend && !failed && !code) return;
    if (!backend || !code || failed) {
      showInvalidRecovery();
      return;
    }
    recoveryTitle.textContent = 'Bağlantı Kontrol Ediliyor';
    recoveryRequest.hidden = true;
    let client;
    try {
      client = await backend.getPasswordRecoveryClient();
      if (started !== membershipVersion) return;
      const { data, error } = await client.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (error || data?.redirectType !== 'recovery' || !data.session || !data.user) throw new Error('invalid_recovery');
      const verified = await client.auth.getUser();
      if (verified.error || verified.data?.user?.id !== data.user.id || started !== membershipVersion) {
        throw new Error('invalid_recovery');
      }
      recoverySession = client;
      showRecovery(true);
    } catch {
      if (client) void client.closeSession().catch(() => {});
      if (started === membershipVersion) showInvalidRecovery();
    }
  }
  void openRecoveryReturn();
  window.addEventListener('hashchange', () => { void openRecoveryReturn(); });
  window.addEventListener('pagehide', () => {
    if (!recoverySession) return;
    ++membershipVersion;
    discardRecoverySession();
    showTab(0);
  });
  get('[data-member-logout]').addEventListener('click', async () => {
    ++membershipVersion;
    account = undefined;
    selectedRequestId = undefined;
    await backend.client.auth.signOut({ scope: 'local' }).catch(() => {});
    get('[data-member-logout]').hidden = true;
    syncRole();
    showTab(0, true);
  });
  syncRole();
}

const policyDialog = document.getElementById('politika-penceresi');
if (policyDialog) {
  const officialSources = {
    gida: ["5996 sayılı Veteriner Hizmetleri, Bitki Sağlığı, Gıda ve Yem Kanunu", "https://hsgm.saglik.gov.tr/depo/Mevzuat/Kanunlar/Veteriner_Hizmetleri_Bitki_Sagligi_Gida_ve_Yem_Kanunu_5996.pdf", "Kanun"],
    hijyen: ["Gıda Hijyeni Yönetmeliği", "https://resmigazete.gov.tr/eskiler/2011/12/20111217-5.htm", "Yönetmelik"],
    etiket: ["Türk Gıda Kodeksi Gıda Etiketleme ve Tüketicileri Bilgilendirme Yönetmeliği", "https://www.resmigazete.gov.tr/eskiler/2017/01/20170126M1-6.htm", "Yönetmelik"],
    rehber: ["Tarım ve Orman Bakanlığı gıda satış yerleri hijyen kılavuzu", "https://www.tarimorman.gov.tr/GKGM/Belgeler/Tuketici_Bilgi_Kosesi/Temp/iyi_hijyen_uygulama_rehberi/GidaSatis_Yerleri_Hijyen_Uygulama_Kilavuzu.pdf", "Rehber"],
    tarih: ["STT ve TETT açıklaması", "https://guvenilirgida.tarimorman.gov.tr/Haber/Detay/17236", "Rehber"],
    alo: ["ALO 174 Gıda Hattı", "https://alo174.tarimorman.gov.tr/", "Resmî başvuru kanalı"],
    cevre: ["2872 sayılı Çevre Kanunu", "https://mevzuat.adalet.gov.tr/mevzuat/103047", "Kanun"],
    atik: ["Atık Yönetimi Yönetmeliği", "https://webdosya.csb.gov.tr/db/istanbulakdm/menu/ba0c81c3-344d-4c8f-a554-1cd5a726ecfb_20200623112254.pdf", "Yönetmelik"],
    sifir: ["Sıfır Atık Yönetmeliği", "https://webdosya.csb.gov.tr/db/izmir/menu/20190712_027_20190716101747.pdf", "Yönetmelik"],
    ambalaj: ["Ambalaj Atıklarının Kontrolü Yönetmeliği", "https://webdosya.csb.gov.tr/db/cygm/icerikler/yon-31523ambalajaky-20210628210203.pdf", "Yönetmelik"],
    ska2: ["SKA 2 — Açlığa Son", "https://sdgs.un.org/goals/goal2", "Gönüllü hedef"],
    ska11: ["SKA 11 — Sürdürülebilir Şehirler ve Topluluklar", "https://sdgs.un.org/goals/goal11", "Gönüllü hedef"],
    ska12: ["SKA 12 — Sorumlu Üretim ve Tüketim", "https://sdgs.un.org/goals/goal12", "Gönüllü hedef"],
    ska13: ["SKA 13 — İklim Eylemi", "https://sdgs.un.org/goals/goal13", "Gönüllü hedef"],
    kvkk: ["6698 sayılı Kişisel Verilerin Korunması Kanunu", "https://www.kvkk.gov.tr/Icerik/6649/Personal-Data-Protection-Law", "Kanun"],
    aydin: ["Aydınlatma Yükümlülüğüne İlişkin Tebliğ", "https://www.kvkk.gov.tr/Icerik/4108/Aydinlatma-Yukumlulugunun-Yerine-Getirilmesinde-Uyulacak-Usul-ve-Esaslar-Hakkinda-Teblig-Resmi-Gazetede-yayinlanmistir", "Tebliğ"],
    basvuru: ["Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ", "https://www.kvkk.gov.tr/Icerik/4109/Veri-Sorumlusuna-Basvuru-Usul-ve-Esaslari-Hakkinda-Teblig-Resmi-Gazetede-yayinlanmistir", "Tebliğ"],
    cerez: ["KVKK Çerez Uygulamaları Hakkında Rehber", "https://kvkk.gov.tr/SharedFolderServer/CMSFiles/fb193dbb-b159-4221-8a7b-3addc083d33f.pdf", "Rehber"],
    aktar: ["Kişisel Verilerin Yurt Dışına Aktarılmasına İlişkin Yönetmelik", "https://www.resmigazete.gov.tr/eskiler/2024/07/20240710-2.htm", "Yönetmelik"],
    tuketici: ["6502 sayılı Tüketicinin Korunması Hakkında Kanun", "https://tuketici.ticaret.gov.tr/data/6401f7ae13b876ad78bc841c/Kanun%20Son.pdf", "Kanun"],
    ticaret: ["6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun", "https://www.tbmm.gov.tr/Yasama/Kanun/f72877be-af99-037b-e050-007f01005610", "Kanun"],
    eticaret: ["Elektronik Ticaret Aracı Hizmet Sağlayıcı ve Elektronik Ticaret Hizmet Sağlayıcılar Hakkında Yönetmelik", "https://www.resmigazete.gov.tr/eskiler/2022/12/20221229-5.htm", "Yönetmelik"],
    mesafe: ["Mesafeli Sözleşmeler Yönetmeliği", "https://tuketici.ticaret.gov.tr/data/5e819a8e13b876a1b04c7a4a/Mesafeli%20S%C3%B6zle%C5%9Fmeler%20Y%C3%B6netmeli%C4%9Fi.pdf", "Yönetmelik"],
    mesaferehber: ["Ticaret Bakanlığı mesafeli sözleşmeler rehberi", "https://tuketici.ticaret.gov.tr/yayinlar/tuketici-bilgi-rehberi/mesafeli-sozlesmeler-hakkinda-bilgilendirme", "Rehber"],
    borclar: ["6098 sayılı Türk Borçlar Kanunu", "https://mevzuat.adalet.gov.tr/mevzuat/103273", "Kanun"],
    fikir: ["5846 sayılı Fikir ve Sanat Eserleri Kanunu", "https://teftis.ktb.gov.tr/TR-263566/5846-sayili-fikir-ve-sanat-eserleri-kanunu.html", "Kanun"],
    ayip: ["Ticaret Bakanlığı ayıplı mal ve hizmetler rehberi", "https://tuketici.ticaret.gov.tr/yayinlar/tuketici-bilgi-rehberi/ayipli-mal-ve-hizmetler-hakkinda-bilgilendirme", "Rehber"],
    heyet: ["Tüketici hakem heyetlerine ilişkin bilgilendirme", "https://tuketici.ticaret.gov.tr/yayinlar/tuketici-hakem-heyetleri-bilgi-belgeler/tuketici-hakem-heyetlerine-iliskin-bilgilendirme-metni", "Rehber"],
  };
  const policies = {
    guvenlik: {
      title: "Gıda Güvenliği Politikası",
      updated: '2026-12-11',
      sections: [
        ["Gıda güvenliği yaklaşımımız", "Gıda güvenliği, ekonomik erişimin ve israfı önlemenin önünde gelir. Planlanan paketlere yalnız tüketime uygunluğu ve saklama geçmişi doğrulanabilen gün sonu ürünleri alınabilir.", ["gida"]],
        ["İşletme kabulü ve hijyen", "Başvurular açıldığında işletme türüne göre kayıt veya onay durumu, izlenebilirlik, personel hijyeni, temizlik ve güvenli hazırlama koşulları değerlendirilecek. Çiğ ve tüketime hazır gıdalar ayrılmalı, temas yüzeyleri temiz tutulmalıdır.", ["hijyen", "rehber"]],
        ["Saklama ve soğuk zincir", "İşletme, ürünün gerektirdiği sıcaklığı hazırlıktan teslim anına kadar korumalıdır. Soğuk zinciri veya saklama geçmişi doğrulanamayan ürünler kabul ölçütlerini karşılamaz.", ["hijyen"]],
        ["STT ve TETT", "Son Tüketim Tarihi (STT) güvenilirlikle ilgilidir. STT’si geçmiş ürünler tüketilmemeli ve satışa sunulmamalıdır. Tavsiye Edilen Tüketim Tarihi (TETT), uygun saklama koşullarında beklenen kaliteyi ifade eder. Planlanan SonLokma paketlerinde tarihi geçmiş ürünlere yer verilmez.", ["tarih", "etiket"]],
        ["İçerik, alerjen ve çapraz bulaşma", "İşletme, içeriği ve alerjenleri ürün bazında bildirmelidir. Ortak ekipman ve yüzeylerde çapraz bulaşma riski ayrıca değerlendirilir. Katalogdaki olası alerjenler doğrulanmış tarif bilgisi değildir. Alerjiniz varsa tüketmeden önce içerik ve çapraz temas bilgisini işletmeden doğrulayın.", ["etiket"]],
        ["Ambalajlama, teslim ve sorumluluk", "İşletme gıdaya temasa uygun, temiz ve sağlam ambalaj kullanmalı, saklama talimatını ve teslim aralığını paylaşmalıdır. Gıda işletmecisi kendi faaliyet alanındaki gıda güvenliğinden sorumludur. SonLokma, ürün bilgilerini incelemenize ve sorunları bildirmenize yardımcı olur. SonLokma üzerinden fiziksel denetim veya güvenlik onayı sunulmuyor.", ["gida", "rehber"]],
        ["Gıda güvenliği bildirimleri", "Şüpheli ürünü tüketmeyin. İşletmeye ulaşın ve ambalajı, etiket bilgisini ve varsa teslim belgesini saklayın. Resmî ihbar ve şikâyetler ALO 174 Gıda Hattına iletilebilir.", ["alo"]],
      ],
    },
    surdurulebilirlik: {
      title: "Sürdürülebilirlik Politikası",
      updated: '2026-12-11',
      sections: [
        ["Sürdürülebilirlik vizyonumuz", "Güvenli gıdaya ekonomik erişimi desteklemeyi, yerel işletmelerle çalışmayı ve çevresel etkileri azaltmayı hedefliyoruz.", ["cevre"]],
        ["İsrafı kaynağında önleme", "Üretim ve porsiyon planlamasıyla fazla gıdanın oluşumunu önlemek ilk adımdır. Elde kalan güvenli gün sonu ürünlerini değerlendirmek döngüsel ekonomi yaklaşımımızın bir parçasıdır. Kullanıcıların ihtiyaçları kadar paket seçmesini ve ürünleri uygun koşullarda saklamasını teşvik ediyoruz.", ["atik", "ska12"]],
        ["Yerel işletmeler, öğrenciler ve dayanışma", "SonLokma, yerel işletmelerin gün sonu ürünlerini değerlendirmesini ve öğrencilerin ekonomik gıdaya erişmesini destekler. Askıda Paket, paket odaklı bir dayanışma modelidir. Destek işlemleri henüz açılmamıştır.", ["ska2", "ska11"]],
        ["Ambalaj ve atık ayrıştırma", "Gıda güvenliğini koruyan, gereksiz malzeme kullanımını azaltan ve yerel toplama sistemine uygun ambalajları tercih etmeyi hedefliyoruz. Organik atık ile ambalaj atığı, yerel toplama koşulları ve ilgili yükümlülüklere göre kaynağında ayrıştırılmalıdır.", ["ambalaj", "sifir", "atik"]],
        ["Ölçüm ve sürekli iyileştirme", "Hizmet açıldığında değerlendirilen ürün miktarı, ambalaj kullanımı ve atık ayrıştırma göstergelerini yöntem ve kapsamıyla birlikte izlemeyi hedefliyoruz. Yayımlanmış çevresel etki ölçümü bulunmuyor. BM amaçları politika hedeflerimize yön veren gönüllü referanslardır.", ["ska12", "ska13"]],
      ],
    },
    gizlilik: {
      title: "Gizlilik ve Kişisel Veriler",
      updated: '2026-12-11',
      sections: [
        ["Gizlilik yaklaşımı ve kimlik", "SonLokma, geri bildirimde gerekli olan en az bilgiyi paylaşmanızı ister. İşletmeci ve veri sorumlusu kimliği kesinleştirildiğinde unvan, adres ve başvuru kanalları burada duyurulacaktır. Bu bölümde kişisel bilgilerinizi nasıl kullandığımızı açıklıyoruz.", ["kvkk", "aydin"]],
        ["İletişim bilgilerinizin kullanımı", "Bize Yazın formundaki adınız, soyadınız, e-posta adresiniz, konu, başlık ve mesajınız talebinizi değerlendirmek ve yanıtlamak için kullanılır. Şifre, kimlik, öğrenci belgesi veya kart bilgisi göndermeyin.", ["kvkk", "aydin"]],
        ["Üyelik, öğrenci doğrulaması ve işletmeler", "Öğrenci üyeliği kayıt tamamlanınca onaylanır. Belge yüklemek isteğe bağlıdır. Gönderdiğiniz PDF özel depoda saklanır ve üyelik kararını etkilemez."],
        ["Sipariş, ödeme ve Askıda Paket", "Paket seçimi ve ödeme adımları gerçek bir satın alma veya bağış oluşturmaz. Kart bilgisi alınmaz. Askıda Paket’te destekçinin adı öğrenciyle paylaşılmaz."],
        ["Çerezler, harita ve barındırma", "Analiz veya reklam çerezi kullanmıyoruz. Bandırma haritası yerel OpenStreetMap verisiyle çizilir. Kaynak bağlantısı ilgili sağlayıcının sitesini açar. Canlı barındırma sağlayıcısı ve sunucu günlüklerinin kapsamı yayın öncesi doğrulanacaktır.", ["cerez"]],
        ["Aktarım, saklama ve silme", "Harici bağlantılar ve e-posta, ilgili hizmet sağlayıcılarının altyapısını kullanabilir. Alıcılar, veri merkezleri ve varsa yurt dışı aktarım mekanizması fiilî hizmete göre belirlenecektir. Veri kategorilerine göre saklama, silme ve erişim kuralları kesinleştirilir. Aydınlatma bilgilendirme yükümlülüğüdür. Hukuki sebep açık rıza ise rıza ayrı olarak alınır.", ["kvkk", "aktar", "aydin"]],
        ["Haklarınız ve iletişim", "Kanun’un 11. maddesi, veri işlenip işlenmediğini ve işleme amacını öğrenme, bilgi isteme, aktarılan üçüncü kişileri bilme, düzeltme veya şartları oluştuğunda silme isteme, bu işlemlerin alıcılara bildirilmesini isteme, aleyhe otomatik sonuca itiraz etme ve zararın giderilmesini talep etme haklarını düzenler. Genel sorular için demo@example.invalid adresine yazabilirsiniz. Kanuni başvuru kanalları veri sorumlusu kimliğiyle birlikte duyurulacaktır.", ["kvkk", "basvuru"]],
      ],
    },
    kosullar: {
      title: "Kullanım Koşulları",
      updated: '2026-12-11',
      sections: [
        ["Hizmet kapsamı ve hukuki rol", "SonLokma, üniversite öğrencilerini yerel işletmelerin gün sonu paketleriyle buluşturmayı hedefler. Rezervasyon ve ödeme işlemleri kullanıma açık değildir. Satıcı veya aracı hizmet sağlayıcı sıfatı ve sözleşmenin tarafları, canlı hizmet modeli kesinleştiğinde açıklanacaktır.", ["ticaret", "eticaret", "borclar"]],
        ["Kullanıcılar, üyelik ve hesap güvenliği", "Öğrenciler, işletmeler ve gönüllüler için hizmetler planlanıyor. İş ortaklığı başvuruları kapalıdır. Kullanıcılar hesap bilgilerini güncel tutmalı ve erişim bilgilerini korumalıdır. İşletmeler içerik, alerjen, fiyat, stok ve teslim bilgilerini güncel tutmalıdır.", ["tuketici"]],
        ["Paket ayırtma, ödeme ve teslim", "Mevcut ön izlemeler rezervasyon, ödeme veya satış oluşturmaz. Hizmet açıldığında paket içeriği, toplam fiyat, ödeme koşulları, teslim noktası ve teslim aralığı işlem öncesinde bildirilecektir. Gerekli ön bilgilendirme ve mesafeli satış sözleşmesi işlem akışında ayrıca sunulacaktır.", ["mesafe", "mesaferehber"]],
        ["İptal, iade ve cayma hakkı", "İptal ve iade, işlemin koşulları ve uygulanabilir tüketici mevzuatına göre değerlendirilir. Çabuk bozulabilen veya son kullanma tarihi geçebilecek malların teslimine ilişkin sözleşmeler, Mesafeli Sözleşmeler Yönetmeliği’nin 15. maddesindeki cayma hakkı istisnasına girebilir.", ["mesafe", "mesaferehber"]],
        ["Ayıplı, yanlış veya eksik ürün", "Cayma istisnası ayıplı mala ilişkin hakları ortadan kaldırmaz. Tüketici, kanuni şartlara göre sözleşmeden dönme, bedel indirimi, ücretsiz onarım veya ayıpsız misliyle değiştirme haklarını kullanabilir. Yanlış veya eksik teslimde işlem belgeleriyle birlikte ilgili tarafa başvurulabilir.", ["tuketici", "ayip"]],
        ["Askıda Paket ve anonimlik", "Askıda Paket, uygun paketlere erişim için planlanan bir destek modelidir. Destek ödemeleri henüz açılmamıştır. Anonimlik, destekçinin adının yararlanan öğrenciye görünmesine ilişkin tercihtir. İleride uygulanacak hak sahipliği ve teslim kuralları hizmet açıldığında açıklanır."],
        ["Kullanım ve fikrî mülkiyet", "Kullanıcılar siteyi hukuka uygun kullanmalı ve başkalarının haklarına saygı göstermelidir. Kimliğe bürünme, yanıltıcı ürün bildirimi ve sistemin işleyişine müdahale yasaktır. Site içeriğindeki haklar ilgili hak sahiplerine aittir.", ["fikir", "borclar"]],
        ["Uyuşmazlıklar, iletişim ve güncellemeler", "Genel sorular için demo@example.invalid adresini kullanabilirsiniz. Tüketici uyuşmazlıklarında yürürlükteki görev ve başvuru kuralları uyarınca tüketici hakem heyetleri veya tüketici mahkemelerine başvurulabilir. Koşullar güncellendiğinde bu ekranda yeni tarih gösterilir.", ["tuketici", "heyet"]],
      ],
    },
    "askida": {
      "title": "Bir paket, büyük bir dayanışma.",
      "intro": "Askıda Paket, üniversite öğrencilerinin uygun fiyatlı gıdaya erişimini desteklemek ve dayanışmayı güçlendirmek amacıyla oluşturulan SonLokma paylaşım modelidir. Bıraktığınız her paket, bir öğrencinin gününe güzel bir fırsat katmayı hedefler.",
      "sections": [
        [
          "Askıda Paket nedir?",
          "Gönüllülerin öğrencilere yönelik yiyecek paketlerine destek verebilmesi için tasarlanan paylaşım modelidir."
        ],
        [
          "Nasıl destek olabilirsiniz?",
          "Askıda Paket bölümünde ürün ve adet seçimini, toplam tutarı ve ödeme adımlarını ön izleyebilirsiniz. Destek ödemeleri henüz açılmamıştır."
        ],
        [
          "Askıda Paket’ten kimler yararlanabilir?",
          "Üniversite öğrencileri okul e-posta adresleriyle kayıt olabilir. Paket ayırtmak için öğrenci belgesi gerekmez."
        ],
        [
          "Paketler nasıl değerlendirilir?",
          "Tüketime uygun paketler işletmeden teslim alınır. İçerik, saklama ve alerjen bilgileri işletme tarafından doğrulanmalıdır.",
          [
            "@guvenlik"
          ]
        ],
        [
          "Anonim destek seçeneği",
          "Anonimlik tercihi ödeme ön izlemesinin Askıda Paket adımında yapılır. Tercih, destekçinin adının paketten yararlanan öğrenciye gösterilip gösterilmeyeceğini belirler."
        ],
        [
          "Gizlilik ve kişisel verilerin korunması",
          "Mevcut ön izleme destekçi adı veya ödeme bilgisi toplamaz.",
          [
            "@gizlilik",
            "$kvkk"
          ]
        ]
      ],
      "actions": [
        [
          "Askıda Paket Bırak",
          "paket.html#askida-paket"
        ]
      ]
    },
    "iade": {
      "title": "İptal ve İade Talebi",
      "intro": "SonLokma deneyiminizde karşılaştığınız sorunların değerlendirilmesini önemsiyoruz. Paketinizle ilgili iptal, eksik ürün, yanlış teslimat veya ödeme kaynaklı sorunlarda bizimle iletişime geçebilirsiniz.",
      "sections": [
        [
          "Paket iptali",
          "SonLokma’da ücret alınmadığı için para iadesi yapılmaz. Gerçek bir mesafeli satışta çabuk bozulabilen veya son kullanma tarihi çabuk geçebilecek ürünler cayma hakkı istisnasına girebilir.",
          [
            "$mesafe",
            "$mesaferehber"
          ]
        ],
        [
          "İşletmenin paketi hazırlayamaması",
          "İşletmeden gelen bildirimi saklayın. Gerçek bir satış söz konusuysa ifa ve olası iade koşulları, işlemin taraflarına ve uygulanabilir hükümlere göre değerlendirilir.",
          [
            "$tuketici",
            "$mesafe"
          ]
        ],
        [
          "Yanlış veya eksik ürün teslimi",
          "Teslim edilen içeriği sipariş özetiyle karşılaştırın. Gerçek alışverişlerde farklı veya eksik teslimi satıcıya bildirin ve işlem belgelerini saklayın.",
          [
            "$tuketici"
          ]
        ],
        [
          "Ayıplı veya tüketime uygun olmayan ürün",
          "Şüpheli ürünü tüketmeyin. Cayma hakkı istisnası, ayıplı mala ilişkin hakları ortadan kaldırmaz. Sözleşmeden dönme, bedel indirimi, ücretsiz onarım veya ayıpsız misliyle değişim hakları kanuni şartları sağlandığında kullanılabilir. Gıda güvenliği bildirimlerini ALO 174 Gıda Hattına iletebilirsiniz.",
          [
            "$tuketici",
            "$ayip",
            "$alo"
          ]
        ],
        [
          "Teslim alma sırasında yaşanan sorunlar",
          "Teslim noktasını veya saat aralığını işletmeyle kontrol edin. Kapalı işletme, ulaşılamayan teslim noktası veya teslim edilemeyen paket hakkında hangi adımda sorun yaşadığınızı iletin."
        ],
        [
          "Ödeme kaynaklı sorunlar",
          "Ödeme ekranında ücret alınmaz. Geri bildirimde gördüğünüz adımı belirtin. Kart numarası, CVV veya banka şifresi paylaşmayın."
        ],
        [
          "Askıda Paket işlemlerine ilişkin talepler",
          "Paket seçimi, ödeme ön izlemesi veya anonimlik hakkında yazarken işlem türünü Askıda Paket olarak seçebilirsiniz."
        ]
      ]
    },
    "teslim": {
      "title": "Lezzetinize ulaşmak çok kolay.",
      "intro": "Paket seçiminden teslim almaya kadar tüm adımları inceleyebilirsiniz. Ücret alınmaz ve teslimat yapılmaz.",
      "steps": [
        [
          "Fırsatları keşfedin",
          "Fırsatlar sayfasından ürünleri, işletmeleri, fiyatları ve paket içeriklerini inceleyin."
        ],
        [
          "Paketinizi seçin",
          "Beğendiğiniz SonLokma paketinin detaylarını inceleyin ve Paket Ayırt seçeneğine geçin."
        ],
        [
          "Sipariş bilgilerinizi kontrol edin",
          "Paket adedini, işletme bilgilerini ve toplam tutarı kontrol edin."
        ],
        [
          "Ödeme adımlarını inceleyin",
          "Sipariş özetini ve ödeme koşullarını kontrol edin."
        ],
        [
          "Paketinizi teslim alın",
          "İşletmenin belirttiği teslim alma konumunu ve saat aralığını kontrol ederek teslim alma sürecini tamamlayın."
        ]
      ],
      "sections": [
        [
          "Teslim noktası ve saatleri",
          "Paketler işletmeden teslim alınır. Doğrulanmış konum ve teslim aralığı hizmet açıldığında sipariş özetinde paylaşılacaktır. Harita işaretçileri teslim noktası değildir."
        ],
        [
          "Saklama ve tüketim",
          "Teslimde ambalajı ve içeriği kontrol edin. Ürün etiketindeki saklama ve tüketim talimatlarını izleyin.",
          [
            "@guvenlik"
          ]
        ],
        [
          "Teslim alma, iptal ve iade sorunları",
          "Bir aksaklık yaşarsanız ilgili işletmeyle görüşün. Deneyiminizi Bize Yazın formundan paylaşabilir, tüketici hakları için İptal ve İade Talebi bölümüne bakabilirsiniz.",
          [
            "Yardım ve Destek=iletisim.html#musteri-destek",
            "@iade"
          ]
        ]
      ],
      "actions": [
        [
          "Fırsatları Keşfet",
          "firsatlar.html"
        ],
        [
          "Paket Ayırt",
          "paket.html#paket-ayirt"
        ]
      ]
    },
    "sss": {
      "title": "Sıkça Sorulan Sorular",
      "groups": [
        [
          "SonLokma Hakkında",
          [
            [
              "SonLokma nedir?",
              "Üniversite öğrencilerini yerel işletmelerin gün sonu yiyecek paketleriyle buluşturmayı hedefleyen bir girişimdir."
            ],
            [
              "SonLokma nasıl çalışır?",
              "İşletme, gün sonunda tüketime uygun ürünleri paketler. Öğrenci seçtiği paketi işletmeden alır.",
              [
                "Fırsatlar=firsatlar.html"
              ]
            ],
            [
              "SonLokma hangi bölgelerde hizmet verir?",
              "İlk hizmet bölgesi olarak Balıkesir’in Bandırma ilçesi planlanıyor. Henüz aktif hizmet bölgesi duyurulmamıştır."
            ],
            [
              "Ürünler neden daha uygun fiyatlıdır?",
              "Gün sonu ürünlerini indirimli paket olarak sunmak hedeflenir."
            ]
          ]
        ],
        [
          "Üyelik ve Öğrenci Doğrulama",
          [
            [
              "Kimler SonLokma üzerinden paket ayırtabilir?",
              "SonLokma üniversite öğrencilerine yöneliktir. Rezervasyon henüz açılmamıştır.",
              [
                "Paket Ayırt=paket.html#paket-ayirt"
              ]
            ],
            [
              "Öğrenci üyeliği için belge gerekli mi?",
              "Öğrenci üyeliği kayıt tamamlanınca onaylanır. Belge yüklemek isteğe bağlıdır. Gönderdiğiniz PDF özel depoda saklanır ve üyelik kararını etkilemez."
            ],
            [
              "Öğrenci olmayan kişiler SonLokma’ya nasıl destek olabilir?",
              "Askıda Paket öğrenci olmayan gönüllülere de yöneliktir. Destek ödemeleri henüz açılmamıştır.",
              [
                "@askida"
              ]
            ]
          ]
        ],
        [
          "Ürünler ve Gıda Güvenliği",
          [
            [
              "Gün sonu ürünleri nedir?",
              "Satış günü sonunda elde kalan ve tüketime uygunluğu işletme tarafından değerlendirilecek gıdalardır."
            ],
            [
              "Paketlerin içerisinde hangi ürünler bulunur?",
              "Pakete göre fırın ürünleri, öğünler veya tatlılar bulunabilir. Paket içeriğini ürün detayında inceleyebilirsiniz.",
              [
                "Fırsatlar=firsatlar.html"
              ]
            ],
            [
              "Alerjen bilgilerine nasıl ulaşabilirim?",
              "Ürün detayındaki olası alerjenleri inceleyin. Gerçek bir ürünü tüketmeden önce içeriği ve çapraz temas riskini işletmeyle doğrulayın."
            ],
            [
              "Ürünlerin güvenliği nasıl sağlanır?",
              "İşletme hijyen, saklama, tarih ve ambalaj koşullarını değerlendirir. Gıda güvenliği, erişilebilir fiyat ve israfı azaltma hedeflerinden önce gelir.",
              [
                "@guvenlik"
              ]
            ]
          ]
        ],
        [
          "Sipariş ve Ödeme",
          [
            [
              "Nasıl paket ayırtabilirim?",
              "Ürün detayından Paket Ayırt ekranına geçip adedi ve tutarı ön izleyebilirsiniz. Gerçek rezervasyon oluşturulmaz.",
              [
                "Paket Ayırt=paket.html#paket-ayirt"
              ]
            ],
            [
              "Paketimi nereden teslim alabilirim?",
              "Planlanan teslim noktası ilgili işletmedir. Harita işaretçileri doğrulanmış teslim adresi değildir.",
              [
                "@teslim"
              ]
            ],
            [
              "Teslim alma saatlerini nereden öğrenebilirim?",
              "Hizmet açıldığında işletmenin belirlediği teslim aralığı sipariş özetinde paylaşılacaktır."
            ],
            [
              "Paketimi zamanında teslim alamazsam ne olur?",
              "Gerçek bir işlemde teslim aralığı dolmadan işletmeyle iletişime geçin. Telafi veya iade koşulları işlemin durumuna göre değerlendirilir."
            ],
            [
              "İptal veya iade talebinde nasıl bulunabilirim?",
              "İptal ve İade Talebi bölümünden koşulları inceleyip hazır seçimlerle bir e-posta taslağı oluşturabilirsiniz.",
              [
                "@iade"
              ]
            ]
          ]
        ],
        [
          "Askıda Paket",
          [
            [
              "Askıda Paket nedir?",
              "Öğrencilerin uygun fiyatlı gıdaya erişimini desteklemeyi amaçlayan paylaşım modelidir.",
              [
                "@askida"
              ]
            ],
            [
              "Nasıl destek olabilirim?",
              "Askıda Paket ekranında ürün ve adet seçimini ön izleyebilirsiniz. Destek ödemeleri henüz açılmamıştır.",
              [
                "Askıda Paket=paket.html#askida-paket"
              ]
            ],
            [
              "Anonim olarak destek olabilir miyim?",
              "Ödeme ön izlemesinde, adınızın yararlanan öğrenciye gösterilmemesi için anonimlik tercihini seçebilirsiniz."
            ],
            [
              "Askıda Paket’ten kimler yararlanabilir?",
              "Model üniversite öğrencilerine yöneliktir. Yararlanma koşulları hizmet açıldığında duyurulacaktır."
            ]
          ]
        ],
        [
          "İş Ortaklığı ve İletişim",
          [
            [
              "İşletmemi SonLokma’ya nasıl dahil edebilirim?",
              "İş Ortaklığı bölümünden süreç hakkında bilgi alabilirsiniz. Başvurular henüz açılmamıştır.",
              [
                "İş Ortaklığı=iletisim.html#is-ortakligi"
              ]
            ],
            [
              "Hangi işletmeler iş ortaklığı başvurusunda bulunabilir?",
              "İş ortaklığı Bandırma’daki fırın, pastane, kafe, restoran ve benzeri yerel gıda işletmelerine yöneliktir."
            ],
            [
              "SonLokma ile nasıl iletişime geçebilirim?",
              "Önerilerinizi ve yaşadığınız sorunları Bize Yazın formundan iletebilirsiniz.",
              [
                "Müşteri destek formu=iletisim.html#musteri-destek"
              ]
            ]
          ]
        ]
      ]
    }
  };
  const title = policyDialog.querySelector('h2');
  title.tabIndex = -1;
  const policyNote = policyDialog.querySelector('#politika-notu');
  const copy = policyDialog.querySelector('[data-policy-copy]');
  const close = policyDialog.querySelector('button');
  let opener;
  let pressedOutside = false;


  function appendPolicyText(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function appendPolicyLink(parent, label, href) {
    const link = appendPolicyText(parent, 'a', label);
    link.href = href;
    if (/^https?:$/.test(link.protocol) && link.origin !== window.location.origin) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.classList.add('policy-dialog__external');
      link.setAttribute('aria-label', label + ' (yeni sekmede açılır)');
      appendPolicyText(link, 'span', '↗').setAttribute('aria-hidden', 'true');
    }
    return link;
  }

  function appendPolicyLinks(parent, links, buttons = false) {
    const group = document.createElement(buttons ? 'div' : 'ul');
    group.className = buttons ? 'policy-dialog__actions' : 'policy-dialog__sources';
    for (const [label, href] of links) {
      const row = buttons ? group : group.appendChild(document.createElement('li'));
      const link = appendPolicyLink(row, label, href);
      if (buttons) link.className = 'button button--primary';
    }
    parent.append(group);
  }

  function appendRefundForm() {
    const form = document.createElement('form');
    form.className = 'policy-refund';
    form.method = 'dialog';
    appendPolicyText(form, 'h3', 'Talep formu');
    appendPolicyText(form, 'p', 'Hazır seçimlerle bir e-posta taslağı hazırlayın. Gönderimi e-posta uygulamanızda siz tamamlarsınız.');
    const fields = [
      ['islem', 'İşlem türü', ['Paket Ayırt', 'Askıda Paket']],
      ['talep', 'Talep türü', ['İptal', 'İade']],
      ['neden', 'Talep nedeni', ['Teslim öncesi iptal', 'Paket hazırlanamadı', 'Yanlış veya eksik ürün', 'Ayıplı veya tüketime uygun olmayan ürün', 'Teslim alma sorunu', 'Ödeme sorunu', 'Askıda Paket talebi']],
      ['aciklama', 'Açıklama', ['Paketin iptal koşulları hakkında bilgi istiyorum.', 'Paket hazırlanamadı veya teslim edilemedi.', 'Paket içeriği özettekiyle eşleşmiyor.', 'Ürünün tüketime uygunluğuyla ilgili sorun yaşadım.', 'Ödeme ön izlemesi hakkında bilgi istiyorum.', 'Askıda Paket ön izlemesi hakkında bilgi istiyorum.']],
    ].map(([key, label, choices]) => {
      const field = document.createElement('div');
      const id = 'politika-iade-' + key;
      const caption = appendPolicyText(field, 'label', label);
      caption.htmlFor = id;
      const select = document.createElement('select');
      select.id = id;
      select.required = true;
      select.add(new Option('Seçin', ''));
      choices.forEach((choice) => select.add(new Option(choice, choice)));
      field.append(select);
      form.append(field);
      return [label, select];
    });
    const button = appendPolicyText(form, 'button', 'E-posta Taslağını Aç');
    button.className = 'button button--primary';
    button.type = 'submit';
    const status = appendPolicyText(form, 'p', '');
    status.setAttribute('role', 'status');
    form.addEventListener('change', () => status.replaceChildren());
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const subject = encodeURIComponent('SonLokma — İptal ve İade Talebi');
      const body = encodeURIComponent(fields.map(([label, select]) => `${label}: ${select.value}`).join('\r\n'));
      const draft = document.createElement('a');
      draft.href = `mailto:demo@example.invalid?subject=${subject}&body=${body}`;
      status.textContent = 'Taslak açılmazsa müşteri destek formunu kullanabilirsiniz. ';
      appendPolicyLink(status, 'Yardım ve Destek', 'iletisim.html#musteri-destek');
      draft.click();
    });
    copy.append(form);
  }

  function appendSupportAnswer(parent, body, references = []) {
    const paragraph = appendPolicyText(parent, 'p', body);
    if (!references.length) return;
    paragraph.append(' (');
    references.forEach((reference, index) => {
      if (index) paragraph.append(', ');
      if (reference.startsWith('$')) {
        appendPolicyLink(paragraph, ...officialSources[reference.slice(1)].slice(0, 2));
      } else if (reference.startsWith('@')) {
        const key = reference.slice(1);
        const labels = { askida: 'Askıda Paket', teslim: 'Sipariş ve Teslim Alma' };
        const button = appendPolicyText(paragraph, 'button', labels[key] ?? policies[key].title);
        button.type = 'button';
        button.className = 'policy-dialog__related';
        button.addEventListener('click', () => {
          renderPolicy(policies[key], key);
          policyDialog.scrollTop = 0;
          title.focus({ preventScroll: true });
        });
      } else {
        const [label, href] = reference.split('=');
        appendPolicyLink(paragraph, label, href);
      }
    });
    paragraph.append(')');
  }

  function renderPolicy(policy, key) {
    title.textContent = policy.title;
    copy.replaceChildren();
    policyDialog.setAttribute('data-corporate-policy', '');
    policyNote.hidden = !policy.updated;
    policyNote.replaceChildren();
    if (policy.updated) {
      const date = new Date(policy.updated + 'T12:00:00Z');
      const readableDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'Europe/Istanbul' }).format(date);
      policyNote.textContent = 'Son güncelleme ';
      appendPolicyText(policyNote, 'time', readableDate).dateTime = policy.updated;
      const sources = new Set();
      for (const [index, [heading, body, references = []]] of policy.sections.entries()) {
        appendPolicyText(copy, 'h3', `${index + 1}. ${heading}`);
        const paragraph = appendPolicyText(copy, 'p', body);
        if (references.length) paragraph.append(' (');
        for (const [position, reference] of references.entries()) {
          if (position) paragraph.append(', ');
          const [label, href] = officialSources[reference];
          appendPolicyLink(paragraph, label, href);
          sources.add(reference);
        }
        if (references.length) paragraph.append(')');
      }
      appendPolicyText(copy, 'h3', 'Hukuki Dayanaklar ve Resmî Kaynaklar');
      appendPolicyLinks(copy, [...sources].map((key) => {
        const [label, href, type] = officialSources[key];
        return [`${label} · ${type}`, href];
      }));
    } else {
      if (policy.intro) appendPolicyText(copy, 'p', policy.intro);
      if (policy.steps) {
        const list = document.createElement('ol');
        list.className = 'policy-dialog__steps';
        copy.append(list);
        for (const [heading, body] of policy.steps) {
          const row = list.appendChild(document.createElement('li'));
          appendPolicyText(row, 'h3', heading);
          appendPolicyText(row, 'p', body);
        }
      }
      for (const [heading, body, references] of policy.sections ?? []) {
        appendPolicyText(copy, 'h3', heading);
        appendSupportAnswer(copy, body, references);
      }
      for (const [heading, questions] of policy.groups ?? []) {
        appendPolicyText(copy, 'h3', heading);
        for (const [question, answer, references] of questions) {
          const details = copy.appendChild(document.createElement('details'));
          appendPolicyText(details, 'summary', question);
          appendSupportAnswer(details, answer, references);
        }
      }
    }
    if (key === 'iade') appendRefundForm();
    if (policy.actions) appendPolicyLinks(copy, policy.actions, true);
  }

  for (const trigger of document.querySelectorAll('[data-policy][aria-controls="politika-penceresi"]')) {
    const policy = policies[trigger.dataset.policy];
    if (!policy) continue;
    if (trigger instanceof HTMLButtonElement) trigger.disabled = false;
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      renderPolicy(policy, trigger.dataset.policy);
      opener = trigger;
      pressedOutside = false;
      trigger.focus({ preventScroll: true });
      policyDialog.showModal();
      policyDialog.scrollTop = 0;
    });
  }
  const requestedPolicy = new URLSearchParams(location.search).get('politika');
  if (requestedPolicy === 'kosullar' || requestedPolicy === 'gizlilik') {
    document.querySelector(`.footer-policy[data-policy="${requestedPolicy}"]`)?.click();
  }

  function outsidePolicy(event) {
    const { left, right, top, bottom } = policyDialog.getBoundingClientRect();
    return event.target === policyDialog
      && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom);
  }

  policyDialog.addEventListener('pointerdown', (event) => { pressedOutside = outsidePolicy(event); });
  policyDialog.addEventListener('click', (event) => {
    if (pressedOutside && outsidePolicy(event)) policyDialog.close();
    pressedOutside = false;
  });
  policyDialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const last = [...policyDialog.querySelectorAll('a[href], button:enabled, select:enabled, summary')]
      .filter((element) => element.getClientRects().length).at(-1);
    if (event.shiftKey ? [title, close].includes(document.activeElement) : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : close).focus();
    }
  });
  policyDialog.addEventListener('close', () => {
    if (policyDialog.open) return;
    copy.replaceChildren();
    if (document.activeElement === document.body || policyDialog.contains(document.activeElement)) {
      opener?.focus({ preventScroll: true });
    }
  });
}

// Bağlantılar parçayı değiştirir. Geçerli görünüm geri/ileri ile de güncellenir.
const viewSwitch = document.querySelector('.view-switch');
if (viewSwitch) {
  const viewLinks = viewSwitch.querySelectorAll('a');
  function syncOffersView() {
    const activeHash = location.hash === '#harita' ? '#harita' : '#liste';
    for (const link of viewLinks) {
      if (link.hash === activeHash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  syncOffersView();
  window.addEventListener('hashchange', syncOffersView);
}

async function readCatalogData(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Katalog yüklenemedi.');
  return response.json();
}

function notifyPackageChange() {
  // Diğer sekmeler miktarı doğrudan sunucudan tekrar okur.
  try {
    const channel = new BroadcastChannel('sonlokma-packages');
    channel.postMessage('refresh');
    channel.close();
  } catch { /* Desteklenmeyen tarayıcılarda odak ve zamanlayıcı çalışır. */ }
}

function loadSonLokmaCatalog() {
  if (location.protocol !== 'file:') {
    return Promise.all([readCatalogData('data/urunler.json'), readCatalogData('data/isletmeler.json'),
      import('./orders.js').then(module => module.publishedPackages()).catch(() => [])
    ]).then(([catalog, shops, published]) => {
      const products = new Map(catalog.map(product => [product.id, product]));
      for (const row of published) {
        const base = products.get(row.id);
        if (!shops.some(shop => shop.id === row.isletmeId) || (base && base.isletmeId !== row.isletmeId)) continue;
        const shop = shops.find(entry => entry.id === row.isletmeId);
        if (!shop.urunIdleri.includes(row.id)) shop.urunIdleri.push(row.id);
        const photo = typeof row.photo === 'string' && row.photo.length < 700000 && /^\/9j\/[a-zA-Z0-9+/]+=*$/.test(row.photo)
          ? 'data:image/jpeg;base64,' + row.photo : null;
        const image = /^assets\/image\/[\p{L}\d_/.\-]+\.(?:webp|png|jpe?g)$/iu.test(row.gorsel)
          && !row.gorsel.includes('..') ? row.gorsel : base?.gorsel;
        products.set(row.id, {
          ...base, ...row, gorsel: photo || image || 'assets/image/logo/SonLokma_Yazisiz.png',
          alt: row.alt || base?.alt || row.ad,
          gorselGenislik: base?.gorselGenislik || 1200, gorselYukseklik: base?.gorselYukseklik || 900,
          icerikler: row.icerikler?.length ? row.icerikler : base?.icerikler || [],
          olasiAlerjenler: row.olasiAlerjenler || base?.olasiAlerjenler,
        });
      }
      return [[...products.values()], shops];
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'data/katalog-yerel.js';
    script.onload = () => resolve(globalThis.sonLokmaYerelKatalog);
    script.onerror = () => reject(new Error('Yerel katalog yüklenemedi.'));
    document.head.append(script);
  });
}

const priceFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatPrice = (value) => Number.isFinite(value) ? priceFormat.format(value) + ' TL' : 'Bilgi mevcut değil';

function businessAddressLabel(business) {
  return !business || business.adresDogrulamaDurumu === 'doğrulandı' ? 'İşletme adresi' : 'Konum (teslimat yapılmaz)';
}

function businessAddress(business) {
  return business?.adres || 'Adres bilgisi mevcut değil.';
}

async function catalogAddressById(id, forOrder = false) {
  if (typeof id !== 'string' || !id) return null;
  try {
    const [, businesses] = await loadSonLokmaCatalog();
    const record = businesses.find((item) => item.id === id);
    if (!record) return null;
    const address = businessAddress(record);
    return forOrder && record.adresDogrulamaDurumu !== 'doğrulandı' ? address + ' (teslimat yapılmaz)' : address;
  } catch {
    return null;
  }
}

function initProductDialog(dialog) {
  const closeButton = dialog.querySelector('.product-dialog__close');
  const reserveLink = dialog.querySelector('a');
  const claimButton = dialog.querySelector('[data-claim]');
  const price = dialog.querySelector('.opportunity-price');
  const reserveHref = (id) => `paket.html?${new URLSearchParams({ urun: id })}#paket-ayirt`;
  let opener;
  let pressedBackdrop = false;

  function setText(root, selector, value) {
    root.querySelector(selector).textContent = value;
  }

  function fillProduct(root, product, business) {
    const image = root.querySelector('img');
    image.width = product.gorselGenislik;
    image.height = product.gorselYukseklik;
    image.alt = product.alt;
    image.src = product.gorsel;
    setText(root, '.opportunity-category', product.kategori);
    setText(root, '.opportunity-business', business.ad);
    setText(root, '.opportunity-price', formatPrice(product.fiyat));
  }

  function showProduct(product, business, button, donation = null) {
    dialog.dataset.sku = product.id;
    fillProduct(dialog, product, business);
    price.hidden = false;
    reserveLink.hidden = Boolean(donation);
    if (claimButton) {
      claimButton.hidden = !donation;
      claimButton.onclick = null;
      dialog.querySelector('.claim-pickup').hidden = !donation;
      dialog.querySelector('.claim-pickup input').disabled = !donation;
    }
    if (donation) {
      dialog.dataset.donation = donation.id;
      price.textContent = '0 TL';
      reserveLink.removeAttribute('href');
      setText(dialog, '.opportunity-category', 'Askıda Paket · ' + product.kategori);
      const input = dialog.querySelector('.claim-pickup input');
      const first = () => Math.ceil(Math.max(Date.now(), Date.parse(donation.startsAt)) / pickupMinuteMs) * pickupMinuteMs;
      const last = Math.floor(Date.parse(donation.endsAt) / pickupMinuteMs) * pickupMinuteMs;
      const day = pickupDate.format(last);
      const singleDay = pickupDate.format(first()) === day;
      const localMinute = t => (singleDay ? '' : pickupDate.format(t) + 'T') + pickupClockFormat.format(t).replace('.', ':');
      input.type = singleDay ? 'time' : 'datetime-local';
      input.value = '';
      input.min = localMinute(first());
      input.max = localMinute(last);
      input.setCustomValidity('');
      input.oninput = () => input.setCustomValidity('');
      setText(dialog, '#claim-window', pickupLabel(first()) + ' – ' +
        (singleDay ? pickupClockFormat.format(last).replace(':', '.') : pickupLabel(last)) + ' (Türkiye saati)');
      claimButton.onclick = () => {
        const time = Date.parse((singleDay ? day + 'T' : '') + input.value + ':00+03:00');
        input.min = localMinute(first());
        input.setCustomValidity(time >= first() && time <= last ? '' : 'Uygun bir teslim alma tarihi ve saati seç.');
        if (!input.reportValidity()) return;
        dialog.close();
        donation.claim(new Date(time).toISOString());
      };
    } else {
      delete dialog.dataset.donation;
      reserveLink.href = reserveHref(product.id);
    }
    setText(dialog, '#product-dialog-title', product.ad);
    setText(dialog, '#product-dialog-description', product.uzunAciklama);
    const allergens = product.olasiAlerjenler?.trim();
    setText(dialog, '.product-dialog__allergens p', allergens ? `Olası: ${allergens}` : 'Bilgi mevcut değil');
    dialog.querySelector('.product-dialog__contents').replaceChildren(...product.icerikler.map((content) => {
      const item = document.createElement('li');
      item.textContent = content;
      return item;
    }));
    opener = button;
    pressedBackdrop = false;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function isBackdrop(event) {
    const bounds = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom);
  }

  dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = isBackdrop(event); });
  dialog.addEventListener('click', (event) => {
    if (pressedBackdrop && isBackdrop(event)) dialog.close();
    pressedBackdrop = false;
  });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const action = reserveLink.hidden ? claimButton : reserveLink;
    const last = event.shiftKey ? closeButton : action;
    if (document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? action : closeButton).focus();
    }
  });

  return { showProduct, fillProduct, setText, reserveHref };
}

const opportunityGrid = document.querySelector('#firsat-sonuclari .opportunity-grid');
if (opportunityGrid) {
  const filters = document.querySelector('.opportunity-filters');
  const status = document.querySelector('.opportunity-status');
  const template = document.getElementById('opportunity-card-template');
  const { showProduct, fillProduct, setText, reserveHref } = initProductDialog(document.querySelector('.product-dialog'));

  document.getElementById('askida-paketler').addEventListener('donation-details', event => {
    const { product, shop, donation } = event.detail;
    showProduct(product, shop, event.target, donation);
  });

  async function renderCatalog() {
    status.textContent = 'Ürünler yükleniyor…';
    try {
      const [products, businesses] = await loadSonLokmaCatalog();
      const businessById = new Map(businesses.map((business) => [business.id, business]));
      function createOfferCard(product) {
        const business = businessById.get(product.isletmeId);
        const card = template.content.firstElementChild.cloneNode(true);
        const imageButton = card.querySelector('[data-product-details]');
        card.hidden = true;
        card.dataset.category = product.kategori;
        fillProduct(card, product, business);
        setText(card, 'h3', product.ad);
        setText(card, '.opportunity-card__description', product.kisaAciklama);
        imageButton.setAttribute('aria-label', product.ad + ' paketinin detaylarını gör');
        imageButton.addEventListener('click', () => showProduct(product, business, imageButton));
        const link = card.querySelector('[data-reserve-package]');
        link.href = reserveHref(product.id);
        link.setAttribute('aria-label', 'Paket Ayırt: ' + product.ad);
        return card;
      }
      const cards = products.map(createOfferCard);
      opportunityGrid.replaceChildren(...cards);
      const buttons = [...filters.querySelectorAll('button[data-category]')];
      const filterMap = initBusinessMap(products, businessById, showProduct);
      let category = '';
      let availability;
      const matches = product => availability?.[product.id] === product.isletmeId &&
        (!category || product.kategori === category);

      function filterCatalog() {
        let visibleCount = 0;
        for (const [index, product] of products.entries()) {
          const visible = matches(product);
          cards[index].hidden = !visible;
          if (visible) visibleCount++;
        }
        status.textContent = visibleCount ? 'Ürünler: ' + visibleCount : 'Bu kategoride paket bulunamadı.';
        if (!availability) status.textContent = 'Paket müsaitliği kontrol edilemedi.';
        filterMap(matches);
        const dialog = document.querySelector('.product-dialog[open]:not([data-donation])');
        if (dialog && !products.some(p => p.id === dialog.dataset.sku && matches(p))) dialog.close();
      }

      filters.addEventListener('click', (event) => {
        const selected = event.target.closest('button[data-category]');
        if (!selected) return;
        category = selected.dataset.category;
        buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === selected)));
        filterCatalog();
      });
      filters.hidden = false;
      const { availablePackages, watchAvailability } = await import('./orders.js');
      const { trustBadges } = await import('./business-badges.js');
      const { getMembershipClient } = await import('./supabase-client.js');
      watchAvailability(async () => {
        const { data, error } = await (await getMembershipClient()).rpc('catalog_badges_v1');
        return error ? null : data;
      }, badges => {
        for (const shop of businesses) {
          shop.badges = trustBadges.filter(b => badges?.[shop.id]?.includes(b.id));
        }
        products.forEach((p, i) => showTrust(cards[i], businessById.get(p.isletmeId)));
        const popup = document.querySelector('.business-map__popup');
        if (popup?.dataset.shop) showTrust(popup, businessById.get(popup.dataset.shop));
      });
      watchAvailability(async () => {
        const data = await availablePackages();
        const known = new Set(products.map(p => p.id));
        const added = Object.keys(data).some(id => !known.has(id))
          ? (await loadSonLokmaCatalog())[0].filter(p => !known.has(p.id) && data[p.id] === p.isletmeId)
          : [];
        return { data, added };
      }, result => {
        for (const product of result?.added ?? []) {
          products.push(product);
          const card = createOfferCard(product);
          cards.push(card);
          opportunityGrid.append(card);
        }
        availability = result?.data;
        filterCatalog();
      });
    } catch {
      status.textContent = 'Ürünler yüklenemedi. Lütfen sayfayı yenileyip tekrar deneyin.';
    }
  }

  renderCatalog();
}

function showTrust(card, shop) {
  const label = card.querySelector('.opportunity-business');
  label.textContent = shop.ad;
  for (const badge of shop.badges ?? []) {
    const icon = document.createElement('img');
    icon.src = 'assets/image/rozet/' + badge.image;
    icon.width = icon.height = 26;
    icon.alt = icon.title = badge.name;
    icon.style.verticalAlign = 'middle';
    label.append(' ', icon);
  }
}

function initBusinessMap(products, businesses, showProduct) {
  const section = document.querySelector('.offers-map');
  const viewport = section.querySelector('.business-map__viewport');
  const popup = section.querySelector('.business-map__popup');
  const title = popup.querySelector('h4');
  const detail = popup.querySelector('[aria-haspopup]');
  const rating = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const { L, sonLokmaBandirma: geo } = globalThis;
  if (!L || !geo) {
    viewport.textContent = 'Harita yüklenemedi. Paketleri Liste Görünümü’nde inceleyebilirsiniz.';
    section.querySelector('.business-map__controls').hidden = true;
    return () => {};
  }

  const layer = L.layerGroup();
  const map = L.map(viewport, {
    zoomControl: false,
    scrollWheelZoom: false,
    minZoom: 12,
    maxZoom: 19,
    zoomSnap: .25,
    zoomDelta: .5,
    maxBounds: [[40.329, 27.939], [40.371, 28.005]],
    maxBoundsViscosity: 1,
    preferCanvas: true,
  });
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap katkıcıları</a>');
  const toLatLng = ([lng, lat]) => [lat, lng];
  const coast = geo.coast.map(toLatLng);
  function mapColors() {
    const style = getComputedStyle(viewport);
    return ['--map-sea', '--map-artery', '--map-road'].map(key => style.getPropertyValue(key).trim());
  }
  const [water, artery, street] = mapColors();
  const roads = [];
  const sea = L.polygon([...coast, [40.38, coast.at(-1)[1]], [40.38, coast[0][1]]], {
    className: 'business-map__sea',
    color: water,
    fillColor: water,
    fillOpacity: 1,
    weight: 0,
    interactive: false,
  }).addTo(map);
  const mainRoad = (kind) => ['primary', 'secondary', 'tertiary'].includes(kind);
  for (const [kind, name, points] of geo.roads) {
    const road = L.polyline(points.map(toLatLng), {
      color: mainRoad(kind) ? artery : street,
      weight: mainRoad(kind) ? 3 : 1.5,
      opacity: 1,
      interactive: Boolean(name),
    }).addTo(map);
    roads.push(road);
    if (name) {
      const text = document.createElement('span');
      text.textContent = name;
      road.bindTooltip(text, { sticky: true });
    }
  }
  window.addEventListener('sonlokma:theme', () => {
    const [water, artery, street] = mapColors();
    sea.setStyle({ color: water, fillColor: water });
    roads.forEach((road, i) => road.setStyle({ color: mainRoad(geo.roads[i][0]) ? artery : street }));
  });
  const placeLabels = [];
  for (const [point, name] of geo.places) {
    const hasMarker = products.some(({ isletmeId }) => {
      const { boylam, enlem } = businesses.get(isletmeId).temsiliHarita;
      return point[0] === boylam && point[1] === enlem;
    });
    const label = document.createElement('span');
    label.textContent = name;
    placeLabels.push(label);
    L.marker(toLatLng(point), {
      interactive: false,
      keyboard: false,
      zIndexOffset: -2000,
      icon: L.divIcon({ className: 'business-map__place', html: label, iconSize: [1, 1], iconAnchor: [0, hasMarker ? -21 : 0] }),
    }).addTo(map);
  }
  layer.addTo(map);

  let selected;
  let fitted = false;

  function closePopup(restoreFocus = false) {
    if (!selected) return;
    const icon = selected.marker.getElement();
    icon?.setAttribute('aria-expanded', 'false');
    popup.hidden = true;
    selected = undefined;
    if (restoreFocus) icon?.focus();
  }

  viewport.append(popup);
  L.DomEvent.disableClickPropagation(popup);
  L.DomEvent.disableScrollPropagation(popup);

  function placePopup(fit = false) {
    if (!selected || !viewport.clientWidth) return;
    const point = map.latLngToContainerPoint(selected.marker.getLatLng());
    const margin = 8;
    const top = point.y - popup.offsetHeight - 30;
    const left = Math.max(margin, Math.min(point.x - popup.offsetWidth / 2,
      viewport.clientWidth - popup.offsetWidth - margin));
    popup.style.left = left + 'px';
    popup.style.top = Math.max(margin, top) + 'px';
    popup.style.setProperty('--tip-x', (point.x - left) + 'px');
    if (!fit) return;

    // Haritanın kuzey sınırı kaydırmayı engelliyorsa kart için gereken en küçük yakınlaştırmayı kullan.
    const anchor = selected.marker.getLatLng();
    const north = L.latLngBounds(map.options.maxBounds).getNorthWest();
    const needed = popup.offsetHeight + 30 + margin;
    let level = map.getZoom();
    while (level < map.getMaxZoom() && map.project(anchor, level).y - map.project(north, level).y < needed) {
      level += map.options.zoomSnap;
    }
    const size = map.getSize();
    const x = Math.max(24, Math.min(point.x, size.x - 24));
    const y = Math.max(needed, Math.min(point.y, size.y - 24));
    if (level !== map.getZoom() || x !== point.x || y !== point.y) {
      const center = map.project(anchor, level).add(size.divideBy(2)).subtract([x, y]);
      map.setView(map.unproject(center, level), level, { animate: false });
    }
  }

  map.on('move', () => placePopup());
  map.on('dragstart', () => closePopup());
  map.on('zoomend', () => placePopup(true));
  new ResizeObserver(() => placePopup(true)).observe(popup);
  document.addEventListener('click', (event) => {
    if (selected && !event.target.closest('.business-map__popup, .business-map__marker, #paket-detayi')) closePopup();
  }, true);

  function mapEntry(product) {
    const business = businesses.get(product.isletmeId);
    const { enlem, boylam } = business.temsiliHarita;
    const verified = business.puanDogrulamaDurumu === 'doğrulandı' && Number.isFinite(business.puan)
      && business.puan >= 1 && business.puan <= 5;
    const value = verified ? business.puan : business.temsiliHarita.puan;
    const score = Number.isFinite(value) && value >= 1 && value <= 5 ? rating.format(value) : null;
    const scoreLabel = verified ? 'Puan' : 'Katalog puanı';
    const label = document.createElement('span');
    const star = document.createElement('span');
    star.textContent = '★';
    star.setAttribute('aria-hidden', 'true');
    label.append(star);
    if (score) label.append(' ', score);
    const marker = L.marker([enlem, boylam], {
      icon: L.divIcon({ className: 'business-map__marker', html: label, iconSize: [48, 48] }),
    });
    marker.on('add', () => {
      const icon = marker.getElement();
      icon.setAttribute('aria-label', score ? business.ad + ', ' + scoreLabel + ' ' + score : business.ad);
      icon.setAttribute('aria-expanded', 'false');
      icon.setAttribute('aria-controls', popup.id);
      icon.addEventListener('keydown', (event) => {
        if (event.key !== ' ') return;
        event.preventDefault();
        icon.click();
      });
    });
    marker.on('click', ({ originalEvent }) => {
      // Dar görünümde çakışan dokunma alanlarında en yakın işaretçi merkezini seç.
      if (originalEvent?.detail) {
        const point = map.mouseEventToContainerPoint(originalEvent);
        const distance = item => point.distanceTo(map.latLngToContainerPoint(item.getLatLng()));
        let nearest = marker;
        for (const entry of entries) {
          if (layer.hasLayer(entry.marker) && distance(entry.marker) < distance(nearest)) nearest = entry.marker;
        }
        if (nearest !== marker) return nearest.fire('click');
      }
      closePopup();
      selected = { marker, product, business };
      const image = popup.querySelector('.business-map__actions img');
      image.src = product.gorsel;
      image.alt = product.alt;
      popup.dataset.shop = business.id;
      showTrust(popup, business);
      popup.querySelector('.business-map__address').textContent = businessAddress(business);
      const ratingLabel = popup.querySelector('.business-map__rating');
      ratingLabel.hidden = !score;
      ratingLabel.textContent = score ? scoreLabel + ': ' + score + ' / 5' : '';
      marker.getElement().setAttribute('aria-expanded', 'true');
      popup.hidden = false;
      popup.firstElementChild.scrollTop = 0;
      placePopup(true);
      title.focus({ preventScroll: true });
    });
    return { marker, product };
  }
  const entries = products.map(mapEntry);

  popup.querySelector('.business-map__close').addEventListener('click', () => closePopup(true));
  detail.addEventListener('click', () => {
    if (selected) showProduct(selected.product, selected.business, detail);
  });
  section.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && selected) {
      event.stopPropagation();
      closePopup(true);
    }
  });

  const zoom = [...section.querySelectorAll('[data-map-zoom]')];
  function syncZoom() {
    zoom[0].disabled = map.getZoom() <= map.getMinZoom();
    zoom[1].disabled = map.getZoom() >= map.getMaxZoom();
  }
  zoom.forEach((button) => button.addEventListener('click', () => {
    map.setZoom(map.getZoom() + Number(button.dataset.mapZoom) * .5);
  }));
  map.on('zoomend', syncZoom);

  function syncPlaceLabels() {
    if (!fitted || !viewport.clientWidth) return;
    const occupied = entries.filter(({ marker }) => layer.hasLayer(marker) && marker.getElement())
      .map(({ marker }) => marker.getElement().firstElementChild.getBoundingClientRect());
    const bounds = placeLabels.map(label => label.getBoundingClientRect());
    placeLabels.forEach((label, index) => {
      const box = bounds[index];
      const overlaps = occupied.some(other => box.left < other.right + 2 && box.right > other.left - 2
        && box.top < other.bottom + 2 && box.bottom > other.top - 2);
      label.style.visibility = overlaps ? 'hidden' : '';
      if (!overlaps) occupied.push(box);
    });
  }
  map.on('zoomend', syncPlaceLabels);

  function resizeMap() {
    if (location.hash !== '#harita' || !viewport.clientWidth) return;
    map.invalidateSize({ pan: false });
    placePopup(true);
    if (!fitted) {
      map.fitBounds(L.latLngBounds(entries.map(({ marker }) => marker.getLatLng())), {
        padding: [24, 30],
        maxZoom: 15,
        animate: false,
      });
      fitted = true;
      syncZoom();
    }
    syncPlaceLabels();
  }

  window.addEventListener('hashchange', () => {
    if (location.hash === '#harita') requestAnimationFrame(resizeMap);
    else closePopup();
  });
  new ResizeObserver(resizeMap).observe(viewport);
  requestAnimationFrame(resizeMap);

  return (matches) => {
    while (entries.length < products.length) entries.push(mapEntry(products[entries.length]));
    if (selected && !matches(selected.product)) closePopup();
    for (const { marker, product } of entries) {
      if (matches(product)) layer.addLayer(marker);
      else layer.removeLayer(marker);
    }
    syncPlaceLabels();
  };
}

const validPackageQuantity = (value) => Number.isSafeInteger(value) && value >= 1;

function demoPackageTotal(price, quantity) {
  if (!Number.isFinite(price) || price < 0 || !validPackageQuantity(quantity)) return null;
  const totalInCents = Math.round(price * 100) * quantity;
  return Number.isSafeInteger(totalInCents) ? totalInCents / 100 : null;
}

const pickupMinuteMs = 60_000;
const pickupHourMs = 60 * pickupMinuteMs;
const pickupClockFormat = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const pickupDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
const defaultPickupHours = { baslangic: '08:00', bitis: '22:00' };
const pickupDayFormat = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long' });
const pickupLabel = (time) => `${pickupDayFormat.format(time)}, ${pickupClockFormat.format(time).replace(':', '.')}`;

function pickupWindow(product, business, now = Date.now()) {
  const hours = product?.teslimAraligi ?? business?.teslimAraligi ?? defaultPickupHours;
  const { baslangic, bitis } = hours;
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const dated = /T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
  let from;
  let to;
  if (clock.test(baslangic) && clock.test(bitis) && bitis > baslangic) {
    // Günlük aralık Türkiye saatine göre değerlendirilir.
    const day = pickupDate.format(now);
    from = Date.parse(day + 'T' + baslangic + ':00+03:00');
    to = Date.parse(day + 'T' + bitis + ':00+03:00');
    if (now > to) {
      from += 24 * pickupHourMs;
      to += 24 * pickupHourMs;
    }
  } else if (dated.test(baslangic) && dated.test(bitis)) {
    from = Date.parse(baslangic);
    to = Date.parse(bitis);
  }
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 24 * pickupHourMs) return null;
  return { from, to, first: Math.ceil(Math.max(from, now) / pickupMinuteMs) * pickupMinuteMs,
    last: Math.floor(to / pickupMinuteMs) * pickupMinuteMs };
}

function validPickupTime(value, window) {
  return Boolean(window && Number.isSafeInteger(value) && value % pickupMinuteMs === 0
    && value >= window.first && value <= window.last);
}

function reservationSummary(product, business, quantity, time) {
  const normal = demoPackageTotal(product.normalFiyat, quantity);
  const total = demoPackageTotal(product.fiyat, quantity);
  const discount = Number.isFinite(normal) && Number.isFinite(total) && normal >= total
    ? (Math.round(normal * 100) - Math.round(total * 100)) / 100 : null;
  const rows = [['İşletme', business.ad], ['Paket', product.ad], ['Paket adedi', quantity ?? '—']];
  if (Number.isFinite(product.normalFiyat) && product.normalFiyat >= 0) rows.push(['Normal fiyat', formatPrice(product.normalFiyat)]);
  rows.push(['İndirimli fiyat', formatPrice(product.fiyat)]);
  if (Number.isFinite(normal)) rows.push(['Normal toplam fiyat', formatPrice(normal)]);
  rows.push(
    ['SonLokma indirimi', discount > 0 ? formatPrice(discount) : 'Herhangi bir indirim uygulanmadı'],
    ['Teslim alma saati', Number.isFinite(time) ? pickupLabel(time) : 'Seçilmedi'],
    [businessAddressLabel(business), businessAddress(business)],
    ['Toplam ödenecek tutar', formatPrice(total)],
  );
  return rows;
}

function renderTransactionRows(list, rows) {
  list.replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = label;
    definition.textContent = value;
    row.append(term, definition);
    return row;
  }));
}

const packagePage = document.querySelector('.package-page');
if (packagePage) {
  const choices = [...packagePage.querySelectorAll('.transaction-selector a')];
  const template = document.getElementById('package-form-template');
  const status = packagePage.querySelector('.package-page__status');
  const preview = document.querySelector('.preview-dialog');
  const closePreview = preview.querySelector('.product-dialog__close');
  const editPreview = preview.querySelector('.preview-dialog__edit');
  let previewOpener;
  let pressedOutside = false;

  function syncTransaction() {
    const active = location.hash === '#askida-paket' ? '#askida-paket' : '#paket-ayirt';
    for (const link of choices) {
      const selected = link.hash === active;
      document.querySelector(link.hash).hidden = !selected;
      if (selected) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  syncTransaction();
  window.addEventListener('hashchange', syncTransaction);

  function outsidePreview(event) {
    const bounds = preview.getBoundingClientRect();
    return event.target === preview && (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom);
  }

  preview.addEventListener('pointerdown', (event) => { pressedOutside = outsidePreview(event); });
  preview.addEventListener('click', (event) => {
    if (pressedOutside && outsidePreview(event)) preview.close();
    pressedOutside = false;
  });
  closePreview.addEventListener('click', () => preview.close());
  editPreview.addEventListener('click', () => preview.close());
  preview.addEventListener('close', () => previewOpener?.focus({ preventScroll: true }));
  preview.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const last = editPreview;
    const edge = event.shiftKey ? closePreview : last;
    if (document.activeElement === edge) {
      event.preventDefault();
      (event.shiftKey ? last : closePreview).focus();
    }
  });

  function mountPackageForm(section, products, businesses, initialProduct, initialQuantity, initialPickup, preview) {
    const form = template.content.firstElementChild.cloneNode(true);
    const get = (selector) => form.querySelector(selector);
    const fields = Object.fromEntries([...form.querySelectorAll('[data-field]')].map((input) => [input.dataset.field, input]));
    const { business, product, quantity } = fields;
    const details = get('[data-package-details]');
    const summary = get('[data-summary-values]');
    const image = get('[data-summary-image]');
    const empty = get('[data-summary-empty]');
    const totalStatus = get('[data-total-status]');
    const addressElement = get('[data-address]');
    const pickupField = get('[data-pickup]');
    const pickupHour = get('[data-pickup-hour]');
    const pickupMinute = get('[data-pickup-minute]');
    const pickupNote = get('[data-pickup-note]');
    const pickupError = get('[data-pickup-error]');
    const decrease = get('[data-quantity="-1"]');
    const submit = get('button[type="submit"]');
    const isSuspended = section.id === 'askida-paket';
    const isolatedTest = Array.isArray(preview.testStudents) && preview.confirmedPickupTestEnabled === true;
    const blockedTest = preview.publicCatalogOnly || Array.isArray(preview.testStudents) && !isolatedTest;
    let checkingOrder = false;
    let request;
    const transaction = isSuspended ? 'Askıda Paket' : 'Paket Ayırt';
    const productById = new Map(products.map((item) => [item.id, item]));
    const businessById = new Map(businesses.map((item) => [item.id, item]));
    const errors = {
      business: 'Bir işletme seçin.',
      product: 'Bir paket seçin.',
      quantity: 'Paket adedi en az 1 olan bir tam sayı olmalıdır.',
    };

    for (const [name, input] of Object.entries(fields)) {
      input.id = `${section.id}-${name}`;
      get(`[data-for="${name}"]`).htmlFor = input.id;
      const error = get(`[data-error="${name}"]`);
      error.id = `${input.id}-hata`;
      input.setAttribute('aria-describedby', error.id);
    }
    pickupNote.id = section.id + '-saat-bilgisi';
    pickupError.id = section.id + '-saat-hatasi';
    for (const control of [pickupHour, pickupMinute]) control.setAttribute('aria-describedby', pickupNote.id + ' ' + pickupError.id);
    for (const item of businesses) business.add(new Option(item.ad, item.id));
    if (isSuspended) {
      pickupField.remove();
      submit.textContent = 'Askıda Katkıyı Simüle Et';
    } else {
      submit.textContent = 'Rezervasyon Oluştur';
      get('[data-package-notice]').textContent = 'Ödeme, paketi teslim alırken işletmede yapılır.';
      if (blockedTest) get('[data-package-notice]').textContent += ' Bu katalogda rezervasyon alınmıyor.';
      get('.package-summary').setAttribute('aria-label', 'Sipariş özeti');
      get('.package-summary h3').textContent = 'Sipariş özeti';
    }

    const selectedProduct = () => {
      const item = productById.get(product.value);
      return item?.isletmeId === business.value ? item : undefined;
    };
    let maxUnits = isSuspended ? Infinity : 0;
    const validQuantity = () => validPackageQuantity(quantity.valueAsNumber) && quantity.valueAsNumber <= (isolatedTest ? Math.min(1,maxUnits) : maxUnits);
    if (!isSuspended) {
      const notice = document.createElement('p');
      notice.id = 'package-rights';
      notice.setAttribute('role', 'status');
      notice.textContent = 'Paket hakkın kontrol ediliyor…';
      quantity.closest('.package-form__field').append(notice);
      quantity.setAttribute('aria-describedby', quantity.getAttribute('aria-describedby') + ' ' + notice.id);
      const unavailable = () => {
        maxUnits = 0;
        notice.textContent = 'Paket hakkın doğrulanamadı. Lütfen tekrar dene.';
        update();
      };
      import('./package-rights.js').then(({ watchRights, allowance }) => {
        let balance;
        function showLimit() {
          if (!balance || (isolatedTest && !balance.personal)) return unavailable();
          const { max: quotaMax, available, message } = allowance(balance, business.value);
          const max = isolatedTest ? Math.min(1, quotaMax) : quotaMax;
          maxUnits = max;
          quantity.max = String(max);
          errors.quantity = max === 1 ? 'Bu siparişte yalnızca 1 paket alabilirsin.'
            : max ? '1 ile ' + max + ' arasında bir tam sayı gir.' : message;
          notice.textContent = (balance.personal ? 'Bugün ' + available + ' paket hakkın kaldı. '
            : 'Kişisel hakkını görmek için öğrenci hesabınla giriş yap. ') +
            (isolatedTest && max > 0 ? 'Bu test rezervasyonunda 1 paket alabilirsin.' : message);
          setError('quantity', max > 0 && !validQuantity());
          update();
        }
        business.addEventListener('change', showLimit);
        watchRights(value => { balance = value; showLimit(); });
      }).catch(unavailable);
    }
    const selectedBusiness = () => businessById.get(business.value);
    const selectedPickup = () => pickupMinute.value ? Number(pickupMinute.value) : NaN;
    const hours = new Map();
    let earliestPickup;

    function setPickupError(message = '', input) {
      pickupError.textContent = message;
      pickupError.hidden = !message;
      for (const control of [pickupHour, pickupMinute]) control.removeAttribute('aria-invalid');
      if (message && input) input.setAttribute('aria-invalid', 'true');
    }

    function syncMinutes(preferred = '') {
      const times = hours.get(pickupHour.value) ?? [];
      pickupMinute.replaceChildren(new Option('Dakika seçin', ''), ...times.map((time) =>
        new Option(pickupClockFormat.format(time).slice(-2), String(time))));
      pickupMinute.disabled = !times.length;
      if (times.includes(Number(preferred))) pickupMinute.value = preferred;
    }

    function syncPickup(preferredHour = '', preferredMinute = '') {
      if (isSuspended) return;
      const item = selectedProduct();
      const range = item && pickupWindow(item, selectedBusiness());
      earliestPickup = range?.first;
      hours.clear();
      if (range) {
        for (let time = range.first; time <= range.last; time += pickupMinuteMs) {
          const key = String(Math.floor(time / pickupHourMs) * pickupHourMs);
          if (!hours.has(key)) hours.set(key, []);
          hours.get(key).push(time);
        }
      }
      pickupHour.replaceChildren(new Option('Saat seçin', ''), ...[...hours].map(([key, times]) => {
        const hour = pickupClockFormat.format(times[0]).slice(0, 2);
        const overnight = pickupDayFormat.format(Number(key)) !== pickupDayFormat.format(range.from);
        return new Option(overnight ? `${hour} (${pickupDayFormat.format(Number(key))})` : hour, key);
      }));
      pickupHour.disabled = !hours.size;
      if (hours.has(preferredHour)) pickupHour.value = preferredHour;
      syncMinutes(preferredMinute);
      submit.disabled = (isSuspended && get('#donor-email')?.disabled) || (Boolean(item) && !hours.size);
      const note = !item ? 'Saat seçmek için önce bir paket seçin.'
        : !range ? 'Bu paket için teslim alma aralığı henüz paylaşılmadı.'
          : !hours.size ? 'Bu paketin teslim alma süresi sona erdi.'
            : '';
      if (pickupNote.textContent !== note) pickupNote.textContent = note;
      pickupNote.hidden = !note;
      get('[data-address-label]').textContent = businessAddressLabel(selectedBusiness());
      addressElement.textContent = selectedBusiness() ? businessAddress(selectedBusiness()) : 'İşletme seçildiğinde gösterilir.';
    }

    function setError(name, invalid) {
      const error = get(`[data-error="${name}"]`);
      error.hidden = !invalid;
      error.textContent = invalid ? errors[name] : '';
      if (invalid) fields[name].setAttribute('aria-invalid', 'true');
      else fields[name].removeAttribute('aria-invalid');
    }

    function syncProducts(id = '') {
      const matching = products.filter((item) => item.isletmeId === business.value);
      product.replaceChildren(new Option(business.value ? 'Paket seçin' : 'Önce işletme seçin', ''));
      for (const item of matching) product.add(new Option(item.ad, item.id));
      product.disabled = !business.value;
      product.value = matching.some((item) => item.id === id) ? id : '';
    }

    function update() {
      const item = selectedProduct();
      const amount = validQuantity() ? quantity.valueAsNumber : null;
      const total = demoPackageTotal(item?.fiyat, amount);
      decrease.disabled = maxUnits === 0 || !(quantity.valueAsNumber > 1);
      if (!isSuspended) {
        quantity.disabled = maxUnits === 0;
        submit.disabled = blockedTest || checkingOrder || !amount || !item || !Number.isFinite(total)
          || !validPickupTime(selectedPickup(), pickupWindow(item, selectedBusiness()));
        get('[data-quantity="1"]').disabled = !amount || amount >= (isolatedTest ? 1 : maxUnits);
      }
      details.hidden = summary.hidden = image.hidden = !item;
      empty.hidden = Boolean(item);
      const message = item && !Number.isFinite(item.fiyat)
        ? 'Bu paketin fiyatı mevcut olmadığı için toplam hesaplanamadı.'
        : item && amount && !Number.isFinite(total) ? 'Bu adet için toplam hesaplanamadı. Daha küçük bir adet seçin.'
          : Number.isFinite(total) ? `${isSuspended ? 'Örnek katkı tutarı' : 'İşletmede ödenecek tutar'} ${formatPrice(total)}.` : '';
      totalStatus.classList.toggle('package-summary__announcement', Number.isFinite(total));
      if (totalStatus.textContent !== message) totalStatus.textContent = message;
      if (!item) return [];

      get('[data-category]').textContent = item.kategori;
      get('[data-description]').textContent = item.uzunAciklama;
      get('[data-contents]').replaceChildren(...item.icerikler.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      if (image.getAttribute('src') !== item.gorsel) {
        image.width = item.gorselGenislik;
        image.height = item.gorselYukseklik;
        image.alt = item.alt;
        image.src = item.gorsel;
      }
      if (!isSuspended) {
        renderTransactionRows(summary, reservationSummary(item, selectedBusiness(), amount, selectedPickup()));
        return [];
      }
      const rows = [
        ['İşletme', businessById.get(business.value).ad],
        ['Paket', item.ad],
        ['Birim fiyat', formatPrice(item.fiyat)],
        ['Paket adedi', amount ?? '—'],
        [businessAddressLabel(selectedBusiness()), businessAddress(selectedBusiness())],
      ];
      rows.push(['Örnek katkı tutarı', Number.isFinite(total) ? formatPrice(total) : 'Hesaplanamadı']);
      renderTransactionRows(summary, rows);
      return rows;
    }

    business.addEventListener('change', () => {
      setError('business', false);
      setError('product', false);
      syncProducts();
      setPickupError();
      syncPickup();
      update();
    });
    product.addEventListener('change', () => {
      setError('product', !selectedProduct());
      setPickupError();
      syncPickup();
      update();
    });
    pickupHour.addEventListener('change', () => { setPickupError(); syncMinutes(); update(); });
    pickupMinute.addEventListener('change', () => { setPickupError(); update(); });
    let checkedMinute;
    const refreshPickup = () => {
      const tick = Math.ceil(Date.now() / pickupMinuteMs);
      if (isSuspended || tick === checkedMinute || section.hidden || !selectedProduct()) return;
      checkedMinute = tick;
      if (pickupWindow(selectedProduct(), selectedBusiness())?.first === earliestPickup) return;
      const minute = pickupMinute.value;
      syncPickup(pickupHour.value, minute);
      if (minute && !pickupMinute.value) setPickupError('Seçtiğiniz teslim alma saati geçti. Yeni bir saat seçin.');
      update();
    };
    window.setInterval(refreshPickup, 1000);
    window.addEventListener('focus', refreshPickup);
    window.addEventListener('hashchange', refreshPickup);
    quantity.addEventListener('input', () => {
      setError('quantity', !validQuantity());
      update();
    });
    for (const button of form.querySelectorAll('[data-quantity]')) {
      button.addEventListener('click', () => {
        const next = validQuantity() ? quantity.valueAsNumber + Number(button.dataset.quantity) : 1;
        if (!Number.isSafeInteger(next) || next < 1 || next > maxUnits) return;
        if (next === 1 && button === decrease) quantity.focus({ preventScroll: true });
        quantity.valueAsNumber = next;
        setError('quantity', false);
        update();
      });
    }
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (checkingOrder || (!isSuspended && blockedTest)) return;
      const invalid = { business: !business.validity.valid, product: Boolean(business.value) && !selectedProduct(), quantity: !validQuantity() };
      for (const [name, hasError] of Object.entries(invalid)) setError(name, hasError);
      const firstError = Object.keys(invalid).find((name) => invalid[name]);
      if (firstError) {
        fields[firstError].focus();
        return;
      }
      const time = selectedPickup();
      if (!isSuspended && !validPickupTime(time, pickupWindow(selectedProduct(), selectedBusiness()))) {
        syncPickup(pickupHour.value, pickupMinute.value);
        const control = pickupHour.value ? pickupMinute : pickupHour;
        setPickupError('Geçerli bir teslim alma saati ve dakikası seçin.', control.disabled ? undefined : control);
        if (!control.disabled) control.focus();
        update();
        return;
      }
      const total = demoPackageTotal(selectedProduct().fiyat, quantity.valueAsNumber);
      const notice = get('[data-package-notice]');
      notice.setAttribute('role', 'status');
      if (!Number.isFinite(total)) { quantity.focus(); return; }
      if (!isSuspended) {
        const item = selectedProduct();
        const amount = quantity.valueAsNumber;
        const pickup = new Date(time).toISOString();
        const selection = JSON.stringify([item.id, amount, pickup]);
        if (request?.selection !== selection) request = { selection, key: crypto.randomUUID() };
        checkingOrder = submit.disabled = true;
        try {
          const { checkout } = await import('./orders.js');
          const placed = await checkout(item, amount, pickup, request.key, null, isolatedTest);
          if (placed.status !== 'created') {
            notice.textContent = placed.message;
            return;
          }
          notifyPackageChange();
          location.assign('siparis-sonucu.html?' + new URLSearchParams({ sonuc: placed.id }));
        } catch {
          notice.textContent = 'Rezervasyon sonucu doğrulanamadı. Aynı seçimle tekrar deneyebilirsin.';
        } finally {
          checkingOrder = false;
          update();
        }
        return;
      }
      if (isolatedTest) {
        const item = selectedProduct();
        const selection = JSON.stringify([item.id,item.isletmeId]);
        if (request?.selection !== selection) request = { selection, key: crypto.randomUUID() };
        checkingOrder = submit.disabled = true;
        try {
          const { getMembershipClient } = await import('./supabase-client.js');
          const client = await getMembershipClient();
          const { data, error } = await client.rpc('sonlokma_sunum_gift_test_v1', {
            sku:item.id,shop_key:item.isletmeId,request_key:request.key,
          });
          if (error || data?.status !== 'simulated') {
            notice.textContent = data?.status === 'existing_offer' ? 'Kullanılabilir bir izole test paketi zaten var.' :
              'Test katkısı kaydedilemedi. Hesabını ve test stoğunu kontrol et.';
            return;
          }
          notifyPackageChange();
          notice.textContent = 'Ödemesiz test katkısı kaydedildi. Paket uygun test öğrencilerine 0 TL olarak açıldı.';
        } catch {
          notice.textContent = 'Test katkısı doğrulanamadı. Aynı seçimle tekrar deneyebilirsin.';
        } finally {
          checkingOrder = submit.disabled = false;
        }
        return;
      }
      const rows = update();
      renderTransactionRows(preview.querySelector('[data-preview-values]'), [['İşlem türü', transaction], ...rows]);
      previewOpener = event.submitter || submit;
      pressedOutside = false;
      preview.showModal();
      preview.scrollTop = 0;
    });

    if (initialProduct) {
      business.value = initialProduct.isletmeId;
      syncProducts(initialProduct.id);
      if (validPackageQuantity(initialQuantity)) quantity.valueAsNumber = initialQuantity;
    }
    section.querySelector('[data-package-mount]').append(form);
    const restoreTime = Date.parse(initialPickup ?? '');
    if (Number.isFinite(restoreTime) && new Date(restoreTime).toISOString() === initialPickup) {
      syncPickup(String(Math.floor(restoreTime / pickupHourMs) * pickupHourMs), String(restoreTime));
    } else syncPickup();
    update();
  }

  status.textContent = 'Paketler yükleniyor…';
  loadSonLokmaCatalog().then(async ([catalog, shops]) => {
    const [{ availablePackages }, { supabaseConfig }] = await Promise.all([import('./orders.js'), import('./config.js')]);
    const available = await availablePackages();
    const products = catalog.filter(p => available[p.id] === p.isletmeId);
    const businesses = shops.filter(b => products.some(p => p.isletmeId === b.id));
    const params = new URLSearchParams(location.search);
    const id = params.get('urun');
    const initial = products.find((product) => product.id === id);
    const quantity = Number(params.get('adet'));
    const isSuspended = location.hash === '#askida-paket';
    mountPackageForm(document.getElementById('paket-ayirt'), products, businesses, isSuspended ? undefined : initial, quantity, isSuspended ? null : params.get('teslim'), supabaseConfig);
    mountPackageForm(document.getElementById('askida-paket'), products, businesses, isSuspended ? initial : undefined, quantity, null, supabaseConfig);
    status.textContent = !products.length ? 'Şu anda müsait paket yok.' : id !== null && !initial ? 'Bağlantıdaki paket bulunamadı. İşletme ve paketi listeden seçebilirsin.' : '';
  }).catch(() => {
    status.textContent = 'Paketler yüklenemedi. Sayfayı yenileyip tekrar deneyin.';
  });
}

const orderResultPage = document.querySelector('.order-result-page');
if (orderResultPage) {
  const get = (selector) => orderResultPage.querySelector(selector);
  const id = new URLSearchParams(location.search).get('sonuc');

  async function showOrderResult() {
    try {
      if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id ?? '')) throw new Error('result_not_found');
      const result = await (await import('./orders.js')).orderResult(id);
      const time = Date.parse(result?.pickupAt ?? '');
      if (result?.version !== 1 || result.status !== 'simulation' || result.type !== 'paket-ayirt'
          || !Number.isFinite(time) || !validPackageQuantity(result.quantity) || !/^SL-[A-F0-9]{12}$/.test(result.number)
          || !Number.isSafeInteger(result.totalKurus) || result.totalKurus < 0
          || !Number.isSafeInteger(result.couponDiscountKurus) || result.couponDiscountKurus < 0
          || (result.cancelled || result.delivered || result.legacySimulation ? result.pickup !== null : result.pickup?.source !== 'server' || !/^\d{6}$/.test(result.pickup?.code))) {
        throw new Error('invalid_result');
      }

      const [products, businesses] = await loadSonLokmaCatalog();
      const product = products.find((item) => item.id === result.productId && item.isletmeId === result.businessId);
      const business = businesses.find((item) => item.id === result.businessId && item.urunIdleri.includes(result.productId));
      if (!product || !business) throw new Error('catalog_item_unavailable');

      const title = get('[data-order-title]');
      title.textContent = result.cancelled ? 'Rezervasyonun iptal edildi.' :
        result.delivered ? 'Paketin teslim edildi.' : result.legacySimulation ? 'Eski teslim simülasyonu' : 'Rezervasyonun oluşturuldu';
      get('[data-order-message]').textContent = result.cancelled ? 'Teslim alma kodun artık geçerli değil.' :
        result.delivered ? 'Teslim kaydı mevcut.' : result.legacySimulation ? 'Bu kayıtta teslim teyidi yok.' :
        'Ödemeyi işletmede yap. Teslim alma kodunu yalnızca işletme yetkilisiyle paylaş.';
      const image = get('[data-order-image]');
      image.width = product.gorselGenislik;
      image.height = product.gorselYukseklik;
      image.alt = product.alt;
      image.src = product.gorsel;
      get('[data-order-package]').textContent = result.packageName ?? product.ad;
      renderTransactionRows(get('[data-payment-summary]'), [
        ['Sipariş numarası', result.number],
        ['İşletme', result.business ?? business.ad],
        [businessAddressLabel(business), businessAddress(business)],
        ['Paket adedi', result.quantity],
        ['Teslim alma tarihi ve saati', pickupLabel(time)],
      ]);
      const totals = [];
      if (result.couponDiscountKurus > 0) totals.push(['Kupon indirimi', '−' + formatPrice(result.couponDiscountKurus / 100)]);
      totals.push(['İşletmede ödenecek tutar', formatPrice(result.totalKurus / 100)]);
      renderTransactionRows(get('[data-order-totals]'), totals);

      if (!result.cancelled && !result.delivered && !result.legacySimulation) {
        const { code } = result.pickup;
        const digits = get('[data-pickup-code]');
        digits.setAttribute('aria-label', code.split('').join(' '));
        digits.setAttribute('role', 'img');
        digits.replaceChildren(...[...code].map((digit) => {
          const span = document.createElement('span');
          span.textContent = digit;
          span.setAttribute('aria-hidden', 'true');
          return span;
        }));
        get('.order-code__copy').addEventListener('click', async () => {
          const status = get('[data-copy-status]');
          try {
            await navigator.clipboard.writeText(code);
            status.textContent = 'Kod kopyalandı.';
          } catch {
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(digits);
            selection.removeAllRanges();
            selection.addRange(range);
            status.textContent = 'Kodu seçili alandan kopyalayabilirsin.';
          }
        });
        get('[data-pickup-code-panel]').hidden = false;
      }

      get('[data-order-outcome]').hidden = false;
      title.focus({ preventScroll: true });
    } catch {
      get('[data-order-unavailable]').hidden = false;
      orderResultPage.focus({ preventScroll: true });
    }
  }

  if (id) showOrderResult();
  else get('[data-order-unavailable]').hidden = false;
}

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
  const fieldset = contactForm.querySelector('fieldset');
  const catalogOnly = import('./config.js').then(({supabaseConfig}) => supabaseConfig.publicCatalogOnly === true).catch(() => false);
  const senderName = contactForm.querySelector('#mesaj-ad-soyad');
  const senderEmail = contactForm.querySelector('#mesaj-eposta');
  const subject = contactForm.querySelector('#mesaj-konu');
  const heading = contactForm.querySelector('#mesaj-baslik');
  const message = contactForm.querySelector('#mesaj-metin');
  const counter = contactForm.querySelector('#mesaj-sayac');
  const status = contactForm.querySelector('.contact-form__status');
  void catalogOnly.then(closed => {
    if (!closed) return;
    fieldset.disabled = true;
    status.textContent = 'Bu sunumda iletişim formu veri göndermez.';
  });
  const fields = [
    [senderName, 'Adınızı ve soyadınızı yazın.'],
    [senderEmail, 'E-posta adresinizi yazın.'],
    [subject, 'Bir konu seçin.'],
    [heading, 'Mesaj başlığını yazın.'],
    [message, 'Mesajınızı yazın.'],
  ];
  let sending = false;

  function validateMessageField(field, emptyMessage) {
    const error = document.getElementById(field.id + '-hata');
    let text = '';
    if (!field.value.trim()) text = emptyMessage;
    else if (field === senderName && !/\S\s+\S/u.test(field.value.trim())) text = emptyMessage;
    else if (field === senderEmail && (field.validity.typeMismatch || !/@[^@]+\.[^@]+$/.test(field.value))) text = 'Geçerli bir e-posta adresi yazın.';
    else if (field.maxLength > 0 && field.value.length > field.maxLength) {
      text = `En fazla ${field.maxLength} karakter yazın.`;
    }
    error.textContent = text;
    error.hidden = !text;
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return !text;
  }

  for (const [field, emptyMessage] of fields) {
    field.addEventListener('input', () => {
      if (field.hasAttribute('aria-invalid')) validateMessageField(field, emptyMessage);
      status.textContent = '';
    });
  }

  function updateCounter() {
    counter.textContent = `${message.value.length} / ${message.maxLength} karakter`;
  }
  message.addEventListener('input', updateCounter);
  window.addEventListener('pageshow', updateCounter);
  updateCounter();

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (await catalogOnly || sending) return;
    const invalid = fields.filter(([field, emptyMessage]) => !validateMessageField(field, emptyMessage));
    if (invalid.length) {
      status.textContent = 'İşaretli alanları kontrol edin.';
      invalid[0][0].focus();
      return;
    }

    const body = {
      name: senderName.value.trim(), email: senderEmail.value.trim(), topic: subject.value,
      heading: heading.value.trim(), message: message.value.trim(),
    };
    sending = true;
    fieldset.disabled = true;
    status.textContent = 'Mesajınız gönderiliyor…';
    const failure = 'Gönderim doğrulanamadı. Lütfen daha sonra tekrar deneyin.';
    try {
      const { getSupabaseClient } = await import('./supabase-client.js');
      const client = await getSupabaseClient();
      const { data, error } = await client.functions.invoke('contact-message', {
        body, signal: AbortSignal.timeout(50000),
      });
      if (error) throw error;
      if (data?.status === 'sent') {
        contactForm.reset();
        updateCounter();
        status.textContent = 'Mesajınız bize ulaştı. En kısa sürede sizinle iletişime geçeceğiz.';
      } else if (data?.status === 'duplicate') {
        status.textContent = 'Bu mesajı kısa süre önce göndermeyi denediniz. Lütfen 10 dakika bekleyin.';
      } else if (data?.status === 'limited') {
        status.textContent = 'Gönderim sınırına ulaştınız. Lütfen 10 dakika sonra tekrar deneyin.';
      } else if (data?.status === 'invalid') {
        status.textContent = 'Adınızı, soyadınızı, e-posta adresinizi ve mesaj alanlarını kontrol edin.';
      } else if (data?.status === 'failed') {
        status.textContent = 'Gönderim doğrulanamadı. Lütfen 10 dakika sonra tekrar deneyin.';
      } else {
        status.textContent = failure;
      }
    } catch {
      status.textContent = failure;
    } finally {
      sending = false;
      fieldset.disabled = false;
    }
  });

  contactForm.noValidate = true;
  fieldset.disabled = false;
}

const partnerGallery = document.querySelector('.partnership-gallery');
if (partnerGallery) {
  const viewport = partnerGallery.querySelector('.partnership-gallery__viewport');
  const motionAllowed = window.matchMedia('(prefers-reduced-motion: no-preference)');

  // İkinci dizi yalnızca döngüyü tamamlar. Ekran okuyucu ilk diziyi okur.
  const list = viewport.querySelector('ul');
  const copy = list.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  list.after(copy);

  function syncGalleryMotion() {
    const animate = motionAllowed.matches;
    viewport.scrollLeft = 0;
    partnerGallery.toggleAttribute('data-ready', animate);
  }

  motionAllowed.addEventListener('change', syncGalleryMotion);
  syncGalleryMotion();
}

const partnerForm = document.querySelector('.partnership-form');
if (partnerForm) {
  const selects = [...partnerForm.querySelectorAll('select')];
  const preview = document.querySelector('.partnership-form__preview');
  const labels = ['İşletme adı', 'Kategori', 'Yetkili', 'E-posta'];

  partnerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    renderTransactionRows(preview.querySelector('dl'), selects.map((select, index) => [labels[index], select.value]));
    preview.hidden = false;
    preview.querySelector('h4').focus();
  });
  partnerForm.addEventListener('change', () => { preview.hidden = true; });
  partnerForm.querySelector('fieldset').disabled = false;
}

const journeyHero = document.querySelector('.journey-hero');
if (journeyHero) {
  const video = journeyHero.querySelector('video');
  const toggle = journeyHero.querySelector('.journey-hero__toggle');
  const motionAllowed = window.matchMedia('(prefers-reduced-motion: no-preference)');
  let pausedByVisitor = false;

  function showPoster() {
    journeyHero.removeAttribute('data-playing');
    toggle.setAttribute('aria-label', 'Videoyu Oynat');
  }

  function hideControl() {
    if (document.activeElement === toggle) {
      journeyHero.querySelector('h1').focus({ preventScroll: true });
    }
    toggle.hidden = true;
  }

  function playVideo() {
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(showPoster);
  }

  function syncVideo() {
    if (motionAllowed.matches) {
      toggle.hidden = false;
      if (!pausedByVisitor) playVideo();
      return;
    }

    video.pause();
    showPoster();
    hideControl();
    // Hareket azaltma tercihinde video yerine yalnızca poster yüklenir.
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  }

  video.addEventListener('playing', () => {
    if (video.paused || !motionAllowed.matches) return;
    journeyHero.setAttribute('data-playing', '');
    toggle.setAttribute('aria-label', 'Videoyu Durdur');
  });
  video.addEventListener('pause', showPoster);
  video.addEventListener('error', () => {
    showPoster();
    hideControl();
  });
  toggle.addEventListener('click', () => {
    if (!motionAllowed.matches) return;
    pausedByVisitor = !video.paused;
    if (pausedByVisitor) video.pause();
    else playVideo();
  });
  motionAllowed.addEventListener('change', syncVideo);
  syncVideo();
}
