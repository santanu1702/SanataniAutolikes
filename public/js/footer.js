(function renderFooter() {
  const placeholder = document.getElementById('footer-placeholder');
  if (!placeholder) return;

  placeholder.outerHTML = `
  <footer class="border-t border-[var(--border-soft)] mt-10">
    <div class="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
      <div>
        <div class="flex items-center gap-2.5 mb-3">
          <span class="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--saffron)] to-[var(--vermilion)] flex items-center justify-center shrink-0"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 2C12 2 7 8.5 7 13.5C7 16.5376 9.23858 19 12 19C14.7614 19 17 16.5376 17 13.5C17 8.5 12 2 12 2Z" fill="#1a0f05"/><path d="M12 19C13.3807 19 14.5 17.6569 14.5 16C14.5 14.3431 12 11.5 12 11.5C12 11.5 9.5 14.3431 9.5 16C9.5 17.6569 10.6193 19 12 19Z" fill="#1a0f05" fill-opacity="0.55"/></svg></span>
          <span class="font-display font-bold">SANATANI AUTOLIKES</span>
        </div>
        <p class="text-sm text-[var(--text-secondary)] leading-relaxed">Premium UID-Based Digital Likes Service</p>
      </div>
      <div>
        <h4 class="font-semibold text-sm mb-4">Quick Links</h4>
        <ul class="space-y-2.5 text-sm text-[var(--text-secondary)]">
          <li><a href="/index.html" class="hover:text-[var(--text-primary)]">Home</a></li>
          <li><a href="/about.html" class="hover:text-[var(--text-primary)]">About Us</a></li>
          <li><a href="/pricing.html" class="hover:text-[var(--text-primary)]">Pricing</a></li>
          <li><a href="/contact.html" class="hover:text-[var(--text-primary)]">Contact</a></li>
          <li><a href="/faq.html" class="hover:text-[var(--text-primary)]">FAQ</a></li>
        </ul>
      </div>
      <div>
        <h4 class="font-semibold text-sm mb-4">Legal</h4>
        <ul class="space-y-2.5 text-sm text-[var(--text-secondary)]">
          <li><a href="/terms.html" class="hover:text-[var(--text-primary)]">Terms &amp; Conditions</a></li>
          <li><a href="/privacy.html" class="hover:text-[var(--text-primary)]">Privacy Policy</a></li>
          <li><a href="/refund-policy.html" class="hover:text-[var(--text-primary)]">Refund Policy</a></li>
          <li><a href="/sample-invoice.html" class="hover:text-[var(--text-primary)]">Sample Invoice</a></li>
          <li><a href="/status.html" class="hover:text-[var(--text-primary)]">Status</a></li>
        </ul>
      </div>
      <div>
        <h4 class="font-semibold text-sm mb-4">Contact</h4>
        <ul class="space-y-2.5 text-sm text-[var(--text-secondary)]" id="footer-contact">
          <li>Loading contact details…</li>
        </ul>
      </div>
    </div>
    <div class="border-t border-[var(--border-soft)]">
      <div class="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
        <p>&copy; ${new Date().getFullYear()} SANATANI AUTOLIKES. All rights reserved.</p>
        <p>Payments processed securely through Razorpay.</p>
      </div>
    </div>
  </footer>`;

  // Fill in live contact details from the server config.
  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    const el = document.getElementById('footer-contact');
    if (!el) return;
    el.innerHTML = `
      <li><i data-lucide="mail" class="w-3.5 h-3.5 inline -mt-0.5 mr-1"></i>${cfg.brand.supportEmail}</li>
      <li><i data-lucide="phone" class="w-3.5 h-3.5 inline -mt-0.5 mr-1"></i>${cfg.brand.supportPhone}</li>
      <li><i data-lucide="map-pin" class="w-3.5 h-3.5 inline -mt-0.5 mr-1"></i>${cfg.brand.address}</li>
      <li><a href="${cfg.telegramBotUrl}" target="_blank" rel="noopener" class="hover:text-[var(--text-primary)]"><i data-lucide="send" class="w-3.5 h-3.5 inline -mt-0.5 mr-1"></i>Telegram Bot</a></li>
    `;
    if (window.lucide) window.lucide.createIcons();
  }).catch(() => {});
})();
