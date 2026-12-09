// Optional Chatwoot live chat widget (HUB-6). Loads only when both env values are set.
const baseUrl = import.meta.env.VITE_CHATWOOT_URL;
const websiteToken = import.meta.env.VITE_CHATWOOT_WEBSITE_TOKEN;
let loaded = false;

export function loadChatwootWidget(user) {
  if (loaded || !baseUrl || !websiteToken || typeof document === 'undefined') return;
  loaded = true;
  window.chatwootSettings = { position: 'right', type: 'standard', launcherTitle: 'Message the gym' };
  const s = document.createElement('script');
  s.src = `${baseUrl.replace(/\/$/, '')}/packs/js/sdk.js`;
  s.async = true;
  s.onload = () => {
    window.chatwootSDK.run({ websiteToken, baseUrl });
    window.addEventListener('chatwoot:ready', () => {
      if (user) window.$chatwoot?.setUser(String(user._id), { name: user.name, email: user.email, phone_number: user.phone || undefined });
    });
  };
  document.body.appendChild(s);
}
