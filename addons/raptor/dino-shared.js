// Gemeinsam genutzt: Zeichnung des Raptors (Maskottchen-Skript und Einstellungsseite)
var RD = (function () {
  var BODY = '<g class="bob">'
    + '<path d="M6 50 L40 42 L40 64 Z" fill="#F6EBD9"/><path d="M6 50 L22 47 L22 53 Z" fill="#C8553D"/>'
    + '<g fill="#C8553D"><polygon points="34,38 38,24 46,35"/><polygon points="46,34 52,20 60,32"/><polygon points="58,34 66,21 72,34"/></g>'
    + '<ellipse cx="56" cy="52" rx="27" ry="18" fill="#F6EBD9"/><polygon points="74,40 84,28 92,36 80,58" fill="#F6EBD9"/>'
    + '<ellipse cx="92" cy="30" rx="19" ry="12" fill="#F6EBD9"/><path class="mouth" d="M104 34 C96 36 90 37 82 36" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<g class="eye"><circle cx="90" cy="27" r="5" fill="#E9A23B"/><ellipse cx="90.5" cy="27" rx="1.4" ry="4" fill="#5B3A29"/></g>'
    + '<path class="closed" d="M85 27 Q90 31 95 27" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<path d="M84 22 Q90 18 97 22" fill="none" stroke="#5B3A29" stroke-width="2" stroke-linecap="round"/>'
    + '<g class="arm"><rect x="68" y="56" width="9" height="12" rx="4" fill="#F6EBD9" transform="rotate(-15 72 56)"/></g>'
    + '<g class="leg a"><rect x="48" y="62" width="9" height="22" rx="4" fill="#E6DCCB"/><rect x="46" y="81" width="14" height="6" rx="3" fill="#5B3A29"/></g>'
    + '<g class="leg b"><rect x="60" y="62" width="9" height="22" rx="4" fill="#F6EBD9"/><rect x="58" y="81" width="14" height="6" rx="3" fill="#5B3A29"/></g>'
    + '<path class="brow" d="M81 19 L98 25" fill="none" stroke="#5B3A29" stroke-width="3.2" stroke-linecap="round"/>'
    + '<g class="steam" fill="#fff"><circle class="s1" cx="74" cy="22" r="3"/><circle class="s2" cx="80" cy="18" r="2.4"/><circle class="s3" cx="69" cy="26" r="2.2"/></g>'
    + '@HAT@</g>';
  var HATS = {
    none: '',
    party: '<g class="hat"><polygon points="84,22 93,1 102,22" fill="#7c5cff"/><polygon points="88,15 98,15 100,20 86,20" fill="#ffd34d"/><circle cx="93" cy="1.5" r="3.4" fill="#ffd34d"/></g>',
    zylinder: '<g class="hat"><rect x="83" y="6" width="19" height="16" rx="1.5" fill="#262626"/><rect x="83" y="15" width="19" height="3.4" fill="#c8553d"/><rect x="77" y="20" width="31" height="4.5" rx="2" fill="#1a1a1a"/></g>',
    muetze: '<g class="hat"><path d="M82 22 C82 10 94 4 110 9 C106 11 104 14 103 22 Z" fill="#d63a3a"/><rect x="79" y="19" width="26" height="6" rx="3" fill="#fff"/><circle cx="110" cy="9" r="4.2" fill="#fff"/></g>',
    krone: '<g class="hat"><polygon points="82,23 82,9 88,16 93,6 98,16 104,9 104,23" fill="#f0c43a" stroke="#c99a1d" stroke-width="1"/><circle cx="93" cy="12" r="1.6" fill="#d63a3a"/></g>',
    brille: '<g class="hat"><rect x="84" y="22.5" width="14" height="8.5" rx="2.4" fill="#111"/><path d="M84 25 L74 23" stroke="#111" stroke-width="2" stroke-linecap="round"/><rect x="86" y="24" width="4" height="2" rx="1" fill="#ffffff55"/></g>'
  };
  var NAMES = { auto: 'Automatisch (Mütze im Dezember)', none: 'Keiner', party: 'Partyhut', zylinder: 'Zylinder', muetze: 'Weihnachtsmütze', krone: 'Krone', brille: 'Sonnenbrille' };
  function pick(kind) { if (kind === 'auto') return new Date().getMonth() === 11 ? 'muetze' : 'none'; return HATS[kind] !== undefined ? kind : 'none'; }
  function svg(kind) { return '<svg viewBox="0 -4 120 94" xmlns="http://www.w3.org/2000/svg">' + BODY.replace('@HAT@', HATS[pick(kind)]) + '</svg>'; }
  // Bewegungen der Teile: in einer Klasse am Rahmen (walk, wave, dance, sleep, hang, yawn, roar)
  var CSS = '.r svg{display:block;overflow:visible;width:100%;height:auto}.flip svg{transform:scaleX(-1)}.leg,.arm,.bob,.eye{transform-box:fill-box}.leg{transform-origin:50% 0}.arm{transform-origin:50% 0}.bob{transform-origin:50% 100%}.eye{transform-origin:50% 50%}.closed{display:none}.brow,.steam{display:none}.mad .brow,.mad .steam{display:block}.mad svg{filter:sepia(1) hue-rotate(-52deg) saturate(3.2) brightness(.95) drop-shadow(0 0 5px #ff2a1a)}.sick svg{filter:sepia(1) hue-rotate(52deg) saturate(2.6) brightness(.95)}.sick .eye{animation:spin .55s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.sick .bob{animation:wobble 1.3s ease-in-out infinite}@keyframes wobble{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}.sick.walk .bob{animation:wobble .9s ease-in-out infinite}.mad .bob{animation:shake .11s linear infinite}@keyframes shake{0%,100%{transform:translateX(-1.5px)}50%{transform:translateX(1.5px)}}.mad .steam circle{animation:puff .9s ease-out infinite;transform-box:fill-box}.mad .steam .s2{animation-delay:.3s}.mad .steam .s3{animation-delay:.6s}@keyframes puff{0%{transform:translateY(0) scale(.6);opacity:.9}100%{transform:translateY(-16px) scale(1.5);opacity:0}}.mad.walk .bob,.mad.run .bob{animation:bob .38s ease-in-out infinite}'
    + '.eye{animation:blink 5.5s infinite}@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}'
    + '.walk .leg.a{animation:stepa .38s ease-in-out infinite}.walk .leg.b{animation:stepb .38s ease-in-out infinite}.walk .bob{animation:bob .38s ease-in-out infinite}'
    + '@keyframes stepa{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}@keyframes stepb{0%,100%{transform:rotate(24deg)}50%{transform:rotate(-24deg)}}@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}'
    + '.run.walk .leg.a{animation-duration:.19s}.run.walk .leg.b{animation-duration:.19s}.run.walk .bob{animation-duration:.19s}'
    + '.wave .arm{animation:wave .5s ease-in-out infinite alternate}@keyframes wave{from{transform:rotate(-70deg)}to{transform:rotate(-125deg)}}'
    + '.dance .bob{animation:dance .46s ease-in-out infinite alternate}.dance .leg.a{animation:stepa .23s ease-in-out infinite}.dance .leg.b{animation:stepb .23s ease-in-out infinite}.dance .arm{animation:wave .23s ease-in-out infinite alternate}'
    + '@keyframes dance{from{transform:rotate(-7deg) translateY(0)}to{transform:rotate(7deg) translateY(-5px)}}'
    + '.hang .leg.a{animation:dang 1.1s ease-in-out infinite alternate}.hang .leg.b{animation:dang 1.1s ease-in-out infinite alternate-reverse}@keyframes dang{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}.hang .arm{animation:wave .3s ease-in-out infinite alternate}'
    + '.sleep .eye{display:none}.sleep .closed{display:block}.sleep .bob{transform:translateY(7px) scaleY(.9)}.sleep .leg{transform:rotate(60deg)}'
    + '.yawn .bob{animation:yawn 1.8s ease-in-out}@keyframes yawn{0%,100%{transform:scale(1)}40%,60%{transform:scale(1.07,1.04)}}.yawn .mouth{stroke-width:5}'
    + '.roar .bob{animation:roar .5s ease-in-out 2}@keyframes roar{0%,100%{transform:scale(1)}50%{transform:scale(1.12,1.1) rotate(-3deg)}}.roar .mouth{stroke-width:6}';
  return { svg: svg, css: CSS, names: NAMES, pick: pick };
})();
