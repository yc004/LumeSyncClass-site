/* 站点交互：移动端导航、代码复制、目录高亮。无外部依赖。 */
(() => {
  'use strict';

  /* 移动端导航 */
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* 提示词卡片：标签页 / 换措辞 / 一键复制 */
  const asyncCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
  };

  const flash = (button, html, label) => {
    button.dataset.copied = '1';
    button.innerHTML = html;
    setTimeout(() => {
      button.dataset.copied = '0';
      button.textContent = label();
    }, 1800);
  };

  document.querySelectorAll('[data-prompt-card]').forEach((card) => {
    const tabs = [...card.querySelectorAll('[data-tab]')];
    const panes = [...card.querySelectorAll('[data-pane]')];
    const copyButton = card.querySelector('.pc-copy');
    const variantButton = card.querySelector('[data-variant-cycle]');

    /* 标签页：agent / cmd 两个面板互斥 */
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((item) => item.setAttribute('aria-selected', String(item === tab)));
        panes.forEach((pane) => { pane.hidden = pane.dataset.pane !== tab.dataset.tab; });
        card.dataset.mode = tab.dataset.tab;
        if (copyButton) copyButton.textContent = tab.dataset.tab === 'cmd' ? '复制命令' : '复制提示词';
      });
    });

    /* 取当前可见文本：提示词按 data-phrase 轮换，命令面板只有一个 */
    const currentText = () => {
      const mode = card.dataset.mode === 'cmd' ? 'cmd' : 'agent';
      const pane = card.querySelector(`[data-pane="${mode}"]`);
      if (!pane) return '';
      if (mode === 'cmd') return pane.querySelector('.pc-text').innerText.replace(/\u00a0/g, ' ');
      const phrases = [...pane.querySelectorAll('[data-phrase]')];
      const active = phrases.find((node) => !node.hidden) ?? phrases[0];
      return active ? active.innerText.replace(/\u00a0/g, ' ') : '';
    };

    const copyLabel = () => (card.dataset.mode === 'cmd' ? '复制命令' : '复制提示词');

    if (copyButton) {
      copyButton.addEventListener('click', async () => {
        const text = currentText();
        if (!text) return;
        await asyncCopy(text);
        flash(copyButton, '已复制 ✓', copyLabel);
      });
    }

    /* 换措辞：三份等价写法轮换，切回时同步隐藏状态 */
    if (variantButton) {
      variantButton.addEventListener('click', () => {
        const pane = card.querySelector('[data-pane="agent"]');
        if (!pane) return;
        const phrases = [...pane.querySelectorAll('[data-phrase]')];
        if (phrases.length < 2) return;
        const index = phrases.findIndex((node) => !node.hidden);
        const next = phrases[(index + 1) % phrases.length];
        phrases.forEach((node) => { node.hidden = node !== next; });
        variantButton.textContent = `↻ 换措辞 ${((index + 1) % phrases.length) + 1}/${phrases.length}`;
      });
    }
  });

  /* 首屏主按钮：复制下方卡片的当前提示词 */
  document.querySelectorAll('[data-copy-prompt]').forEach((button) => {
    button.addEventListener('click', async () => {
      const card = document.getElementById(button.dataset.copyPrompt);
      if (!card) return;
      const pane = card.querySelector('[data-pane="agent"]');
      const phrases = pane ? [...pane.querySelectorAll('[data-phrase]')] : [];
      const active = phrases.find((node) => !node.hidden) ?? phrases[0];
      if (!active) return;
      await asyncCopy(active.innerText.replace(/\u00a0/g, ' '));
      flash(button, '已复制，去粘给 Agent ✓', () => '复制这段提示词');
    });
  });

  /* 代码复制 */
  document.querySelectorAll('.code-head .copy').forEach((button) => {
    button.addEventListener('click', async () => {
      const block = button.closest('.code');
      const pre = block && block.querySelector('pre');
      if (!pre) return;
      const text = pre.innerText.replace(/\u00a0/g, ' ');
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      const original = button.textContent;
      button.dataset.copied = '1';
      button.textContent = '已复制';
      setTimeout(() => {
        button.dataset.copied = '0';
        button.textContent = original;
      }, 1600);
    });
  });

  /* 目录滚动高亮 */
  const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')];
  if (tocLinks.length) {
    const map = new Map();
    tocLinks.forEach((link) => {
      const target = document.getElementById(link.getAttribute('href').slice(1));
      if (target) map.set(target, link);
    });
    const setActive = (link) => {
      tocLinks.forEach((item) => item.classList.toggle('active', item === link));
    };
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(map.get(visible[0].target));
    }, { rootMargin: '-72px 0px -62% 0px', threshold: 0 });
    map.forEach((_, target) => observer.observe(target));
  }

  /* 当前页高亮 */
  const here = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach((link) => {
    const href = link.getAttribute('href');
    if (href === here) link.setAttribute('aria-current', 'page');
  });
})();
