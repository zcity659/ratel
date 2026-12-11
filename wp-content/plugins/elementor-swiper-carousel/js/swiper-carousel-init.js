(function ($) {
  const initSwiperCarousels = () => {
    const carousels = document.querySelectorAll(".my-swiper-carousel");

    carousels.forEach((carousel) => {
      if (carousel.classList.contains("swiper-initialized")) return;

      const slidesDesktop = parseInt(carousel.dataset.slidesDesktop || 3);
      const slidesTablet = parseInt(carousel.dataset.slidesTablet || 2);
      const slidesMobile = parseInt(carousel.dataset.slidesMobile || 1);
      const spaceBetween = parseInt(carousel.dataset.spaceBetween || 20);
      const autoplay = carousel.dataset.autoplay === "true";
      const navType = carousel.dataset.navType || "both";
      const pauseVideos = carousel.dataset.pauseVideos === "true";
      const deleteVideoAfter = carousel.dataset.deleteVideo === "true";
      const autoCleanDelay = parseInt(carousel.dataset.autoCleanDelay || 10000);

      const swiperOptions = {
        slidesPerView: slidesDesktop,
        spaceBetween: spaceBetween,
        loop: true,
        autoplay: autoplay ? { delay: 3000, disableOnInteraction: false } : false,
        breakpoints: {
          320: { slidesPerView: slidesMobile },
          768: { slidesPerView: slidesTablet },
          1024: { slidesPerView: slidesDesktop },
        },
      };

      if (navType === "arrows" || navType === "both") {
        swiperOptions.navigation = {
          nextEl: carousel.querySelector(".swiper-button-next"),
          prevEl: carousel.querySelector(".swiper-button-prev"),
        };
      }

      if (navType === "dots" || navType === "both") {
        swiperOptions.pagination = {
          el: carousel.querySelector(".swiper-pagination"),
          clickable: true,
        };
      }

      const swiper = new Swiper(carousel, swiperOptions);

      /* === VIDEO HANDLING (with adaptive play button) === */
      const slides = carousel.querySelectorAll(".esc-slide-inner");

      slides.forEach((slide) => {
        const videoSrc = slide.dataset.videoSrc;
        if (!videoSrc) return;

        const videoPoster = slide.dataset.videoPoster || "";
        const lazy = slide.dataset.videoLazy === "1";
        const hoverPlay = slide.dataset.videoHover === "1";
        const autoPlay = slide.dataset.videoAutoplay === "1";

        let videoEl = null;
        let isVisible = false;
        let created = false;
        let cleanTimer = null;

        const posterImg = slide.querySelector(".esc-video-poster");
        if (posterImg) {
          posterImg.style.transition = "opacity 0.4s ease";
          posterImg.style.opacity = "1";
        }

        // 🔘 адаптивная кнопка Play поверх постера
        let playBtn = slide.querySelector(".esc-video-play-btn");
        if (!playBtn) {
          playBtn = document.createElement("div");
          playBtn.className = "esc-video-play-btn";
          playBtn.innerHTML = "&#9658;"; // ▶ символ play
          Object.assign(playBtn.style, {
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            fontSize: "48px",
            color: "#fff",
            cursor: "pointer",
            zIndex: 5,
            opacity: "0.85",
            transition: "opacity 0.3s ease, transform 0.3s ease",
            textShadow: "0 2px 8px rgba(0,0,0,0.6)",
          });
          slide.appendChild(playBtn);
        }

        // делаем размер кнопки адаптивным
        const resizePlayButton = () => {
          const width = window.innerWidth;
          if (width < 480) {
            playBtn.style.fontSize = "32px";
          } else if (width < 768) {
            playBtn.style.fontSize = "40px";
          } else {
            playBtn.style.fontSize = "48px";
          }
        };
        resizePlayButton();
        window.addEventListener("resize", resizePlayButton);

        const fadePoster = (hide) => {
          if (posterImg) posterImg.style.opacity = hide ? "0" : "1";
        };

        const createVideoOnce = () => {
          if (created) return videoEl;
          created = true;

          videoEl = document.createElement("video");
          videoEl.src = videoSrc;
          videoEl.poster = videoPoster;
          videoEl.autoplay = false;
          videoEl.muted = true;
          videoEl.playsInline = true;
          videoEl.loop = false;
          videoEl.preload = lazy ? "none" : "auto";
          videoEl.className = "esc-video-element";

          Object.assign(videoEl.style, {
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: "0",
            transition: "opacity 0.4s ease",
            zIndex: 2,
          });

          videoEl.addEventListener("ended", () => hideVideo());
          slide.appendChild(videoEl);
          return videoEl;
        };

        const showVideo = () => {
          clearTimeout(cleanTimer);
          if (isVisible) return;
          isVisible = true;

          const v = createVideoOnce();
          fadePoster(true);
          playBtn.style.opacity = "0";
          playBtn.style.pointerEvents = "none";

          setTimeout(() => {
            v.style.opacity = "1";
            v.currentTime = 0;
            v.play().catch(() => {});
          }, 60);
        };

        const hideVideo = () => {
          if (!isVisible) return;
          isVisible = false;
          if (!videoEl) return;

          videoEl.pause();
          videoEl.style.opacity = "0";
          fadePoster(false);
          playBtn.style.opacity = "0.85";
          playBtn.style.pointerEvents = "auto";

          if (deleteVideoAfter) {
            cleanTimer = setTimeout(() => {
              if (videoEl && videoEl.parentNode) {
                videoEl.remove();
                videoEl = null;
                created = false;
              }
            }, autoCleanDelay);
          }
        };

        // 🟢 Hover (desktop)
        if (hoverPlay) {
          slide.addEventListener("mouseenter", showVideo);
          slide.addEventListener("mouseleave", hideVideo);
        }

        // 🔘 Клик по кнопке (mobile)
        playBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          showVideo();
        });

        if (autoPlay && !hoverPlay) showVideo();
      });

      // Останавливаем видео при смене слайда
      if (pauseVideos) {
        swiper.on("slideChange", () => {
          const allVideos = carousel.querySelectorAll("video.esc-video-element");
          allVideos.forEach((v) => {
            v.pause();
            v.currentTime = 0;
          });
        });
      }

      // Стоп/запуск autoplay при наведении на карусель
      carousel.addEventListener("mouseenter", () => {
        if (swiper.autoplay && swiper.autoplay.running) swiper.autoplay.stop();
      });
      carousel.addEventListener("mouseleave", () => {
        if (swiper.autoplay && !swiper.autoplay.running) swiper.autoplay.start();
      });
    });
  };

  jQuery(window).on("elementor/frontend/init", function () {
    elementorFrontend.hooks.addAction("frontend/element_ready/widget", initSwiperCarousels);
  });

  /*if (document.readyState === "complete") {
    initSwiperCarousels();
  } else {
    window.addEventListener("load", initSwiperCarousels);
  }*/
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSwiperCarousels);
  } else {
    initSwiperCarousels();
  }
})(jQuery);
