// Language: a saved choice wins, otherwise the first of the browser's languages we have; English for everyone else.
// Short texts come from T by key (data-i18n); long pages keep one block per language (data-l10n) and show only the chosen one.
(() => {
  const L = ['de', 'en', 'fr'];
  let l = null;
  try { l = localStorage.getItem('lang'); } catch (e) {}
  if (!L.includes(l)) l = (navigator.languages || [navigator.language || 'en']).map(x => String(x).slice(0, 2).toLowerCase()).find(x => L.includes(x)) || 'en';
  document.documentElement.lang = l;
  window.LANG = l;

  const T = {
    title: ['Michel Dahms · Motion Design, Video, Apps', 'Michel Dahms · Motion design, video, apps', 'Michel Dahms · Motion design, vidéo, apps'],
    desc: ['Michel Dahms: Motion Design, Video, 3D und Apps.', 'Michel Dahms: motion design, video, 3D and apps.', 'Michel Dahms : motion design, vidéo, 3D et apps.'],
    line: ['Ich bringe {swap} in Bewegung.', 'I put {swap} in motion.', 'Je mets {swap} en mouvement.'],
    swap: [['Bilder', 'Marken', 'Ideen', 'Kampagnen', 'Apps'], ['images', 'brands', 'ideas', 'campaigns', 'apps'], ['des images', 'des marques', 'des idées', 'des campagnes', 'des apps']],
    skills: ['Was ich mache. <span>Ein grober Überblick.</span>', 'What I do. <span>A rough overview.</span>', 'Ce que je fais. <span>En gros.</span>'],
    s1: [['Schnitt &amp; Post'], ['Editing &amp; post'], ['Montage &amp; post-production']],
    s2: [['Motion Design'], ['Motion design'], ['Motion design']],
    s3: [['2D- &amp; 3D-Animation'], ['2D &amp; 3D animation'], ['Animation 2D &amp; 3D']],
    s4: [['VFX &amp; Compositing'], ['VFX &amp; compositing'], ['VFX &amp; compositing']],
    s5: [['Dreh &amp; Formate'], ['Shooting &amp; formats'], ['Tournage &amp; formats']],
    s6: [['Kamera, Licht &amp; Ton'], ['Camera, light &amp; sound'], ['Caméra, lumière &amp; son']],
    s7: [['Social Media'], ['Social media'], ['Réseaux sociaux']],
    s8: [['Apps &amp; Web'], ['Apps &amp; web'], ['Apps &amp; web']],
    s9: [['Teams &amp; Projekte'], ['Teams &amp; projects'], ['Équipes &amp; projets']],
    drag: ['ziehen', 'drag', 'tire'],
    tools: ['Werkzeuge.', 'Tools.', 'Outils.'],
    now: ['Woran ich gerade arbeite.', 'What I’m working on.', 'Ce sur quoi je travaille.'],
    app1: ['Meine Frau und ich wollten unser Französisch auffrischen. Keine App hat uns richtig gefallen, also baue ich selbst eine. Design, Animation, 3D und Code kommen von mir.',
           'My wife and I wanted to brush up our French. No app really suited us, so I’m building one myself. Design, animation, 3D and code are all mine.',
           'Ma femme et moi voulions rafraîchir notre français. Aucune app ne nous plaisait vraiment, alors j’en construis une moi-même. Design, animation, 3D et code : je fais tout.'],
    app2: ['Es gibt einen Lernpfad bis A2, Gespräche aus dem Alltag, kleine 3D-Spiele und Duelle zu zweit. Wer einen Fehler öfter macht, bekommt die Regel dahinter erklärt. Die App ist für Deutschsprachige gemacht.',
           'There is a learning path up to A2, everyday conversations, small 3D games and duels for two. Make the same mistake a few times and the app explains the rule behind it. The app is made for German speakers.',
           'Il y a un parcours jusqu’au niveau A2, des conversations du quotidien, de petits jeux en 3D et des duels à deux. Quand on refait la même erreur, l’app explique la règle. L’app s’adresse aux germanophones.'],
    sieben1: ['Das Inventar für zu Hause: was dir gehört, wo es liegt, was es gekostet hat und wie lange die Garantie läuft. Allein oder mit dem ganzen Haushalt.',
              'An inventory for your home: what you own, where it is, what it cost and how long the warranty runs. On your own or with the whole household.',
              'L’inventaire de la maison : ce qui t’appartient, où ça se trouve, combien ça a coûté et jusqu’à quand court la garantie. Seul ou avec tout le foyer.'],
    sieben2: ['Du fotografierst ein Ding, und der Hintergrund verschwindet. Bücher stehen in einem 3D-Regal, Bilder hängen in echter Größe an der Wand. Für alles schätzt die App, was es heute noch wert ist.',
              'Take a photo of a thing and the background disappears. Books stand on a 3D shelf, pictures hang on the wall at their real size. The app estimates what everything is worth today. It is in German.',
              'Tu prends un objet en photo et l’arrière-plan disparaît. Les livres sont rangés dans une étagère en 3D, les tableaux accrochés au mur en taille réelle. L’app estime ce que tout vaut aujourd’hui. Elle est en allemand.'],
    more: ['Mehr zur App', 'About the app', 'En savoir plus'],
    privacy: ['Datenschutz', 'Privacy', 'Confidentialité'],
    help: ['Hilfe', 'Help', 'Aide'],
    write: ['Schreib mir.', 'Write to me.', 'Écris-moi.'],
    writeSub: ['Zu den Apps, zu Motion Design oder einfach so.', 'About the apps, motion design or just to say hi.', 'Pour les apps, le motion design ou juste pour dire bonjour.'],
    srTitle: ['Showreel <span>2023.</span>', 'Showreel <span>2023.</span>', 'Showreel <span>2023.</span>'],
    srVideo: ['Showreel 2023 von Michel Dahms', 'Michel Dahms, showreel 2023', 'Showreel 2023 de Michel Dahms'],
    srSound: ['Mit Ton ansehen', 'Watch with sound', 'Regarder avec le son'],
    srMute: ['Ton aus', 'Mute', 'Couper le son'],
    srUnmute: ['Ton an', 'Unmute', 'Activer le son'],
    srPlay: ['Abspielen', 'Play', 'Lecture'],
    srPause: ['Pause', 'Pause', 'Pause'],
    srTap: ['Antippen für Ton', 'Tap for sound', 'Touchez pour le son'],
    srClick: ['Klicken für Ton', 'Click for sound', 'Cliquez pour le son'],
    srSeek: ['Stelle im Video', 'Position in the video', 'Position dans la vidéo'],
    reel: ['Drei iPhones mit Pas à pas: Rollenspiel, Heute, Bibliothek', 'Three iPhones showing Pas à pas: role play, today, library', 'Trois iPhone avec Pas à pas : jeu de rôle, aujourd’hui, bibliothèque'],
    reel7: ['Drei iPhones mit Siebensachen: Räume, Übersicht, Bibliothek', 'Three iPhones showing Siebensachen: rooms, overview, library', 'Trois iPhone avec Siebensachen : pièces, vue d’ensemble, bibliothèque'],
    helpTitle: ['Pas à pas · Hilfe', 'Pas à pas · Help', 'Pas à pas · Aide'],
    siteprivTitle: ['Michel Dahms · Datenschutz', 'Michel Dahms · Privacy', 'Michel Dahms · Confidentialité'],
    privTitle: ['Pas à pas · Datenschutz', 'Pas à pas · Privacy', 'Pas à pas · Confidentialité'],
  };
  const i = L.indexOf(l);
  const pick = k => T[k] && T[k][i];
  window.t = pick;

  let done = false;
  const apply = () => {
    if (done) return; done = true;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const [k, part] = el.dataset.i18n.split('.'), v = pick(k);
      if (v === undefined) return;
      el.innerHTML = Array.isArray(v) ? v[+part || 0] : v;
    });
    document.querySelectorAll('[data-i18n-label]').forEach(el => { const v = pick(el.dataset.i18nLabel); if (v) el.setAttribute('aria-label', v); });
    const tk = document.documentElement.dataset.title; if (tk && pick(tk)) document.title = pick(tk);
    const d = document.querySelector('meta[name=description]'); if (d && pick('desc') && document.documentElement.dataset.title === 'title') d.content = pick('desc');
    const sw = document.querySelector('.swap');
    if (sw && pick('swap')) {
      const line = pick('line').split('{swap}');
      sw.innerHTML = pick('swap').map((w, n) => `<span${n ? '' : ' class="on"'}>${w}</span>`).join('');
      sw.parentNode.replaceChildren(document.createTextNode(line[0]), sw, document.createTextNode(line[1]));
    }
    document.querySelectorAll('[data-setlang]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.setlang === l);
      b.onclick = () => { try { localStorage.setItem('lang', b.dataset.setlang); } catch (e) {} location.reload(); };
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  window.applyLang = apply;
})();
