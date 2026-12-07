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
