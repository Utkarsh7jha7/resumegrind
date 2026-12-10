// ResumeGrind: all GSAP animation code lives in this file.
//
// None of these functions run on the server. server.js turns each one into text
// (function.toString()) and sends it to the browser, where GSAP (loaded from the
// CDN in the HTML pages) runs it:
//
//   clientAnimations()  -> home page animations       (served as /app.js)
//   clientNav()         -> shows the username in the nav (served as /app.js)
//   loginAnimations()   -> login / signup page          (served as /login.js)
//   atsAnimations()     -> resume upload page           (served as /ats.js)
//
// Rule: keep every function self-contained. They can only use browser globals
// (document, gsap, fetch...) and cannot use variables from this file or server.js.

/* ------------------------------------------------------------------ *
 * ANIMATIONS
 * This function is never run by the server. It is converted to text and
 * sent to the browser as /app.js, where GSAP (loaded from the CDN) runs it.
 * ------------------------------------------------------------------ */
function clientAnimations() {
  gsap.registerPlugin(ScrollTrigger);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) gsap.globalTimeline.timeScale(50);

  // split hero text into characters
  document.querySelectorAll('.hero h1 .ln').forEach(l=>{
    const walk=n=>[...n.childNodes].forEach(c=>{
      if(c.nodeType===3){const f=document.createDocumentFragment();[...c.textContent].forEach(t=>{const s=document.createElement('span');s.className='ch';s.textContent=t===' '?'\u00A0':t;f.appendChild(s)});c.replaceWith(f)}
      else walk(c)});
    walk(l);
  });
  // scrub paragraph into words
  const sp=document.getElementById('scrub');
  sp.innerHTML=sp.textContent.split(' ').map(w=>`<span class="w">${w}</span>`).join(' ');

  // 1. Preloader counter + curtain
  const c={v:0};
  gsap.timeline()
   .to(c,{v:100,duration:1.4,ease:'power2.inOut',onUpdate:()=>pct.textContent=Math.round(c.v)})
   .to('#loader',{yPercent:-100,duration:.9,ease:'expo.inOut'})
   .from('.hero .ch',{yPercent:110,rotate:8,opacity:0,stagger:.03,duration:.9,ease:'back.out(1.6)'},'-=.4')
   .from('.hero p,.hero .btn',{y:30,opacity:0,stagger:.15,duration:.7},'-=.4')
   .from('nav',{y:-40,opacity:0,duration:.6},'-=.6')
   .from('.blob',{scale:0,stagger:.12,duration:1.2,ease:'elastic.out(1,.5)'},'-=1.2')
   .set('#loader',{display:'none'});

  // 2. Floating blobs + mouse parallax
  gsap.to('.b1',{y:30,x:-20,duration:4,yoyo:true,repeat:-1,ease:'sine.inOut'});
  gsap.to('.b2',{y:-40,duration:3,yoyo:true,repeat:-1,ease:'sine.inOut'});
  gsap.to('.b3',{rotate:360,duration:14,repeat:-1,ease:'none'});
  addEventListener('pointermove',e=>{
    const x=e.clientX/innerWidth-.5,y=e.clientY/innerHeight-.5;
    gsap.to('.hero .blob',{x:i=>x*(i+1)*-60,y:i=>y*(i+1)*-60,duration:1.2,ease:'power3.out',overwrite:'auto',
      modifiers:{}});
  });

  // 3. Custom cursor + magnetic buttons
  const cur=document.querySelector('.cur');
  const cx=gsap.quickTo(cur,'x',{duration:.25,ease:'power3'}),cy=gsap.quickTo(cur,'y',{duration:.25,ease:'power3'});
  addEventListener('pointermove',e=>{cx(e.clientX-9);cy(e.clientY-9)});
  document.querySelectorAll('a,button').forEach(a=>{
    a.addEventListener('pointerenter',()=>gsap.to(cur,{scale:3.5,duration:.3}));
    a.addEventListener('pointerleave',()=>gsap.to(cur,{scale:1,duration:.3}));
  });
  document.querySelectorAll('.mag').forEach(b=>{
    b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();
      gsap.to(b,{x:(e.clientX-r.left-r.width/2)*.4,y:(e.clientY-r.top-r.height/2)*.5,duration:.4,ease:'power3.out'})});
    b.addEventListener('pointerleave',()=>gsap.to(b,{x:0,y:0,duration:1,ease:'elastic.out(1,.3)'}));
  });

  // 4. THE STRING: pull it with the pointer, it snaps back and vibrates
  document.querySelectorAll('.string').forEach(el=>{
    const p=el.querySelector('path'),rest='M0 50 Q500 50 1000 50';
    const pull=e=>{const r=el.querySelector('svg').getBoundingClientRect();
      const x=Math.min(1000,Math.max(0,(e.clientX-r.left)/r.width*1000)),y=(e.clientY-r.top)/r.height*100;
      gsap.to(p,{attr:{d:`M0 50 Q${x} ${y} 1000 50`},duration:.25,ease:'power3.out',overwrite:true})};
    el.addEventListener('pointermove',pull);
    el.addEventListener('pointerleave',()=>gsap.to(p,{attr:{d:rest},duration:1.6,ease:'elastic.out(1,0.2)',overwrite:true}));
    gsap.from(el.querySelectorAll('i'),{scale:0,duration:.6,ease:'back.out(3)',scrollTrigger:{trigger:el,start:'top 90%'}});
  });

  // 5. Marquee that speeds up with scroll velocity
  const mq=gsap.to('.marq .tr',{xPercent:-50,duration:18,repeat:-1,ease:'none'});
  ScrollTrigger.create({onUpdate:s=>{
    gsap.to(mq,{timeScale:1+Math.abs(s.getVelocity())/250*(s.direction),duration:.2,overwrite:true});
    gsap.to(mq,{timeScale:s.direction,duration:1.2,delay:.2,overwrite:'auto'});
  }});

  // 6. Scroll progress bar
  gsap.to('#bar',{scaleX:1,ease:'none',scrollTrigger:{scrub:.3,start:0,end:'max'}});

  // 7. Word-by-word scrub reveal
  gsap.to('.about .w',{opacity:1,stagger:.1,ease:'none',
    scrollTrigger:{trigger:'.about',start:'top 70%',end:'bottom 60%',scrub:true}});

  // 8. Hero text drifts apart on scroll
  gsap.to('.hero h1 .ln:first-child',{xPercent:-12,ease:'none',scrollTrigger:{trigger:'.hero',scrub:true,start:'top top',end:'bottom top'}});
  gsap.to('.hero h1 .ln:last-child',{xPercent:12,ease:'none',scrollTrigger:{trigger:'.hero',scrub:true,start:'top top',end:'bottom top'}});

  // 9. Cards: staggered rise + 3D tilt
  gsap.from('.card',{y:120,rotate:6,opacity:0,stagger:.15,duration:1,ease:'power4.out',scrollTrigger:{trigger:'.cards',start:'top 80%'}});
  document.querySelectorAll('.card').forEach(k=>{
    k.addEventListener('pointermove',e=>{const r=k.getBoundingClientRect();
      gsap.to(k,{rotationY:((e.clientX-r.left)/r.width-.5)*18,rotationX:-((e.clientY-r.top)/r.height-.5)*18,duration:.4,transformPerspective:900})});
    k.addEventListener('pointerleave',()=>gsap.to(k,{rotationX:0,rotationY:0,duration:.9,ease:'elastic.out(1,.4)'}));
  });

  // 10. Count-up numbers
  document.querySelectorAll('[data-n]').forEach(b=>{
    const o={v:0};
    gsap.to(o,{v:+b.dataset.n,duration:2,ease:'power2.out',onUpdate:()=>b.textContent=Math.round(o.v),
      scrollTrigger:{trigger:b,start:'top 85%'}});
  });

  // 11. Closing headline rises from below with a skew
  gsap.from('.end h2',{yPercent:40,skewY:6,opacity:0,duration:1.2,ease:'power4.out',scrollTrigger:{trigger:'.end',start:'top 70%'}});

  // 12. Contact form -> POST /api/contact
  const cf=document.getElementById('cf'),cfmsg=document.getElementById('cfmsg');
  cf.addEventListener('submit',async e=>{
    e.preventDefault();
    const btn=cf.querySelector('button');btn.disabled=true;cfmsg.textContent='Sending...';
    try{
      const r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(cf)))});
      const d=await r.json();
      if(!r.ok)throw new Error(d.error||'Could not send');
      cf.reset();cfmsg.textContent='Sent. We will reply within two working days.';
      gsap.from(cfmsg,{y:20,opacity:0,duration:.6});
    }catch(err){cfmsg.textContent=err.message;gsap.fromTo(cf,{x:-10},{x:0,duration:.8,ease:'elastic.out(1,.2)'});}
    btn.disabled=false;
  });
}
/* ------------------------------------------------------------------ *
 * NAV LOGIN STATE (home page)
 * Asks the server who is logged in. If someone is, the "Login" link
 * becomes their username and "Signup" becomes "Logout".
 * ------------------------------------------------------------------ */
