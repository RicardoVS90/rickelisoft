# Panel de rickelisoft.com

- El panel está en https://rickelisoft.com/admin (entrás con el código que llega al correo).
- **index.html se genera solo** desde sitio.json. No lo edites a mano: lo vas a perder la próxima vez que publiques desde el panel.
- Después de publicar desde el panel, antes de tocar algo en R2-D2: `git pull`.
- sitio.js arma la página; worker/index.js es la API del panel; admin/ es el panel.
- Secretos del Worker: GITHUB_TOKEN, ACCESS_TEAM_DOMAIN, ACCESS_AUD, ADMIN_EMAILS.
