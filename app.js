/* Plume 官网交互脚本
 * 负责主题联动、系统识别下载、GitHub Releases 同步、Magic Move 滑块、
 * Hero 3D 景深与指针微倾、卡片追光边框及性能区动态可视化
 */

(function () {
  'use strict';

  var REPO = 'KevinXC5/plume';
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
      index: '01',
      title: '会话手风琴与折角附件',
      desc: '同一主题往来折叠为手风琴卡片，清晰呈现上下文；多格式折角文档附件支持悬停复制、另存为与右键定位，回复转发无损保留原 HTML 表格排版。',
      caption: '会话聚合手风琴、折角文档附件与 HTML 表格保真回复',
      pills: ['手风琴折叠行', 'PDF / XLS / PPT / ZIP 折角卡片', 'HTML 表格保真回复与签名分割线']
    },
    darkmode: {
      index: '02',
      title: '细图标侧栏与外观自定义',
      desc: '侧边栏支持一键收起为 52px 细图标栏（含分层动态图标与邮箱悬停选文件夹），支持隐藏发件人头像、切换邮箱服务图标与发件人聚合，浅深外观通透护眼。',
      caption: '可收起 52px 细图标侧栏、融体列表与深色外观',
      pills: ['52px 细图标侧栏与分层微动效', '发件人头像开关与邮箱服务图标', '发件人一键聚合与多选整理']
    },
    ai: {
      index: '03',
      title: 'AI 智能摘要与快捷回复',
      desc: '提炼自然段落摘要并生成上下文回复建议；内置 DeepSeek、OpenAI、通义千问、智谱 GLM、OpenRouter 与本地 / 局域网 Ollama 模型直连，支持全量拉取与可搜索单选。',
      caption: 'AI 智能摘要、上下文快捷回复与可搜索模型选择器',
      pills: ['自然段落摘要与回复建议', '全量模型拉取与搜索单选', 'DeepSeek / OpenAI / 局域网 Ollama 直连']
    },
    accounts: {
      index: '04',
      title: '多邮箱统一收发管理',
      desc: '内置 Gmail、Outlook / Microsoft 365（OAuth2 PKCE + XOAUTH2）、QQ、163、iCloud 与自定义 IMAP/SMTP（支持独立加密方式与 HTTP/SOCKS5 网络代理），全目录增量同步配合 SQLite 离线缓存。',
      caption: '六合一多邮箱管理、Outlook OAuth2 与独立网络代理',
      pills: ['Gmail / Outlook OAuth2 / QQ / 163 / iCloud', '自定义加密方式与 HTTP/SOCKS5 代理', 'SQLite WAL + FTS5 离线缓存']
    },
    smartisan: {
      index: '05',
      title: '锤子 OS 轻拟物双风格',
      desc: '默认保持经典简约气质，同时内置完整打磨的锤子 OS 轻拟物主题：暖象牙压纹与炭黑拉丝、微凹输入槽、微凸键帽、铭牌标签与发光蓝灯拨动开关，一键可视化切换。',
      caption: '锤子 OS 轻拟物与经典简约双风格可视化实时切换',
      pills: ['暖象牙压纹与炭黑拉丝', '微凹输入槽与实体微凸键帽', '标志性发光蓝灯拨动开关']
    },
    cli: {
      index: '06',
      title: '本地 CLI 与 AI 邮件整理',
      desc: '同单二进制内置 plume CLI，默认彻底关闭不监听端口、不建软链；按需开启「仅读取与同步」或「允许整理与建规则」即可让本地 AI 批量全量同步、归类移动并沉淀自动规则，严禁发信、草稿与永久删除。',
      caption: '默认彻底关闭 · 开启建链关闭删链 · 专为本地 AI 自动化整理邮件设计',
      pills: ['默认零端口零软链暴露', 'sync --all 全量同步与 --dry-run 预演', '严禁发信、草稿与永久删除']
    }
  };

  var DEFAULT_DISPLAY_VERSION = 'v0.2.3';

  var releaseState = buildReleaseState();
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

  // 只有 API 实际返回的资产才使用直链，其他情况回退到发布页
  function buildReleaseState(tagName, assets, publishedAt, htmlUrl) {
    var cleanTag = (tagName || '').trim();
    var releaseUrl = htmlUrl || RELEASES_LATEST_PAGE;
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

    ['mac-arm64', 'mac-amd64', 'win-amd64'].forEach(function (key) {
      if (!assetMap[key]) {
        assetMap[key] = { name: '', url: releaseUrl };
      }
    });

    return {
      tag: cleanTag,
      publishedAt: publishedAt || '',
      htmlUrl: releaseUrl,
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

  // 初始化宽屏核心特性舞台（横向 Magic Move 胶囊导航 + 步进切换 + 底部解说联动）
  function initFeatureTabs() {
    var tabsWrap = document.getElementById('feature-tabs');
    var indicator = document.getElementById('feature-tab-indicator');
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.feature-nav-btn'));
    var shots = Array.prototype.slice.call(document.querySelectorAll('[data-feature-shot]'));
    var pillsWrap = document.getElementById('feature-pills');
    var detailIndex = document.getElementById('feature-detail-index');
    var detailTitle = document.getElementById('feature-detail-title');
    var detailDesc = document.getElementById('feature-detail-desc');
    var stepCounter = document.getElementById('feature-step-counter');
    var prevBtn = document.getElementById('feature-prev-btn');
    var nextBtn = document.getElementById('feature-next-btn');

    if (!tabs.length) return;
    var activeIdx = 0;

    syncFeatureIndicator = function () {
      if (!tabsWrap || !indicator) return;
      var activeTab = tabsWrap.querySelector('.feature-nav-btn.is-active');
      if (!activeTab) return;
      indicator.style.width = activeTab.offsetWidth + 'px';
      indicator.style.height = activeTab.offsetHeight + 'px';
      indicator.style.transform = 'translate3d(' + activeTab.offsetLeft + 'px, ' + activeTab.offsetTop + 'px, 0)';
      indicator.classList.add('is-ready');
    };

    function activate(featureKey) {
      tabs.forEach(function (tab, idx) {
        var active = tab.dataset.feature === featureKey;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
        if (active) activeIdx = idx;
      });

      shots.forEach(function (shot) {
        shot.classList.toggle('is-visible', shot.dataset.featureShot === featureKey);
      });

      var meta = FEATURE_META[featureKey];
      if (meta) {
        if (detailIndex) detailIndex.textContent = meta.index;
        if (detailTitle) detailTitle.textContent = meta.title;
        if (detailDesc) detailDesc.textContent = meta.desc;
        if (stepCounter) stepCounter.textContent = meta.index + ' / 0' + tabs.length;

        if (pillsWrap) {
          pillsWrap.innerHTML = '';
          meta.pills.forEach(function (text) {
            var span = document.createElement('span');
            span.className = 'feature-pill';
            span.textContent = text;
            pillsWrap.appendChild(span);
          });
        }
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

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        var prev = tabs[(activeIdx - 1 + tabs.length) % tabs.length];
        if (prev) activate(prev.dataset.feature);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        var next = tabs[(activeIdx + 1) % tabs.length];
        if (next) activate(next.dataset.feature);
      });
    }

    // 等待布局稳定后对齐初始滑块坐标
    requestAnimationFrame(syncFeatureIndicator);
  }

  // 初始化高频微交互剧场（验证码四入口 / 后台一键退订 / 托盘快捷卡片）
  function initMicroDemos() {
    initOtpDemo();
    initUnsubDemo();
    initTrayDemo();
  }

  // 1. 验证码自动识别与四大入口一键复制演示
  function initOtpDemo() {
    var stage = document.getElementById('otp-demo-stage');
    if (!stage) return;

    var surfaceBtns = Array.prototype.slice.call(document.querySelectorAll('[data-otp-surface]'));
    var scenes = Array.prototype.slice.call(stage.querySelectorAll('[data-otp-scene]'));
    var hudToast = document.getElementById('otp-hud-toast');
    var hudText = document.getElementById('otp-hud-text');
    var browserSlot = document.getElementById('otp-browser-slot');
    var toastTimer = 0;
    var slotTimer = 0;

    function switchSurface(surface) {
      stage.setAttribute('data-active-surface', surface);
      surfaceBtns.forEach(function (btn) {
        var active = btn.dataset.otpSurface === surface;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      scenes.forEach(function (scene) {
        scene.classList.toggle('is-active', scene.dataset.otpScene === surface);
      });
    }

    surfaceBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchSurface(btn.dataset.otpSurface);
      });
    });

    stage.querySelectorAll('[data-otp-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.dataset.otpCopy || '';
        var feedback = btn.dataset.otpFeedback || ('已复制验证码 ' + code);

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(code).catch(function () {});
        }

        if (hudToast && hudText) {
          hudText.textContent = feedback;
          hudToast.classList.add('is-shown');
          clearTimeout(toastTimer);
          toastTimer = setTimeout(function () {
            hudToast.classList.remove('is-shown');
          }, 2400);
        }

        var labelTarget = btn.querySelector('.mock-otp-pill-label') || btn;
        var originText = btn.dataset.originLabel || labelTarget.textContent;
        btn.dataset.originLabel = originText;
        btn.classList.add('is-copied');
        labelTarget.textContent = '已复制 ✓';
        clearTimeout(btn._copyResetTimer);
        btn._copyResetTimer = setTimeout(function () {
          btn.classList.remove('is-copied');
          labelTarget.textContent = originText;
        }, 1600);

        // macOS 通知视角下同步演示浏览器保持焦点状态
        if (stage.getAttribute('data-active-surface') === 'macos' && browserSlot) {
          var placeholder = browserSlot.querySelector('.mock-input-placeholder');
          if (placeholder) {
            browserSlot.classList.add('is-filled');
            placeholder.textContent = code;
            clearTimeout(slotTimer);
            slotTimer = setTimeout(function () {
              browserSlot.classList.remove('is-filled');
              placeholder.textContent = '等待粘贴…';
            }, 2400);
          }
        }
      });
    });
  }

  // 2. 订阅邮件后台一键退订演示（旋转等待 -> 绿色持久已退订）
  function initUnsubDemo() {
    var bar = document.getElementById('unsub-demo-bar');
    var btn = document.getElementById('unsub-demo-btn');
    var textEl = document.getElementById('unsub-btn-text');
    var pipeline = document.getElementById('unsub-demo-pipeline');
    if (!bar || !btn || !textEl) return;

    var steps = pipeline ? Array.prototype.slice.call(pipeline.querySelectorAll('.pipeline-step')) : [];
    var timers = [];

    function clearAllTimers() {
      timers.forEach(function (id) { clearTimeout(id); });
      timers = [];
    }

    function setPipelineStage(mode) {
      steps.forEach(function (step, idx) {
        step.classList.remove('is-active', 'is-done');
        if (mode === 'idle' && idx === 0) {
          step.classList.add('is-active');
        } else if (mode === 'loading-1' && idx === 0) {
          step.classList.add('is-active');
        } else if (mode === 'loading-2') {
          if (idx === 0) step.classList.add('is-done');
          if (idx === 1) step.classList.add('is-active');
        } else if (mode === 'done') {
          if (idx === 0) step.classList.add('is-done');
        }
      });
    }

    btn.addEventListener('click', function () {
      var state = bar.getAttribute('data-state') || 'idle';
      if (state === 'loading') return;

      clearAllTimers();

      if (state === 'done') {
        bar.setAttribute('data-state', 'idle');
        textEl.textContent = '一键退订';
        setPipelineStage('idle');
        return;
      }

      bar.setAttribute('data-state', 'loading');
      textEl.textContent = '退订中…';
      setPipelineStage('loading-1');

      timers.push(setTimeout(function () {
        setPipelineStage('loading-2');
      }, 380));

      timers.push(setTimeout(function () {
        bar.setAttribute('data-state', 'done');
        textEl.textContent = '已退订';
        setPipelineStage('done');
      }, 920));
    });
  }

  // 3. 菜单栏托盘快捷卡片演示（验证码胶囊 / 悬停展开已读与删除 / 废纸篓与彻底删除浮层）
  function initTrayDemo() {
    var card = document.getElementById('tray-demo-card');
    if (!card) return;

    var unreadBadge = document.getElementById('tray-unread-count');
    var resetBtn = document.getElementById('tray-demo-reset');
    var feedbackEl = document.getElementById('tray-demo-feedback');
    var items = Array.prototype.slice.call(card.querySelectorAll('.mock-tray-item'));

    function closeAllPopovers() {
      card.querySelectorAll('.tray-delete-popover').forEach(function (pop) {
        pop.hidden = true;
      });
      card.querySelectorAll('[data-tray-action="delete"]').forEach(function (btn) {
        btn.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      });
    }

    function refreshTrayStats() {
      var unread = 0;
      var changed = false;
      items.forEach(function (item) {
        var removed = item.classList.contains('is-removed');
        var read = item.classList.contains('is-read');
        if (removed || read) changed = true;
        if (!removed && !read) unread += 1;
      });

      if (unreadBadge) {
        unreadBadge.textContent = unread > 0 ? (unread + ' 封未读') : '全部已清';
      }
      if (resetBtn) {
        resetBtn.hidden = !changed;
      }
    }

    card.querySelectorAll('[data-tray-otp]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var code = chip.dataset.trayOtp || '';
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(code).catch(function () {});
        }
        var span = chip.querySelector('span');
        if (span) {
          chip.classList.add('is-copied');
          span.textContent = '已复制';
          clearTimeout(chip._timer);
          chip._timer = setTimeout(function () {
            chip.classList.remove('is-copied');
            span.textContent = code;
          }, 1500);
        }
        if (feedbackEl) {
          feedbackEl.textContent = '已从托盘一键复制验证码 ' + code;
        }
      });
    });

    items.forEach(function (item) {
      var readBtn = item.querySelector('[data-tray-action="read"]');
      var deleteBtn = item.querySelector('[data-tray-action="delete"]');
      var popover = item.querySelector('.tray-delete-popover');

      if (readBtn) {
        readBtn.addEventListener('click', function () {
          closeAllPopovers();
          var isRead = item.classList.toggle('is-read');
          refreshTrayStats();
          if (feedbackEl) {
            feedbackEl.textContent = isRead ? '已顺手标记为已读，无需切回主窗口' : '已恢复为未读状态';
          }
        });
      }

      if (deleteBtn && popover) {
        deleteBtn.addEventListener('click', function (event) {
          event.stopPropagation();
          var willOpen = popover.hidden;
          closeAllPopovers();
          if (willOpen) {
            popover.hidden = false;
            deleteBtn.classList.add('is-open');
            deleteBtn.setAttribute('aria-expanded', 'true');
          }
        });

        popover.querySelectorAll('[data-tray-confirm]').forEach(function (choice) {
          choice.addEventListener('click', function (event) {
            event.stopPropagation();
            var mode = choice.dataset.trayConfirm;
            closeAllPopovers();
            item.classList.add('is-removed');
            refreshTrayStats();
            if (feedbackEl) {
              feedbackEl.textContent = mode === 'purge'
                ? '已彻底删除一次性邮件，可点右上角复原演示'
                : '已移至废纸篓，可点右上角复原演示';
            }
          });
        });
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        closeAllPopovers();
        items.forEach(function (item) {
          item.classList.remove('is-read', 'is-removed');
        });
        refreshTrayStats();
        if (feedbackEl) {
          feedbackEl.textContent = '悬停右侧按钮展开「已读 / 删除」，点击删除弹出轻量浮层';
        }
      });
    }

    document.addEventListener('click', function (event) {
      if (!card.contains(event.target)) {
        closeAllPopovers();
      }
    });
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
    var displayTag = releaseState.tag || DEFAULT_DISPLAY_VERSION;
    document.querySelectorAll('[data-release-version]').forEach(function (el) {
      el.textContent = displayTag;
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

      if (nameEl && asset) nameEl.textContent = asset.name || '安装包见发布页';
      if (linkEl && asset) {
        linkEl.setAttribute('href', asset.url);
        linkEl.textContent = asset.name
          ? (key === 'win-amd64' ? '下载安装程序' : '下载 DMG 安装包')
          : '前往发布页下载';
      }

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

    var versionPrefix = displayTag ? displayTag + ' · ' : '';
    if (detectedPlatform === 'mobile' || detectedPlatform === 'other') {
      heroBtn.setAttribute('data-os-icon', 'download');
      heroBtn.setAttribute('href', '#download');
      heroLabel.textContent = '获取桌面端 Plume';
      heroMeta.textContent = versionPrefix + '支持 macOS 与 Windows';
      return;
    }

    var heroAsset = releaseState.assets[detectedPlatform];
    heroBtn.setAttribute('href', heroAsset.url);

    if (detectedPlatform === 'mac-amd64') {
      heroBtn.setAttribute('data-os-icon', 'mac');
      heroLabel.textContent = heroAsset.name ? '下载 macOS Intel 版' : '前往 GitHub 下载';
      heroMeta.textContent = versionPrefix + 'macOS 13.0+ Intel x86_64';
    } else if (detectedPlatform === 'win-amd64') {
      heroBtn.setAttribute('data-os-icon', 'win');
      heroLabel.textContent = heroAsset.name ? '下载 Windows 版' : '前往 GitHub 下载';
      heroMeta.textContent = versionPrefix + 'Windows 64 位安装程序';
    } else {
      heroBtn.setAttribute('data-os-icon', 'mac');
      heroLabel.textContent = heroAsset.name ? '下载 macOS Apple Silicon 版' : '前往 GitHub 下载';
      heroMeta.textContent = versionPrefix + 'macOS 13.0+';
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
        // 离线或受限于速率限制时静默保留发布页链接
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
    initMicroDemos();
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