function clientNav() {
  const loginLink = document.getElementById('navLogin');
  const signupLink = document.getElementById('navSignup');
  if (!loginLink || !signupLink) return;

  fetch('/api/me')
    .then((res) => res.json())
    .then((data) => {
      if (!data.username) return;

      loginLink.textContent = data.username;
      loginLink.href = '#';
      loginLink.addEventListener('click', (e) => e.preventDefault());

      signupLink.textContent = 'Logout';
      signupLink.href = '#';
      signupLink.addEventListener('click', async (e) => {
        e.preventDefault();
        await fetch('/api/logout', { method: 'POST' });
        location.reload();
      });
    })
    .catch(() => {});
}

/* ------------------------------------------------------------------ *
 * LOGIN PAGE ANIMATIONS (served as /login.js)
 * ------------------------------------------------------------------ */
function loginAnimations() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) gsap.globalTimeline.timeScale(50);

  const form = document.getElementById('af');
  const msg = document.getElementById('afmsg');
  const btn = document.getElementById('submitBtn');
  const art = document.querySelector('.auth-art p');
  const tabs = [...document.querySelectorAll('.tab')];
  const line = document.querySelector('.tabline');

  // Split the big headline into letters so they can fly in one by one
  document.querySelectorAll('.auth-art h1 .ln').forEach((ln) => {
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...child.textContent].forEach((letter) => {
          const s = document.createElement('span');
          s.className = 'ch';
          s.textContent = letter === ' ' ? '\u00A0' : letter;
          frag.appendChild(s);
        });
        child.replaceWith(frag);
      } else {
        walk(child);
      }
    });
    walk(ln);
  });

  // ----- Login / Signup tabs -----
  const MODES = {
    login: {
      button: 'Login',
      text: 'Log in to see your ATS score, live job matches and interview sessions.',
      autocomplete: 'current-password',
    },
    signup: {
      button: 'Create account',
      text: 'Create an account and let one resume power your scoring, matching, interviews and coding practice.',
      autocomplete: 'new-password',
    },
  };
  let mode = location.hash === '#signup' ? 'signup' : 'login';

  // Slides the blue underline under the active tab
  function moveLine(instant) {
    const tab = tabs.find((t) => t.dataset.mode === mode);
    gsap.to(line, {
      x: tab.offsetLeft,
      width: tab.offsetWidth,
      duration: instant ? 0 : 0.5,
      ease: 'power3.inOut',
    });
  }

  function setMode(next, instant) {
    mode = next;
    const m = MODES[next];
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.mode === next));
    form.password.autocomplete = m.autocomplete;
    msg.textContent = '';
    moveLine(instant);

    if (instant) {
      btn.textContent = m.button;
      art.textContent = m.text;
      return;
    }
    // fade the old text out, swap it, fade the new text in
    gsap.to([btn, art], {
      y: -10,
      opacity: 0,
      duration: 0.2,
      onComplete: () => {
        btn.textContent = m.button;
        art.textContent = m.text;
        gsap.to([btn, art], { y: 0, opacity: 1, duration: 0.35 });
      },
    });
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
  setMode(mode, true);
  if (document.fonts) document.fonts.ready.then(() => moveLine(true));
  addEventListener('resize', () => moveLine(true));

  // ----- 1. Entrance sequence -----
  gsap.timeline({ defaults: { ease: 'power4.out' } })
    .from('.auth-art', { xPercent: -100, duration: 1, ease: 'expo.out' })
    .from('.auth-form', { opacity: 0, duration: 0.6 }, '-=0.6')
    .from('.auth-art .ch', { yPercent: 110, rotate: 8, opacity: 0, stagger: 0.03, duration: 0.9, ease: 'back.out(1.6)' }, '-=0.5')
    .from('.auth-art .blob', { scale: 0, stagger: 0.12, duration: 1.2, ease: 'elastic.out(1,.5)' }, '-=0.9')
    .from('.auth-art p', { y: 30, opacity: 0, duration: 0.7 }, '-=0.8')
    .from('.tabs, .auth-form .string, .field, #submitBtn', { y: 40, opacity: 0, stagger: 0.1, duration: 0.7 }, '-=0.6')
    .from('.back', { y: -30, opacity: 0, duration: 0.6 }, '-=0.8');

  // ----- 2. Floating shapes + mouse parallax -----
  gsap.to('.auth-art .b1', { y: 30, x: -20, duration: 4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.auth-art .b2', { y: -40, duration: 3, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.auth-art .b3', { rotate: 360, duration: 14, repeat: -1, ease: 'none' });

  addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    gsap.to('.auth-art .blob', {
      xPercent: (i) => x * (i + 1) * -40,
      yPercent: (i) => y * (i + 1) * -40,
      duration: 1.2,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to('.auth-art h1', { x: x * 24, y: y * 24, duration: 1.2, ease: 'power3.out' });
  });

  // ----- 3. Custom cursor + magnetic button -----
  const cur = document.querySelector('.cur');
  const cx = gsap.quickTo(cur, 'x', { duration: 0.25, ease: 'power3' });
  const cy = gsap.quickTo(cur, 'y', { duration: 0.25, ease: 'power3' });
  addEventListener('pointermove', (e) => {
    cx(e.clientX - 9);
    cy(e.clientY - 9);
  });
  document.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('pointerenter', () => gsap.to(cur, { scale: 3.5, duration: 0.3 }));
    el.addEventListener('pointerleave', () => gsap.to(cur, { scale: 1, duration: 0.3 }));
  });
  document.querySelectorAll('.mag').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, {
        x: (e.clientX - r.left - r.width / 2) * 0.4,
        y: (e.clientY - r.top - r.height / 2) * 0.5,
        duration: 0.4,
        ease: 'power3.out',
      });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.3)' }));
  });

  // ----- 4. The string: pull it with the pointer, it snaps back -----
  const stringEl = document.querySelector('.auth-form .string');
  const stringPath = stringEl.querySelector('path');
  const rest = 'M0 50 Q500 50 1000 50';
  stringEl.addEventListener('pointermove', (e) => {
    const r = stringEl.querySelector('svg').getBoundingClientRect();
    const x = Math.min(1000, Math.max(0, ((e.clientX - r.left) / r.width) * 1000));
    const y = ((e.clientY - r.top) / r.height) * 100;
    gsap.to(stringPath, { attr: { d: 'M0 50 Q' + x + ' ' + y + ' 1000 50' }, duration: 0.25, ease: 'power3.out', overwrite: true });
  });
  stringEl.addEventListener('pointerleave', () => {
    gsap.to(stringPath, { attr: { d: rest }, duration: 1.6, ease: 'elastic.out(1.1,.12)', overwrite: true });
  });

  // ----- 5. Input focus: a blue line grows under the field -----
  document.querySelectorAll('.field input').forEach((input) => {
    const fline = input.parentElement.querySelector('.fline');
    input.addEventListener('focus', () => gsap.to(fline, { scaleX: 1, duration: 0.5, ease: 'power3.out' }));
    input.addEventListener('blur', () => gsap.to(fline, { scaleX: 0, duration: 0.4 }));
  });

  // ----- 6. Submit: shake on error, curtain + redirect home on success -----
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true;
    msg.className = '';
    msg.textContent = mode === 'login' ? 'Logging in...' : 'Creating account...';

    try {
      const res = await fetch('/api/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: form.username.value.trim(), password: form.password.value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');

      msg.textContent = 'Welcome, ' + data.username + '!';

      // go back to the page the user came from (?next=/ats.html), otherwise the home page
      const wanted = new URLSearchParams(location.search).get('next');
      const destination = wanted && /^\/[A-Za-z0-9_.\-]*$/.test(wanted) ? wanted : '/';

      gsap.set('#curtain', { visibility: 'visible', yPercent: 100 });
      gsap.timeline({ onComplete: () => location.replace(destination) })
        .to('.auth-form', { y: -40, opacity: 0, duration: 0.5, ease: 'power3.in' }, 0.6)
        .to('#curtain', { yPercent: 0, duration: 0.9, ease: 'expo.inOut' }, 0.6);
    } catch (err) {
      msg.className = 'err';
      msg.textContent = err.message;
      gsap.fromTo(form, { x: -12 }, { x: 0, duration: 0.8, ease: 'elastic.out(1,.2)' });
      btn.disabled = false;
    }
  });
}

