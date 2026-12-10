const header = document.querySelector("#ast-desktop-header .ast-main-header-wrap"),
      mob_header = document.querySelector("#ast-mobile-header .ast-main-header-wrap"),
      mob_menu_fixed = document.querySelector(".ast-mobile-header-content");

window.addEventListener("scroll", function () {
  if (window.scrollY > 200) {
    header.classList.add("header_fixed");
    mob_header.classList.add("header_fixed");
    mob_menu_fixed.classList.add("fixed_on");
  } else {
    header.classList.remove("header_fixed");
    mob_header.classList.remove("header_fixed");
    mob_menu_fixed.classList.remove("fixed_on");
  }
});

jQuery(document).ready(function () {

  function showModal(modalId) {
    jQuery("#overlay").fadeIn(300);
    const $modal = jQuery(modalId);
    $modal.css("display", "block");

    setTimeout(() => $modal.addClass("show"), 10);

    const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
    jQuery("body").css({
      overflow: "hidden",
      paddingRight: scrollBarWidth + "px"
    });
  }

  function hideModals() {
    const $modals = jQuery("#modal_form, #modal_form2, #modal_form3");
    $modals.removeClass("show");
    setTimeout(() => {
      $modals.css("display", "none");
      jQuery("#overlay").fadeOut(300);
    }, 400);

    jQuery("body").css({
      overflow: "",
      paddingRight: ""
    });
  }

  /* === ДЕЛЕГИРОВАНИЕ СОБЫТИЙ (фикс для Swiper loop) === */

  // Открытие основного модального окна
  jQuery(document).on("click", ".callback a, .site-header .ast-custom-button-link, .price a, .request, .calculate a, .order a, #callback, .esc-button-1.callback", function (e) {
    e.preventDefault();
    showModal("#modal_form");
  });

  // Открытие "Заказ проекта"
  jQuery(document).on("click", ".project", function (e) {
    e.preventDefault();
    showModal("#modal_form2");
  });

  // Открытие партнёрской формы
  jQuery(document).on("click", ".partner,.partner a", function (e) {
    e.preventDefault();
    showModal("#modal_form3");
  });

  // Закрытие
  jQuery(document).on("click", "#modal_close, #overlay", function () {
    hideModals();
  });

});

// Плавная прокрутка только для ссылок с классом .smooth-scroll
document.addEventListener('click', function (e) {
  // Ищем, был ли клик по ссылке с .smooth-scroll
  const anchor = e.target.closest('.smooth-scroll a');
  if (!anchor || !anchor.hasAttribute('href')) return;

  const href = anchor.getAttribute('href');
  // Проверяем, что это якорь (#...)
  if (!href.startsWith('#') || href === '#') return;

  const targetId = href.substring(1);
  const targetElement = document.getElementById(targetId);

  if (targetElement) {
    e.preventDefault(); // отменяем стандартный переход

    // Получаем позицию цели (с учётом фиксированной шапки, если есть)
    const offsetTop = targetElement.getBoundingClientRect().top + window.scrollY;

    // Опционально: сдвинуть чуть выше, если есть фиксированное меню
    // const headerOffset = document.querySelector('.header')?.offsetHeight || 0;
    // const scrollTarget = offsetTop - headerOffset;

    const scrollTarget = offsetTop;

    // Плавная прокрутка
    window.scrollTo({
      top: scrollTarget,
      behavior: 'smooth'
    });
  }
});

jQuery(document).on('wpcf7invalid', function(event) {
    var $form = jQuery(event.target);
    
    // находим статичный контейнер формы
    var $scrollContainer = $form.closest('.modal-wrap');
    var $errorOutput = $form.find('.wpcf7-response-output');
    
    if ($scrollContainer.length && $errorOutput.length) {
        // проверяем, скроллится ли .modal-wrap. Если нет — скроллим его внешнего родителя
        if ($scrollContainer.get(0).scrollHeight <= $scrollContainer.innerHeight()) {
            $scrollContainer = $scrollContainer.parent(); 
        }
        
        // вычисляем точное положение ошибки внутри контейнера со скроллом
        var scrollTopPosition = $errorOutput.offset().top - $scrollContainer.offset().top + $scrollContainer.scrollTop();
        
        // плавно прокручиваем к ошибке с небольшим отступом в 20px
        $scrollContainer.animate({
            scrollTop: scrollTopPosition - 20
        }, 400);
    }
});