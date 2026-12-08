// RATEL SPORT — современная навигация: бургер, подменю, закрытие по Esc/клику
(function () {
  // Статическая версия: у калькулятора заказа нет PHP-бэкенда (mail-handler.php).
  // Перехватываем этот запрос и возвращаем понятную подсказку вместо ошибки сети.
  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (origFetch) {
    window.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        if (url.indexOf('mail-handler.php') >= 0) {
          return Promise.resolve(new Response(JSON.stringify({
            success: false,
            error: 'форма временно недоступна в офлайн-версии. Чтобы оформить заказ, позвоните +7 (930) 036-19-26 или напишите на info@ratelsport.ru'
          }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
        }
      } catch (e) { /* игнорируем */ }
      return origFetch(input, init);
    };
  }

  var burger = document.querySelector('.rs-burger');
  var panel = document.querySelector('.rs-mobile-panel');
  var closeBtn = document.querySelector('.rs-mobile-close');

  function openPanel() {
    if (!panel) return;
    panel.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (burger) burger.setAttribute('aria-expanded', 'true');
  }
  function closePanel() {
    if (!panel) return;
    panel.classList.remove('open');
    document.body.style.overflow = '';
    if (burger) burger.setAttribute('aria-expanded', 'false');
  }

  if (burger) {
    burger.addEventListener('click', function () {
      if (panel && panel.classList.contains('open')) closePanel();
      else openPanel();
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', closePanel);

  // Переключение вложенных подменю (тап на мобильном и кнопка-шеvron)
  document.querySelectorAll('.rs-subtoggle').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var li = btn.closest('.rs-item');
      if (!li) return;
      var wasOpen = li.classList.contains('rs-open');
      var parent = li.parentElement;
      if (parent) {
        parent.querySelectorAll(':scope > .rs-item.rs-open').forEach(function (sib) {
          if (sib !== li) sib.classList.remove('rs-open');
        });
      }
      li.classList.toggle('rs-open', !wasOpen);
    });
  });

  // Закрытие всех подменю при клике вне и по Escape
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.rs-has-sub')) {
      document.querySelectorAll('.rs-item.rs-open').forEach(function (li) {
        li.classList.remove('rs-open');
      });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closePanel();
      document.querySelectorAll('.rs-item.rs-open').forEach(function (li) {
        li.classList.remove('rs-open');
      });
    }
  });

  // На мобильном при переходе по ссылке — закрыть панель
  if (panel) {
    panel.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a.rs-link') : null;
      if (a) closePanel();
    });
  }

  // Кнопка "Оформить заказ" в новой шапке/мобильном меню открывает модальное окно
  // (оригинальный custom.js реагирует на .callback a внутри контейнера .callback,
  //  а наша кнопка — сама ссылка с классом callback)
  function openRsModal(id) {
    var overlay = document.getElementById('overlay');
    var modal = document.getElementById(id);
    if (!modal) return;
    if (overlay) overlay.style.display = 'block';
    modal.style.display = 'block';
    setTimeout(function () { modal.classList.add('show'); }, 10);
    var scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = scrollBarWidth > 0 ? scrollBarWidth + 'px' : '';
  }
  document.addEventListener('click', function (e) {
    var cta = e.target.closest ? e.target.closest('a.rs-cta') : null;
    if (!cta) return;
    e.preventDefault();
    openRsModal('modal_form');
    closePanel();
  });

  // Яндекс-карта в подвале: грузим при появлении в области видимости
  // (оригинальный лодер ждёт клика/наведения — оставляем его, плюс автозагрузка)
  var mapContainers = document.querySelectorAll('.map_container_lazy');
  if (mapContainers.length && 'IntersectionObserver' in window) {
    var mapObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var container = entry.target;
        var placeholder = container.querySelector('.ymap_lazy_script');
        if (!placeholder) { mapObserver.unobserve(container); return; }
        var url = placeholder.getAttribute('data-src');
        var s = document.createElement('script');
        s.type = 'text/javascript';
        s.async = true;
        s.src = url;
        placeholder.remove();
        container.appendChild(s);
        container.style.backgroundImage = 'none';
        mapObserver.unobserve(container);
      });
    }, { rootMargin: '200px' });
    mapContainers.forEach(function (c) { mapObserver.observe(c); });
  }
})();