/* ------------------------------------------------------------------ *
 * ATS PAGE ANIMATIONS (served as /ats.js)
 * Resume upload page: drag and drop a PDF, send it to the server,
 * then show the text that was read out of it.
 * ------------------------------------------------------------------ */
function atsAnimations() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) gsap.globalTimeline.timeScale(50);

  const $ = (id) => document.getElementById(id);
  const MAX_SIZE = 5 * 1024 * 1024;
  const panel = $('panel');
  const drop = $('drop');
  const fileInput = $('file');
  const sendBtn = $('send');
  const status = $('status');
  const steps = [...document.querySelectorAll('.step')];
  let chosen = null;
  let lastText = '';
  let fill = null;
  let scan = null;
  let msgTimer = null;

  // Split the big headline into letters so they can fly in one by one
  document.querySelectorAll('.ats-head h1 .ln').forEach((ln) => {
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...child.textContent].forEach((letter) => {
          const s = document.createElement('span');
          s.className = 'ch';
          s.textContent = letter === ' ' ? '\u00A0' : letter;
          frag.appendChild(s);
        });
        child.replaceWith(frag);
      } else {
        walk(child);
      }
    });
    walk(ln);
  });

  // ----- 1. Entrance sequence -----
  gsap.timeline({ defaults: { ease: 'power4.out' } })
    .from('.ats-head .ch', { yPercent: 110, rotate: 8, opacity: 0, stagger: 0.03, duration: 0.9, ease: 'back.out(1.6)' })
    .from('.ats-head .blob', { scale: 0, stagger: 0.12, duration: 1.2, ease: 'elastic.out(1,.5)' }, '-=0.7')
    .from('.lead', { y: 30, opacity: 0, duration: 0.7 }, '-=0.9')
    .from('.string i', { scale: 0, stagger: 0.1, duration: 0.6, ease: 'back.out(3)' }, '-=0.5')
    .from('.back, .who', { y: -30, opacity: 0, duration: 0.6 }, '-=0.8');

  // ----- 2. Floating shapes + mouse parallax -----
  gsap.to('.ats-head .b1', { y: 30, x: -20, duration: 4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.ats-head .b2', { y: -40, duration: 3, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.ats-head .b3', { rotate: 360, duration: 14, repeat: -1, ease: 'none' });
  addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    gsap.to('.ats-head .blob', {
      xPercent: (i) => x * (i + 1) * -40,
      yPercent: (i) => y * (i + 1) * -40,
      duration: 1.2,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });

  // ----- 3. Custom cursor + magnetic buttons -----
  const cur = document.querySelector('.cur');
  const cx = gsap.quickTo(cur, 'x', { duration: 0.25, ease: 'power3' });
  const cy = gsap.quickTo(cur, 'y', { duration: 0.25, ease: 'power3' });
  addEventListener('pointermove', (e) => {
    cx(e.clientX - 9);
    cy(e.clientY - 9);
  });
  document.querySelectorAll('a, button, .drop').forEach((el) => {
    el.addEventListener('pointerenter', () => gsap.to(cur, { scale: 3.5, duration: 0.3 }));
    el.addEventListener('pointerleave', () => gsap.to(cur, { scale: 1, duration: 0.3 }));
  });
  document.querySelectorAll('.mag').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, {
        x: (e.clientX - r.left - r.width / 2) * 0.4,
        y: (e.clientY - r.top - r.height / 2) * 0.5,
        duration: 0.4,
        ease: 'power3.out',
      });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.3)' }));
  });

  // ----- 4. The string: pull it with the pointer, it snaps back -----
  const stringEl = document.querySelector('.string');
  const stringPath = stringEl.querySelector('path');
  const rest = 'M0 50 Q500 50 1000 50';
  stringEl.addEventListener('pointermove', (e) => {
    const r = stringEl.querySelector('svg').getBoundingClientRect();
    const x = Math.min(1000, Math.max(0, ((e.clientX - r.left) / r.width) * 1000));
    const y = ((e.clientY - r.top) / r.height) * 100;
    gsap.to(stringPath, { attr: { d: 'M0 50 Q' + x + ' ' + y + ' 1000 50' }, duration: 0.25, ease: 'power3.out', overwrite: true });
  });
  stringEl.addEventListener('pointerleave', () => {
    gsap.to(stringPath, { attr: { d: rest }, duration: 1.6, ease: 'elastic.out(1,0.2)', overwrite: true });
  });

  // ----- 5. Drop zone: spinning border, floating icon, ripple rings, mouse glow -----
  const spin = gsap.to(drop, { '--a': 360, duration: 8, repeat: -1, ease: 'none' });
  const spinSpeed = (n) => gsap.to(spin, { timeScale: n, duration: 0.6 });
  gsap.to('.drop-icon', { y: -8, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.fromTo('.ring', { scale: 1, opacity: 0.5 }, { scale: 1.9, opacity: 0, duration: 2, repeat: -1, stagger: 1, ease: 'power1.out' });

  drop.addEventListener('pointermove', (e) => {
    const r = drop.getBoundingClientRect();
    drop.style.setProperty('--mx', e.clientX - r.left + 'px');
    drop.style.setProperty('--my', e.clientY - r.top + 'px');
  });

  // ----- helpers -----
  function setStatus(text, isError) {
    status.textContent = text;
    status.className = isError ? 'err' : '';
  }

  // un-hide a block and slide it in
  function show(el) {
    el.hidden = false;
    gsap.fromTo(el, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'power4.out' });
  }

  function countUp(el, target) {
    const o = { v: 0 };
    gsap.to(o, {
      v: target,
      duration: 1.4,
      ease: 'power2.out',
      onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString(); },
    });
  }

  function fail(message) {
    setStatus(message, true);
    gsap.fromTo(drop, { x: -12 }, { x: 0, duration: 0.8, ease: 'elastic.out(1,.2)' });
  }

  // Step tracker: 1 = choose file, 2 = reading, 3 = saved
  function goStep(n) {
    steps.forEach((step, i) => step.classList.toggle('on', i < n));
    gsap.to('#stepsFill', { width: ((n - 1) / (steps.length - 1)) * 100 + '%', duration: 0.8, ease: 'power3.inOut' });
    gsap.fromTo(steps[n - 1].querySelector('i'), { scale: 0.6 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1,.4)' });
  }

  // ----- 6. Choosing a file (click or drag and drop) -----
  function resetIcon() {
    gsap.to('.drop-icon .label', { opacity: 1, duration: 0.2 });
    gsap.set('.check', { opacity: 0 });
    gsap.set('.check path', { strokeDashoffset: 1 });
  }

  function choose(file) {
    if (!file) return;
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return fail('Please choose a PDF file');
    if (file.size > MAX_SIZE) return fail('That file is over 5 MB');

    chosen = file;
    $('dropTitle').textContent = file.name;
    $('dropSub').textContent = Math.max(1, Math.round(file.size / 1024)) + ' KB. Click to choose a different file';
    sendBtn.disabled = false;
    setStatus('');
    resetIcon();
    goStep(1);
    gsap.fromTo('.drop-icon', { scale: 0.6, rotate: -20 }, { scale: 1, rotate: 0, duration: 0.8, ease: 'elastic.out(1,.4)' });
    gsap.fromTo('#dropTitle', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 });
  }

  fileInput.addEventListener('change', () => choose(fileInput.files[0]));

  ['dragenter', 'dragover'].forEach((type) => drop.addEventListener(type, (e) => {
    e.preventDefault();
    drop.classList.add('over');
    spinSpeed(5);
    gsap.to(drop, { scale: 1.03, duration: 0.25 });
  }));
  ['dragleave', 'drop'].forEach((type) => drop.addEventListener(type, (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    spinSpeed(1);
    gsap.to(drop, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.5)' });
  }));
  drop.addEventListener('drop', (e) => choose(e.dataTransfer.files[0]));
  drop.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  // stop the browser from opening a PDF that is dropped outside the box
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => e.preventDefault());

  // ----- 7. While uploading: scanner line, fast border, progress bar, changing messages -----
  function startProgress() {
    goStep(2);
    gsap.to('.bar', { opacity: 1, duration: 0.3 });
    fill = gsap.fromTo('#barfill', { width: '0%' }, { width: '85%', duration: 6, ease: 'power1.out' });
    gsap.set('.scan', { y: 0, opacity: 1 });
    scan = gsap.to('.scan', { y: () => drop.offsetHeight - 70, duration: 1.1, ease: 'sine.inOut', repeat: -1, yoyo: true });
    spinSpeed(6);

    const messages = ['Uploading your PDF...', 'Reading the pages...', 'Saving to your account...'];
    let i = 0;
    setStatus(messages[0]);
    msgTimer = setInterval(() => {
      i = Math.min(i + 1, messages.length - 1);
      setStatus(messages[i]);
    }, 1400);
  }

  function stopProgress() {
    clearInterval(msgTimer);
    if (fill) fill.kill();
    if (scan) scan.kill();
    gsap.to('.scan', { opacity: 0, duration: 0.3 });
    gsap.to('.bar', { opacity: 0, delay: 0.8, duration: 0.5 });
    spinSpeed(1);
  }

  // ----- 8. Success: bar fills, check mark draws, confetti bursts -----
  function burst() {
    const p = panel.getBoundingClientRect();
    const ic = $('dropIcon').getBoundingClientRect();
    const x0 = ic.left - p.left + ic.width / 2;
    const y0 = ic.top - p.top + ic.height / 2;
    for (let i = 0; i < 30; i++) {
      const dot = document.createElement('span');
      dot.className = 'confetti c' + (i % 3);
      panel.appendChild(dot);
      gsap.set(dot, { left: x0, top: y0 });
      const angle = (i / 30) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 120 + Math.random() * 160;
      gsap.to(dot, {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist + 60,
        rotation: Math.random() * 540,
        scale: 0.4,
        opacity: 0,
        duration: 1.3 + Math.random() * 0.6,
        ease: 'power3.out',
        onComplete: () => dot.remove(),
      });
    }
  }

  function celebrate() {
    gsap.to('#barfill', { width: '100%', duration: 0.4 });
    gsap.to('.drop-icon .label', { opacity: 0, duration: 0.2 });
    gsap.set('.check', { opacity: 1 });
    gsap.to('.check path', { strokeDashoffset: 0, duration: 0.7, delay: 0.15, ease: 'power2.out' });
    gsap.fromTo('.drop-icon', { scale: 0.7 }, { scale: 1, duration: 0.9, ease: 'elastic.out(1,.4)' });
    burst();
    goStep(3);
  }

  // ----- 9. Result: stat cards, count-up numbers, text appears line by line -----
  function showResult(r, label, scrollTo) {
    lastText = r.text;
    $('saved').textContent = label + ': ' + r.filename + ', ' + new Date(r.uploadedAt).toLocaleString();

    const pre = $('text');
    pre.textContent = '';
    const frag = document.createDocumentFragment();
    r.text.split('\n').forEach((line) => {
      const span = document.createElement('span');
      span.className = 'tl';
      span.textContent = line + '\n';
      frag.appendChild(span);
    });
    pre.appendChild(frag);

    $('result').hidden = false;
    countUp($('fPages'), r.pages);
    countUp($('fWords'), r.words);
    countUp($('fChars'), r.characters);
    gsap.from('.fact', { y: 40, scale: 0.9, opacity: 0, stagger: 0.12, duration: 0.8, delay: 0.2, ease: 'back.out(1.7)' });
    gsap.from('.resbar', { y: 20, opacity: 0, duration: 0.6, delay: 0.5 });
    gsap.from('#text', { opacity: 0, duration: 0.6, delay: 0.5 });
    gsap.from('#text .tl:nth-child(-n+40)', { x: -24, opacity: 0, stagger: 0.04, duration: 0.5, delay: 0.6, ease: 'power2.out' });
    if (scrollTo) setTimeout(() => $('result').scrollIntoView({ behavior: 'smooth', block: 'start' }), 900);
  }

  $('copy').addEventListener('click', async () => {
    const btn = $('copy');
    try {
      await navigator.clipboard.writeText(lastText);
      btn.textContent = 'Copied!';
    } catch (err) {
      btn.textContent = 'Press Ctrl+C in the text box';
    }
    gsap.fromTo(btn, { scale: 0.9 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1,.4)' });
    setTimeout(() => { btn.textContent = 'Copy text'; }, 1800);
  });

  // ----- 10. Upload button -----
  sendBtn.addEventListener('click', async () => {
    if (!chosen) return;
    sendBtn.disabled = true;
    startProgress();

    try {
      const body = new FormData();
      body.append('file', chosen);
      const res = await fetch('/api/resume', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed. Please try again.');

      stopProgress();
      celebrate();
      setStatus('Done. The text was extracted and saved to your account.');
      showResult(data, 'Saved', true);
    } catch (err) {
      stopProgress();
      goStep(1);
      fail(err.message);
      sendBtn.disabled = false;
    }
  });

  // ----- 11. Who is logged in? Show the upload box, or ask them to log in -----
  fetch('/api/me')
    .then((res) => res.json())
    .then(async (me) => {
      if (!me.username) return show($('gate'));
      $('who').textContent = 'Signed in as ' + me.username;

      panel.hidden = false;
      gsap.from(['.steps', '.drop', '#send'], { y: 40, opacity: 0, stagger: 0.12, duration: 0.8, ease: 'power4.out' });

      // show the last resume saved in the file, if there is one
      const last = await fetch('/api/resume/latest');
      const saved = last.ok ? await last.json() : null;
      if (saved) showResult(saved, 'Last saved resume', false);
    })
    .catch(() => setStatus('Could not reach the server', true));
}

module.exports = { clientAnimations, clientNav, loginAnimations, atsAnimations };