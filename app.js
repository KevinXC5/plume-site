/* Plume 官网交互脚本
 * 负责主题联动、系统识别下载、GitHub Releases 同步、Magic Move 滑块、
 * Hero 3D 景深与指针微倾、卡片追光边框及性能区动态可视化
 */

(function () {
  'use strict';

  var REPO = 'KevinXC5/plume';
  var FALLBACK_VERSION = '0.1.13';
  var FALLBACK_TAG = 'v' + FALLBACK_VERSION;
  var RELEASES_LATEST_PAGE = 'https://github.com/' + REPO + '/releases/latest';
  var RELEASES_API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  var THEME_STORAGE_KEY = 'plume-theme';

  var HERO_CAPTIONS = {
    'classic-light': '经典简约浅色 · 三栏极简布局 · 即时发件人聚合',
    'classic-dark': '经典简约深色 · 发件人聚合视图 · 深色折角附件',
    'smartisan-light': '锤子 OS 轻拟物浅色 · 暖象牙压纹 · 微凹输入槽与实体键帽',
    'smartisan-dark': '锤子 OS 轻拟物深色 · 中性炭黑拉丝 · 阳极氧化倒角描边'
  };

  var HERO_LIGHTBOX_CAPTIONS = {
    'classic-light': 'Plume 经典简约 · 浅色主界面',
    'classic-dark': 'Plume 经典简约 · 深色主界面',
    'smartisan-light': 'Plume 锤子 OS 轻拟物 · 浅色主界面',
    'smartisan-dark': 'Plume 锤子 OS 轻拟物 · 深色主界面'
  };

  var FEATURE_META = {
    aggregate: {
      caption: '会话聚合手风琴、折角文档附件与 HTML 表格保真回复',
      pills: ['手风琴折叠行', 'PDF / XLS / PPT / ZIP 折角卡片', 'HTML 表格保真回复与签名分割线']
    },
    darkmode: {
      caption: '深色外观、发件人一键聚合与快捷多选整理',
      pills: ['发件人一键归拢', '顶栏一键多选与 ⌘A 全选', '废纸篓原目录还原']
    },
    ai: {
      caption: 'AI 智能摘要、上下文快捷回复与可搜索模型选择器',
      pills: ['自然段落摘要', '全量模型拉取与实时搜索单选', 'DeepSeek / OpenAI / 通义千问 / Ollama']
    },
    accounts: {
      caption: '五合一多邮箱账号管理与全目录 UID 轻量增量同步',
      pills: ['Gmail / QQ / 163 / iCloud', '全目录 UID 轻量增量同步', 'SQLite WAL + FTS5 离线缓存']
    },
    smartisan: {
      caption: '锤子 OS 轻拟物与经典简约双风格可视化实时切换',
      pills: ['暖象牙压纹与炭黑拉丝', '微凹输入槽与实体微凸键帽', '标志性发光蓝灯拨动开关']
    }
  };

  var releaseState = buildReleaseState(FALLBACK_TAG, []);
  var detectedPlatform = 'mac-arm64';
  var userOverrodeHeroPreview = false;
  var heroPreviewMode = 'light';
  var heroPreviewStyle = 'classic';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 滑块同步回调引用（用于窗口缩放时统一重算）
  var syncPreviewIndicator = function () {};
  var syncStyleIndicator = function () {};
  var syncFeatureIndicator = function () {};
  var syncActiveNavIndicator = function () {};

  // 根据版本与资产列表构造下载映射，缺失时平滑回退至规范直链或 Releases 页面
  function buildReleaseState(tagName, assets, publishedAt, htmlUrl) {
    var cleanTag = (tagName || FALLBACK_TAG).trim();
    var ver = cleanTag.replace(/^v/i, '');
    var expectedNames = {
      'mac-arm64': 'plume-' + ver + '-arm64.dmg',
      'mac-amd64': 'plume-' + ver + '-amd64.dmg',
      'win-amd64': 'plume-setup-' + ver + '-amd64.exe'
    };

    var assetMap = {};
    if (Array.isArray(assets) && assets.length > 0) {
      assets.forEach(function (asset) {
        if (!asset || !asset.name || !asset.browser_download_url) return;
        var name = asset.name.toLowerCase();
        if (name.endsWith('-arm64.dmg')) {
          assetMap['mac-arm64'] = { name: asset.name, url: asset.browser_download_url };
        } else if (name.endsWith('-amd64.dmg')) {
          assetMap['mac-amd64'] = { name: asset.name, url: asset.browser_download_url };
        } else if (name.endsWith('-amd64.exe')) {
          assetMap['win-amd64'] = { name: asset.name, url: asset.browser_download_url };
        }
      });
    }

    var fallbackBase = 'https://github.com/' + REPO + '/releases/download/' + cleanTag + '/';
    ['mac-arm64', 'mac-amd64', 'win-amd64'].forEach(function (key) {
      if (!assetMap[key]) {
        assetMap[key] = {
          name: expectedNames[key],
          url: Array.isArray(assets) && assets.length > 0
            ? (htmlUrl || RELEASES_LATEST_PAGE)
            : (fallbackBase + expectedNames[key])
        };
      }
    });

    return {
      tag: cleanTag,
      version: ver,
      publishedAt: publishedAt || '',
      htmlUrl: htmlUrl || RELEASES_LATEST_PAGE,
      assets: assetMap
    };
  }

  // 更新主题并同步图标、Favicon 与 Hero 窗口预览
  function applyTheme(theme, options) {
    var normalized = theme === 'dark' ? 'dark' : 'light';
    var opts = options || {};
    document.documentElement.setAttribute('data-theme', normalized);

    var metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', normalized === 'dark' ? '#090b10' : '#fbfbfd');
    }

    var favicon = document.getElementById('site-favicon');
    if (favicon) {
      favicon.setAttribute('href', normalized === 'dark' ? './assets/icons/icon-dark.svg' : './assets/icons/icon-light.svg');
    }

    document.querySelectorAll('[data-light-src][data-dark-src]').forEach(function (img) {
      img.setAttribute('src', normalized === 'dark' ? img.dataset.darkSrc : img.dataset.lightSrc);
    });

    if (!opts.keepPreview || !userOverrodeHeroPreview) {
      setHeroPreviewMode(normalized, false);
    }

    if (opts.persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
      } catch (e) {}
    }
  }

  // 统一同步 Hero 主界面截图（风格 × 明暗双维度）与双 Magic Move 胶囊
  function renderHeroPreview() {
    var key = heroPreviewStyle + '-' + heroPreviewMode;
    var showcase = document.getElementById('hero-showcase');
    var caption = document.getElementById('hero-stage-caption');

    if (showcase) {
      showcase.setAttribute('data-preview', heroPreviewMode);
      showcase.setAttribute('data-preview-style', heroPreviewStyle);
    }

    document.querySelectorAll('[data-hero-shot]').forEach(function (img) {
      img.classList.toggle('is-visible', img.dataset.heroShot === key);
    });

    if (caption && HERO_CAPTIONS[key]) {
      caption.textContent = HERO_CAPTIONS[key];
    }

    document.querySelectorAll('[data-preview-mode]').forEach(function (btn) {
      var active = btn.dataset.previewMode === heroPreviewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    document.querySelectorAll('[data-preview-style]').forEach(function (btn) {
      var active = btn.dataset.previewStyle === heroPreviewStyle;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    syncPreviewIndicator();
    syncStyleIndicator();
  }

  // 切换 Hero 主界面浅色 / 深色预览
  function setHeroPreviewMode(mode, isUserAction) {
    heroPreviewMode = mode === 'dark' ? 'dark' : 'light';
    if (isUserAction) {
      userOverrodeHeroPreview = true;
    }
    renderHeroPreview();
  }

  // 切换 Hero 主界面风格（经典简约 / 锤子拟物）
  function setHeroPreviewStyle(style) {
    heroPreviewStyle = style === 'smartisan' ? 'smartisan' : 'classic';
    renderHeroPreview();
  }

  // 初始化 Hero 浅深与风格双分段器的 Magic Move 滑块
  function initPreviewSegmentedIndicator() {
    function bindSegmented(controlId, indicatorId) {
      var control = document.getElementById(controlId);
      var indicator = document.getElementById(indicatorId);
      if (!control || !indicator) return function () {};
      return function () {
        var activeBtn = control.querySelector('.segmented-btn.is-active');
        if (!activeBtn) return;
        indicator.style.width = activeBtn.offsetWidth + 'px';
        indicator.style.transform = 'translate3d(' + activeBtn.offsetLeft + 'px, 0, 0)';
      };
    }

    syncPreviewIndicator = bindSegmented('preview-segmented', 'preview-segment-indicator');
    syncStyleIndicator = bindSegmented('style-segmented', 'style-segment-indicator');
    syncPreviewIndicator();
    syncStyleIndicator();
  }

  // 初始化顶部导航栏 Magic Move 胶囊（悬停跟随 + 滚动高亮）
  function initNavMagicPill() {
    var nav = document.getElementById('main-nav');
    var pill = document.getElementById('nav-magic-pill');
    if (!nav || !pill) return;

    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    var currentSectionLink = null;
    var isHovering = false;

    function moveToLink(link) {
      if (!link || nav.offsetParent === null) {
        pill.classList.remove('is-visible');
        return;
      }
      pill.style.width = link.offsetWidth + 'px';
      pill.style.transform = 'translate3d(' + link.offsetLeft + 'px, 0, 0)';
      pill.classList.add('is-visible');
    }

    links.forEach(function (link) {
      link.addEventListener('mouseenter', function () {
        isHovering = true;
        moveToLink(link);
      });
      link.addEventListener('focus', function () {
        isHovering = true;
        moveToLink(link);
      });
    });

    nav.addEventListener('mouseleave', function () {
      isHovering = false;
      if (currentSectionLink) {
        moveToLink(currentSectionLink);
      } else {
        pill.classList.remove('is-visible');
      }
    });

    var sectionIds = ['features', 'benchmarks', 'download'];
    syncActiveNavIndicator = function () {
      var scrollPos = window.scrollY + 180;
      var activeId = null;

      sectionIds.forEach(function (id) {
        var el = document.getElementById(id);
        if (el && scrollPos >= el.offsetTop) {
          activeId = id;
        }
      });

      currentSectionLink = null;
      links.forEach(function (link) {
        var matched = activeId && link.dataset.navSection === activeId;
        link.classList.toggle('is-active', Boolean(matched));
        if (matched) currentSectionLink = link;
      });

      if (!isHovering) {
        if (currentSectionLink) {
          moveToLink(currentSectionLink);
        } else {
          pill.classList.remove('is-visible');
        }
      }
    };

    syncActiveNavIndicator();
  }

  // 初始化核心特性 Tab 与 Magic Move 高亮底壳
  function initFeatureTabs() {
    var tabsWrap = document.getElementById('feature-tabs');
    var indicator = document.getElementById('feature-tab-indicator');
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.feature-tab'));
    var shots = Array.prototype.slice.call(document.querySelectorAll('[data-feature-shot]'));
    var pillsWrap = document.getElementById('feature-pills');

    syncFeatureIndicator = function () {
      if (!tabsWrap || !indicator) return;
      var activeTab = tabsWrap.querySelector('.feature-tab.is-active');
      if (!activeTab) return;
      indicator.style.width = activeTab.offsetWidth + 'px';
      indicator.style.height = activeTab.offsetHeight + 'px';
      indicator.style.transform = 'translate3d(' + activeTab.offsetLeft + 'px, ' + activeTab.offsetTop + 'px, 0)';
      indicator.classList.add('is-ready');
    };

    function activate(featureKey) {
      tabs.forEach(function (tab) {
        var active = tab.dataset.feature === featureKey;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });

      shots.forEach(function (shot) {
        shot.classList.toggle('is-visible', shot.dataset.featureShot === featureKey);
      });

      var meta = FEATURE_META[featureKey];
      if (pillsWrap && meta) {
        pillsWrap.innerHTML = '';
        meta.pills.forEach(function (text) {
          var span = document.createElement('span');
          span.className = 'feature-pill';
          span.textContent = text;
          pillsWrap.appendChild(span);
        });
      }

      syncFeatureIndicator();
    }

    tabs.forEach(function (tab, idx) {
      tab.addEventListener('click', function () {
        activate(tab.dataset.feature);
      });

      tab.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault();
          var next = tabs[(idx + 1) % tabs.length];
          next.focus();
          activate(next.dataset.feature);
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          var prev = tabs[(idx - 1 + tabs.length) % tabs.length];
          prev.focus();
          activate(prev.dataset.feature);
        }
      });
    });

    // 等待布局稳定后对齐初始滑块坐标
    requestAnimationFrame(syncFeatureIndicator);
  }

  // 初始化卡片指针追光边框（Spotlight Hover Glow）
  function initSpotlightCards() {
    if (reduceMotion) return;

    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-spotlight]'));
    cards.forEach(function (card) {
      var rafId = 0;
      var latestX = 0;
      var latestY = 0;

      card.addEventListener('pointermove', function (event) {
        if (event.pointerType === 'touch') return;
        var rect = card.getBoundingClientRect();
        latestX = event.clientX - rect.left;
        latestY = event.clientY - rect.top;

        if (!rafId) {
          rafId = requestAnimationFrame(function () {
            rafId = 0;
            card.style.setProperty('--spot-x', latestX.toFixed(1) + 'px');
            card.style.setProperty('--spot-y', latestY.toFixed(1) + 'px');
            card.style.setProperty('--spot-opacity', '1');
          });
        }
      });

      card.addEventListener('pointerleave', function () {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        card.style.setProperty('--spot-opacity', '0');
      });
    });
  }

  // 初始化 Hero 窗口指针微倾与柔光反射
  function initHeroStageTilt() {
    if (reduceMotion) return;

    var showcase = document.getElementById('hero-showcase');
    var stage3d = document.getElementById('hero-stage-3d');
    if (!showcase || !stage3d) return;

    var rafId = 0;
    var pointerX = 0.5;
    var pointerY = 0.5;

    showcase.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch' || window.innerWidth <= 768) return;
      var rect = showcase.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      pointerY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));

      if (!rafId) {
        rafId = requestAnimationFrame(function () {
          rafId = 0;
          var tiltRy = (pointerX - 0.5) * 3.0;
          var tiltRx = (0.5 - pointerY) * 2.2;
          stage3d.style.setProperty('--tilt-rx', tiltRx.toFixed(2) + 'deg');
          stage3d.style.setProperty('--tilt-ry', tiltRy.toFixed(2) + 'deg');
          stage3d.style.setProperty('--sheen-x', (pointerX * 100).toFixed(1) + '%');
          stage3d.style.setProperty('--sheen-y', (pointerY * 100).toFixed(1) + '%');
          stage3d.style.setProperty('--sheen-opacity', '1');
        });
      }
    });

    showcase.addEventListener('pointerleave', function () {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      stage3d.style.setProperty('--tilt-rx', '0deg');
      stage3d.style.setProperty('--tilt-ry', '0deg');
      stage3d.style.setProperty('--sheen-opacity', '0');
    });
  }

  // 滚动统一调度：顶部进度条 + 导航栏微影 + Hero 3D 透视舒展 + 导航滑块高亮
  function initScrollEffects() {
    var progressEl = document.getElementById('scroll-progress');
    var headerEl = document.getElementById('site-header');
    var stage3d = document.getElementById('hero-stage-3d');
    var ticking = false;

    function update() {
      ticking = false;
      var scrollY = window.scrollY || window.pageYOffset || 0;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = docHeight > 0 ? Math.max(0, Math.min(1, scrollY / docHeight)) : 0;

      if (progressEl) {
        progressEl.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      }

      if (headerEl) {
        headerEl.classList.toggle('is-scrolled', scrollY > 12);
      }

      if (stage3d && !reduceMotion && window.innerWidth > 768) {
        var unfold = Math.max(0, Math.min(1, scrollY / 320));
        var rx = 5.5 * (1 - unfold);
        var scale = 0.976 + 0.024 * unfold;
        stage3d.style.setProperty('--scroll-rx', rx.toFixed(2) + 'deg');
        stage3d.style.setProperty('--scroll-scale', scale.toFixed(4));
      }

      syncActiveNavIndicator();
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    update();
  }

  // 性能实测区进入视口时触发数字递增与轻量化对比条动画
  function initBenchmarkCounters() {
    var grid = document.getElementById('metrics-grid');
    if (!grid) return;

    var animated = false;

    function runCounters() {
      if (animated) return;
      animated = true;
      grid.classList.add('is-animated');

      if (reduceMotion) return;

      var nums = Array.prototype.slice.call(grid.querySelectorAll('[data-count-to]'));
      nums.forEach(function (el) {
        var target = parseFloat(el.dataset.countTo);
        var decimals = parseInt(el.dataset.countDecimals || '0', 10);
        if (isNaN(target) || target === 0) {
          el.textContent = target.toFixed(decimals);
          return;
        }

        var duration = 880;
        var start = performance.now();

        function step(now) {
          var t = Math.min(1, (now - start) / duration);
          // easeOutExpo 丝滑减速落位
          var eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
          el.textContent = (target * eased).toFixed(decimals);
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            el.textContent = target.toFixed(decimals);
          }
        }

        requestAnimationFrame(step);
      });
    }

    if (reduceMotion || typeof IntersectionObserver !== 'function') {
      runCounters();
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runCounters();
            observer.disconnect();
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(grid);

    // 兜底：快速滚过或点击锚点跳转时也确保对比条与数字动效触发到位
    var onScrollCheck = function () {
      if (animated) {
        window.removeEventListener('scroll', onScrollCheck);
        return;
      }
      var rect = grid.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.92) {
        runCounters();
        observer.disconnect();
        window.removeEventListener('scroll', onScrollCheck);
      }
    };
    window.addEventListener('scroll', onScrollCheck, { passive: true });
    onScrollCheck();
  }

  // 滚动 stagger 渐入（已滚过或靠近视口即显现，同时兜底防止跳锚点漏显）
  function initScrollReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;

    if (reduceMotion || typeof IntersectionObserver !== 'function') {
      items.forEach(function (el) { el.classList.add('is-revealed'); });
      return;
    }

    document.documentElement.classList.add('has-reveal');

    function revealVisibleOrPassed() {
      var cutoff = window.innerHeight + 60;
      items.forEach(function (el) {
        if (el.classList.contains('is-revealed')) return;
        var rect = el.getBoundingClientRect();
        if (rect.top <= cutoff) {
          el.classList.add('is-revealed');
        }
      });
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px 60px 0px' }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });

    revealVisibleOrPassed();
    window.addEventListener('scroll', revealVisibleOrPassed, { passive: true });
    window.addEventListener('hashchange', function () {
      setTimeout(revealVisibleOrPassed, 80);
    });
  }

  // 识别访客操作系统与芯片架构，用于 Hero 智能下载与推荐卡片高亮
  function detectPlatform() {
    var ua = navigator.userAgent || '';
    var platform = (navigator.platform || '').toLowerCase();

    if (/iphone|ipad|ipod|android/i.test(ua)) {
      return Promise.resolve('mobile');
    }

    if (/win/i.test(platform) || /windows/i.test(ua)) {
      return Promise.resolve('win-amd64');
    }

    var isMac = /mac/i.test(platform) || /macintosh|mac os x/i.test(ua);
    if (!isMac) {
      return Promise.resolve('other');
    }

    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      return navigator.userAgentData
        .getHighEntropyValues(['architecture'])
        .then(function (data) {
          var arch = (data && data.architecture ? data.architecture : '').toLowerCase();
          if (arch === 'x86' || arch === 'x86_64') return 'mac-amd64';
          if (arch === 'arm' || arch === 'arm64') return 'mac-arm64';
          return detectMacArchFallback();
        })
        .catch(function () {
          return detectMacArchFallback();
        });
    }

    return Promise.resolve(detectMacArchFallback());
  }

  function detectMacArchFallback() {
    try {
      var canvas = document.createElement('canvas');
      var gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (gl) {
        var debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          var renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
          if (/apple/i.test(renderer) && !/intel/i.test(renderer)) {
            return 'mac-arm64';
          }
          if (/intel|amd|radeon/i.test(renderer)) {
            return 'mac-amd64';
          }
        }
      }
    } catch (e) {}
    return 'mac-arm64';
  }

  // 将当前版本和识别到的平台同步到 Hero CTA 与多平台下载卡片
  function renderDownloadUI() {
    document.querySelectorAll('[data-release-version]').forEach(function (el) {
      el.textContent = releaseState.tag;
    });

    var notesLink = document.getElementById('release-notes-link');
    if (notesLink) {
      notesLink.setAttribute('href', releaseState.htmlUrl);
    }

    var dateEl = document.getElementById('release-date');
    if (dateEl && releaseState.publishedAt) {
      var parsed = new Date(releaseState.publishedAt);
      if (!isNaN(parsed.getTime())) {
        dateEl.textContent = parsed.getFullYear() + '年' + (parsed.getMonth() + 1) + '月' + parsed.getDate() + '日发布';
      }
    }

    ['mac-arm64', 'mac-amd64', 'win-amd64'].forEach(function (key) {
      var asset = releaseState.assets[key];
      var nameEl = document.querySelector('[data-asset-name="' + key + '"]');
      var linkEl = document.querySelector('[data-asset-link="' + key + '"]');
      var cardEl = document.querySelector('[data-platform-card="' + key + '"]');

      if (nameEl && asset) nameEl.textContent = asset.name;
      if (linkEl && asset) linkEl.setAttribute('href', asset.url);

      if (cardEl) {
        var isRec = detectedPlatform === key || (detectedPlatform !== 'mac-amd64' && detectedPlatform !== 'win-amd64' && key === 'mac-arm64');
        cardEl.classList.toggle('is-recommended', isRec);
        var badge = cardEl.querySelector('.recommend-badge');
        if (badge) badge.hidden = !isRec;
        if (linkEl) {
          linkEl.classList.toggle('btn-primary', isRec);
          linkEl.classList.toggle('btn-secondary', !isRec);
        }
      }
    });

    var heroBtn = document.getElementById('hero-download-btn');
    var heroLabel = document.getElementById('hero-download-label');
    var heroMeta = document.getElementById('hero-meta-spec');

    if (!heroBtn || !heroLabel || !heroMeta) return;

    if (detectedPlatform === 'mac-amd64') {
      heroBtn.setAttribute('href', releaseState.assets['mac-amd64'].url);
      heroLabel.textContent = '下载 macOS Intel 版';
      heroMeta.textContent = releaseState.tag + ' · macOS 13.0+ Intel x86_64';
    } else if (detectedPlatform === 'win-amd64') {
      heroBtn.setAttribute('href', releaseState.assets['win-amd64'].url);
      heroLabel.textContent = '下载 Windows 版';
      heroMeta.textContent = releaseState.tag + ' · Windows 64 位安装程序';
    } else if (detectedPlatform === 'mobile' || detectedPlatform === 'other') {
      heroBtn.setAttribute('href', '#download');
      heroLabel.textContent = '获取桌面端 Plume';
      heroMeta.textContent = releaseState.tag + ' · 支持 macOS 与 Windows';
    } else {
      heroBtn.setAttribute('href', releaseState.assets['mac-arm64'].url);
      heroLabel.textContent = '下载 macOS Apple Silicon 版';
      heroMeta.textContent = releaseState.tag + ' · 7.6 MB · macOS 13.0+';
    }
  }

  // 异步拉取 GitHub Latest Release，失败或限流时静默保持回退状态
  function fetchLatestRelease() {
    if (typeof fetch !== 'function') return;

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 4500) : null;

    fetch(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.tag_name) return;
        releaseState = buildReleaseState(data.tag_name, data.assets || [], data.published_at, data.html_url);
        renderDownloadUI();
      })
      .catch(function () {
        // 离线或受限于速率限制时静默使用回退版本
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });
  }

  // 初始化高清截图灯箱
  function initLightbox() {
    var lightbox = document.getElementById('lightbox');
    var imgEl = document.getElementById('lightbox-img');
    var captionEl = document.getElementById('lightbox-caption');
    var closeBtn = document.getElementById('lightbox-close');
    var backdrop = document.getElementById('lightbox-backdrop');
    var heroTrigger = document.getElementById('hero-zoom-trigger');
    var featureTrigger = document.getElementById('feature-zoom-trigger');

    if (!lightbox || !imgEl || !captionEl) return;

    function openLightbox(src, alt, caption) {
      imgEl.setAttribute('src', src);
      imgEl.setAttribute('alt', alt || '');
      captionEl.textContent = caption || alt || '';
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      imgEl.removeAttribute('src');
      document.body.style.overflow = '';
    }

    if (heroTrigger) {
      heroTrigger.addEventListener('click', function () {
        var key = heroPreviewStyle + '-' + heroPreviewMode;
        var shot = document.getElementById('hero-shot-' + key);
        if (shot) {
          openLightbox(shot.getAttribute('src'), shot.getAttribute('alt'), HERO_LIGHTBOX_CAPTIONS[key] || shot.getAttribute('alt'));
        }
      });
    }

    if (featureTrigger) {
      featureTrigger.addEventListener('click', function () {
        var visible = document.querySelector('.feature-shot.is-visible');
        if (visible) {
          var key = visible.dataset.featureShot;
          var cap = FEATURE_META[key] ? FEATURE_META[key].caption : visible.getAttribute('alt');
          openLightbox(visible.getAttribute('src'), visible.getAttribute('alt'), cap);
        }
      });
    }

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (backdrop) backdrop.addEventListener('click', closeLightbox);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeLightbox();
    });
  }

  // 初始化移动端折叠导航
  function initMobileMenu() {
    var btn = document.getElementById('mobile-menu-btn');
    var drawer = document.getElementById('mobile-nav-drawer');
    if (!btn || !drawer) return;

    function closeDrawer() {
      drawer.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }

    btn.addEventListener('click', function () {
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      drawer.hidden = expanded;
      btn.setAttribute('aria-expanded', String(!expanded));
    });

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeDrawer);
    });
  }

  // 主启动入口
  function init() {
    initPreviewSegmentedIndicator();
    initNavMagicPill();
    initFeatureTabs();
    initSpotlightCards();
    initHeroStageTilt();
    initScrollEffects();
    initBenchmarkCounters();
    initScrollReveal();
    initLightbox();
    initMobileMenu();

    var initialTheme = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(initialTheme, { persist: false, keepPreview: false });

    var toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        var current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        var next = current === 'dark' ? 'light' : 'dark';
        userOverrodeHeroPreview = false;
        applyTheme(next, { persist: true, keepPreview: false });
      });
    }

    // 未手动固定主题时，自动跟随系统浅深色变化
    if (window.matchMedia) {
      var mql = window.matchMedia('(prefers-color-scheme: dark)');
      var onMediaChange = function (event) {
        try {
          if (localStorage.getItem(THEME_STORAGE_KEY)) return;
        } catch (e) {}
        applyTheme(event.matches ? 'dark' : 'light', { persist: false, keepPreview: true });
      };
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onMediaChange);
      }
    }

    document.querySelectorAll('[data-preview-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setHeroPreviewMode(btn.dataset.previewMode, true);
      });
    });

    document.querySelectorAll('[data-preview-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setHeroPreviewStyle(btn.dataset.previewStyle);
      });
    });

    // 窗口缩放时平滑重算全部 Magic Move 滑块位置
    var resizeRaf = 0;
    window.addEventListener('resize', function () {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () {
        resizeRaf = 0;
        syncPreviewIndicator();
        syncStyleIndicator();
        syncFeatureIndicator();
        syncActiveNavIndicator();
      });
    });

    detectPlatform().then(function (platform) {
      detectedPlatform = platform;
      renderDownloadUI();
      fetchLatestRelease();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
